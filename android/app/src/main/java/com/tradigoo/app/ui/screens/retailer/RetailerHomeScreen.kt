package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.SubcomposeAsyncImage
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.User
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

private data class CategoryTile(
    val name: String,
    val icon: ImageVector
)

/**
 * Retailer Discovery Homepage — Blinkit/Zepto shopping speed & density
 * with Amazon seller clarity inside Tradigoo's Navy/Gold/White identity.
 * No oversized hero banner: starts immediately with search, categories, and live product grid.
 */
@Composable
fun RetailerHomeScreen(
    user: User?,
    @Suppress("UNUSED_PARAMETER") trustScore: ApiTrustScoreResponse?,
    products: List<Product>,
    orders: List<Order>,
    isLoading: Boolean,
    onRefresh: () -> Unit,
    onCategorySelected: (String) -> Unit,
    onNavigateToDiscover: () -> Unit,
    onNavigateToOrders: () -> Unit,
    onProductClick: (Product) -> Unit,
    onWholesalerClick: (String) -> Unit,
    onAddToCart: (Product) -> Unit
) {
    val activeEscrowOrders = remember(orders) {
        orders.count {
            val s = it.normalizedStatus()
            s == "payment_in_escrow" || s == "shipped" || s == "courier_verified" || s == "delivered" || s == "inspection"
        }
    }
    val awaitingOtpOrders = remember(orders) {
        orders.count { it.normalizedStatus() == "delivered" }
    }
    val disputedOrdersCount = remember(orders) {
        orders.count { it.normalizedStatus() == "disputed" }
    }

    val categories = remember {
        listOf(
            CategoryTile("All", Icons.Outlined.GridView),
            CategoryTile("Grains", Icons.Outlined.Grass),
            CategoryTile("Pulses", Icons.Outlined.Spa),
            CategoryTile("Oils", Icons.Outlined.Opacity),
            CategoryTile("Spices", Icons.Outlined.LocalFlorist),
            CategoryTile("Sweeteners", Icons.Outlined.Cookie),
            CategoryTile("Flours", Icons.Outlined.Grain),
            CategoryTile("Beverages", Icons.Outlined.LocalCafe),
            CategoryTile("Electronics", Icons.Outlined.Devices),
            CategoryTile("Fashion", Icons.Outlined.Checkroom)
        )
    }

    // Group featured listings in pairs for clean 2-column grid rows inside LazyColumn
    val productRows = remember(products) {
        products.take(10).chunked(2)
    }

    // Live verified wholesalers derived strictly from active product listings
    val liveSuppliers = remember(products) {
        products
            .filter {
                !it.sellerId.isNullOrBlank() &&
                    (!it.sellerBusinessName.isNullOrBlank() || !it.sellerName.isNullOrBlank())
            }
            .groupBy { it.sellerId!! }
            .entries
            .take(8)
            .toList()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Pinned Search Header (clean white band seamlessly extending top bar)
        Surface(
            color = TradigooSurface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        start = TradigooSpacing.screenHorizontal,
                        end = TradigooSpacing.screenHorizontal,
                        top = TradigooSpacing.sm,
                        bottom = TradigooSpacing.md
                    )
            ) {
                TradigooSearchField(
                    value = "",
                    onValueChange = {},
                    placeholder = "Search grains, pulses, oils, suppliers...",
                    readOnly = true,
                    onClick = onNavigateToDiscover
                )
            }
            HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            contentPadding = PaddingValues(
                top = TradigooSpacing.md,
                bottom = 84.dp
            ),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.lg)
        ) {
            // Compact live order / escrow status pills (only shown when relevant — zero bloat)
            if (activeEscrowOrders > 0 || disputedOrdersCount > 0 || user?.gstVerified == false) {
                item(key = "status_strip") {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = TradigooSpacing.screenHorizontal),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                    ) {
                        if (activeEscrowOrders > 0) {
                            item {
                                StatusStripPill(
                                    icon = Icons.Outlined.LocalShipping,
                                    label = if (awaitingOtpOrders > 0) {
                                        "$awaitingOtpOrders order${if (awaitingOtpOrders == 1) "" else "s"} ready for OTP"
                                    } else {
                                        "$activeEscrowOrders active escrow order${if (activeEscrowOrders == 1) "" else "s"}"
                                    },
                                    bgColor = TradigooNavyBg,
                                    borderColor = TradigooNavyMuted,
                                    contentColor = TradigooNavy,
                                    onClick = onNavigateToOrders
                                )
                            }
                        }
                        if (disputedOrdersCount > 0) {
                            item {
                                StatusStripPill(
                                    icon = Icons.Outlined.ReportProblem,
                                    label = "$disputedOrdersCount open dispute${if (disputedOrdersCount == 1) "" else "s"}",
                                    bgColor = StatusErrorBg,
                                    borderColor = StatusErrorBorder,
                                    contentColor = StatusError,
                                    onClick = onNavigateToOrders
                                )
                            }
                        }
                        if (user?.gstVerified == false) {
                            item {
                                StatusStripPill(
                                    icon = Icons.Outlined.Shield,
                                    label = "24h inspection escrow active",
                                    bgColor = TradigooEmeraldBg,
                                    borderColor = TradigooEmeraldBorder,
                                    contentColor = TradigooEmeraldDark,
                                    onClick = null
                                )
                            }
                        }
                    }
                }
            }

            // Horizontal Scrollable Product Categories (compact icon tiles)
            item(key = "categories_section") {
                Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)) {
                    TradigooSectionHeader(
                        title = "Shop by Category",
                        actionText = "See all",
                        onActionClick = onNavigateToDiscover,
                        modifier = Modifier.padding(horizontal = TradigooSpacing.screenHorizontal)
                    )
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = TradigooSpacing.screenHorizontal),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                    ) {
                        items(categories, key = { it.name }) { cat ->
                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                modifier = Modifier
                                    .width(66.dp)
                                    .clip(RoundedCornerShape(TradigooRadius.md))
                                    .clickable { onCategorySelected(cat.name) }
                                    .padding(vertical = TradigooSpacing.xs)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(50.dp)
                                        .clip(RoundedCornerShape(TradigooRadius.lg))
                                        .background(TradigooSurface)
                                        .border(
                                            TradigooBorder.hairline,
                                            TradigooCardBorder,
                                            RoundedCornerShape(TradigooRadius.lg)
                                        ),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = cat.icon,
                                        contentDescription = cat.name,
                                        tint = TradigooNavy,
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = cat.name,
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = FontWeight.Medium
                                    ),
                                    color = TradigooTextPrimary,
                                    textAlign = TextAlign.Center,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }

            // Product Discovery Grid Header
            item(key = "featured_header") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = TradigooSpacing.screenHorizontal),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Wholesale Catalog",
                            style = MaterialTheme.typography.titleLarge,
                            color = TradigooTextPrimary
                        )
                        if (products.isNotEmpty()) {
                            Text(
                                text = "${products.size} live listing${if (products.size == 1) "" else "s"} from verified suppliers",
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextSecondary
                            )
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(
                            onClick = onRefresh,
                            modifier = Modifier.size(32.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Refresh catalog",
                                tint = TradigooNavy,
                                modifier = Modifier.size(TradigooIconSize.md)
                            )
                        }
                        Spacer(modifier = Modifier.width(TradigooSpacing.xs))
                        Text(
                            text = "View all",
                            style = MaterialTheme.typography.labelMedium,
                            color = TradigooGoldDark,
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.xs))
                                .clickable { onNavigateToDiscover() }
                                .padding(horizontal = TradigooSpacing.xs, vertical = TradigooSpacing.xs)
                        )
                    }
                }
            }

            // Main 2-Column Compact Product Grid
            if (isLoading && products.isEmpty()) {
                item(key = "grid_loading") {
                    ProductGridSkeleton(
                        rows = 3,
                        modifier = Modifier.padding(horizontal = TradigooSpacing.screenHorizontal)
                    )
                }
            } else if (products.isEmpty()) {
                item(key = "grid_empty") {
                    TradigooEmptyState(
                        icon = Icons.Outlined.Inventory2,
                        title = "No Active Listings Yet",
                        message = "Refresh or browse the marketplace to check newly listed wholesale stock.",
                        actionLabel = "Refresh Catalog",
                        onActionClick = onRefresh
                    )
                }
            } else {
                items(
                    items = productRows,
                    key = { row -> row.joinToString("-") { it.id } }
                ) { rowProducts ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = TradigooSpacing.screenHorizontal),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
                    ) {
                        rowProducts.forEach { product ->
                            TradigooProductGridCard(
                                product = product,
                                onClick = { onProductClick(product) },
                                onAddClick = { onAddToCart(product) },
                                onWholesalerClick = onWholesalerClick,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        if (rowProducts.size == 1) {
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }

            // Verified Wholesalers Rail (strictly from live active listings)
            if (liveSuppliers.isNotEmpty()) {
                item(key = "suppliers_section") {
                    Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)) {
                        TradigooSectionHeader(
                            title = "Active Wholesalers",
                            subtitle = "Tap a supplier to view their full catalog",
                            modifier = Modifier.padding(horizontal = TradigooSpacing.screenHorizontal)
                        )
                        LazyRow(
                            contentPadding = PaddingValues(horizontal = TradigooSpacing.screenHorizontal),
                            horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
                        ) {
                            items(liveSuppliers, key = { it.key }) { (sellerId, sellerItems) ->
                                val first = sellerItems.first()
                                val supplierName = first.sellerBusinessName?.takeIf { it.isNotBlank() }
                                    ?: first.sellerName?.takeIf { it.isNotBlank() }
                                    ?: "Wholesaler"
                                SupplierCompactCard(
                                    name = supplierName,
                                    imageUrl = first.sellerImageUrl,
                                    location = first.sellerLocation,
                                    listingCount = sellerItems.size,
                                    gstVerified = first.sellerGstVerified,
                                    onClick = { onWholesalerClick(sellerId) }
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StatusStripPill(
    icon: ImageVector,
    label: String,
    bgColor: Color,
    borderColor: Color,
    contentColor: Color,
    onClick: (() -> Unit)?
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier
            .clip(RoundedCornerShape(TradigooRadius.pill))
            .background(bgColor)
            .border(TradigooBorder.hairline, borderColor, RoundedCornerShape(TradigooRadius.pill))
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier)
            .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = contentColor,
            modifier = Modifier.size(TradigooIconSize.xs)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = contentColor,
            maxLines = 1,
            softWrap = false
        )
    }
}

@Composable
private fun SupplierCompactCard(
    name: String,
    imageUrl: String?,
    location: String?,
    listingCount: Int,
    gstVerified: Boolean,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(TradigooRadius.lg),
        color = TradigooSurface,
        border = BorderStroke(TradigooBorder.hairline, TradigooCardBorder),
        shadowElevation = TradigooElevation.none,
        modifier = Modifier.width(196.dp)
    ) {
        Row(
            modifier = Modifier.padding(TradigooSpacing.cardPaddingCompact),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(TradigooRadius.md))
                    .background(TradigooNavy),
                contentAlignment = Alignment.Center
            ) {
                if (!imageUrl.isNullOrBlank()) {
                    SubcomposeAsyncImage(
                        model = imageUrl,
                        contentDescription = name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Text(
                        text = name.take(1).uppercase(),
                        style = MaterialTheme.typography.titleMedium,
                        color = TradigooGoldLight
                    )
                }
            }

            Spacer(modifier = Modifier.width(TradigooSpacing.sm))

            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = name,
                        style = MaterialTheme.typography.titleSmall,
                        color = TradigooTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (gstVerified) {
                        Spacer(modifier = Modifier.width(3.dp))
                        Icon(
                            imageVector = Icons.Default.VerifiedUser,
                            contentDescription = "GST Verified",
                            tint = TradigooEmerald,
                            modifier = Modifier.size(12.dp)
                        )
                    }
                }
                if (!location.isNullOrBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.LocationOn,
                            contentDescription = null,
                            tint = TradigooTextTertiary,
                            modifier = Modifier.size(10.dp)
                        )
                        Spacer(modifier = Modifier.width(2.dp))
                        Text(
                            text = location,
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Text(
                    text = "$listingCount listing${if (listingCount == 1) "" else "s"}",
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                    color = TradigooGoldDark,
                    maxLines = 1
                )
            }
        }
    }
}
