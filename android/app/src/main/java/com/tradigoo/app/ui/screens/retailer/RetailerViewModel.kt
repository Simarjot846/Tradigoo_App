package com.tradigoo.app.ui.screens.retailer

import android.app.Activity
import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.tradigoo.app.data.api.ApiNotificationItem
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.data.api.ApiWholesalerSummary
import com.tradigoo.app.data.local.SessionManager
import com.tradigoo.app.data.payment.RazorpayCheckoutBridge
import com.tradigoo.app.data.payment.RazorpayLaunchOptions
import com.tradigoo.app.data.payment.RazorpaySdkEvent
import com.tradigoo.app.data.repository.AdminRepository
import com.tradigoo.app.data.repository.AuthRepository
import com.tradigoo.app.data.repository.CartRepository
import com.tradigoo.app.data.repository.NotificationRepository
import com.tradigoo.app.data.repository.OrderRepository
import com.tradigoo.app.data.repository.PaymentRepository
import com.tradigoo.app.data.repository.ProductRepository
import com.tradigoo.app.domain.model.*
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit

data class PendingPaymentVerification(
    val orderId: String,
    val orderIds: List<String>,
    val razorpayOrderId: String,
    val razorpayPaymentId: String,
    val razorpaySignature: String,
    val clearCart: Boolean,
    val errorMessage: String? = null
)

data class RetailerUiState(
    val isLoading: Boolean = false,
    val isActionLoading: Boolean = false,
    val user: User? = null,
    val trustScore: ApiTrustScoreResponse? = null,
    val products: List<Product> = emptyList(),
    val filteredProducts: List<Product> = emptyList(),
    val orders: List<Order> = emptyList(),
    val cartItems: List<CartItem> = emptyList(),
    val notifications: List<ApiNotificationItem> = emptyList(),
    val unreadNotificationCount: Int = 0,
    val selectedCategory: String = "All",
    val searchQuery: String = "",
    val sortOption: String = "relevance",
    val verifiedOnly: Boolean = false,
    val error: String? = null,
    val actionMessage: String? = null,
    val orderPlacedSuccess: Boolean = false,
    val isPaymentVerifying: Boolean = false,
    val pendingPaymentVerification: PendingPaymentVerification? = null,
    val paymentStatusMessage: String? = null,
    val isProductDetailLoading: Boolean = false,
    val productDetailOverride: Product? = null,
    val viewedWholesalerId: String? = null,
    val viewedWholesalerSummary: ApiWholesalerSummary? = null,
    val viewedWholesalerProducts: List<Product> = emptyList(),
    val viewedWholesalerTrustScore: ApiTrustScoreResponse? = null,
    val isWholesalerLoading: Boolean = false,
    val isWholesalerTrustLoading: Boolean = false
)

class RetailerViewModel(application: Application) : AndroidViewModel(application) {

    private val authRepository = AuthRepository(application)
    private val adminRepository = AdminRepository(application)
    private val productRepository = ProductRepository(application)
    private val orderRepository = OrderRepository(application)
    private val paymentRepository = PaymentRepository(application)
    private val notificationRepository = NotificationRepository(application)
    private val cartRepository = CartRepository.getInstance(application)
    private val sessionManager = SessionManager.getInstance(application)
    private val inFlightCartProductIds = mutableSetOf<String>()
    private val inFlightQualityOrderIds = mutableSetOf<String>()
    private var isCheckoutInFlight = false
    private var isVerifyInFlight = false

    private data class ActiveRazorpayAttempt(
        val orderId: String,
        val orderIds: List<String>,
        val razorpayOrderId: String,
        val clearCart: Boolean,
        val directProduct: Product? = null,
        val directQuantity: Int = 0,
        val cartSnapshot: List<CartItem> = emptyList()
    )

    private var activeRazorpayAttempt: ActiveRazorpayAttempt? = null

    private val _uiState = MutableStateFlow(RetailerUiState())
    val uiState: StateFlow<RetailerUiState> = _uiState.asStateFlow()

    init {
        loadData()
        observeCart()
    }

    private fun observeCart() {
        viewModelScope.launch {
            cartRepository.cartItems.collect { items ->
                _uiState.value = _uiState.value.copy(cartItems = items)
            }
        }
    }

    fun loadData() {
        val cachedUser = sessionManager.getUser()
        _uiState.value = _uiState.value.copy(
            isLoading = true,
            user = cachedUser,
            error = null
        )

        viewModelScope.launch {
            // 1. Refresh user profile from server (falls back gracefully to cached user if /api/profile is 404)
            val activeUser = when (val profRes = authRepository.refreshProfile()) {
                is Resource.Success -> {
                    _uiState.value = _uiState.value.copy(user = profRes.data)
                    profRes.data
                }
                else -> cachedUser
            }

            // 2. Load catalog products
            val state = _uiState.value
            when (val prodResult = productRepository.getProducts(
                sort = state.sortOption,
                verifiedOnly = state.verifiedOnly
            )) {
                is Resource.Success -> {
                    _uiState.value = _uiState.value.copy(
                        products = prodResult.data,
                        isLoading = false
                    )
                    applyFilters()
                    // Compatibility fallback for older backend deployments where GET /api/products
                    // omits seller_id/seller while GET /api/products/{id} returns the real seller.
                    // Becomes an instant no-op once the updated backend is deployed.
                    if (prodResult.data.any { it.sellerId.isNullOrBlank() }) {
                        enrichMissingSellers(prodResult.data)
                    }
                }
                is Resource.Error -> {
                    _uiState.value = _uiState.value.copy(
                        isLoading = false,
                        error = prodResult.message
                    )
                }
                else -> {
                    _uiState.value = _uiState.value.copy(isLoading = false)
                }
            }

            // 3. Load cart, orders & live trust score when authenticated
            if (activeUser != null && sessionManager.hasRefreshableSession()) {
                cartRepository.refreshCart()

                when (val ordResult = orderRepository.getOrders(activeUser.id, UserRole.RETAILER)) {
                    is Resource.Success -> {
                        _uiState.value = _uiState.value.copy(orders = ordResult.data)
                    }
                    is Resource.Error -> {
                        if (_uiState.value.error == null) {
                            _uiState.value = _uiState.value.copy(error = ordResult.message)
                        }
                    }
                    else -> {}
                }

                when (val trustRes = adminRepository.getTrustScore(activeUser.id)) {
                    is Resource.Success -> {
                        _uiState.value = _uiState.value.copy(trustScore = trustRes.data)
                    }
                    else -> {}
                }

                loadNotifications()
            }
        }
    }

    /**
     * Fetches authoritative single-product details from GET /api/products/{id}
     * so seller_id and nested wholesaler fields are always resolved even when the
     * catalog list payload is minimal.
     */
    fun loadProductDetail(product: Product) {
        if (product.id.isBlank()) return
        _uiState.value = _uiState.value.copy(
            isProductDetailLoading = true,
            productDetailOverride = product
        )
        viewModelScope.launch {
            when (val res = productRepository.getProductById(product.id)) {
                is Resource.Success -> {
                    val fresh = res.data
                    _uiState.value = _uiState.value.copy(
                        productDetailOverride = fresh,
                        isProductDetailLoading = false
                    )
                    fresh.sellerId?.takeIf { it.isNotBlank() }?.let { loadWholesalerTrustScore(it) }
                }
                else -> {
                    _uiState.value = _uiState.value.copy(isProductDetailLoading = false)
                    product.sellerId?.takeIf { it.isNotBlank() }?.let { loadWholesalerTrustScore(it) }
                }
            }
        }
    }

    fun clearProductDetail() {
        _uiState.value = _uiState.value.copy(
            productDetailOverride = null,
            isProductDetailLoading = false
        )
    }

    /**
     * Loads real wholesaler profile, authoritative Trust Score, and products belonging
     * strictly to that wholesaler via GET /api/wholesalers/{id}, with clean fallbacks
     * to /api/products?sellerId={id} + /api/trust-score/{id} if the live backend has not
     * yet been redeployed with /api/wholesalers.
     */
    fun loadWholesalerProfile(sellerId: String) {
        val cleanId = sellerId.trim()
        if (cleanId.isBlank()) return
        _uiState.value = _uiState.value.copy(
            viewedWholesalerId = cleanId,
            viewedWholesalerSummary = null,
            viewedWholesalerProducts = _uiState.value.products.filter { it.sellerId == cleanId },
            viewedWholesalerTrustScore = _uiState.value.viewedWholesalerTrustScore?.takeIf { it.userId == cleanId },
            isWholesalerLoading = true,
            isWholesalerTrustLoading = true
        )

        viewModelScope.launch {
            when (val res = productRepository.getWholesalerProfile(cleanId)) {
                is Resource.Success -> {
                    val data = res.data
                    _uiState.value = _uiState.value.copy(
                        viewedWholesalerSummary = data.wholesaler,
                        viewedWholesalerProducts = data.products,
                        viewedWholesalerTrustScore = data.trustScore ?: _uiState.value.viewedWholesalerTrustScore,
                        isWholesalerLoading = false,
                        isWholesalerTrustLoading = data.trustScore == null
                    )
                    if (data.trustScore == null) {
                        fetchWholesalerTrustOnly(cleanId)
                    }
                }
                else -> {
                    // Fallback strictly to real database endpoints (never mock profiles)
                    val knownForSeller = _uiState.value.products.filter { it.sellerId == cleanId }
                    val prodsRes = productRepository.getProducts(sellerId = cleanId)
                    if (prodsRes is Resource.Success) {
                        // Strict ownership guarantee: only display products verified to belong to this sellerId.
                        // If the legacy list endpoint strips seller_id, retain already-verified products from detail enrichment.
                        val strictSellerProds = prodsRes.data.filter { it.sellerId == cleanId }
                        _uiState.value = _uiState.value.copy(
                            viewedWholesalerProducts = strictSellerProds.ifEmpty { knownForSeller },
                            isWholesalerLoading = false
                        )
                    } else {
                        _uiState.value = _uiState.value.copy(
                            viewedWholesalerProducts = knownForSeller,
                            isWholesalerLoading = false
                        )
                    }
                    fetchWholesalerTrustOnly(cleanId)
                }
            }
        }
    }

    private fun enrichMissingSellers(initialProducts: List<Product>) {
        val missingIds = initialProducts
            .filter { it.sellerId.isNullOrBlank() && it.id.isNotBlank() }
            .map { it.id }
            .distinct()
        if (missingIds.isEmpty()) return

        viewModelScope.launch {
            val semaphore = Semaphore(5)
            val resolvedMap = coroutineScope {
                missingIds.map { productId ->
                    async {
                        semaphore.withPermit {
                            val detail = productRepository.getProductById(productId)
                            if (detail is Resource.Success && !detail.data.sellerId.isNullOrBlank()) {
                                productId to detail.data
                            } else {
                                null
                            }
                        }
                    }
                }.awaitAll().filterNotNull().toMap()
            }

            if (resolvedMap.isNotEmpty()) {
                val updated = _uiState.value.products.map { existing ->
                    val enriched = resolvedMap[existing.id]
                    if (enriched != null) {
                        existing.copy(
                            sellerId = enriched.sellerId,
                            sellerName = enriched.sellerName ?: existing.sellerName,
                            sellerBusinessName = enriched.sellerBusinessName ?: existing.sellerBusinessName,
                            sellerBusinessType = enriched.sellerBusinessType ?: existing.sellerBusinessType,
                            sellerLocation = enriched.sellerLocation ?: existing.sellerLocation,
                            sellerImageUrl = enriched.sellerImageUrl ?: existing.sellerImageUrl,
                            sellerDescription = enriched.sellerDescription ?: existing.sellerDescription,
                            sellerYearsInBusiness = enriched.sellerYearsInBusiness ?: existing.sellerYearsInBusiness,
                            sellerSuccessfulOrders = enriched.sellerSuccessfulOrders ?: existing.sellerSuccessfulOrders,
                            sellerCreatedAt = enriched.sellerCreatedAt ?: existing.sellerCreatedAt,
                            sellerTrustScore = enriched.sellerTrustScore ?: existing.sellerTrustScore,
                            sellerGstVerified = enriched.sellerGstVerified || existing.sellerGstVerified,
                            batchNumber = enriched.batchNumber ?: existing.batchNumber,
                            expiryDate = enriched.expiryDate ?: existing.expiryDate
                        )
                    } else existing
                }
                _uiState.value = _uiState.value.copy(products = updated)
                applyFilters()
            }
        }
    }

    private suspend fun fetchWholesalerTrustOnly(sellerId: String) {
        when (val res = adminRepository.getTrustScore(sellerId)) {
            is Resource.Success -> {
                _uiState.value = _uiState.value.copy(
                    viewedWholesalerTrustScore = res.data,
                    isWholesalerTrustLoading = false
                )
            }
            else -> {
                _uiState.value = _uiState.value.copy(isWholesalerTrustLoading = false)
            }
        }
    }

    fun clearWholesalerProfile() {
        _uiState.value = _uiState.value.copy(
            viewedWholesalerId = null,
            viewedWholesalerSummary = null,
            viewedWholesalerProducts = emptyList(),
            isWholesalerLoading = false
        )
    }

    fun loadNotifications() {
        if (!sessionManager.hasRefreshableSession()) return
        viewModelScope.launch {
            when (val res = notificationRepository.getNotifications()) {
                is Resource.Success -> {
                    _uiState.value = _uiState.value.copy(
                        notifications = res.data.items,
                        unreadNotificationCount = res.data.unreadCount
                    )
                }
                else -> {}
            }
        }
    }

    fun markNotificationRead(item: ApiNotificationItem) {
        if (item.isRead) return
        val updated = _uiState.value.notifications.map {
            if (it.id == item.id) it.copy(isRead = true) else it
        }
        _uiState.value = _uiState.value.copy(
            notifications = updated,
            unreadNotificationCount = (_uiState.value.unreadNotificationCount - 1).coerceAtLeast(0)
        )
        viewModelScope.launch {
            notificationRepository.markRead(item.id)
        }
    }

    fun markAllNotificationsRead() {
        viewModelScope.launch {
            val res = notificationRepository.markAllRead()
            if (res is Resource.Success) {
                _uiState.value = _uiState.value.copy(
                    notifications = _uiState.value.notifications.map { it.copy(isRead = true) },
                    unreadNotificationCount = 0
                )
            }
        }
    }

    fun selectCategory(category: String) {
        _uiState.value = _uiState.value.copy(selectedCategory = category)
        applyFilters()
    }

    fun searchProducts(query: String) {
        _uiState.value = _uiState.value.copy(searchQuery = query)
        applyFilters()
    }

    fun setSortOption(sort: String) {
        _uiState.value = _uiState.value.copy(sortOption = sort)
        applyFilters()
    }

    fun toggleVerifiedOnly(enabled: Boolean) {
        _uiState.value = _uiState.value.copy(verifiedOnly = enabled)
        applyFilters()
    }

    private fun applyFilters() {
        val state = _uiState.value
        val query = state.searchQuery.trim()
        val category = state.selectedCategory

        var filtered = state.products.filter { product ->
            val matchCategory = category == "All" || product.category.equals(category, ignoreCase = true)
            val matchVerified = !state.verifiedOnly || product.sellerGstVerified
            val matchQuery = query.isBlank() ||
                product.name.contains(query, ignoreCase = true) ||
                product.category.contains(query, ignoreCase = true) ||
                product.description.contains(query, ignoreCase = true) ||
                (product.sellerBusinessName?.contains(query, ignoreCase = true) == true) ||
                (product.sellerLocation?.contains(query, ignoreCase = true) == true)
            matchCategory && matchVerified && matchQuery
        }

        filtered = when (state.sortOption) {
            "price-low" -> filtered.sortedBy { it.basePrice }
            "price-high" -> filtered.sortedByDescending { it.basePrice }
            "moq-low" -> filtered.sortedBy { it.minOrderQuantity }
            "trust" -> filtered.sortedByDescending { it.sellerTrustScore ?: 0 }
            else -> filtered.sortedByDescending { it.demandScore }
        }

        _uiState.value = _uiState.value.copy(filteredProducts = filtered)
    }

    fun refreshCart() {
        if (!sessionManager.hasRefreshableSession()) return
        viewModelScope.launch {
            cartRepository.refreshCart()
        }
    }

    fun addToCart(
        product: Product,
        quantity: Int = product.minOrderQuantity,
        mode: String = "add",
        onAdded: (() -> Unit)? = null
    ) {
        if (!inFlightCartProductIds.add(product.id)) return
        val safeQty = quantity.coerceAtLeast(product.minOrderQuantity.coerceAtLeast(1))
        viewModelScope.launch {
            try {
                _uiState.value = _uiState.value.copy(isActionLoading = true, error = null)
                when (val res = cartRepository.addToCart(product, safeQty, mode = mode)) {
                    is Resource.Success -> {
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            actionMessage = "Added $safeQty ${product.unit} of ${product.name} to cart"
                        )
                        onAdded?.invoke()
                    }
                    is Resource.Error -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false, error = res.message)
                    }
                    else -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                    }
                }
            } finally {
                inFlightCartProductIds.remove(product.id)
            }
        }
    }

    fun updateCartQuantity(cartItemId: String, newQuantity: Int) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(error = null)
            val res = cartRepository.updateQuantity(cartItemId, newQuantity)
            if (res is Resource.Error) {
                _uiState.value = _uiState.value.copy(error = res.message)
            }
        }
    }

    fun removeFromCart(cartItemId: String) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(error = null)
            val res = cartRepository.removeFromCart(cartItemId)
            if (res is Resource.Error) {
                _uiState.value = _uiState.value.copy(error = res.message)
            }
        }
    }

    fun placeDirectOrder(
        product: Product,
        quantity: Int,
        onSuccess: (Order) -> Unit
    ) {
        if (isCheckoutInFlight) return
        val sellerId = product.sellerId?.trim().orEmpty()
        if (sellerId.isBlank()) {
            _uiState.value = _uiState.value.copy(error = "Supplier information is missing for this product. Please refresh and try again.")
            return
        }
        val activeUser = _uiState.value.user ?: sessionManager.getUser()
        if (activeUser != null && sellerId == activeUser.id) {
            _uiState.value = _uiState.value.copy(error = "You cannot place an order for your own product listing.")
            return
        }
        val moq = product.minOrderQuantity.coerceAtLeast(1)
        if (quantity < moq) {
            _uiState.value = _uiState.value.copy(error = "Quantity must be at least MOQ ($moq ${product.unit}).")
            return
        }

        isCheckoutInFlight = true
        viewModelScope.launch {
            try {
                _uiState.value = _uiState.value.copy(isActionLoading = true, error = null)
                when (val result = orderRepository.createOrder(sellerId, product.id, quantity)) {
                    is Resource.Success -> {
                        val raw = result.data
                        val enriched = raw.copy(
                            productName = if (raw.productName == "Wholesale Consignment") product.name else raw.productName,
                            sellerBusinessName = raw.sellerBusinessName?.takeIf { it.isNotBlank() && it != "Supplier" }
                                ?: product.sellerBusinessName
                                ?: product.sellerName
                                ?: raw.sellerBusinessName,
                            sellerLocation = raw.sellerLocation ?: product.sellerLocation,
                            sellerGstVerified = raw.sellerGstVerified || product.sellerGstVerified,
                            unit = raw.unit.ifBlank { product.unit },
                            category = raw.category ?: product.category,
                            imageUrl = raw.imageUrl ?: product.imageUrl
                        )
                        val updatedOrders = listOf(enriched) + _uiState.value.orders.filterNot { it.id == enriched.id }
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            orderPlacedSuccess = true,
                            orders = updatedOrders,
                            actionMessage = "Order #${enriched.id.take(8).uppercase()} placed (${enriched.status.replace('_', ' ')})."
                        )
                        loadData()
                        onSuccess(enriched)
                    }
                    is Resource.Error -> {
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            error = result.message
                        )
                    }
                    else -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                    }
                }
            } finally {
                isCheckoutInFlight = false
            }
        }
    }

    fun checkoutFromCart(onSuccess: (List<Order>) -> Unit) {
        if (isCheckoutInFlight) return
        val itemsSnapshot = _uiState.value.cartItems.toList()
        if (itemsSnapshot.isEmpty()) {
            _uiState.value = _uiState.value.copy(error = "Your cart is empty.")
            return
        }

        isCheckoutInFlight = true
        viewModelScope.launch {
            try {
                _uiState.value = _uiState.value.copy(isActionLoading = true, error = null)
                when (val result = cartRepository.checkout()) {
                    is Resource.Success -> {
                        val orderIds = result.data
                        val activeUser = _uiState.value.user ?: sessionManager.getUser()
                        val fetchedOrders = if (activeUser != null) {
                            when (val ordRes = orderRepository.getOrders(activeUser.id, UserRole.RETAILER)) {
                                is Resource.Success -> ordRes.data
                                else -> emptyList()
                            }
                        } else emptyList()

                        val matchedOrders = if (orderIds.isNotEmpty()) {
                            fetchedOrders.filter { it.id in orderIds }
                        } else emptyList()

                        val createdOrders = if (matchedOrders.isNotEmpty()) {
                            matchedOrders
                        } else {
                            // Map strictly from server-returned real order IDs + cart snapshot metadata
                            orderIds.mapIndexed { idx, oid ->
                                val item = itemsSnapshot.getOrNull(idx)
                                val pricing = item?.let {
                                    TaxCalculator.calculateItemPricing(it.basePrice, it.quantity, it.category)
                                }
                                Order(
                                    id = oid,
                                    buyerId = activeUser?.id.orEmpty(),
                                    sellerId = item?.sellerId.orEmpty(),
                                    productId = item?.productId.orEmpty(),
                                    productName = item?.productName ?: "Wholesale Order",
                                    quantity = item?.quantity ?: 1,
                                    unitPrice = item?.basePrice ?: 0.0,
                                    totalAmount = pricing?.totalAmount ?: item?.totalPrice ?: 0.0,
                                    status = "payment_pending",
                                    createdAt = java.time.Instant.now().toString(),
                                    sellerBusinessName = item?.sellerBusinessName ?: "Supplier",
                                    unit = item?.unit ?: "unit",
                                    category = item?.category,
                                    imageUrl = item?.imageUrl
                                )
                            }
                        }

                        val mergedOrders = if (fetchedOrders.isNotEmpty()) fetchedOrders
                        else (createdOrders + _uiState.value.orders).distinctBy { it.id }

                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            orderPlacedSuccess = true,
                            orders = mergedOrders,
                            actionMessage = "Order(s) placed (${orderIds.size.coerceAtLeast(1)} shipment${if (orderIds.size == 1) "" else "s"})."
                        )
                        loadData()
                        onSuccess(createdOrders)
                    }
                    is Resource.Error -> {
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            error = result.message
                        )
                    }
                    else -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                    }
                }
            } finally {
                isCheckoutInFlight = false
            }
        }
    }

    fun checkout(onSuccess: () -> Unit) {
        checkoutFromCart { onSuccess() }
    }

    fun startRazorpayDirectCheckout(
        activity: Activity,
        product: Product,
        quantity: Int
    ) {
        if (isCheckoutInFlight || isVerifyInFlight) return
        val sellerId = product.sellerId?.trim().orEmpty()
        if (sellerId.isBlank()) {
            _uiState.value = _uiState.value.copy(
                error = "Supplier information is missing for this product. Please refresh and try again."
            )
            return
        }
        val activeUser = _uiState.value.user ?: sessionManager.getUser()
        if (activeUser != null && sellerId == activeUser.id) {
            _uiState.value = _uiState.value.copy(
                error = "You cannot purchase your own product listing."
            )
            return
        }
        val moq = product.minOrderQuantity.coerceAtLeast(1)
        if (quantity < moq) {
            _uiState.value = _uiState.value.copy(
                error = "Quantity must be at least MOQ ($moq ${product.unit})."
            )
            return
        }

        isCheckoutInFlight = true
        viewModelScope.launch {
            try {
                _uiState.value = _uiState.value.copy(
                    isActionLoading = true,
                    error = null,
                    paymentStatusMessage = null
                )
                when (val res = paymentRepository.createDirectPaymentOrder(product.id, quantity, sellerId)) {
                    is Resource.Success -> {
                        val init = res.data
                        activeRazorpayAttempt = ActiveRazorpayAttempt(
                            orderId = init.orderId,
                            orderIds = init.orderIds,
                            razorpayOrderId = init.razorpayOrderId,
                            clearCart = false,
                            directProduct = product,
                            directQuantity = quantity
                        )
                        val launchResult = RazorpayCheckoutBridge.openCheckout(
                            activity = activity,
                            options = RazorpayLaunchOptions(
                                keyId = init.keyId,
                                razorpayOrderId = init.razorpayOrderId,
                                amountInPaise = init.amountInPaise,
                                currency = init.currency,
                                description = "${product.name} (${quantity} ${product.unit})",
                                customerName = activeUser?.name,
                                customerEmail = activeUser?.email,
                                customerContact = activeUser?.phone
                            )
                        )
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                        if (launchResult.isFailure) {
                            activeRazorpayAttempt = null
                            _uiState.value = _uiState.value.copy(
                                error = launchResult.exceptionOrNull()?.localizedMessage
                                    ?: "Could not launch Razorpay Checkout."
                            )
                        }
                    }
                    is Resource.Error -> {
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            paymentStatusMessage = res.message,
                            error = res.message
                        )
                    }
                    else -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                    }
                }
            } finally {
                isCheckoutInFlight = false
            }
        }
    }

    fun startRazorpayCartCheckout(activity: Activity) {
        if (isCheckoutInFlight || isVerifyInFlight) return
        val itemsSnapshot = _uiState.value.cartItems.toList()
        if (itemsSnapshot.isEmpty()) {
            _uiState.value = _uiState.value.copy(error = "Your cart is empty.")
            return
        }
        val activeUser = _uiState.value.user ?: sessionManager.getUser()

        isCheckoutInFlight = true
        viewModelScope.launch {
            try {
                _uiState.value = _uiState.value.copy(
                    isActionLoading = true,
                    error = null,
                    paymentStatusMessage = null
                )
                when (val res = paymentRepository.createCartPaymentOrder()) {
                    is Resource.Success -> {
                        val init = res.data
                        activeRazorpayAttempt = ActiveRazorpayAttempt(
                            orderId = init.orderId,
                            orderIds = init.orderIds,
                            razorpayOrderId = init.razorpayOrderId,
                            clearCart = true,
                            cartSnapshot = itemsSnapshot
                        )
                        val launchResult = RazorpayCheckoutBridge.openCheckout(
                            activity = activity,
                            options = RazorpayLaunchOptions(
                                keyId = init.keyId,
                                razorpayOrderId = init.razorpayOrderId,
                                amountInPaise = init.amountInPaise,
                                currency = init.currency,
                                description = "Tradigoo Cart (${itemsSnapshot.size} item${if (itemsSnapshot.size == 1) "" else "s"})",
                                customerName = activeUser?.name,
                                customerEmail = activeUser?.email,
                                customerContact = activeUser?.phone
                            )
                        )
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                        if (launchResult.isFailure) {
                            activeRazorpayAttempt = null
                            _uiState.value = _uiState.value.copy(
                                error = launchResult.exceptionOrNull()?.localizedMessage
                                    ?: "Could not launch Razorpay Checkout."
                            )
                        }
                    }
                    is Resource.Error -> {
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            paymentStatusMessage = res.message,
                            error = res.message
                        )
                    }
                    else -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                    }
                }
            } finally {
                isCheckoutInFlight = false
            }
        }
    }

    fun handleRazorpayEvent(
        event: RazorpaySdkEvent,
        onVerified: (List<Order>) -> Unit
    ) {
        when (event) {
            is RazorpaySdkEvent.Success -> {
                val attempt = activeRazorpayAttempt
                val orderId = attempt?.orderId ?: ""
                val orderIds = attempt?.orderIds ?: emptyList()
                val clearCart = attempt?.clearCart ?: false
                verifyAndFinalizePayment(
                    orderId = orderId,
                    orderIds = orderIds,
                    razorpayOrderId = event.razorpayOrderId,
                    razorpayPaymentId = event.razorpayPaymentId,
                    razorpaySignature = event.razorpaySignature,
                    clearCart = clearCart,
                    onVerified = onVerified
                )
            }
            is RazorpaySdkEvent.Cancelled -> {
                activeRazorpayAttempt = null
                _uiState.value = _uiState.value.copy(
                    isActionLoading = false,
                    isPaymentVerifying = false,
                    paymentStatusMessage = event.message,
                    error = event.message
                )
                loadData()
            }
            is RazorpaySdkEvent.Failed -> {
                activeRazorpayAttempt = null
                _uiState.value = _uiState.value.copy(
                    isActionLoading = false,
                    isPaymentVerifying = false,
                    paymentStatusMessage = event.description,
                    error = event.description
                )
                loadData()
            }
        }
    }

    fun retryPendingPaymentVerification(onVerified: (List<Order>) -> Unit) {
        val pending = _uiState.value.pendingPaymentVerification ?: return
        verifyAndFinalizePayment(
            orderId = pending.orderId,
            orderIds = pending.orderIds,
            razorpayOrderId = pending.razorpayOrderId,
            razorpayPaymentId = pending.razorpayPaymentId,
            razorpaySignature = pending.razorpaySignature,
            clearCart = pending.clearCart,
            onVerified = onVerified
        )
    }

    private fun verifyAndFinalizePayment(
        orderId: String,
        orderIds: List<String>,
        razorpayOrderId: String,
        razorpayPaymentId: String,
        razorpaySignature: String,
        clearCart: Boolean,
        onVerified: (List<Order>) -> Unit
    ) {
        if (isVerifyInFlight) return
        isVerifyInFlight = true
        val attemptSnapshot = activeRazorpayAttempt

        viewModelScope.launch {
            try {
                _uiState.value = _uiState.value.copy(
                    isPaymentVerifying = true,
                    isActionLoading = true,
                    error = null,
                    paymentStatusMessage = "Verifying payment with Tradigoo server..."
                )

                when (val verifyRes = paymentRepository.verifyPayment(
                    orderId = orderId,
                    orderIds = orderIds,
                    razorpayOrderId = razorpayOrderId,
                    razorpayPaymentId = razorpayPaymentId,
                    razorpaySignature = razorpaySignature,
                    clearCart = clearCart
                )) {
                    is Resource.Success -> {
                        val verified = verifyRes.data
                        val activeUser = _uiState.value.user ?: sessionManager.getUser()
                        val freshOrders = if (activeUser != null) {
                            when (val ordRes = orderRepository.getOrders(activeUser.id, UserRole.RETAILER)) {
                                is Resource.Success -> ordRes.data
                                else -> emptyList()
                            }
                        } else emptyList()

                        val verifiedIdSet = verified.orderIds.toSet()
                        val matchedOrders = freshOrders.filter { it.id in verifiedIdSet }
                        val confirmedList = if (matchedOrders.isNotEmpty()) {
                            matchedOrders
                        } else {
                            // Strictly derived from verified backend orderIds + snapshot (status confirmed by verify API)
                            val directProd = attemptSnapshot?.directProduct
                            if (directProd != null && verified.orderIds.size == 1) {
                                val qty = attemptSnapshot.directQuantity.coerceAtLeast(directProd.minOrderQuantity)
                                val pricing = TaxCalculator.calculateItemPricing(directProd.basePrice, qty, directProd.category)
                                listOf(
                                    Order(
                                        id = verified.orderIds.first(),
                                        buyerId = activeUser?.id.orEmpty(),
                                        sellerId = directProd.sellerId.orEmpty(),
                                        productId = directProd.id,
                                        productName = directProd.name,
                                        quantity = qty,
                                        unitPrice = directProd.basePrice,
                                        totalAmount = pricing.totalAmount,
                                        status = verified.status,
                                        createdAt = java.time.Instant.now().toString(),
                                        sellerBusinessName = directProd.sellerBusinessName ?: directProd.sellerName ?: "Supplier",
                                        sellerLocation = directProd.sellerLocation,
                                        sellerGstVerified = directProd.sellerGstVerified,
                                        unit = directProd.unit,
                                        category = directProd.category,
                                        imageUrl = directProd.imageUrl
                                    )
                                )
                            } else {
                                val cartSnap = attemptSnapshot?.cartSnapshot.orEmpty()
                                verified.orderIds.mapIndexed { idx, oid ->
                                    val item = cartSnap.getOrNull(idx)
                                    val pricing = item?.let {
                                        TaxCalculator.calculateItemPricing(it.basePrice, it.quantity, it.category)
                                    }
                                    Order(
                                        id = oid,
                                        buyerId = activeUser?.id.orEmpty(),
                                        sellerId = item?.sellerId.orEmpty(),
                                        productId = item?.productId.orEmpty(),
                                        productName = item?.productName ?: "Wholesale Order",
                                        quantity = item?.quantity ?: 1,
                                        unitPrice = item?.basePrice ?: 0.0,
                                        totalAmount = pricing?.totalAmount ?: item?.totalPrice ?: 0.0,
                                        status = verified.status,
                                        createdAt = java.time.Instant.now().toString(),
                                        sellerBusinessName = item?.sellerBusinessName ?: "Supplier",
                                        unit = item?.unit ?: "unit",
                                        category = item?.category,
                                        imageUrl = item?.imageUrl
                                    )
                                }
                            }
                        }

                        activeRazorpayAttempt = null
                        _uiState.value = _uiState.value.copy(
                            isPaymentVerifying = false,
                            isActionLoading = false,
                            pendingPaymentVerification = null,
                            paymentStatusMessage = null,
                            orderPlacedSuccess = true,
                            orders = if (freshOrders.isNotEmpty()) freshOrders else (confirmedList + _uiState.value.orders).distinctBy { it.id },
                            actionMessage = verified.message
                        )
                        if (clearCart) {
                            cartRepository.refreshCart()
                        }
                        loadData()
                        onVerified(confirmedList)
                    }
                    is Resource.Error -> {
                        // Preserve verification payload so user can safely retry without paying again!
                        _uiState.value = _uiState.value.copy(
                            isPaymentVerifying = false,
                            isActionLoading = false,
                            pendingPaymentVerification = PendingPaymentVerification(
                                orderId = orderId,
                                orderIds = orderIds,
                                razorpayOrderId = razorpayOrderId,
                                razorpayPaymentId = razorpayPaymentId,
                                razorpaySignature = razorpaySignature,
                                clearCart = clearCart,
                                errorMessage = verifyRes.message
                            ),
                            paymentStatusMessage = verifyRes.message,
                            error = verifyRes.message
                        )
                    }
                    else -> {
                        _uiState.value = _uiState.value.copy(
                            isPaymentVerifying = false,
                            isActionLoading = false
                        )
                    }
                }
            } finally {
                isVerifyInFlight = false
            }
        }
    }

    fun clearPaymentStatusMessage() {
        _uiState.value = _uiState.value.copy(paymentStatusMessage = null)
    }

    fun verifyOrderOtp(orderId: String, otpCode: String) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isActionLoading = true, error = null)
            when (val res = orderRepository.verifyDeliveryOtp(orderId, otpCode)) {
                is Resource.Success -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false, actionMessage = res.data)
                    loadData()
                }
                is Resource.Error -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false, error = res.message)
                }
                else -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false)
                }
            }
        }
    }

    fun confirmOrderQuality(orderId: String) {
        if (!inFlightQualityOrderIds.add(orderId)) return
        viewModelScope.launch {
            try {
                _uiState.value = _uiState.value.copy(isActionLoading = true, error = null)
                when (val res = orderRepository.confirmOrderQuality(orderId)) {
                    is Resource.Success -> {
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            actionMessage = res.data
                        )
                        loadData()
                    }
                    is Resource.Error -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false, error = res.message)
                    }
                    else -> {
                        _uiState.value = _uiState.value.copy(isActionLoading = false)
                    }
                }
            } finally {
                inFlightQualityOrderIds.remove(orderId)
            }
        }
    }

    fun raiseDispute(orderId: String, reason: String, evidenceUri: Uri? = null) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isActionLoading = true, error = null)
            val evidenceUrls = mutableListOf<String>()
            if (evidenceUri != null) {
                when (val uploadRes = orderRepository.uploadDisputeEvidence(orderId, evidenceUri)) {
                    is Resource.Success -> evidenceUrls.add(uploadRes.data)
                    is Resource.Error -> {
                        _uiState.value = _uiState.value.copy(
                            isActionLoading = false,
                            error = "Evidence upload failed: ${uploadRes.message}"
                        )
                        return@launch
                    }
                    else -> {}
                }
            }

            when (val res = orderRepository.raiseDispute(orderId, reason, evidenceUrls)) {
                is Resource.Success -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false, actionMessage = res.data)
                    loadData()
                }
                is Resource.Error -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false, error = res.message)
                }
                else -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false)
                }
            }
        }
    }

    fun updateProfile(
        name: String,
        phone: String?,
        businessName: String,
        location: String,
        gstNumber: String?,
        businessAddress: String?,
        pinCode: String?,
        onSaved: () -> Unit = {}
    ) {
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(isActionLoading = true, error = null)
            when (val res = authRepository.updateProfile(
                name = name,
                phone = phone,
                businessName = businessName,
                location = location,
                gstNumber = gstNumber,
                businessAddress = businessAddress,
                pinCode = pinCode
            )) {
                is Resource.Success -> {
                    _uiState.value = _uiState.value.copy(
                        isActionLoading = false,
                        user = res.data,
                        actionMessage = "Business profile updated successfully."
                    )
                    onSaved()
                }
                is Resource.Error -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false, error = res.message)
                }
                else -> {
                    _uiState.value = _uiState.value.copy(isActionLoading = false)
                }
            }
        }
    }

    fun loadWholesalerTrustScore(sellerId: String) {
        if (sellerId.isBlank()) return
        if (_uiState.value.viewedWholesalerTrustScore?.userId == sellerId) return
        viewModelScope.launch {
            _uiState.value = _uiState.value.copy(
                isWholesalerTrustLoading = true,
                viewedWholesalerTrustScore = null
            )
            fetchWholesalerTrustOnly(sellerId)
        }
    }

    fun clearFeedback() {
        _uiState.value = _uiState.value.copy(error = null, actionMessage = null)
    }

    fun logout() {
        viewModelScope.launch {
            notificationRepository.deregisterDeviceToken()
        }
        authRepository.logout()
    }
}
