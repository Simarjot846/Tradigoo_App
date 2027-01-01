package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.CartItem
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.TaxCalculator
import com.tradigoo.app.domain.model.User
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

sealed class CheckoutTarget {
    data class DirectProduct(
        val product: Product,
        val initialQuantity: Int
    ) : CheckoutTarget()

    data class FromCart(
        val items: List<CartItem>
    ) : CheckoutTarget()
}

private enum class CheckoutPaymentMethod {
    RAZORPAY_ONLINE,
    PAYMENT_PENDING
}

@Composable
fun RetailerCheckoutScreen(
    target: CheckoutTarget,
    user: User?,
    isActionLoading: Boolean,
    isPaymentVerifying: Boolean = false,
    pendingVerification: PendingPaymentVerification? = null,
    paymentStatusMessage: String? = null,
    onBack: () -> Unit,
    onPayWithRazorpayDirect: (Product, Int) -> Unit,
    onPayWithRazorpayCart: () -> Unit,
    onRetryVerification: () -> Unit = {},
    onPlaceDirectOrder: (Product, Int) -> Unit,
    onPlaceCartOrders: () -> Unit
) {
    val scrollState = rememberScrollState()
    var selectedPaymentMethod by remember { mutableStateOf(CheckoutPaymentMethod.RAZORPAY_ONLINE) }

    val directProduct = (target as? CheckoutTarget.DirectProduct)?.product
    val moq = directProduct?.minOrderQuantity?.coerceAtLeast(1) ?: 1
    var directQty by remember(directProduct?.id, (target as? CheckoutTarget.DirectProduct)?.initialQuantity) {
        mutableStateOf(
            when (target) {
                is CheckoutTarget.DirectProduct -> target.initialQuantity.coerceAtLeast(moq)
                is CheckoutTarget.FromCart -> 1
            }
        )
    }

    val totals = when (target) {
        is CheckoutTarget.DirectProduct -> {
            val p = TaxCalculator.calculateItemPricing(
                target.product.basePrice,
                directQty,
                target.product.category
            )
            TaxCalculator.CartSummary(
                subtotal = p.taxableAmount,
                gstTotal = p.gstAmount,
                grandTotal = p.totalAmount
            )
        }
        is CheckoutTarget.FromCart -> TaxCalculator.calculateCartTotals(target.items)
    }

    val deliveryBusiness = user?.businessName?.takeIf { it.isNotBlank() } ?: user?.name.orEmpty()
    val deliveryAddress = user?.businessAddress?.takeIf { it.isNotBlank() }
    val deliveryCity = user?.location?.takeIf { it.isNotBlank() }
    val deliveryPin = user?.pinCode?.takeIf { it.isNotBlank() }
    val deliveryPhone = user?.phone?.takeIf { it.isNotBlank() }
    val itemCount = when (target) {
        is CheckoutTarget.DirectProduct -> 1
        is CheckoutTarget.FromCart -> target.items.size
    }

    val busy = isActionLoading || isPaymentVerifying
    val canSubmit = !busy && pendingVerification == null && when (target) {
        is CheckoutTarget.DirectProduct -> directQty >= moq && !target.product.sellerId.isNullOrBlank()
        is CheckoutTarget.FromCart -> target.items.isNotEmpty()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        TradigooTopBar(
            title = "Checkout",
            subtitle = "$itemCount item${if (itemCount == 1) "" else "s"} · Review & pay",
            canNavigateBack = true,
            onNavigateBack = onBack
        )

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(scrollState)
                .padding(TradigooSpacing.screenHorizontal),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            Spacer(modifier = Modifier.height(2.dp))

            // Recovery card if Razorpay succeeded but verification was interrupted
            if (pendingVerification != null) {
                TradigooCard(
                    cornerRadius = TradigooRadius.lg,
                    containerColor = TradigooAmberBg,
                    borderColor = TradigooAmberBorder,
                    contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.SyncProblem,
                            contentDescription = null,
                            tint = TradigooAmber,
                            modifier = Modifier.size(TradigooIconSize.md)
                        )
                        Text(
                            text = "Verification Pending",
                            style = MaterialTheme.typography.titleSmall,
                            color = TradigooAmber
                        )
                    }
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = pendingVerification.errorMessage
                            ?: "We received your Razorpay payment reference (${pendingVerification.razorpayPaymentId}), but server verification did not finish. Tap below to retry safely without paying again.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextPrimary
                    )
                    Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                    TradigooPrimaryButton(
                        text = "Retry Verification",
                        isLoading = isPaymentVerifying,
                        enabled = !isPaymentVerifying,
                        height = 40.dp,
                        onClick = onRetryVerification
                    )
                }
            }

            if (!paymentStatusMessage.isNullOrBlank() && pendingVerification == null) {
                TradigooInfoStrip(
                    icon = if (isPaymentVerifying) Icons.Outlined.Sync else Icons.Outlined.Info,
                    text = paymentStatusMessage,
                    containerColor = if (isPaymentVerifying) TradigooNavyBg else StatusErrorBg,
                    borderColor = if (isPaymentVerifying) TradigooNavyMuted else StatusErrorBorder,
                    contentColor = if (isPaymentVerifying) TradigooNavy else StatusError,
                    iconTint = if (isPaymentVerifying) TradigooNavy else StatusError
                )
            }

            // 1. Order Items Summary
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Order Summary",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                when (target) {
                    is CheckoutTarget.DirectProduct -> {
                        val prod = target.product
                        val gstRate = TaxCalculator.getGstRateForCategory(prod.category)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.Top
                        ) {
                            TradigooProductImage(
                                imageUrl = prod.imageUrl,
                                contentDescription = prod.name,
                                cornerRadius = TradigooRadius.md,
                                placeholderIconSize = 22.dp,
                                modifier = Modifier.size(64.dp)
                            )
                            Spacer(modifier = Modifier.width(TradigooSpacing.md))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = prod.name,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = TradigooTextPrimary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = prod.sellerBusinessName?.takeIf { it.isNotBlank() }
                                            ?: prod.sellerName?.takeIf { it.isNotBlank() }
                                            ?: "Supplier",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TradigooTextSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false)
                                    )
                                    if (prod.sellerGstVerified) {
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Icon(
                                            imageVector = Icons.Default.VerifiedUser,
                                            contentDescription = "GST Verified",
                                            tint = TradigooEmerald,
                                            modifier = Modifier.size(12.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = "${formatInr(prod.basePrice)}/${prod.unit} · $gstRate% GST · MOQ $moq",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextTertiary
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(TradigooSpacing.md))
                        HorizontalDivider(color = TradigooDivider)
                        Spacer(modifier = Modifier.height(TradigooSpacing.md))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = "Order Quantity",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = TradigooTextPrimary
                                )
                                Text(
                                    text = "Minimum $moq ${prod.unit}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextTertiary
                                )
                            }
                            TradigooQuantitySelector(
                                quantity = directQty,
                                min = moq,
                                compact = true,
                                enabled = !busy,
                                onQuantityChange = { directQty = it.coerceAtLeast(moq) }
                            )
                        }
                    }

                    is CheckoutTarget.FromCart -> {
                        target.items.forEachIndexed { index, item ->
                            if (index > 0) {
                                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                                HorizontalDivider(color = TradigooDivider)
                                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                            }
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                TradigooProductImage(
                                    imageUrl = item.imageUrl,
                                    contentDescription = item.productName,
                                    cornerRadius = TradigooRadius.md,
                                    placeholderIconSize = 20.dp,
                                    modifier = Modifier.size(52.dp)
                                )
                                Spacer(modifier = Modifier.width(TradigooSpacing.md))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = item.productName,
                                        style = MaterialTheme.typography.titleSmall,
                                        color = TradigooTextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = buildString {
                                            if (!item.sellerBusinessName.isNullOrBlank()) {
                                                append(item.sellerBusinessName)
                                                append(" · ")
                                            }
                                            append("${item.quantity} ${item.unit} × ${formatInr(item.basePrice)}")
                                        },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TradigooTextSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                                Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                                Text(
                                    text = formatInr(item.totalPrice),
                                    style = TradigooTextStyles.priceCompact,
                                    color = TradigooNavy
                                )
                            }
                        }
                    }
                }
            }

            // 2. Delivery Details (from authenticated retailer profile — zero fake data)
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.LocalShipping,
                        contentDescription = null,
                        tint = TradigooNavy,
                        modifier = Modifier.size(TradigooIconSize.md)
                    )
                    Text(
                        text = "Delivery Details",
                        style = MaterialTheme.typography.titleMedium,
                        color = TradigooTextPrimary
                    )
                }
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                if (deliveryBusiness.isNotBlank()) {
                    Text(
                        text = deliveryBusiness,
                        style = MaterialTheme.typography.titleSmall,
                        color = TradigooTextPrimary
                    )
                }
                val addressLine = listOfNotNull(deliveryAddress, deliveryCity, deliveryPin)
                    .joinToString(", ")
                if (addressLine.isNotBlank()) {
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = addressLine,
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextSecondary
                    )
                } else {
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "No saved business address yet. You can add it anytime under Profile.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextTertiary
                    )
                }
                if (deliveryPhone != null) {
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "Phone: $deliveryPhone",
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextSecondary
                    )
                }
            }

            // 3. Payment Method Selection (Razorpay Escrow + Honest Payment Pending)
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Payment Option",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                val isRazorpay = selectedPaymentMethod == CheckoutPaymentMethod.RAZORPAY_ONLINE
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(TradigooRadius.md))
                        .background(if (isRazorpay) TradigooNavyBg else TradigooSurfaceSubtle)
                        .border(
                            TradigooBorder.hairline,
                            if (isRazorpay) TradigooNavy else TradigooCardBorder,
                            RoundedCornerShape(TradigooRadius.md)
                        )
                        .clickable(enabled = !busy) {
                            selectedPaymentMethod = CheckoutPaymentMethod.RAZORPAY_ONLINE
                        }
                        .padding(TradigooSpacing.md),
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    RadioButton(
                        selected = isRazorpay,
                        onClick = { if (!busy) selectedPaymentMethod = CheckoutPaymentMethod.RAZORPAY_ONLINE },
                        colors = RadioButtonDefaults.colors(selectedColor = TradigooNavy),
                        modifier = Modifier.size(20.dp)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Pay Online via Razorpay",
                            style = MaterialTheme.typography.titleSmall,
                            color = TradigooTextPrimary
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "UPI, Debit/Credit Cards & Netbanking. Authorized funds stay held in escrow until OTP delivery verification and 24-hour inspection.",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary
                        )
                    }
                }

                Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                val isPending = selectedPaymentMethod == CheckoutPaymentMethod.PAYMENT_PENDING
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(TradigooRadius.md))
                        .background(if (isPending) TradigooAmberBg else TradigooSurfaceSubtle)
                        .border(
                            TradigooBorder.hairline,
                            if (isPending) TradigooAmberBorder else TradigooCardBorder,
                            RoundedCornerShape(TradigooRadius.md)
                        )
                        .clickable(enabled = !busy) {
                            selectedPaymentMethod = CheckoutPaymentMethod.PAYMENT_PENDING
                        }
                        .padding(TradigooSpacing.md),
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    RadioButton(
                        selected = isPending,
                        onClick = { if (!busy) selectedPaymentMethod = CheckoutPaymentMethod.PAYMENT_PENDING },
                        colors = RadioButtonDefaults.colors(selectedColor = TradigooNavy),
                        modifier = Modifier.size(20.dp)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Place Order — Payment Pending",
                            style = MaterialTheme.typography.titleSmall,
                            color = TradigooTextPrimary
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = "Saves the order in My Orders as payment_pending without charging you yet. Orders are never marked as paid until verified.",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (isPending) TradigooAmber else TradigooTextSecondary
                        )
                    }
                }
            }

            // 4. Price & GST Breakdown
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Bill Summary",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                CheckoutPriceRow("Subtotal", formatInr(totals.subtotal))
                Spacer(modifier = Modifier.height(6.dp))
                CheckoutPriceRow("GST (Category Slabs)", formatInr(totals.gstTotal))
                Spacer(modifier = Modifier.height(6.dp))
                CheckoutPriceRow(
                    label = "Buyer Platform Fee",
                    value = "FREE (₹0)",
                    valueColor = TradigooEmeraldDark
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                HorizontalDivider(color = TradigooDivider)
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Total Payable",
                        style = MaterialTheme.typography.titleMedium,
                        color = TradigooTextPrimary
                    )
                    Text(
                        text = formatInr(totals.grandTotal),
                        style = TradigooTextStyles.priceMedium,
                        color = TradigooNavy
                    )
                }
            }

            if (target is CheckoutTarget.DirectProduct && target.product.sellerId.isNullOrBlank()) {
                TradigooInfoStrip(
                    icon = Icons.Outlined.ErrorOutline,
                    text = "Supplier details are still loading or missing for this product. Go back and refresh before placing the order.",
                    containerColor = StatusErrorBg,
                    borderColor = StatusErrorBorder,
                    contentColor = StatusError,
                    iconTint = StatusError
                )
            }

            TradigooInfoStrip(
                icon = Icons.Outlined.Shield,
                text = "Final payable amount is calculated and verified server-side. Funds are captured only after delivery OTP verification and quality confirmation.",
                containerColor = TradigooNavyBg,
                borderColor = TradigooNavyMuted,
                contentColor = TradigooNavy,
                iconTint = TradigooNavy
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))
        }

        // Sticky Place Order / Pay Bar
        Surface(
            color = TradigooSurface,
            shadowElevation = TradigooElevation.bar,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column {
                HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .navigationBarsPadding()
                        .padding(horizontal = TradigooSpacing.screenHorizontal, vertical = TradigooSpacing.md),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
                ) {
                    Column {
                        Text(
                            text = formatInr(totals.grandTotal),
                            style = TradigooTextStyles.priceMedium,
                            color = TradigooNavy
                        )
                        Text(
                            text = "incl. GST",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                            color = TradigooTextTertiary
                        )
                    }

                    val ctaLabel = when (selectedPaymentMethod) {
                        CheckoutPaymentMethod.RAZORPAY_ONLINE -> "Pay via Razorpay"
                        CheckoutPaymentMethod.PAYMENT_PENDING -> "Place Order"
                    }

                    TradigooPrimaryButton(
                        text = ctaLabel,
                        isLoading = busy,
                        enabled = canSubmit,
                        height = 46.dp,
                        onClick = {
                            when (selectedPaymentMethod) {
                                CheckoutPaymentMethod.RAZORPAY_ONLINE -> {
                                    when (target) {
                                        is CheckoutTarget.DirectProduct -> onPayWithRazorpayDirect(target.product, directQty)
                                        is CheckoutTarget.FromCart -> onPayWithRazorpayCart()
                                    }
                                }
                                CheckoutPaymentMethod.PAYMENT_PENDING -> {
                                    when (target) {
                                        is CheckoutTarget.DirectProduct -> onPlaceDirectOrder(target.product, directQty)
                                        is CheckoutTarget.FromCart -> onPlaceCartOrders()
                                    }
                                }
                            }
                        },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

@Composable
private fun CheckoutPriceRow(
    label: String,
    value: String,
    valueColor: androidx.compose.ui.graphics.Color = TradigooTextPrimary
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = TradigooTextSecondary
        )
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium,
            color = valueColor
        )
    }
}
