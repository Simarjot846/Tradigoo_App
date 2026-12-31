package com.tradigoo.app.ui.screens.retailer

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.SubcomposeAsyncImage
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.data.api.ApiWholesalerSummary
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*
import kotlin.math.roundToInt

/**
 * Compact Wholesaler Storefront Profile viewed by Retailers.
 * Brings real supplier identity, compact Trust Score summary, and live catalog above the fold.
 */
@Composable
fun RetailerWholesalerProfileScreen(
    sellerId: String,
    wholesalerSummary: ApiWholesalerSummary? = null,
    allProducts: List<Product>,
    trustScore: ApiTrustScoreResponse?,
    isLoadingTrust: Boolean,
    onBack: () -> Unit,
    onSelectProduct: (Product) -> Unit,
    onQuickAddToCart: (Product) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var expandTrustDetails by remember { mutableStateOf(false) }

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
    val productRows = remember(filteredProducts) { filteredProducts.chunked(2) }

    val sample = sellerProducts.firstOrNull()
    val summaryName = wholesalerSummary?.businessName?.takeIf { it.isNotBlank() }
        ?: wholesalerSummary?.name?.takeIf { it.isNotBlank() }
    val sampleName = sample?.sellerBusinessName?.takeIf { it.isNotBlank() }
        ?: sample?.sellerName?.takeIf { it.isNotBlank() }
    val hasSellerName = summaryName != null || sampleName != null
    val businessName = summaryName ?: sampleName ?: "Wholesaler Profile Unavailable"
    val businessType = wholesalerSummary?.businessType?.takeIf { it.isNotBlank() }
        ?: sample?.sellerBusinessType?.takeIf { it.isNotBlank() }
    val businessDescription = wholesalerSummary?.businessDescription?.takeIf { it.isNotBlank() }
        ?: sample?.sellerDescription?.takeIf { it.isNotBlank() }
    val sellerImageUrl = wholesalerSummary?.profileImageUrl?.takeIf { it.isNotBlank() }
        ?: sample?.sellerImageUrl?.takeIf { it.isNotBlank() }
    val yearsInBusiness = wholesalerSummary?.yearsInBusiness?.takeIf { it > 0 }
        ?: sample?.sellerYearsInBusiness?.takeIf { it > 0 }
    val memberSinceYear = (wholesalerSummary?.createdAt ?: sample?.sellerCreatedAt)
        ?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
    val location = wholesalerSummary?.location?.takeIf { it.isNotBlank() }
        ?: sample?.sellerLocation?.takeIf { it.isNotBlank() }
    val liveTrust = trustScore?.takeIf { it.userId == sellerId }
    val gstVerified = liveTrust?.gstVerified
        ?: wholesalerSummary?.gstVerified
        ?: (sample?.sellerGstVerified == true)
    val categories = remember(sellerProducts, wholesalerSummary) {
        val fromProds = sellerProducts.map { it.category }.filter { it.isNotBlank() }.distinct()
        if (fromProds.isNotEmpty()) fromProds else wholesalerSummary?.categories.orEmpty()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        TradigooTopBar(
            title = businessName,
            subtitle = "Wholesaler Storefront",
            canNavigateBack = true,
            onNavigateBack = onBack
        )

        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            contentPadding = PaddingValues(
                start = TradigooSpacing.screenHorizontal,
                end = TradigooSpacing.screenHorizontal,
                top = TradigooSpacing.md,
                bottom = TradigooSpacing.xxl
            ),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            // Compact Storefront Identity Header (white hairline surface — no giant navy block)
            item(key = "storefront_header") {
                TradigooCard(
                    cornerRadius = TradigooRadius.lg,
                    contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(50.dp)
                                .clip(RoundedCornerShape(TradigooRadius.md))
                                .background(TradigooNavy),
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
                                    style = MaterialTheme.typography.headlineSmall,
                                    color = TradigooGoldLight
                                )
                            }
                        }

                        Spacer(modifier = Modifier.width(TradigooSpacing.md))

                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = businessName,
                                    style = MaterialTheme.typography.titleLarge,
                                    color = TradigooTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                if (gstVerified) {
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Icon(
                                        imageVector = Icons.Default.VerifiedUser,
                                        contentDescription = "GST Verified",
                                        tint = TradigooEmerald,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                            }

                            val subParts = buildList {
                                businessType?.let { add(it) }
                                if (yearsInBusiness != null) add("$yearsInBusiness yr${if (yearsInBusiness == 1) "" else "s"}")
                                else memberSinceYear?.let { add("Since $it") }
                            }
                            if (subParts.isNotEmpty()) {
                                Text(
                                    text = subParts.joinToString(" · "),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextSecondary
                                )
                            }
                            if (location != null) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(top = 2.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.LocationOn,
                                        contentDescription = null,
                                        tint = TradigooTextTertiary,
                                        modifier = Modifier.size(12.dp)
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
                        }
                    }

                    if (businessDescription != null) {
                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                        Text(
                            text = businessDescription,
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary,
                            maxLines = 3,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Spacer(modifier = Modifier.height(TradigooSpacing.md))

                    Row(horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.xs))
                                .background(if (gstVerified) TradigooEmeraldBg else TradigooSurfaceElevated)
                                .border(
                                    TradigooBorder.hairline,
                                    if (gstVerified) TradigooEmeraldBorder else TradigooCardBorder,
                                    RoundedCornerShape(TradigooRadius.xs)
                                )
                                .padding(horizontal = TradigooSpacing.sm, vertical = 3.dp)
                        ) {
                            Text(
                                text = if (gstVerified) "GST Verified" else "Verification Pending",
                                style = MaterialTheme.typography.labelSmall,
                                color = if (gstVerified) TradigooEmeraldDark else TradigooTextSecondary
                            )
                        }
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.xs))
                                .background(TradigooNavyBg)
                                .padding(horizontal = TradigooSpacing.sm, vertical = 3.dp)
                        ) {
                            Text(
                                text = "${sellerProducts.size} Active Listing${if (sellerProducts.size == 1) "" else "s"}",
                                style = MaterialTheme.typography.labelSmall,
                                color = TradigooNavy
                            )
                        }
                    }

                    if (categories.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                        Text(
                            text = "Categories: ${categories.joinToString(" · ")}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextTertiary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            // Compact Expandable Trust Score Summary (keeps catalogue near the fold)
            item(key = "compact_trust_score") {
                val score = liveTrust?.score ?: sample?.sellerTrustScore
                val completed = liveTrust?.completedOrders ?: sample?.sellerSuccessfulOrders ?: 0
                val total = liveTrust?.totalOrders ?: completed
                val disputed = liveTrust?.disputedOrders ?: 0
                val rate = if (total > 0) ((completed.toFloat() / total.toFloat()) * 100f).roundToInt().coerceIn(0, 100) else 0

                TradigooCard(
                    cornerRadius = TradigooRadius.lg,
                    contentPadding = PaddingValues(TradigooSpacing.cardPadding),
                    onClick = { expandTrustDetails = !expandTrustDetails }
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm),
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(RoundedCornerShape(TradigooRadius.md))
                                    .background(TradigooGoldBg)
                                    .border(TradigooBorder.hairline, TradigooGoldBorder, RoundedCornerShape(TradigooRadius.md)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Default.WorkspacePremium,
                                    contentDescription = null,
                                    tint = TradigooGoldDark,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                            Column {
                                Text(
                                    text = "Tradigoo Trust Score",
                                    style = MaterialTheme.typography.titleSmall,
                                    color = TradigooTextPrimary
                                )
                                Text(
                                    text = when {
                                        isLoadingTrust && liveTrust == null -> "Loading live record..."
                                        total > 0 -> "$rate% fulfillment · $completed/$total orders"
                                        else -> "No completed orders yet"
                                    },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextSecondary
                                )
                            }
                        }

                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = "${score ?: 0} pts",
                                style = TradigooTextStyles.priceCompact,
                                color = TradigooNavy
                            )
                            Spacer(modifier = Modifier.width(TradigooSpacing.xs))
                            Icon(
                                imageVector = if (expandTrustDetails) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                                contentDescription = "Toggle breakdown",
                                tint = TradigooTextTertiary,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                    }

                    AnimatedVisibility(visible = expandTrustDetails) {
                        Column(
                            modifier = Modifier.padding(top = TradigooSpacing.md),
                            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.xs)
                        ) {
                            HorizontalDivider(color = TradigooDivider)
                            Spacer(modifier = Modifier.height(2.dp))
                            TrustBreakdownMiniRow("Completed Orders (+50 pts each)", "$completed")
                            TrustBreakdownMiniRow("Disputed Orders (0 pts)", "$disputed")
                            TrustBreakdownMiniRow("GST Verification", if (gstVerified) "Verified" else "Pending")
                            Text(
                                text = liveTrust?.methodology
                                    ?: "Exactly +50 points for every successfully completed eligible order. Other orders earn 0 points.",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                                color = TradigooTextTertiary,
                                modifier = Modifier.padding(top = 4.dp)
                            )
                        }
                    }
                }
            }

            item(key = "escrow_strip") {
                TradigooInfoStrip(
                    icon = Icons.Outlined.Shield,
                    text = "Direct contact details stay protected. Order via Tradigoo Escrow for OTP & 24h inspection."
                )
            }

            // Catalogue Header + Search
            item(key = "catalogue_header") {
                Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)) {
                    TradigooSectionHeader(
                        title = "Supplier Catalogue",
                        subtitle = "${filteredProducts.size} product${if (filteredProducts.size == 1) "" else "s"}"
                    )
                    if (sellerProducts.size > 2) {
                        TradigooSearchField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            placeholder = "Search this supplier's products..."
                        )
                    }
                }
            }

            if (filteredProducts.isEmpty()) {
                item(key = "empty_catalogue") {
                    TradigooEmptyState(
                        icon = Icons.Outlined.Inventory2,
                        title = "No Matching Products",
                        message = "This wholesaler has no public listings matching your search."
                    )
                }
            } else {
                items(
                    items = productRows,
                    key = { row -> row.joinToString("-") { it.id } }
                ) { rowProducts ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
                    ) {
                        rowProducts.forEach { product ->
                            TradigooProductGridCard(
                                product = product,
                                onClick = { onSelectProduct(product) },
                                onAddClick = { onQuickAddToCart(product) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                        if (rowProducts.size == 1) {
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TrustBreakdownMiniRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            color = TradigooTextSecondary
        )
        Text(
            text = value,
            style = MaterialTheme.typography.labelSmall,
            color = TradigooTextPrimary
        )
    }
}
