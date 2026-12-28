package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.SubcomposeAsyncImage
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.ui.components.ProductThumbnail
import com.tradigoo.app.ui.components.TradigooTrustScore
import com.tradigoo.app.ui.components.formatInr
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerWholesalerProfileScreen(
    sellerId: String,
    allProducts: List<Product>,
    trustScore: ApiTrustScoreResponse?,
    isLoadingTrust: Boolean,
    onBack: () -> Unit,
    onSelectProduct: (Product) -> Unit,
    onQuickAddToCart: (Product) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }

    val sellerProducts = remember(sellerId, allProducts) {
        allProducts.filter { it.sellerId == sellerId }
    }
    val filteredProducts = remember(sellerProducts, searchQuery) {
        val q = searchQuery.trim()
        if (q.isBlank()) sellerProducts
        else sellerProducts.filter {
            it.name.contains(q, ignoreCase = true) ||
                it.category.contains(q, ignoreCase = true)
        }
    }

    val sample = sellerProducts.firstOrNull()
    val businessName = sample?.sellerBusinessName
        ?.takeIf { it.isNotBlank() }
        ?: sample?.sellerName?.takeIf { it.isNotBlank() }
        ?: "Wholesaler Profile Unavailable"
    val hasSellerName = !sample?.sellerBusinessName.isNullOrBlank() || !sample?.sellerName.isNullOrBlank()
    val businessType = sample?.sellerBusinessType?.takeIf { it.isNotBlank() }
    val businessDescription = sample?.sellerDescription?.takeIf { it.isNotBlank() }
    val sellerImageUrl = sample?.sellerImageUrl?.takeIf { it.isNotBlank() }
    val yearsInBusiness = sample?.sellerYearsInBusiness?.takeIf { it > 0 }
    val memberSinceYear = sample?.sellerCreatedAt?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
    val location = sample?.sellerLocation?.takeIf { it.isNotBlank() }
    val gstVerified = trustScore?.takeIf { it.userId == sellerId }?.gstVerified ?: (sample?.sellerGstVerified == true)
    val categories = remember(sellerProducts) {
        sellerProducts.map { it.category }.filter { it.isNotBlank() }.distinct()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Header Navigation Bar
        Surface(
            color = TradigooSurface,
            shadowElevation = 1.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = "Back",
                        tint = TradigooNavy
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "WHOLESALER PROFILE",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooGoldDark,
                        letterSpacing = 0.8.sp
                    )
                    Text(
                        text = businessName,
                        fontSize = 15.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Storefront Hero Card
            item(key = "storefront_hero") {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = Color.Transparent)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(TradigooBrandGradient)
                            .padding(18.dp)
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    modifier = Modifier
                                        .size(56.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(Color.White.copy(alpha = 0.14f)),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (hasSellerName && sellerImageUrl != null) {
                                        SubcomposeAsyncImage(
                                            model = sellerImageUrl,
                                            contentDescription = businessName,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier.fillMaxSize()
                                        )
                                    } else {
                                        Text(
                                            text = if (hasSellerName) businessName.take(1).uppercase() else "?",
                                            fontSize = 22.sp,
                                            fontWeight = FontWeight.Bold,
                                            color = TradigooGoldLight
                                        )
                                    }
                                }
                                Spacer(modifier = Modifier.width(14.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = businessName,
                                        fontSize = 19.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    val subParts = buildList {
                                        businessType?.let { add(it) }
                                        location?.let { add(it) }
                                        if (yearsInBusiness != null) add("$yearsInBusiness ${if (yearsInBusiness == 1) "yr" else "yrs"} in business")
                                        else memberSinceYear?.let { add("Member since $it") }
                                    }
                                    if (subParts.isNotEmpty()) {
                                        Spacer(modifier = Modifier.height(3.dp))
                                        Text(
                                            text = subParts.joinToString(" · "),
                                            fontSize = 12.sp,
                                            color = Color.White.copy(alpha = 0.88f),
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }

                            if (businessDescription != null) {
                                Text(
                                    text = businessDescription,
                                    fontSize = 12.5.sp,
                                    lineHeight = 18.sp,
                                    color = Color.White.copy(alpha = 0.9f),
                                    maxLines = 4,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(
                                            if (gstVerified) TradigooEmerald.copy(alpha = 0.25f)
                                            else Color.White.copy(alpha = 0.14f)
                                        )
                                        .padding(horizontal = 9.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = if (gstVerified) "GST Verified" else "Verification Pending",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (gstVerified) Color(0xFFBBF7D0) else Color.White
                                    )
                                }
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(Color.White.copy(alpha = 0.14f))
                                        .padding(horizontal = 9.dp, vertical = 4.dp)
                                ) {
                                    Text(
                                        text = "${sellerProducts.size} Active Listings",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = TradigooGoldLight
                                    )
                                }
                            }

                            if (categories.isNotEmpty()) {
                                Text(
                                    text = "Deals in: ${categories.joinToString(" · ")}",
                                    fontSize = 11.5.sp,
                                    color = Color.White.copy(alpha = 0.82f),
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }

            // Authoritative Wholesaler Tradigoo Trust Score
            item(key = "trust_score") {
                if (isLoadingTrust && trustScore == null) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 12.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(color = TradigooNavy, modifier = Modifier.size(24.dp))
                    }
                } else {
                    TradigooTrustScore(
                        trustScore = trustScore?.takeIf { it.userId == sellerId },
                        activeListings = sellerProducts.size,
                        gstVerifiedFallback = gstVerified
                    )
                }
            }

            // Privacy-safe escrow note
            item(key = "escrow_note") {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                    border = BorderStroke(1.dp, TradigooCardBorder)
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Shield,
                            contentDescription = null,
                            tint = TradigooEmerald,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = "Direct contact details stay protected. Place orders through Tradigoo Escrow for OTP delivery verification and 24-hour inspection.",
                            fontSize = 12.sp,
                            color = TradigooTextSecondary,
                            lineHeight = 17.sp
                        )
                    }
                }
            }

            // Supplier Catalogue Header + Search
            item(key = "catalogue_header") {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Supplier Catalogue (${filteredProducts.size})",
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooTextPrimary
                    )
                    if (sellerProducts.size > 2) {
                        OutlinedTextField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            placeholder = { Text("Search this supplier's products...", fontSize = 13.sp) },
                            leadingIcon = {
                                Icon(Icons.Default.Search, contentDescription = null, tint = TradigooNavy, modifier = Modifier.size(18.dp))
                            },
                            singleLine = true,
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = TradigooSurface,
                                unfocusedContainerColor = TradigooSurface,
                                focusedBorderColor = TradigooNavy,
                                unfocusedBorderColor = TradigooCardBorder
                            ),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }

            if (filteredProducts.isEmpty()) {
                item(key = "empty_catalogue") {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                        border = BorderStroke(1.dp, TradigooCardBorder)
                    ) {
                        Text(
                            text = "No matching public listings from this wholesaler.",
                            fontSize = 13.sp,
                            color = TradigooTextSecondary,
                            modifier = Modifier.padding(20.dp)
                        )
                    }
                }
            } else {
                items(filteredProducts, key = { it.id }) { product ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onSelectProduct(product) },
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                        border = BorderStroke(1.dp, TradigooCardBorder)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(12.dp),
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
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = TradigooTextPrimary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${product.category} · MOQ ${product.minOrderQuantity} ${product.unit}",
                                    fontSize = 11.5.sp,
                                    color = TradigooTextSecondary
                                )
                                Text(
                                    text = "${formatInr(product.basePrice)} / ${product.unit}",
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Black,
                                    color = TradigooNavy
                                )
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            Button(
                                onClick = { onQuickAddToCart(product) },
                                shape = RoundedCornerShape(10.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                            ) {
                                Text("Add", fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
    }
}
