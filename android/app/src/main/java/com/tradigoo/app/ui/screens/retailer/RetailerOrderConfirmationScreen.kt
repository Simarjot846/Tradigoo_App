package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerOrderConfirmationScreen(
    orders: List<Order>,
    onViewOrderDetail: (Order) -> Unit,
    onGoToMyOrders: () -> Unit,
    onContinueShopping: () -> Unit
) {
    val scrollState = rememberScrollState()
    val primaryOrder = orders.firstOrNull()
    val totalValue = orders.sumOf { it.totalAmount }
    val isPaymentPending = orders.any { it.normalizedStatus() == "payment_pending" }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(scrollState)
                .padding(horizontal = TradigooSpacing.xl, vertical = TradigooSpacing.xxl),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(if (isPaymentPending) TradigooAmberBg else TradigooEmeraldBg),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (isPaymentPending) Icons.Outlined.Schedule else Icons.Outlined.CheckCircle,
                    contentDescription = null,
                    tint = if (isPaymentPending) TradigooAmber else TradigooEmerald,
                    modifier = Modifier.size(34.dp)
                )
            }

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = if (isPaymentPending) "Order Placed — Payment Pending" else "Payment Verified — Order Confirmed",
                    style = MaterialTheme.typography.headlineMedium,
                    color = TradigooTextPrimary,
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = if (isPaymentPending) {
                        "Your order is saved in Tradigoo as payment_pending. Payment has not been marked as paid."
                    } else {
                        "Payment verified by Tradigoo and secured in escrow until delivery OTP verification and 24-hour inspection."
                    },
                    style = MaterialTheme.typography.bodyMedium,
                    color = TradigooTextSecondary,
                    textAlign = TextAlign.Center
                )
            }

            // Order Summary Card(s)
            orders.forEach { order ->
                TradigooCard(
                    cornerRadius = TradigooRadius.lg,
                    contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Order #${order.id.take(8).uppercase()}",
                            style = MaterialTheme.typography.labelLarge,
                            color = TradigooNavy
                        )
                        StatusBadge(status = order.status)
                    }

                    Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                    HorizontalDivider(color = TradigooDivider)
                    Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                    ConfirmRow("Product", order.productName)
                    Spacer(modifier = Modifier.height(6.dp))
                    ConfirmRow("Wholesaler", order.sellerBusinessName ?: "Supplier")
                    Spacer(modifier = Modifier.height(6.dp))
                    ConfirmRow("Quantity", "${order.quantity} ${order.unit}")
                    Spacer(modifier = Modifier.height(6.dp))
                    ConfirmRow("Total Amount", formatInr(order.totalAmount), highlight = true)
                    if (!order.otp.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(6.dp))
                        ConfirmRow("Delivery OTP", order.otp, highlight = true)
                    }
                }
            }

            if (orders.size > 1) {
                TradigooCard(
                    cornerRadius = TradigooRadius.md,
                    contentPadding = PaddingValues(TradigooSpacing.cardPadding),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "Combined Total (${orders.size} orders)",
                            style = MaterialTheme.typography.titleSmall,
                            color = TradigooTextPrimary
                        )
                        Text(
                            text = formatInr(totalValue),
                            style = TradigooTextStyles.priceCompact,
                            color = TradigooNavy
                        )
                    }
                }
            }

            // Honest Next Steps
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = "Next Steps",
                    style = MaterialTheme.typography.titleSmall,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                Text(
                    text = "1. Track dispatch updates in My Orders.\n" +
                        "2. Share your 6-digit delivery OTP only when the shipment arrives.\n" +
                        "3. Inspect goods within 24 hours before confirming quality.",
                    style = MaterialTheme.typography.bodySmall,
                    color = TradigooTextSecondary
                )
            }
        }

        // Bottom Actions
        Surface(
            color = TradigooSurface,
            shadowElevation = TradigooElevation.bar,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding()
                    .padding(horizontal = TradigooSpacing.xl, vertical = TradigooSpacing.md),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                if (primaryOrder != null) {
                    TradigooPrimaryButton(
                        text = "View Order Details",
                        onClick = { onViewOrderDetail(primaryOrder) }
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    TradigooOutlineButton(
                        text = "My Orders",
                        borderColor = TradigooCardBorder,
                        contentColor = TradigooNavy,
                        height = 42.dp,
                        onClick = onGoToMyOrders,
                        modifier = Modifier.weight(1f)
                    )
                    TradigooOutlineButton(
                        text = "Keep Shopping",
                        borderColor = TradigooCardBorder,
                        contentColor = TradigooTextPrimary,
                        height = 42.dp,
                        onClick = onContinueShopping,
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

@Composable
private fun ConfirmRow(label: String, value: String, highlight: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = TradigooTextSecondary
        )
        Spacer(modifier = Modifier.width(TradigooSpacing.md))
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = if (highlight) FontWeight.Bold else FontWeight.SemiBold,
                fontFeatureSettings = if (highlight) "tnum" else null
            ),
            color = if (highlight) TradigooNavy else TradigooTextPrimary
        )
    }
}
