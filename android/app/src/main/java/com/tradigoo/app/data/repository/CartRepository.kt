package com.tradigoo.app.data.repository

import android.content.Context
import com.tradigoo.app.data.api.CartRequest
import com.tradigoo.app.data.api.RetrofitClient
import com.tradigoo.app.data.api.UpdateCartRequest
import com.tradigoo.app.data.local.SessionManager
import com.tradigoo.app.domain.model.CartItem
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.Resource
import com.tradigoo.app.domain.model.TaxCalculator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.withContext

class CartRepository(private val context: Context) {

    private val api = RetrofitClient.getApiService(context)
    private val sessionManager = SessionManager.getInstance(context)

    private val _cartItems = MutableStateFlow<List<CartItem>>(emptyList())
    val cartItems: StateFlow<List<CartItem>> = _cartItems.asStateFlow()

    suspend fun refreshCart(): Resource<List<CartItem>> = withContext(Dispatchers.IO) {
        if (!sessionManager.hasRefreshableSession()) {
            _cartItems.value = emptyList()
            return@withContext Resource.Error("Please sign in to view your wholesale cart.")
        }
        try {
            val response = api.getCart()
            if (response.isSuccessful && response.body() != null) {
                val mapped = response.body()!!.mapNotNull { apiItem ->
                    val p = apiItem.product ?: return@mapNotNull null
                    CartItem(
                        id = apiItem.id,
                        productId = p.id,
                        productName = p.name,
                        category = p.category,
                        basePrice = p.basePrice,
                        unit = p.unit ?: "kg",
                        minOrderQuantity = (p.minOrderQuantity ?: 1).coerceAtLeast(1),
                        quantity = apiItem.quantity,
                        imageUrl = RetrofitClient.resolveUrl(p.imageUrl),
                        sellerId = p.seller?.id ?: p.sellerId,
                        sellerBusinessName = p.seller?.businessName ?: p.seller?.name
                    )
                }
                _cartItems.value = mapped
                Resource.Success(mapped)
            } else {
                Resource.Error(
                    if (response.code() == 401 && sessionManager.isSessionRevoked()) {
                        "Your session expired. Please sign in again."
                    } else if (response.code() == 401) {
                        "Authentication check failed temporarily. Please retry."
                    } else {
                        RetrofitClient.extractApiError(
                            response.code(),
                            response.errorBody()?.string(),
                            "Unable to sync cart right now."
                        )
                    }
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error loading cart.", e)
        }
    }

    suspend fun addToCart(
        product: Product,
        quantity: Int = product.minOrderQuantity,
        mode: String = "add"
    ): Resource<Boolean> = withContext(Dispatchers.IO) {
        if (!sessionManager.hasRefreshableSession()) {
            return@withContext Resource.Error("Please sign in to add items to your cart.")
        }
        if (product.id.isBlank()) {
            return@withContext Resource.Error("Invalid product selected. Please refresh the catalog.")
        }
        val currentUser = sessionManager.getUser()
        if (currentUser != null && !product.sellerId.isNullOrBlank() && product.sellerId == currentUser.id) {
            return@withContext Resource.Error("You cannot add your own product listing to cart.")
        }
        val moq = product.minOrderQuantity.coerceAtLeast(1)
        val safeQty = quantity.coerceAtLeast(moq)

        try {
            val response = api.addToCart(CartRequest(productId = product.id, quantity = safeQty, mode = mode))
            val body = response.body()
            if (response.isSuccessful && (body?.success != false)) {
                val sync = refreshCart()
                if (sync is Resource.Error) {
                    Resource.Error("Item saved, but cart refresh failed: ${sync.message}")
                } else {
                    Resource.Success(true)
                }
            } else {
                Resource.Error(
                    body?.error ?: when (response.code()) {
                        401 -> if (sessionManager.isSessionRevoked()) {
                            "Your session expired. Please sign in again."
                        } else {
                            "Could not verify your session right now. Please retry adding to cart."
                        }
                        404 -> "This product is no longer available."
                        else -> RetrofitClient.extractApiError(
                            response.code(),
                            response.errorBody()?.string(),
                            "Could not add item to cart."
                        )
                    }
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error adding item to cart.", e)
        }
    }

    suspend fun updateQuantity(cartItemId: String, newQuantity: Int): Resource<Boolean> =
        withContext(Dispatchers.IO) {
            if (!sessionManager.hasRefreshableSession()) {
                return@withContext Resource.Error("Please sign in to update your cart.")
            }
            if (newQuantity <= 0) {
                return@withContext removeFromCart(cartItemId)
            }
            val currentItem = _cartItems.value.firstOrNull { it.id == cartItemId }
            val moq = (currentItem?.minOrderQuantity ?: 1).coerceAtLeast(1)
            if (newQuantity < moq) {
                return@withContext Resource.Error("Quantity cannot be below minimum order quantity ($moq).")
            }

            try {
                val response = api.updateCartItem(UpdateCartRequest(id = cartItemId, quantity = newQuantity))
                val body = response.body()
                if (response.isSuccessful && (body?.success != false)) {
                    val sync = refreshCart()
                    if (sync is Resource.Error) {
                        Resource.Error("Quantity saved, but cart refresh failed: ${sync.message}")
                    } else {
                        Resource.Success(true)
                    }
                } else {
                    Resource.Error(
                        body?.error ?: RetrofitClient.extractApiError(
                            response.code(),
                            response.errorBody()?.string(),
                            "Failed to update quantity."
                        )
                    )
                }
            } catch (e: Exception) {
                Resource.Error(e.localizedMessage ?: "Network error updating cart.", e)
            }
        }

    suspend fun removeFromCart(cartItemId: String): Resource<Boolean> = withContext(Dispatchers.IO) {
        if (!sessionManager.hasRefreshableSession()) {
            return@withContext Resource.Error("Please sign in to modify your cart.")
        }
        try {
            val response = api.deleteCartItem(cartItemId)
            val body = response.body()
            if (response.isSuccessful && (body?.success != false)) {
                _cartItems.value = _cartItems.value.filterNot { it.id == cartItemId }
                Resource.Success(true)
            } else {
                Resource.Error(
                    body?.error ?: RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Failed to remove item from cart."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error removing item.", e)
        }
    }

    suspend fun checkout(): Resource<List<String>> = withContext(Dispatchers.IO) {
        if (!sessionManager.hasRefreshableSession()) {
            return@withContext Resource.Error("Please sign in to complete checkout.")
        }
        try {
            val response = api.checkout()
            val body = response.body()
            if (response.isSuccessful && body?.success == true) {
                if (body.partial == true) {
                    // Preserve any remaining failed items by resyncing from server
                    refreshCart()
                } else {
                    _cartItems.value = emptyList()
                }
                Resource.Success(body.orderIds ?: emptyList())
            } else {
                Resource.Error(
                    body?.error ?: RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Checkout failed. Your cart items have been preserved."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error during checkout.", e)
        }
    }

    fun clearLocalCache() {
        _cartItems.value = emptyList()
    }

    fun getSubtotal(): Double = TaxCalculator.calculateCartTotals(_cartItems.value).subtotal

    fun getGst(): Double = TaxCalculator.calculateCartTotals(_cartItems.value).gstTotal

    fun getTotal(): Double = TaxCalculator.calculateCartTotals(_cartItems.value).grandTotal

    companion object {
        @Volatile
        private var instance: CartRepository? = null

        fun getInstance(context: Context): CartRepository {
            return instance ?: synchronized(this) {
                instance ?: CartRepository(context.applicationContext).also { instance = it }
            }
        }
    }
}
