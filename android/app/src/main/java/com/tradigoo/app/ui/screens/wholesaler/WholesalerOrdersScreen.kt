package com.tradigoo.app.ui.screens.wholesaler

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun WholesalerOrdersScreen(
    orders: List<Order>,
    isActionLoading: Boolean = false,
    onRefresh: () -> Unit = {},
    onUpdateStatus: (String, String) -> Unit
) {
    var selectedFilter by remember { mutableStateOf("All") }
    val filterTabs = listOf("All", "To Dispatch", "In Transit", "Inspection", "Completed", "Disputed")

    val filteredOrders = remember(orders, selectedFilter) {
        when (selectedFilter) {
            "To Dispatch" -> orders.filter { it.normalizedStatus() in setOf("payment_pending", "payment_in_escrow") }
            "In Transit" -> orders.filter { it.normalizedStatus() in setOf("shipped", "courier_verified", "delivered") }
            "Inspection" -> orders.filter { it.normalizedStatus() == "inspection" }
            "Completed" -> orders.filter { it.normalizedStatus() == "completed" }
            "Disputed" -> orders.filter { it.normalizedStatus() == "disputed" }
            else -> orders
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Slim Header + Status Filters
        Surface(
            color = TradigooSurface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = TradigooSpacing.md, bottom = TradigooSpacing.sm),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = TradigooSpacing.screenHorizontal),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Purchase Orders",
                            style = MaterialTheme.typography.headlineMedium,
                            color = TradigooTextPrimary
                        )
                        Text(
                            text = "${orders.size} retailer booking${if (orders.size == 1) "" else "s"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary
                        )
                    }

                    IconButton(onClick = onRefresh, modifier = Modifier.size(36.dp)) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh orders",
                            tint = TradigooNavy,
                            modifier = Modifier.size(TradigooIconSize.lg)
                        )
                    }
                }

                LazyRow(
                    contentPadding = PaddingValues(horizontal = TradigooSpacing.screenHorizontal),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    items(filterTabs) { tab ->
                        val selected = selectedFilter == tab
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.pill))
                                .background(if (selected) TradigooNavy else TradigooSurfaceSubtle)
                                .border(
                                    TradigooBorder.hairline,
                                    if (selected) TradigooNavy else TradigooCardBorder,
                                    RoundedCornerShape(TradigooRadius.pill)
                                )
                                .clickable { selectedFilter = tab }
                                .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
                        ) {
                            Text(
                                text = tab,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                                ),
                                color = if (selected) Color.White else TradigooTextSecondary,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }
            HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
        }

        if (filteredOrders.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                TradigooEmptyState(
                    icon = Icons.AutoMirrored.Outlined.ReceiptLong,
                    title = if (orders.isEmpty()) "No purchase orders yet" else "No orders in \"$selectedFilter\"",
                    message = if (orders.isEmpty()) {
                        "When retailers book your wholesale listings, escrow-protected orders will appear here."
                    } else {
                        "Switch filter tabs to view other orders in your pipeline."
                    },
                    actionLabel = if (orders.isEmpty()) null else "Show All",
                    onActionClick = if (orders.isEmpty()) null else { { selectedFilter = "All" } }
                )
            }
        } else {
            LazyColumn(
                contentPadding = PaddingValues(
                    start = TradigooSpacing.screenHorizontal,
                    end = TradigooSpacing.screenHorizontal,
                    top = TradigooSpacing.md,
                    bottom = 84.dp
                ),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.listGap),
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f)
            ) {
                items(filteredOrders, key = { it.id }) { order ->
                    val status = order.normalizedStatus()
                    TradigooCard(
                        cornerRadius = TradigooRadius.lg,
                        contentPadding = PaddingValues(TradigooSpacing.cardPadding)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "#${order.id.take(8).uppercase()} · ${formatShortDate(order.createdAt)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = TradigooTextSecondary
                            )
                            StatusBadge(status = order.status)
                        }

                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            TradigooProductImage(
                                imageUrl = order.imageUrl,
                                contentDescription = order.productName,
                                cornerRadius = TradigooRadius.md,
                                placeholderIconSize = 20.dp,
                                modifier = Modifier.size(56.dp)
                            )
                            Spacer(modifier = Modifier.width(TradigooSpacing.md))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = order.productName,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = TradigooTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = buildString {
                                        append(order.buyerBusinessName?.takeIf { it.isNotBlank() } ?: "Registered Retailer")
                                        order.buyerLocation?.takeIf { it.isNotBlank() }?.let { append(" · $it") }
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${order.quantity} ${order.unit} × ${formatInr(order.unitPrice)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextTertiary
                                )
                            }
                            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                            Text(
                                text = formatInr(order.totalAmount),
                                style = TradigooTextStyles.priceCompact,
                                color = TradigooNavy,
                                maxLines = 1
                            )
                        }

                        if (status !in setOf("disputed", "cancelled", "refunded")) {
                            Spacer(modifier = Modifier.height(TradigooSpacing.md))
                            TradigooOrderStepper(normalizedStatus = status)
                        }

                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                        when (status) {
                            "payment_pending", "payment_in_escrow" -> {
                                TradigooPrimaryButton(
                                    text = "Mark Dispatched",
                                    leadingIcon = Icons.Default.LocalShipping,
                                    height = TradigooControlHeight.inlineButton,
                                    enabled = !isActionLoading,
                                    onClick = { onUpdateStatus(order.id, "shipped") }
                                )
                            }
                            "shipped", "courier_verified" -> {
                                TradigooPrimaryButton(
                                    text = "Mark Delivered (Await OTP)",
                                    containerColor = TradigooEmerald,
                                    height = TradigooControlHeight.inlineButton,
                                    enabled = !isActionLoading,
                                    onClick = { onUpdateStatus(order.id, "delivered") }
                                )
                            }
                            "delivered" -> {
                                Text(
                                    text = "Awaiting buyer delivery OTP verification to start 24h inspection.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooBlue
                                )
                            }
                            "inspection" -> {
                                Text(
                                    text = "Buyer 24h inspection active. Payout releases on quality confirmation.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooAmber
                                )
                            }
                            "completed" -> {
                                Text(
                                    text = "Escrow settled and order completed.",
                                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                                    color = TradigooEmeraldDark
                                )
                            }
                            "disputed" -> {
                                Text(
                                    text = "Dispute under review${order.disputeReason?.let { ": $it" } ?: "."}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = StatusError
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
