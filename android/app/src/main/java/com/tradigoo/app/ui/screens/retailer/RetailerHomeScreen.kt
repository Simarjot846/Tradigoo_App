package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.User
import com.tradigoo.app.ui.components.EyebrowLabel
import com.tradigoo.app.ui.components.ProductGridRow
import com.tradigoo.app.ui.components.ProductThumbnail
import com.tradigoo.app.ui.components.SellerAvatar
import com.tradigoo.app.ui.components.WebSectionHeader
import com.tradigoo.app.ui.components.categoryIcon
import com.tradigoo.app.ui.components.formatInr
import com.tradigoo.app.ui.theme.*

private val HomeCategories = listOf("Grains", "Pulses", "Oils", "Spices", "Sweeteners", "Flours", "Beverages", "Electronics")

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
    onAddToCart: (Product) -> Unit,
    onSearch: (String) -> Unit = { onNavigateToDiscover() }
) {
    val scrollState = rememberScrollState()
    var searchTerm by remember { mutableStateOf("") }

    val firstName = user?.name?.trim()?.split(" ")?.firstOrNull()?.takeIf { it.isNotBlank() } ?: "Partner"
    val activeOrder = orders.firstOrNull {
        it.normalizedStatus() in setOf("payment_in_escrow", "shipped", "courier_verified", "delivered", "inspection")
    }
    val categoryCounts = remember(products) {
        products.groupingBy { it.category.lowercase() }.eachCount()
    }
    val featured = remember(products) { products.take(6).chunked(2) }
    val newest = remember(products) { products.drop(6).take(4).chunked(2) }
    val liveSuppliers = remember(products) {
        products
            .filter { !it.sellerId.isNullOrBlank() && (!it.sellerBusinessName.isNullOrBlank() || !it.sellerName.isNullOrBlank()) }
            .groupBy { it.sellerId!! }
            .entries
            .take(6)
            .toList()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
            .verticalScroll(scrollState)
    ) {
        // Hero band — website buyer dashboard: navy gradient, gold eyebrow, search + gold CTA
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(TradigooBrandGradient)
                .padding(horizontal = 16.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    EyebrowLabel(
                        text = user?.businessName?.takeIf { it.isNotBlank() }?.let { "$it · B2B Storefront" }
                            ?: "Tradigoo B2B Wholesale",
                        color = TradigooGoldLight
                    )
                    Text(
                        text = "Source directly, $firstName",
                        style = MaterialTheme.typography.displaySmall,
                        color = Color.White,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
                IconButton(
                    onClick = onRefresh,
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color.White.copy(alpha = 0.10f))
                        .border(1.dp, Color.White.copy(alpha = 0.15f), RoundedCornerShape(10.dp))
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = TradigooGoldLight, modifier = Modifier.size(18.dp))
                }
            }

            OutlinedTextField(
                value = searchTerm,
                onValueChange = { searchTerm = it },
                placeholder = {
                    Text(
                        "Search rice, spices, edible oils, suppliers...",
                        fontSize = 13.5.sp,
                        color = TradigooTextTertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                },
                leadingIcon = {
                    Icon(Icons.Default.Search, contentDescription = null, tint = TradigooTextTertiary, modifier = Modifier.size(18.dp))
                },
                trailingIcon = {
                    if (searchTerm.isNotEmpty()) {
                        IconButton(onClick = { searchTerm = "" }) {
                            Icon(Icons.Default.Close, contentDescription = "Clear search", tint = TradigooTextTertiary, modifier = Modifier.size(18.dp))
                        }
                    }
                },
                singleLine = true,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { onSearch(searchTerm.trim()) }),
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = TradigooSurface,
                    unfocusedContainerColor = TradigooSurface,
                    focusedBorderColor = TradigooGold,
                    unfocusedBorderColor = Color.Transparent,
                    focusedTextColor = TradigooTextPrimary,
                    unfocusedTextColor = TradigooTextPrimary,
                    cursorColor = TradigooNavy
                ),
                modifier = Modifier.fillMaxWidth()
            )

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { onSearch(searchTerm.trim()) },
                    modifier = Modifier
                        .weight(1f)
                        .height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooGold, contentColor = TradigooNavy)
                ) {
                    Text("Search Products", fontSize = 14.sp, fontWeight = FontWeight.Bold)
                }
                OutlinedButton(
                    onClick = onNavigateToOrders,
                    modifier = Modifier.height(46.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, Color.White.copy(alpha = 0.2f)),
                    colors = ButtonDefaults.outlinedButtonColors(containerColor = Color.White.copy(alpha = 0.10f), contentColor = Color.White)
                ) {
                    Icon(Icons.Default.Inventory2, contentDescription = null, tint = TradigooGoldLight, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Orders", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            // Buyer protection micro-bar
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                ProtectionLine(Icons.Default.VerifiedUser, Color(0xFF34D399), "Escrow-protected payments")
                ProtectionLine(Icons.Default.Schedule, TradigooGoldLight, "24-hour inspection window")
                ProtectionLine(Icons.Default.LocalShipping, Color(0xFF93C5FD), "OTP-verified dispatch & delivery")
            }
        }
        Box(
            Modifier
                .fillMaxWidth()
                .height(2.dp)
                .background(TradigooGold)
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp)
        ) {
            if (activeOrder != null) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(TradigooSurface)
                        .border(1.dp, TradigooCardBorder, RoundedCornerShape(12.dp))
                        .clickable { onNavigateToOrders() }
                        .padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ProductThumbnail(
                        imageUrl = activeOrder.imageUrl,
                        contentDescription = activeOrder.productName,
                        size = 40.dp,
                        cornerRadius = 8.dp
                    )
                    Spacer(Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Active order: ${activeOrder.productName}",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = TradigooTextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${activeOrder.normalizedStatus().replace('_', ' ').replaceFirstChar { it.uppercase() }} · ${formatInr(activeOrder.totalAmount)}",
                            fontSize = 11.sp,
                            color = TradigooTextTertiary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Text("Track", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TradigooBlue)
                    Icon(Icons.Default.ArrowForward, contentDescription = null, tint = TradigooBlue, modifier = Modifier.size(14.dp))
                }
            }

            // Shop by Category — visual tiles
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                WebSectionHeader(title = "Shop by Category", actionLabel = "All Categories", onAction = onNavigateToDiscover)
                HomeCategories.chunked(4).forEach { rowCats ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        rowCats.forEach { cat ->
                            CategoryTile(
                                name = cat,
                                count = categoryCounts[cat.lowercase()] ?: 0,
                                onClick = { onCategorySelected(cat) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }

            // Featured wholesale picks
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                WebSectionHeader(
                    title = "Featured Wholesale Picks",
                    subtitle = "Live inventory with transparent MOQ pricing & GST breakdown",
                    actionLabel = "View All",
                    onAction = onNavigateToDiscover
                )
                when {
                    isLoading && products.isEmpty() -> Box(
                        Modifier
                            .fillMaxWidth()
                            .padding(32.dp),
                        contentAlignment = Alignment.Center
                    ) { CircularProgressIndicator(color = TradigooNavy) }

                    products.isEmpty() -> EmptyCatalogCard(onRefresh)

                    else -> featured.forEach { row ->
                        ProductGridRow(row, onProductClick, onWholesalerClick, onAddToCart)
                    }
                }
            }

            // Discover wholesalers
            if (liveSuppliers.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    WebSectionHeader(
                        title = "Discover Wholesalers",
                        subtitle = "Business profiles, credentials, and full supplier catalogues"
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(liveSuppliers, key = { it.key }) { (sellerId, sellerItems) ->
                            WholesalerCard(
                                items = sellerItems,
                                onClick = { onWholesalerClick(sellerId) }
                            )
                        }
                    }
                }
            }

            if (newest.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    WebSectionHeader(
                        title = "Recently Added Arrivals",
                        subtitle = "Fresh stock newly listed by suppliers",
                        actionLabel = "See More",
                        onAction = onNavigateToDiscover
                    )
                    newest.forEach { row ->
                        ProductGridRow(row, onProductClick, onWholesalerClick, onAddToCart)
                    }
                }
            }

            Spacer(Modifier.height(64.dp))
        }
    }
}

@Composable
private fun ProtectionLine(icon: ImageVector, tint: Color, text: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(14.dp))
        Spacer(Modifier.width(6.dp))
        Text(text, fontSize = 12.sp, color = Color(0xFFCBD5E1))
    }
}

@Composable
private fun CategoryTile(name: String, count: Int, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(TradigooSurface)
            .border(1.dp, TradigooCardBorder, RoundedCornerShape(12.dp))
            .clickable { onClick() }
            .padding(vertical = 10.dp, horizontal = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(TradigooSurfaceElevated),
            contentAlignment = Alignment.Center
        ) {
            Icon(categoryIcon(name), contentDescription = null, tint = TradigooBlue, modifier = Modifier.size(20.dp))
        }
        Text(
            text = name,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            color = TradigooTextPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center
        )
        if (count > 0) {
            Text(
                text = "$count ${if (count == 1) "listing" else "listings"}",
                fontSize = 9.5.sp,
                color = TradigooTextTertiary,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun WholesalerCard(items: List<Product>, onClick: () -> Unit) {
    val first = items.first()
    val name = first.sellerBusinessName?.takeIf { it.isNotBlank() }
        ?: first.sellerName?.takeIf { it.isNotBlank() }
        ?: "Wholesaler"
    Column(
        modifier = Modifier
            .width(240.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(TradigooSurface)
            .border(1.dp, TradigooCardBorder, RoundedCornerShape(16.dp))
            .clickable { onClick() }
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(verticalAlignment = Alignment.Top) {
            SellerAvatar(name, first.sellerImageUrl, size = 44)
            Spacer(Modifier.width(10.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = name,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    if (first.sellerGstVerified) {
                        Spacer(Modifier.width(4.dp))
                        Icon(Icons.Default.VerifiedUser, contentDescription = "GST Verified", tint = TradigooEmerald, modifier = Modifier.size(14.dp))
                    }
                }
                if (!first.sellerLocation.isNullOrBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 2.dp)) {
                        Icon(Icons.Default.LocationOn, contentDescription = null, tint = TradigooTextTertiary, modifier = Modifier.size(11.dp))
                        Spacer(Modifier.width(3.dp))
                        Text(first.sellerLocation, fontSize = 11.sp, color = TradigooTextTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
                if (!first.sellerBusinessType.isNullOrBlank()) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 1.dp)) {
                        Icon(Icons.Default.Business, contentDescription = null, tint = TradigooTextTertiary, modifier = Modifier.size(11.dp))
                        Spacer(Modifier.width(3.dp))
                        Text(first.sellerBusinessType, fontSize = 11.sp, color = TradigooTextTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
        }
        HorizontalDivider(color = TradigooSurfaceElevated)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                text = "${items.size} ${if (items.size == 1) "listing" else "listings"}",
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = TradigooTextPrimary,
                modifier = Modifier.weight(1f)
            )
            Text("View Profile", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TradigooBlue)
            Icon(Icons.Default.ArrowForward, contentDescription = null, tint = TradigooBlue, modifier = Modifier.size(13.dp))
        }
    }
}

@Composable
private fun EmptyCatalogCard(onRefresh: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(TradigooSurface)
            .border(1.dp, TradigooCardBorder, RoundedCornerShape(16.dp))
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Icon(Icons.Default.Storefront, contentDescription = null, tint = TradigooTextTertiary, modifier = Modifier.size(32.dp))
        Text("No active wholesale products yet", style = MaterialTheme.typography.titleSmall, color = TradigooTextPrimary)
        Text(
            "Verified wholesalers are publishing inventory. Check back soon.",
            fontSize = 12.sp,
            color = TradigooTextTertiary,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(4.dp))
        OutlinedButton(onClick = onRefresh, shape = RoundedCornerShape(10.dp)) {
            Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(14.dp), tint = TradigooNavy)
            Spacer(Modifier.width(6.dp))
            Text("Retry", color = TradigooNavy, fontWeight = FontWeight.SemiBold)
        }
    }
}
