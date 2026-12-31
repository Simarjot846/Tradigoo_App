package com.tradigoo.app.data.repository

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import com.tradigoo.app.data.api.ApiCreateProductRequest
import com.tradigoo.app.data.api.ApiProduct
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.data.api.ApiUpdateProductRequest
import com.tradigoo.app.data.api.ApiWholesalerSummary
import com.tradigoo.app.data.api.RetrofitClient
import com.tradigoo.app.data.local.SessionManager
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.Resource
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody

data class WholesalerProfileResult(
    val wholesaler: ApiWholesalerSummary?,
    val trustScore: ApiTrustScoreResponse?,
    val products: List<Product>
)

class ProductRepository(private val context: Context) {

    private val api = RetrofitClient.getApiService(context)
    private val sessionManager = SessionManager.getInstance(context)

    suspend fun getProducts(
        category: String? = null,
        search: String? = null,
        sort: String? = null,
        verifiedOnly: Boolean? = null,
        sellerId: String? = null,
        includeInactive: Boolean? = null
    ): Resource<List<Product>> = withContext(Dispatchers.IO) {
        try {
            val response = api.getProducts(
                category = if (category == null || category == "All") null else category,
                search = search?.trim()?.takeIf { it.isNotBlank() },
                sort = sort,
                verifiedOnly = if (verifiedOnly == true) true else null,
                sellerId = sellerId?.takeIf { it.isNotBlank() },
                includeInactive = if (includeInactive == true) true else null,
                limit = 80
            )
            if (response.isSuccessful && response.body() != null) {
                Resource.Success(response.body()!!.map(::mapApiProduct))
            } else {
                Resource.Error(
                    RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Failed to load marketplace products."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error loading products.", e)
        }
    }

    suspend fun getProductById(id: String): Resource<Product> = withContext(Dispatchers.IO) {
        try {
            val response = api.getProductById(id)
            if (response.isSuccessful && response.body() != null) {
                var mapped = mapApiProduct(response.body()!!)
                // If detail endpoint returned seller_id without nested seller object,
                // try enriching strictly from the real public wholesaler profile endpoint.
                val sid = mapped.sellerId
                if (!sid.isNullOrBlank() && mapped.sellerBusinessName.isNullOrBlank() && mapped.sellerName.isNullOrBlank()) {
                    try {
                        val wRes = api.getWholesalerById(sid)
                        val w = wRes.body()?.wholesaler
                        if (wRes.isSuccessful && w != null) {
                            mapped = mapped.copy(
                                sellerName = w.name,
                                sellerBusinessName = w.businessName ?: w.name,
                                sellerBusinessType = w.businessType,
                                sellerLocation = w.location,
                                sellerImageUrl = RetrofitClient.resolveUrl(w.profileImageUrl),
                                sellerDescription = w.businessDescription,
                                sellerYearsInBusiness = w.yearsInBusiness,
                                sellerSuccessfulOrders = w.successfulOrders,
                                sellerCreatedAt = w.createdAt,
                                sellerGstVerified = w.gstVerified == true
                            )
                        }
                    } catch (_: Exception) {
                        // Non-blocking enrichment
                    }
                }
                Resource.Success(mapped)
            } else {
                Resource.Error(
                    RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Product not found."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Failed to load product details.", e)
        }
    }

    suspend fun getWholesalerProfile(sellerId: String): Resource<WholesalerProfileResult> = withContext(Dispatchers.IO) {
        val cleanId = sellerId.trim()
        if (cleanId.isBlank()) {
            return@withContext Resource.Error("Invalid wholesaler ID.")
        }
        try {
            val response = api.getWholesalerById(cleanId)
            val body = response.body()
            if (response.isSuccessful && body != null) {
                Resource.Success(
                    WholesalerProfileResult(
                        wholesaler = body.wholesaler?.copy(
                            profileImageUrl = RetrofitClient.resolveUrl(body.wholesaler.profileImageUrl)
                        ),
                        trustScore = body.trustScore,
                        products = body.products.map(::mapApiProduct)
                    )
                )
            } else {
                Resource.Error(
                    RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Wholesaler profile is not available yet."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Unable to load wholesaler profile.", e)
        }
    }

    suspend fun uploadProductImage(uri: Uri): Resource<String> = withContext(Dispatchers.IO) {
        try {
            val mimeType = context.contentResolver.getType(uri) ?: "image/jpeg"
            val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                ?: return@withContext Resource.Error("Could not read selected image file.")

            if (bytes.size > 5 * 1024 * 1024) {
                return@withContext Resource.Error("Image is too large. Maximum allowed size is 5 MB.")
            }

            var fileName = "product_${System.currentTimeMillis()}.jpg"
            context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
                val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (nameIndex >= 0 && cursor.moveToFirst()) {
                    fileName = cursor.getString(nameIndex) ?: fileName
                }
            }

            val reqBody = bytes.toRequestBody(mimeType.toMediaTypeOrNull())
            val part = MultipartBody.Part.createFormData("file", fileName, reqBody)
            val response = api.uploadProductImage(part)
            val body = response.body()
            if (response.isSuccessful && body?.url != null) {
                Resource.Success(body.url)
            } else {
                Resource.Error(
                    body?.error ?: RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Failed to upload product image."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Error uploading product image.", e)
        }
    }

    suspend fun addProduct(
        name: String,
        category: String,
        basePrice: Double,
        unit: String,
        minOrderQuantity: Int,
        description: String,
        imageUrl: String? = null,
        batchNumber: String? = null
    ): Resource<Product> = withContext(Dispatchers.IO) {
        try {
            val currentUser = sessionManager.getUser()
            val request = ApiCreateProductRequest(
                name = name.trim(),
                category = category.trim(),
                basePrice = basePrice,
                unit = unit.trim().ifBlank { "kg" },
                minOrderQuantity = minOrderQuantity.coerceAtLeast(1),
                description = description.trim(),
                imageUrl = imageUrl?.takeIf { it.isNotBlank() },
                batchNumber = batchNumber?.trim()?.takeIf { it.isNotBlank() },
                sellerId = currentUser?.id
            )
            val response = api.createProduct(request)
            if (response.isSuccessful && response.body() != null) {
                Resource.Success(mapApiProduct(response.body()!!))
            } else {
                Resource.Error(
                    RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Failed to publish product."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error creating product.", e)
        }
    }

    suspend fun updateProduct(
        id: String,
        name: String? = null,
        category: String? = null,
        basePrice: Double? = null,
        unit: String? = null,
        minOrderQuantity: Int? = null,
        description: String? = null,
        isActive: Boolean? = null
    ): Resource<Product> = withContext(Dispatchers.IO) {
        try {
            val request = ApiUpdateProductRequest(
                name = name?.trim(),
                category = category?.trim(),
                basePrice = basePrice,
                unit = unit?.trim(),
                minOrderQuantity = minOrderQuantity,
                description = description?.trim(),
                isActive = isActive
            )
            val response = api.updateProduct(id, request)
            if (response.isSuccessful && response.body() != null) {
                Resource.Success(mapApiProduct(response.body()!!))
            } else {
                Resource.Error(
                    RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Failed to update product."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Error updating product.", e)
        }
    }

    suspend fun deleteProduct(id: String): Resource<Boolean> = withContext(Dispatchers.IO) {
        try {
            val response = api.deleteProduct(id)
            if (response.isSuccessful) {
                Resource.Success(true)
            } else {
                Resource.Error(
                    RetrofitClient.extractApiError(
                        response.code(),
                        response.errorBody()?.string(),
                        "Failed to delete product."
                    )
                )
            }
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Error deleting product.", e)
        }
    }

    private fun mapApiProduct(item: ApiProduct): Product {
        return Product(
            id = item.id,
            name = item.name,
            category = item.category,
            basePrice = item.basePrice,
            unit = item.unit ?: "kg",
            minOrderQuantity = (item.minOrderQuantity ?: 1).coerceAtLeast(1),
            imageUrl = RetrofitClient.resolveUrl(item.imageUrl),
            description = item.description ?: "",
            demandLevel = item.demandLevel ?: "Standard",
            demandScore = item.demandScore ?: 75,
            expectedMargin = item.expectedMargin ?: 12.0,
            supplierCount = item.supplierCount ?: 1,
            isActive = item.isActive ?: true,
            batchNumber = item.batchNumber,
            expiryDate = item.expiryDate,
            sellerId = item.seller?.id ?: item.sellerId,
            sellerName = item.seller?.name,
            sellerBusinessName = item.seller?.businessName ?: item.seller?.name,
            sellerBusinessType = item.seller?.businessType,
            sellerLocation = item.seller?.location,
            sellerImageUrl = RetrofitClient.resolveUrl(item.seller?.profileImageUrl),
            sellerDescription = item.seller?.businessDescription,
            sellerYearsInBusiness = item.seller?.yearsInBusiness,
            sellerSuccessfulOrders = item.seller?.successfulOrders,
            sellerCreatedAt = item.seller?.createdAt,
            sellerTrustScore = item.seller?.trustScore,
            sellerGstVerified = item.seller?.gstVerified == true
        )
    }
}
