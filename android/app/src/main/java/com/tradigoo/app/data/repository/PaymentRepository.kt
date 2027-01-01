package com.tradigoo.app.data.repository

import android.content.Context
import com.google.gson.Gson
import com.tradigoo.app.data.api.PaymentCreateOrderRequest
import com.tradigoo.app.data.api.PaymentCreateOrderResponse
import com.tradigoo.app.data.api.PaymentVerifyRequest
import com.tradigoo.app.data.api.PaymentVerifyResponse
import com.tradigoo.app.data.api.RetrofitClient
import com.tradigoo.app.domain.model.Resource
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.SocketTimeoutException
import java.net.UnknownHostException

data class PaymentOrderInitData(
    val mode: String,
    val orderId: String,
    val orderIds: List<String>,
    val razorpayOrderId: String,
    val keyId: String,
    val amountInPaise: Long,
    val amountInRupees: Double,
    val currency: String,
    val reused: Boolean
)

data class PaymentVerificationResult(
    val orderId: String,
    val orderIds: List<String>,
    val paymentId: String,
    val status: String,
    val alreadyVerified: Boolean,
    val message: String
)

class PaymentRepository(private val context: Context) {

    private val api = RetrofitClient.getApiService(context)
    private val gson = Gson()

    suspend fun createDirectPaymentOrder(
        productId: String,
        quantity: Int,
        sellerId: String? = null
    ): Resource<PaymentOrderInitData> = withContext(Dispatchers.IO) {
        callCreateOrder(
            PaymentCreateOrderRequest(
                mode = "direct",
                productId = productId,
                quantity = quantity,
                sellerId = sellerId
            )
        )
    }

    suspend fun createCartPaymentOrder(): Resource<PaymentOrderInitData> = withContext(Dispatchers.IO) {
        callCreateOrder(PaymentCreateOrderRequest(mode = "cart"))
    }

    private suspend fun callCreateOrder(
        request: PaymentCreateOrderRequest
    ): Resource<PaymentOrderInitData> {
        return try {
            val response = api.createPaymentOrder(request)
            val body = response.body()
            if (response.isSuccessful && body?.success == true &&
                !body.razorpayOrderId.isNullOrBlank() &&
                !body.keyId.isNullOrBlank() &&
                !body.orderId.isNullOrBlank()
            ) {
                val ids = body.orderIds?.takeIf { it.isNotEmpty() } ?: listOf(body.orderId)
                val amountRupees = body.amount ?: 0.0
                val amountPaise = body.amountInPaise?.takeIf { it > 0 }
                    ?: Math.round(amountRupees * 100.0)
                Resource.Success(
                    PaymentOrderInitData(
                        mode = body.mode ?: request.mode,
                        orderId = body.orderId,
                        orderIds = ids,
                        razorpayOrderId = body.razorpayOrderId,
                        keyId = body.keyId,
                        amountInPaise = amountPaise,
                        amountInRupees = amountRupees,
                        currency = body.currency ?: "INR",
                        reused = body.reused == true
                    )
                )
            } else {
                val rawErr = response.errorBody()?.string()
                val errMsg = extractPaymentError(
                    statusCode = response.code(),
                    body = body,
                    rawBody = rawErr,
                    fallback = "Could not start online payment right now."
                )
                Resource.Error(errMsg)
            }
        } catch (_: UnknownHostException) {
            Resource.Error("No internet connection. Please check your network and try again.")
        } catch (_: SocketTimeoutException) {
            Resource.Error("Payment server timed out. Please retry in a moment.")
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Network error starting payment.", e)
        }
    }

    suspend fun verifyPayment(
        orderId: String,
        orderIds: List<String>,
        razorpayOrderId: String,
        razorpayPaymentId: String,
        razorpaySignature: String,
        clearCart: Boolean
    ): Resource<PaymentVerificationResult> = withContext(Dispatchers.IO) {
        return@withContext try {
            val response = api.verifyPayment(
                PaymentVerifyRequest(
                    orderId = orderId,
                    orderIds = orderIds,
                    razorpayOrderId = razorpayOrderId,
                    razorpayPaymentId = razorpayPaymentId,
                    razorpaySignature = razorpaySignature,
                    clearCart = clearCart
                )
            )
            val body = response.body()
            if (response.isSuccessful && body?.success == true) {
                val resolvedIds = body.orderIds?.takeIf { it.isNotEmpty() } ?: orderIds
                Resource.Success(
                    PaymentVerificationResult(
                        orderId = body.orderId ?: orderId,
                        orderIds = resolvedIds,
                        paymentId = body.paymentId ?: razorpayPaymentId,
                        status = body.status ?: "payment_in_escrow",
                        alreadyVerified = body.alreadyVerified == true,
                        message = body.message ?: "Payment verified and secured in escrow."
                    )
                )
            } else {
                val rawErr = response.errorBody()?.string()
                val errMsg = extractVerifyError(
                    statusCode = response.code(),
                    body = body,
                    rawBody = rawErr
                )
                Resource.Error(errMsg)
            }
        } catch (_: UnknownHostException) {
            Resource.Error("Network interrupted during verification. Your payment reference was saved — tap Retry Verification.")
        } catch (_: SocketTimeoutException) {
            Resource.Error("Verification timed out. Your payment reference was saved — tap Retry Verification.")
        } catch (e: Exception) {
            Resource.Error(e.localizedMessage ?: "Could not verify payment with server.", e)
        }
    }

    private fun extractPaymentError(
        statusCode: Int,
        body: PaymentCreateOrderResponse?,
        rawBody: String?,
        fallback: String
    ): String {
        if (!body?.error.isNullOrBlank()) return body!!.error!!
        if (!rawBody.isNullOrBlank()) {
            try {
                val map = gson.fromJson(rawBody, Map::class.java)
                val code = map?.get("code") as? String
                val error = (map?.get("error") as? String)?.trim()
                if (code == "RAZORPAY_NOT_CONFIGURED" && !error.isNullOrBlank()) {
                    return error
                }
                if (!error.isNullOrBlank()) return error
            } catch (_: Exception) {}
        }
        return if (statusCode == 503) {
            "Online payment gateway is not configured on the backend yet."
        } else {
            RetrofitClient.extractApiError(statusCode, rawBody, fallback)
        }
    }

    private fun extractVerifyError(
        statusCode: Int,
        body: PaymentVerifyResponse?,
        rawBody: String?
    ): String {
        if (!body?.error.isNullOrBlank()) return body!!.error!!
        return RetrofitClient.extractApiError(
            statusCode,
            rawBody,
            "Payment signature verification failed. Order remains payment pending."
        )
    }
}
