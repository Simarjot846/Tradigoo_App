package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material.icons.outlined.AddShoppingCart
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.Storefront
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
import coil.compose.SubcomposeAsyncImage
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.TaxCalculator
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerProductDetailScreen(
    product: Product,
    allProducts: List<Product>,
    wholesalerTrustScore: ApiTrustScoreResponse?,
    isActionLoading: Boolean = false,
    onBack: () -> Unit,
    onAddToCart: (Product, Int) -> Unit,
    onBuyNow: (Product, Int) -> Unit,
    onOpenWholesaler: (String) -> Unit,
    onSelectProduct: (Product) -> Unit
) {
    val moq = product.minOrderQuantity.coerceAtLeast(1)
    var quantity by remember(product.id) { mutableStateOf(moq) }
    val pricing = TaxCalculator.calculateItemPricing(product.basePrice, quantity, product.category)
    val gstSlab = TaxCalculator.getGstRateForCategory(product.category)

    val moreFromSeller = remember(product.id, product.sellerId, allProducts) {
        if (product.sellerId.isNullOrBlank()) emptyList()
        else allProducts.filter { it.sellerId == product.sellerId && it.id != product.id }.take(6)
    }

    val trustPoints = wholesalerTrustScore?.takeIf { it.userId == product.sellerId }?.score
        ?: product.sellerTrustScore
    val completedOrders = wholesalerTrustScore?.takeIf { it.userId == product.sellerId }?.completedOrders
        ?: product.sellerSuccessfulOrders

    val sellerDisplayName = product.sellerBusinessName?.takeIf { it.isNotBlank() }
        ?: product.sellerName?.takeIf { it.isNotBlank() }
    val hasSellerProfile = !product.sellerId.isNullOrBlank() && sellerDisplayName != null
    val memberSinceYear = product.sellerCreatedAt?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }

    val scrollState = rememberScrollState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(scrollState)
                .padding(bottom = TradigooSpacing.lg)
        ) {
            // Clean Full-Width Product Media Frame with Overlay Back Button
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TradigooSurface)
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(276.dp)
                        .background(TradigooImagePlaceholder),
                    contentAlignment = Alignment.Center
                ) {
                    TradigooProductImage(
                        imageUrl = product.imageUrl,
                        contentDescription = product.name,
                        cornerRadius = 0.dp,
                        showBorder = false,
                        placeholderIconSize = 52.dp,
                        modifier = Modifier.fillMaxSize()
                    )

                    // Floating Circular Back Button
                    Surface(
                        onClick = onBack,
                        shape = CircleShape,
                        color = TradigooSurface.copy(alpha = 0.94f),
                        border = BorderStroke(TradigooBorder.hairline, TradigooCardBorder),
                        shadowElevation = TradigooElevation.raised,
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .statusBarsPadding()
                            .padding(TradigooSpacing.md)
                            .size(38.dp)
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Back",
                                tint = TradigooNavy,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                    }

                    // Availability / GST badge overlay bottom-left
                    if (product.isActive) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier
                                .align(Alignment.BottomStart)
                                .padding(TradigooSpacing.md)
                        ) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(TradigooRadius.xs))
                                    .background(TradigooEmeraldBg)
                                    .border(TradigooBorder.hairline, TradigooEmeraldBorder, RoundedCornerShape(TradigooRadius.xs))
                                    .padding(horizontal = TradigooSpacing.sm, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "In Stock",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TradigooEmeraldDark
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(TradigooRadius.xs))
                                    .background(TradigooNavy.copy(alpha = 0.86f))
                                    .padding(horizontal = TradigooSpacing.sm, vertical = 3.dp)
                            ) {
                                Text(
                                    text = "$gstSlab% GST",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TradigooSurface
                                )
                            }
                        }
                    }
                }
            }

            // Band 1: Product Title, Price & Key Trade Attributes
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TradigooSurface)
                    .padding(TradigooSpacing.lg),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                Text(
                    text = product.category.ifBlank { "Wholesale" }.uppercase(),
                    style = TradigooTextStyles.eyebrow,
                    color = TradigooGoldDark
                )

                Text(
                    text = product.name,
                    style = MaterialTheme.typography.headlineMedium,
                    color = TradigooTextPrimary
                )

                Row(
                    verticalAlignment = Alignment.Bottom,
                    modifier = Modifier.padding(top = 2.dp)
                ) {
                    Text(
                        text = formatInr(product.basePrice),
                        style = TradigooTextStyles.priceHero,
                        color = TradigooNavy
                    )
                    Text(
                        text = " / ${product.unit}",
                        style = MaterialTheme.typography.bodyLarge,
                        color = TradigooTextSecondary,
                        modifier = Modifier.padding(bottom = 2.dp)
                    )
                }

                // Compact Attribute Pills
                Row(
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm),
                    modifier = Modifier.padding(top = TradigooSpacing.xs)
                ) {
                    AttributePill(label = "MOQ", value = "$moq ${product.unit}")
                    AttributePill(label = "GST", value = "$gstSlab%")
                    if (!product.batchNumber.isNullOrBlank()) {
                        AttributePill(label = "Batch", value = product.batchNumber)
                    }
                }
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.sm))

            // Band 2: Quantity Selection & Live Escrow Total Breakdown
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TradigooSurface)
                    .padding(TradigooSpacing.lg),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Order Quantity",
                            style = MaterialTheme.typography.titleMedium,
                            color = TradigooTextPrimary
                        )
                        Text(
                            text = "Minimum $moq ${product.unit}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextTertiary
                        )
                    }
                    TradigooQuantitySelector(
                        quantity = quantity,
                        min = moq,
                        unit = product.unit,
                        onQuantityChange = { quantity = it }
                    )
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(TradigooRadius.md))
                        .background(TradigooSurfaceSubtle)
                        .border(TradigooBorder.hairline, TradigooDivider, RoundedCornerShape(TradigooRadius.md))
                        .padding(TradigooSpacing.md),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    DetailPriceRow("Taxable Subtotal ($quantity ${product.unit})", formatInr(pricing.taxableAmount))
                    DetailPriceRow("GST ($gstSlab% slab)", formatInr(pricing.gstAmount))
                    HorizontalDivider(color = TradigooDivider, modifier = Modifier.padding(vertical = 2.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Estimated Escrow Total",
                            style = MaterialTheme.typography.titleSmall,
                            color = TradigooTextPrimary
                        )
                        Text(
                            text = formatInr(pricing.totalAmount),
                            style = TradigooTextStyles.priceMedium,
                            color = TradigooNavy
                        )
                    }
                }

                TradigooInfoStrip(
                    icon = Icons.Outlined.Shield,
                    text = "Protected by Tradigoo Escrow until delivery OTP & 24h inspection.",
                    containerColor = TradigooEmeraldBg,
                    borderColor = TradigooEmeraldBorder,
                    contentColor = TradigooEmeraldDark,
                    iconTint = TradigooEmerald
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.sm))

            // Band 3: Compact "Sold by" Wholesaler Section (opens real Wholesaler Profile)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TradigooSurface)
                    .padding(TradigooSpacing.lg),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                Text(
                    text = "SOLD BY",
                    style = TradigooTextStyles.eyebrow
                )

                if (hasSellerProfile && sellerDisplayName != null) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(TradigooRadius.lg))
                            .background(TradigooSurfaceSubtle)
                            .border(TradigooBorder.hairline, TradigooCardBorder, RoundedCornerShape(TradigooRadius.lg))
                            .clickable { onOpenWholesaler(product.sellerId!!) }
                            .padding(TradigooSpacing.cardPadding),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(TradigooRadius.md))
                                .background(TradigooNavy),
                            contentAlignment = Alignment.Center
                        ) {
                            if (!product.sellerImageUrl.isNullOrBlank()) {
                                SubcomposeAsyncImage(
                                    model = product.sellerImageUrl,
                                    contentDescription = sellerDisplayName,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                            } else {
                                Text(
                                    text = sellerDisplayName.take(1).uppercase(),
                                    style = MaterialTheme.typography.titleLarge,
                                    color = TradigooGoldLight
                                )
                            }
                        }

                        Spacer(modifier = Modifier.width(TradigooSpacing.md))

                        Column(modifier = Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = sellerDisplayName,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = TradigooTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                if (product.sellerGstVerified) {
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Icon(
                                        imageVector = Icons.Default.VerifiedUser,
                                        contentDescription = "GST Verified",
                                        tint = TradigooEmerald,
                                        modifier = Modifier.size(14.dp)
                                    )
                                }
                            }

                            val metaParts = buildList {
                                product.sellerBusinessType?.takeIf { it.isNotBlank() }?.let { add(it) }
                                product.sellerLocation?.takeIf { it.isNotBlank() }?.let { add(it) }
                                val yrs = product.sellerYearsInBusiness
                                if (yrs != null && yrs > 0) add("$yrs yr${if (yrs == 1) "" else "s"}")
                                else memberSinceYear?.let { add("Since $it") }
                            }
                            if (metaParts.isNotEmpty()) {
                                Text(
                                    text = metaParts.joinToString(" · "),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            if (trustPoints != null || (completedOrders ?: 0) > 0) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                                    modifier = Modifier.padding(top = 3.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.WorkspacePremium,
                                        contentDescription = null,
                                        tint = TradigooGoldDark,
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Text(
                                        text = buildString {
                                            if (trustPoints != null) append("Trust $trustPoints pts")
                                            if (trustPoints != null && (completedOrders ?: 0) > 0) append(" · ")
                                            if ((completedOrders ?: 0) > 0) append("$completedOrders orders")
                                        },
                                        style = MaterialTheme.typography.labelSmall,
                                        color = TradigooGoldDark
                                    )
                                }
                            }
                        }

                        Icon(
                            imageVector = Icons.Default.ChevronRight,
                            contentDescription = "Open wholesaler profile",
                            tint = TradigooTextTertiary,
                            modifier = Modifier.size(TradigooIconSize.lg)
                        )
                    }
                } else {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Storefront,
                            contentDescription = null,
                            tint = TradigooTextTertiary,
                            modifier = Modifier.size(22.dp)
                        )
                        Text(
                            text = "Wholesaler profile currently unavailable.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = TradigooTextSecondary
                        )
                    }
                }
            }

            // Band 4: Description & Specifications
            if (product.description.isNotBlank() || !product.batchNumber.isNullOrBlank() || !product.expiryDate.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(TradigooSurface)
                        .padding(TradigooSpacing.lg),
                    verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    Text(
                        text = "Specifications",
                        style = MaterialTheme.typography.titleMedium,
                        color = TradigooTextPrimary
                    )
                    if (product.description.isNotBlank()) {
                        Text(
                            text = product.description,
                            style = MaterialTheme.typography.bodyMedium,
                            color = TradigooTextSecondary
                        )
                    }
                    if (!product.batchNumber.isNullOrBlank() || !product.expiryDate.isNullOrBlank()) {
                        HorizontalDivider(color = TradigooDivider, modifier = Modifier.padding(vertical = 2.dp))
                        if (!product.batchNumber.isNullOrBlank()) {
                            DetailPriceRow("Batch Number", product.batchNumber)
                        }
                        if (!product.expiryDate.isNullOrBlank()) {
                            DetailPriceRow("Expiry Date", product.expiryDate)
                        }
                    }
                }
            }

            // Band 5: More from this Wholesaler (consistent aspect ratio using TradigooProductGridCard)
            if (moreFromSeller.isNotEmpty()) {
                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(TradigooSurface)
                        .padding(vertical = TradigooSpacing.lg),
                    verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
                ) {
                    TradigooSectionHeader(
                        title = "More from this Wholesaler",
                        actionText = if (hasSellerProfile) "View store" else null,
                        onActionClick = if (hasSellerProfile) {
                            { onOpenWholesaler(product.sellerId!!) }
                        } else null,
                        modifier = Modifier.padding(horizontal = TradigooSpacing.lg)
                    )
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = TradigooSpacing.lg),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
                    ) {
                        items(moreFromSeller, key = { it.id }) { related ->
                            TradigooProductGridCard(
                                product = related,
                                onClick = { onSelectProduct(related) },
                                onAddClick = { onAddToCart(related, related.minOrderQuantity.coerceAtLeast(1)) },
                                onWholesalerClick = onOpenWholesaler,
                                modifier = Modifier.width(158.dp)
                            )
                        }
                    }
                }
            }
        }

        // Sticky Bottom Checkout / Action Bar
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
                        .padding(horizontal = TradigooSpacing.lg, vertical = TradigooSpacing.md),
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.padding(end = TradigooSpacing.xs)) {
                        Text(
                            text = formatInr(pricing.totalAmount),
                            style = TradigooTextStyles.priceMedium,
                            color = TradigooNavy,
                            maxLines = 1
                        )
                        Text(
                            text = "incl. GST",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                            color = TradigooTextTertiary,
                            maxLines = 1
                        )
                    }

                    TradigooOutlineButton(
                        text = "Add Cart",
                        leadingIcon = Icons.Outlined.AddShoppingCart,
                        borderColor = TradigooNavy,
                        contentColor = TradigooNavy,
                        enabled = !isActionLoading,
                        height = 44.dp,
                        onClick = { onAddToCart(product, quantity) },
                        modifier = Modifier.weight(1f)
                    )

                    TradigooPrimaryButton(
                        text = "Buy Now",
                        enabled = !isActionLoading,
                        isLoading = isActionLoading,
                        height = 44.dp,
                        onClick = { onBuyNow(product, quantity) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    }
}

@Composable
private fun AttributePill(label: String, value: String) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        modifier = Modifier
            .clip(RoundedCornerShape(TradigooRadius.xs))
            .background(TradigooSurfaceSubtle)
            .border(TradigooBorder.hairline, TradigooCardBorder, RoundedCornerShape(TradigooRadius.xs))
            .padding(horizontal = TradigooSpacing.sm, vertical = 4.dp)
    ) {
        Text(
            text = "$label:",
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
            color = TradigooTextTertiary
        )
        Text(
            text = value,
            style = MaterialTheme.typography.labelSmall,
            color = TradigooTextPrimary
        )
    }
}

@Composable
private fun DetailPriceRow(label: String, value: String) {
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
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium,
            color = TradigooTextPrimary
        )
    }
}
