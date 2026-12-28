package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.User
import com.tradigoo.app.ui.components.ProductThumbnail
import com.tradigoo.app.ui.components.formatInr
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerHomeScreen(
    user: User?,
    trustScore: ApiTrustScoreResponse?,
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
    val scrollState = rememberScrollState()

    val activeEscrowOrders = orders.count {
        val s = it.normalizedStatus()
        s == "payment_in_escrow" || s == "shipped" || s == "courier_verified" || s == "delivered" || s == "inspection"
    }
    val completedOrdersCount = orders.count { it.normalizedStatus() == "completed" }
    val disputedOrdersCount = orders.count { it.normalizedStatus() == "disputed" }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
            .verticalScroll(scrollState)
            .padding(16.dp)
    ) {
        // Store Dashboard Banner (Deep Navy & Gold)
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp)),
            colors = CardDefaults.cardColors(containerColor = Color.Transparent)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TradigooBrandGradient)
                    .padding(20.dp)
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "RETAIL SOURCING DESK",
                            color = TradigooGoldLight,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp
                        )

                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(Color.White.copy(alpha = 0.14f))
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "Escrow Protected",
                                    color = Color.White,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                            Spacer(modifier = Modifier.width(6.dp))
                            IconButton(
                                onClick = onRefresh,
                                modifier = Modifier.size(28.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Refresh,
                                    contentDescription = "Refresh",
                                    tint = TradigooGoldLight,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = user?.businessName?.takeIf { it.isNotBlank() }
                            ?: user?.name?.takeIf { it.isNotBlank() }
                            ?: "Retail Partner",
                        fontSize = 20.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White
                    )

                    Spacer(modifier = Modifier.height(4.dp))

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Default.LocationOn,
                            contentDescription = null,
                            tint = TradigooGoldLight,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "${user?.location?.takeIf { it.isNotBlank() } ?: "India"} • Registered Retailer",
                            fontSize = 13.sp,
                            color = Color.White.copy(alpha = 0.88f)
                        )
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.Black.copy(alpha = 0.25f))
                            .clickable { onNavigateToOrders() }
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(text = "Active Escrow", fontSize = 10.5.sp, color = Color.White.copy(alpha = 0.7f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                text = "$activeEscrowOrders Orders",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(text = "Completed", fontSize = 10.5.sp, color = Color.White.copy(alpha = 0.7f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                text = "$completedOrdersCount",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = TradigooEmeraldLight,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(text = "Disputes", fontSize = 10.5.sp, color = Color.White.copy(alpha = 0.7f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(
                                text = "$disputedOrdersCount",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (disputedOrdersCount > 0) Color(0xFFFCA5A5) else Color.White,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Clean GST & Sourcing Assurance Strip (No Trust Score /1000 for Retailers)
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp),
            colors = CardDefaults.cardColors(containerColor = TradigooSurface),
            border = androidx.compose.foundation.BorderStroke(1.dp, TradigooCardBorder)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = if (user?.gstVerified == true) "GST Verified Buyer" else "Complete GST Setup",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooTextPrimary
                    )
                    Text(
                        text = "24-hour inspection escrow protects every wholesale shipment.",
                        fontSize = 12.sp,
                        color = TradigooTextSecondary
                    )
                }
                Spacer(modifier = Modifier.width(10.dp))
                Icon(
                    imageVector = Icons.Default.VerifiedUser,
                    contentDescription = null,
                    tint = if (user?.gstVerified == true) TradigooEmerald else TradigooGoldDark,
                    modifier = Modifier.size(22.dp)
                )
            }
        }

        Spacer(modifier = Modifier.height(20.dp))

        // Categories Section
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Wholesale Categories",
                fontSize = 17.sp,
                fontWeight = FontWeight.Bold,
                color = TradigooTextPrimary
            )
            Text(
                text = "View All →",
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                color = TradigooGoldDark,
                modifier = Modifier.clickable { onNavigateToDiscover() }
            )
        }

        Spacer(modifier = Modifier.height(12.dp))

        val categories = listOf("Grains", "Pulses", "Oils", "Spices", "Sweeteners", "Flours", "Beverages", "Electronics", "Fashion")
        LazyRow(
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(categories) { cat ->
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(TradigooSurface)
                        .border(1.dp, TradigooCardBorder, RoundedCornerShape(12.dp))
                        .clickable { onCategorySelected(cat) }
                        .padding(horizontal = 16.dp, vertical = 10.dp)
                ) {
                    Text(
                        text = cat,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TradigooNavy
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        // Live Catalog Picks
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Featured Wholesale Listings",
                fontSize = 17.sp,
                fontWeight = FontWeight.Bold,
                color = TradigooTextPrimary
            )
            Text(
                text = "Marketplace",
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
                color = TradigooGoldDark,
                modifier = Modifier.clickable { onNavigateToDiscover() }
            )
        }

        Spacer(modifier = Modifier.height(12.dp))

        if (isLoading && products.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(32.dp),
                contentAlignment = Alignment.Center
            ) {
                CircularProgressIndicator(color = TradigooNavy)
            }
        } else if (products.isEmpty()) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                border = androidx.compose.foundation.BorderStroke(1.dp, TradigooCardBorder)
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = "No Active Listings Available",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooTextPrimary
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Refresh or browse the marketplace to check newly added supplier listings.",
                        fontSize = 12.sp,
                        color = TradigooTextSecondary,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = onRefresh,
                        colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                    ) {
                        Text("Refresh Catalog")
                    }
                }
            }
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                products.take(5).forEach { product ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onProductClick(product) },
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                        border = androidx.compose.foundation.BorderStroke(1.dp, TradigooCardBorder)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            ProductThumbnail(
                                imageUrl = product.imageUrl,
                                contentDescription = product.name,
                                size = 56.dp
                            )

                            Spacer(modifier = Modifier.width(12.dp))

                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = product.name,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TradigooTextPrimary,
                                    maxLines = 1
                                )
                                val displaySellerName = product.sellerBusinessName?.takeIf { it.isNotBlank() }
                                    ?: product.sellerName?.takeIf { it.isNotBlank() }
                                val hasSellerProfile = !product.sellerId.isNullOrBlank() && displaySellerName != null

                                Spacer(modifier = Modifier.height(3.dp))
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = if (hasSellerProfile) {
                                        Modifier.clickable { onWholesalerClick(product.sellerId!!) }
                                    } else Modifier
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(18.dp)
                                            .clip(RoundedCornerShape(5.dp))
                                            .background(if (hasSellerProfile) TradigooNavy else TradigooCardBorder),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        if (hasSellerProfile && !product.sellerImageUrl.isNullOrBlank()) {
                                            SubcomposeAsyncImage(
                                                model = product.sellerImageUrl,
                                                contentDescription = displaySellerName,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier.fillMaxSize()
                                            )
                                        } else {
                                            Text(
                                                text = (displaySellerName ?: "?").take(1).uppercase(),
                                                fontSize = 9.5.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = if (hasSellerProfile) TradigooGoldLight else TradigooTextSecondary
                                            )
                                        }
                                    }
                                    Spacer(modifier = Modifier.width(5.dp))
                                    Text(
                                        text = displaySellerName ?: "Wholesaler unavailable",
                                        fontSize = 11.5.sp,
                                        fontWeight = if (hasSellerProfile) FontWeight.SemiBold else FontWeight.Normal,
                                        color = if (hasSellerProfile) TradigooTextPrimary else TradigooTextTertiary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false)
                                    )
                                    if (hasSellerProfile && product.sellerGstVerified) {
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Icon(
                                            imageVector = Icons.Default.VerifiedUser,
                                            contentDescription = "GST Verified",
                                            tint = TradigooEmerald,
                                            modifier = Modifier.size(13.dp)
                                        )
                                    }
                                }
                                if (hasSellerProfile) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(top = 1.dp)
                                    ) {
                                        if (!product.sellerLocation.isNullOrBlank()) {
                                            Text(
                                                text = "${product.sellerLocation} · ",
                                                fontSize = 10.5.sp,
                                                color = TradigooTextTertiary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f, fill = false)
                                            )
                                        }
                                        Text(
                                            text = "View Wholesaler →",
                                            fontSize = 10.5.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = TradigooNavy,
                                            modifier = Modifier.clickable { onWholesalerClick(product.sellerId!!) }
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.height(3.dp))
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = "${formatInr(product.basePrice)}/${product.unit}",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TradigooNavy
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "MOQ: ${product.minOrderQuantity} ${product.unit}",
                                        fontSize = 11.5.sp,
                                        color = TradigooTextSecondary
                                    )
                                }
                            }

                            Spacer(modifier = Modifier.width(8.dp))

                            Button(
                                onClick = { onAddToCart(product) },
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Text(text = "Source", fontSize = 12.sp, fontWeight = FontWeight.Bold, maxLines = 1, softWrap = false)
                            }
                        }
                    }
                }
            }
        }

        // Verified Wholesaler Discovery (derived strictly from live active listings)
        val liveSuppliers = products
            .filter { !it.sellerId.isNullOrBlank() && (!it.sellerBusinessName.isNullOrBlank() || !it.sellerName.isNullOrBlank()) }
            .groupBy { it.sellerId!! }
            .entries
            .take(8)
        if (liveSuppliers.isNotEmpty()) {
            Spacer(modifier = Modifier.height(24.dp))
            Text(
                text = "Discover Wholesalers",
                fontSize = 17.sp,
                fontWeight = FontWeight.Bold,
                color = TradigooTextPrimary
            )
            Spacer(modifier = Modifier.height(10.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                items(liveSuppliers.toList(), key = { it.key }) { (sellerId, sellerItems) ->
                    val first = sellerItems.first()
                    val supplierName = first.sellerBusinessName?.takeIf { it.isNotBlank() }
                        ?: first.sellerName?.takeIf { it.isNotBlank() }
                        ?: "Wholesaler"
                    Card(
                        modifier = Modifier
                            .width(205.dp)
                            .clickable { onWholesalerClick(sellerId) },
                        shape = RoundedCornerShape(14.dp),
                        colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                        border = androidx.compose.foundation.BorderStroke(1.dp, TradigooCardBorder)
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    modifier = Modifier
                                        .size(30.dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(TradigooNavy),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (!first.sellerImageUrl.isNullOrBlank()) {
                                        SubcomposeAsyncImage(
                                            model = first.sellerImageUrl,
                                            contentDescription = supplierName,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    } else {
                                        Text(
                                            text = supplierName.take(1).uppercase(),
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = TradigooGoldLight
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = supplierName,
                                    fontSize = 13.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TradigooTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                if (first.sellerGstVerified) {
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Icon(
                                        imageVector = Icons.Default.VerifiedUser,
                                        contentDescription = "GST Verified",
                                        tint = TradigooEmerald,
                                        modifier = Modifier.size(14.dp)
                                    )
                                }
                            }
                            if (!first.sellerLocation.isNullOrBlank()) {
                                Text(
                                    text = first.sellerLocation,
                                    fontSize = 11.5.sp,
                                    color = TradigooTextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            Text(
                                text = "${sellerItems.size} listing${if (sellerItems.size == 1) "" else "s"} · View Profile →",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TradigooNavy
                            )
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(88.dp))
    }
}
