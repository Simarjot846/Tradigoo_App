package com.tradigoo.app.data.payment

import android.app.Activity
import android.util.Log
import com.razorpay.Checkout
import com.razorpay.PaymentData
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import org.json.JSONObject

sealed class RazorpaySdkEvent {
    data class Success(
        val razorpayOrderId: String,
        val razorpayPaymentId: String,
        val razorpaySignature: String
    ) : RazorpaySdkEvent()

    data class Cancelled(
        val message: String
    ) : RazorpaySdkEvent()

    data class Failed(
        val code: Int,
        val description: String
    ) : RazorpaySdkEvent()
}

data class RazorpayLaunchOptions(
    val keyId: String,
    val razorpayOrderId: String,
    val amountInPaise: Long,
    val currency: String = "INR",
    val description: String,
    val customerName: String?,
    val customerEmail: String?,
    val customerContact: String?
)

/**
 * Process-safe bridge between MainActivity (PaymentResultWithDataListener) and
 * Compose/ViewModel screens. Keeps Activity references out of ViewModels and stores
 * zero API secrets.
 */
object RazorpayCheckoutBridge {

    private const val TAG = "TradigooRazorpay"

    private val _events = MutableSharedFlow<RazorpaySdkEvent>(extraBufferCapacity = 4)
    val events: SharedFlow<RazorpaySdkEvent> = _events.asSharedFlow()

    @Volatile
    private var activeOrderId: String? = null

    fun openCheckout(activity: Activity, options: RazorpayLaunchOptions): Result<Unit> {
        return try {
            Checkout.preload(activity.applicationContext)
            val checkout = Checkout()
            checkout.setKeyID(options.keyId)
            activeOrderId = options.razorpayOrderId

            val payload = JSONObject().apply {
                put("name", "Tradigoo")
                put("description", options.description.take(120))
                put("order_id", options.razorpayOrderId)
                put("currency", options.currency)
                put("amount", options.amountInPaise)
                put("theme", JSONObject().put("color", "#0F1D32"))
                put("retry", JSONObject().put("enabled", true).put("max_count", 2))

                val prefill = JSONObject()
                if (!options.customerName.isNullOrBlank()) prefill.put("name", options.customerName)
                if (!options.customerEmail.isNullOrBlank()) prefill.put("email", options.customerEmail)
                if (!options.customerContact.isNullOrBlank()) prefill.put("contact", options.customerContact)
                if (prefill.length() > 0) put("prefill", prefill)
            }

            checkout.open(activity, payload)
            Result.success(Unit)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to open Razorpay Checkout", e)
            activeOrderId = null
            Result.failure(e)
        }
    }

    fun onPaymentSuccess(razorpayPaymentId: String?, paymentData: PaymentData?) {
        val paymentId = paymentData?.paymentId?.takeIf { it.isNotBlank() }
            ?: razorpayPaymentId?.takeIf { it.isNotBlank() }
            .orEmpty()
        val orderId = paymentData?.orderId?.takeIf { it.isNotBlank() }
            ?: activeOrderId.orEmpty()
        val signature = paymentData?.signature.orEmpty()

        activeOrderId = null

        if (orderId.isBlank() || paymentId.isBlank() || signature.isBlank()) {
            _events.tryEmit(
                RazorpaySdkEvent.Failed(
                    code = -1,
                    description = "Incomplete payment response received from Razorpay. Your order remains payment pending."
                )
            )
            return
        }

        _events.tryEmit(
            RazorpaySdkEvent.Success(
                razorpayOrderId = orderId,
                razorpayPaymentId = paymentId,
                razorpaySignature = signature
            )
        )
    }

    fun onPaymentError(code: Int, description: String?) {
        activeOrderId = null
        val cleaned = extractReadableError(description)
        if (code == Checkout.PAYMENT_CANCELED) {
            _events.tryEmit(
                RazorpaySdkEvent.Cancelled(
                    message = "Payment cancelled. Your order remains payment pending and was not marked as paid."
                )
            )
        } else {
            _events.tryEmit(
                RazorpaySdkEvent.Failed(
                    code = code,
                    description = cleaned
                )
            )
        }
    }

    internal fun extractReadableError(raw: String?): String {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isBlank()) {
            return "Payment failed or was interrupted. Your order remains payment pending."
        }
        return if (trimmed.startsWith("{")) {
            try {
                val errObj = JSONObject(trimmed).optJSONObject("error")
                val desc = errObj?.optString("description").orEmpty().trim()
                if (desc.isNotBlank()) desc
                else "Payment failed. Your order remains payment pending."
            } catch (_: Exception) {
                "Payment failed. Your order remains payment pending."
            }
        } else {
            trimmed.take(200)
        }
    }
}
