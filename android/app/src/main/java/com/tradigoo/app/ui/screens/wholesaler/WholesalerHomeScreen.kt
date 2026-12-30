package com.tradigoo.app.ui.screens.wholesaler

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.User
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

/**
 * Shopify-inspired compact Wholesaler Operations Dashboard.
 * No oversized navy hero card — prioritizes real KPIs, orders requiring attention,
 * compact Trust Score, and recent activity.
 */
@Composable
fun WholesalerHomeScreen(
    user: User?,
    trustScore: ApiTrustScoreResponse?,
    inventory: List<Product>,
    orders: List<Order>,
    isLoading: Boolean = false,
    onRefresh: () -> Unit = {},
    onNavigateToAddProduct: () -> Unit,
    onNavigateToOrders: () -> Unit
) {
    val totalRevenue = remember(orders) {
        orders
            .filter { it.normalizedStatus() !in setOf("cancelled", "refunded") }
            .sumOf { it.totalAmount }
    }
    val actionNeededOrders = remember(orders) {
        orders.filter {
            it.normalizedStatus() in setOf("payment_in_escrow", "payment_pending", "disputed")
        }
    }
    val completedCount = remember(orders) {
        orders.count { it.normalizedStatus() == "completed" }
    }
    val activeSkuCount = remember(inventory) {
        inventory.count { it.isActive }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground),
        contentPadding = PaddingValues(
            start = TradigooSpacing.screenHorizontal,
            end = TradigooSpacing.screenHorizontal,
            top = TradigooSpacing.md,
            bottom = 84.dp
        ),
        verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
    ) {
        // Slim Dashboard Header
        item(key = "header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Dashboard",
                        style = MaterialTheme.typography.headlineMedium,
                        color = TradigooTextPrimary
                    )
                    Text(
                        text = "${activeSkuCount} active SKU${if (activeSkuCount == 1) "" else "s"} · ${orders.size} total order${if (orders.size == 1) "" else "s"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextSecondary
                    )
                }

                IconButton(onClick = onRefresh, modifier = Modifier.size(36.dp)) {
                    Icon(
                        imageVector = Icons.Default.Refresh,
                        contentDescription = "Refresh dashboard",
                        tint = TradigooNavy,
                        modifier = Modifier.size(TradigooIconSize.lg)
                    )
                }
            }
        }

        // Crisp 2×2 Real KPI Tiles
        item(key = "kpis") {
            if (isLoading && orders.isEmpty() && inventory.isEmpty()) {
                DashboardKpiSkeleton()
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
                    ) {
                        KpiTile(
                            label = "Order Volume",
                            value = formatCompactInr(totalRevenue),
                            icon = Icons.Outlined.AccountBalanceWallet,
                            accentColor = TradigooNavy,
                            modifier = Modifier.weight(1f)
                        )
                        KpiTile(
                            label = "Needs Action",
                            value = "${actionNeededOrders.size}",
                            icon = Icons.Outlined.PendingActions,
                            accentColor = if (actionNeededOrders.isNotEmpty()) TradigooGoldDark else TradigooTextPrimary,
                            onClick = onNavigateToOrders,
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
                    ) {
                        KpiTile(
                            label = "Active SKUs",
                            value = "$activeSkuCount / ${inventory.size}",
                            icon = Icons.Outlined.Inventory2,
                            accentColor = TradigooTextPrimary,
                            modifier = Modifier.weight(1f)
                        )
                        KpiTile(
                            label = "Completed",
                            value = "$completedCount",
                            icon = Icons.Outlined.CheckCircle,
                            accentColor = TradigooEmeraldDark,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }

        // Quick Actions Row
        item(key = "quick_actions") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
            ) {
                TradigooPrimaryButton(
                    text = "Add SKU",
                    leadingIcon = Icons.Default.Add,
                    height = 42.dp,
                    onClick = onNavigateToAddProduct,
                    modifier = Modifier.weight(1f)
                )
                TradigooOutlineButton(
                    text = "Manage Orders",
                    leadingIcon = Icons.Outlined.LocalShipping,
                    borderColor = TradigooCardBorder,
                    contentColor = TradigooNavy,
                    height = 42.dp,
                    onClick = onNavigateToOrders,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        // Orders Requiring Attention (front & center if any exist)
        if (actionNeededOrders.isNotEmpty()) {
            item(key = "attention_header") {
                TradigooSectionHeader(
                    title = "Action Required",
                    subtitle = "${actionNeededOrders.size} order${if (actionNeededOrders.size == 1) "" else "s"} awaiting dispatch or review",
                    actionText = "Open orders",
                    onActionClick = onNavigateToOrders
                )
            }
            items(actionNeededOrders.take(3), key = { "act-${it.id}" }) { order ->
                CompactOrderSummaryRow(
                    order = order,
                    onClick = onNavigateToOrders
                )
            }
        }

        // Compact Wholesaler Trust Score (preserves exact +50 eligible completed-order reward logic)
        item(key = "trust_score") {
            TradigooTrustScore(
                trustScore = trustScore,
                activeListings = activeSkuCount,
                gstVerifiedFallback = user?.gstVerified == true,
                completedOrdersFallback = user?.successfulOrders ?: 0,
                compact = true
            )
        }

        // Compact Escrow Settlement Note
        item(key = "settlement_note") {
            TradigooInfoStrip(
                icon = Icons.Outlined.Shield,
                text = "1.5% platform fee. Buyer funds release after delivery OTP & 24h inspection."
            )
        }

        // Recent Inbound Orders
        item(key = "recent_header") {
            TradigooSectionHeader(
                title = "Recent Orders",
                actionText = if (orders.isNotEmpty()) "View all" else null,
                onActionClick = if (orders.isNotEmpty()) onNavigateToOrders else null
            )
        }

        if (orders.isEmpty()) {
            item(key = "recent_empty") {
                TradigooCard(
                    cornerRadius = TradigooRadius.lg,
                    contentPadding = PaddingValues(TradigooSpacing.xs)
                ) {
                    TradigooEmptyState(
                        icon = Icons.Outlined.Inbox,
                        title = "No inbound orders yet",
                        message = "Orders from retailers will appear here once booked through escrow."
                    )
                }
            }
        } else {
            items(orders.take(4), key = { "rec-${it.id}" }) { order ->
                CompactOrderSummaryRow(
                    order = order,
                    onClick = onNavigateToOrders
                )
            }
        }
    }
}

@Composable
private fun KpiTile(
    label: String,
    value: String,
    icon: ImageVector,
    accentColor: Color,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null
) {
    TradigooCard(
        cornerRadius = TradigooRadius.lg,
        contentPadding = PaddingValues(TradigooSpacing.cardPadding),
        onClick = onClick,
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                color = TradigooTextSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = TradigooTextTertiary,
                modifier = Modifier.size(TradigooIconSize.sm)
            )
        }
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = value,
            style = TradigooTextStyles.kpiValue,
            color = accentColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun CompactOrderSummaryRow(
    order: Order,
    onClick: () -> Unit
) {
    TradigooCard(
        cornerRadius = TradigooRadius.lg,
        contentPadding = PaddingValues(TradigooSpacing.cardPadding),
        onClick = onClick
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TradigooProductImage(
                imageUrl = order.imageUrl,
                contentDescription = order.productName,
                cornerRadius = TradigooRadius.sm,
                placeholderIconSize = 18.dp,
                modifier = Modifier.size(44.dp)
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
                    text = "${order.buyerBusinessName?.takeIf { it.isNotBlank() } ?: "Retailer"} · ${formatShortDate(order.createdAt)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = TradigooTextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
            Column(horizontalAlignment = Alignment.End) {
                StatusBadge(status = order.status)
                Spacer(modifier = Modifier.height(3.dp))
                Text(
                    text = formatInr(order.totalAmount),
                    style = TradigooTextStyles.priceCompact,
                    color = TradigooNavy,
                    maxLines = 1
                )
            }
        }
    }
}
