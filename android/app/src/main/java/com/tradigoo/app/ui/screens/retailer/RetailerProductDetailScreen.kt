package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import com.tradigoo.app.domain.model.TaxCalculator
import com.tradigoo.app.ui.components.ProductThumbnail
import com.tradigoo.app.ui.components.TradigooQuantitySelector
import com.tradigoo.app.ui.components.formatInr
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerProductDetailScreen(
    product: Product,
    allProducts: List<Product>,
    wholesalerTrustScore: ApiTrustScoreResponse?,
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

    val scrollState = rememberScrollState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Slim Header Bar with Back Navigation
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
                        text = product.category.ifBlank { "Wholesale Product" },
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TradigooGoldDark,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = product.name,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                if (product.isActive) {
                    Box(
                        modifier = Modifier
                            .padding(end = 8.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(TradigooEmeraldBg)
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = "Available",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = TradigooEmeraldDark
                        )
                    }
                }
            }
        }

        // Scrollable Product Body
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(scrollState)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Product Hero Image
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(270.dp)
                    .background(TradigooNavyBg),
                contentAlignment = Alignment.Center
            ) {
                if (!product.imageUrl.isNullOrBlank()) {
                    SubcomposeAsyncImage(
                        model = product.imageUrl,
                        contentDescription = product.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                        loading = {
                            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                CircularProgressIndicator(
                                    color = TradigooNavy,
                                    modifier = Modifier.size(28.dp),
                                    strokeWidth = 2.5.dp
                                )
                            }
                        },
                        error = {
                            Icon(
                                imageVector = Icons.Default.Inventory2,
                                contentDescription = product.name,
                                tint = TradigooNavy.copy(alpha = 0.45f),
                                modifier = Modifier.size(64.dp)
                            )
                        }
                    )
                } else {
                    Icon(
                        imageVector = Icons.Default.Inventory2,
                        contentDescription = product.name,
                        tint = TradigooNavy.copy(alpha = 0.45f),
                        modifier = Modifier.size(64.dp)
                    )
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Core Identity & Pricing Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                    border = BorderStroke(1.dp, TradigooCardBorder)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = product.name,
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Bold,
                            color = TradigooTextPrimary,
                            lineHeight = 25.sp
                        )

                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(
                                text = formatInr(product.basePrice),
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Black,
                                color = TradigooNavy
                            )
                            Text(
                                text = " / ${product.unit}",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium,
                                color = TradigooTextSecondary,
                                modifier = Modifier.padding(bottom = 3.dp)
                            )
                        }

                        HorizontalDivider(color = TradigooCardBorder.copy(alpha = 0.6f))

                        // Trade Metrics Grid
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            MetricTile(
                                label = "MOQ",
                                value = "$moq ${product.unit}",
                                modifier = Modifier.weight(1f)
                            )
                            MetricTile(
                                label = "GST Slab",
                                value = "$gstSlab%",
                                modifier = Modifier.weight(1f)
                            )
                            MetricTile(
                                label = "Category",
                                value = product.category.ifBlank { "General" },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }

                // Quantity & Cost Breakdown Card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                    border = BorderStroke(1.dp, TradigooCardBorder)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Text(
                            text = "Select Wholesale Quantity",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            color = TradigooTextPrimary
                        )

                        TradigooQuantitySelector(
                            quantity = quantity,
                            min = moq,
                            unit = product.unit,
                            onQuantityChange = { quantity = it }
                        )

                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(TradigooBackground)
                                .padding(12.dp)
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                PriceRow("Taxable Subtotal ($quantity ${product.unit})", formatInr(pricing.taxableAmount))
                                PriceRow("Estimated GST ($gstSlab%)", formatInr(pricing.gstAmount))
                                HorizontalDivider(color = TradigooCardBorder, modifier = Modifier.padding(vertical = 2.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = "Escrow Total",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TradigooTextPrimary
                                    )
                                    Text(
                                        text = formatInr(pricing.totalAmount),
                                        fontSize = 16.sp,
                                        fontWeight = FontWeight.Black,
                                        color = TradigooNavy
                                    )
                                }
                            }
                        }

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Shield,
                                contentDescription = null,
                                tint = TradigooEmerald,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Funds stay protected in escrow until delivery OTP & 24h inspection.",
                                fontSize = 11.5.sp,
                                color = TradigooTextSecondary
                            )
                        }
                    }
                }

                // Dedicated "Sold By" Wholesaler Information Card
                val sellerDisplayName = product.sellerBusinessName?.takeIf { it.isNotBlank() }
                    ?: product.sellerName?.takeIf { it.isNotBlank() }
                val hasSellerProfile = !product.sellerId.isNullOrBlank() && sellerDisplayName != null
                val memberSinceYear = product.sellerCreatedAt?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }

                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                    border = BorderStroke(1.dp, TradigooCardBorder)
                ) {
                    Column(modifier = Modifier.fillMaxWidth()) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(TradigooNavy)
                                .padding(horizontal = 16.dp, vertical = 10.dp)
                        ) {
                            Text(
                                text = "SOLD BY",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = TradigooGoldLight,
                                letterSpacing = 1.sp
                            )
                        }

                        if (hasSellerProfile && sellerDisplayName != null) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(50.dp)
                                            .clip(RoundedCornerShape(12.dp))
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
                                                color = TradigooGoldLight,
                                                fontSize = 20.sp,
                                                fontWeight = FontWeight.Bold
                                            )
                                        }
                                    }
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(
                                                text = sellerDisplayName,
                                                fontSize = 16.sp,
                                                fontWeight = FontWeight.Bold,
                                                color = TradigooTextPrimary,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f, fill = false)
                                            )
                                            if (product.sellerGstVerified) {
                                                Spacer(modifier = Modifier.width(5.dp))
                                                Icon(
                                                    imageVector = Icons.Default.VerifiedUser,
                                                    contentDescription = "GST Verified",
                                                    tint = TradigooEmerald,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                            }
                                        }
                                        val metaParts = buildList {
                                            product.sellerBusinessType?.takeIf { it.isNotBlank() }?.let { add(it) }
                                            product.sellerLocation?.takeIf { it.isNotBlank() }?.let { add(it) }
                                            val yrs = product.sellerYearsInBusiness
                                            if (yrs != null && yrs > 0) add("$yrs ${if (yrs == 1) "yr" else "yrs"} in business")
                                            else memberSinceYear?.let { add("Since $it") }
                                        }
                                        if (metaParts.isNotEmpty()) {
                                            Text(
                                                text = metaParts.joinToString(" · "),
                                                fontSize = 12.sp,
                                                color = TradigooTextSecondary,
                                                maxLines = 2,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                }

                                if (!product.sellerDescription.isNullOrBlank()) {
                                    Text(
                                        text = product.sellerDescription,
                                        fontSize = 12.5.sp,
                                        lineHeight = 18.sp,
                                        color = TradigooTextSecondary,
                                        maxLines = 3,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }

                                if (trustPoints != null || (product.sellerSuccessfulOrders ?: 0) > 0) {
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(TradigooGoldBg)
                                            .padding(horizontal = 12.dp, vertical = 9.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Default.WorkspacePremium,
                                                contentDescription = null,
                                                tint = TradigooGoldDark,
                                                modifier = Modifier.size(17.dp)
                                            )
                                            Text(
                                                text = "Tradigoo Trust Score",
                                                fontSize = 12.5.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = TradigooNavy
                                            )
                                        }
                                        val completed = wholesalerTrustScore?.takeIf { it.userId == product.sellerId }?.completedOrders
                                            ?: product.sellerSuccessfulOrders
                                        Text(
                                            text = if (trustPoints != null) "$trustPoints pts" else "${completed ?: 0} orders",
                                            fontSize = 13.5.sp,
                                            fontWeight = FontWeight.Black,
                                            color = TradigooNavy
                                        )
                                    }
                                }

                                Button(
                                    onClick = { onOpenWholesaler(product.sellerId!!) },
                                    modifier = Modifier.fillMaxWidth(),
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Storefront,
                                        contentDescription = null,
                                        tint = TradigooGoldLight,
                                        modifier = Modifier.size(17.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = "View Wholesaler Profile",
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color.White
                                    )
                                }
                            }
                        } else {
                            Row(
                                modifier = Modifier.padding(16.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Storefront,
                                    contentDescription = null,
                                    tint = TradigooTextTertiary,
                                    modifier = Modifier.size(28.dp)
                                )
                                Column {
                                    Text(
                                        text = "Wholesaler profile currently unavailable",
                                        fontSize = 13.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = TradigooTextPrimary
                                    )
                                    Text(
                                        text = "No placeholder supplier details are shown.",
                                        fontSize = 12.sp,
                                        color = TradigooTextSecondary
                                    )
                                }
                            }
                        }
                    }
                }

                // Product Description & Specifications
                if (product.description.isNotBlank() || !product.batchNumber.isNullOrBlank() || !product.expiryDate.isNullOrBlank()) {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                        border = BorderStroke(1.dp, TradigooCardBorder)
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                text = "Description & Specifications",
                                fontSize = 14.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = TradigooTextPrimary
                            )
                            if (product.description.isNotBlank()) {
                                Text(
                                    text = product.description,
                                    fontSize = 13.sp,
                                    lineHeight = 19.sp,
                                    color = TradigooTextSecondary
                                )
                            }
                            if (!product.batchNumber.isNullOrBlank()) {
                                PriceRow("Batch Number", product.batchNumber)
                            }
                            if (!product.expiryDate.isNullOrBlank()) {
                                PriceRow("Expiry Date", product.expiryDate)
                            }
                        }
                    }
                }

                // More from this Wholesaler
                if (moreFromSeller.isNotEmpty()) {
                    Text(
                        text = "More from this Wholesaler",
                        fontSize = 15.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooTextPrimary
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(moreFromSeller, key = { it.id }) { related ->
                            Card(
                                modifier = Modifier
                                    .width(156.dp)
                                    .clickable { onSelectProduct(related) },
                                shape = RoundedCornerShape(14.dp),
                                colors = CardDefaults.cardColors(containerColor = TradigooSurface),
                                border = BorderStroke(1.dp, TradigooCardBorder)
                            ) {
                                Column(modifier = Modifier.padding(10.dp)) {
                                    ProductThumbnail(
                                        imageUrl = related.imageUrl,
                                        contentDescription = related.name,
                                        size = 136.dp,
                                        cornerRadius = 10.dp,
                                        modifier = Modifier.fillMaxWidth()
                                    )
                                    Spacer(modifier = Modifier.height(8.dp))
                                    Text(
                                        text = related.name,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TradigooTextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${formatInr(related.basePrice)}/${related.unit}",
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TradigooNavy
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Sticky Bottom Action Bar
        Surface(
            color = TradigooSurface,
            shadowElevation = 8.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                OutlinedButton(
                    onClick = { onAddToCart(product, quantity) },
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.5.dp, TradigooNavy)
                ) {
                    Icon(
                        imageVector = Icons.Default.AddShoppingCart,
                        contentDescription = null,
                        tint = TradigooNavy,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Add to Cart",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooNavy,
                        maxLines = 1
                    )
                }

                Button(
                    onClick = { onBuyNow(product, quantity) },
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                ) {
                    Text(
                        text = "Buy Now",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color.White,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
private fun MetricTile(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(TradigooBackground)
            .padding(horizontal = 10.dp, vertical = 8.dp)
    ) {
        Text(
            text = label.uppercase(),
            fontSize = 9.5.sp,
            fontWeight = FontWeight.Bold,
            color = TradigooTextTertiary,
            maxLines = 1
        )
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = value,
            fontSize = 13.sp,
            fontWeight = FontWeight.Bold,
            color = TradigooTextPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun PriceRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(text = label, fontSize = 12.5.sp, color = TradigooTextSecondary)
        Text(
            text = value,
            fontSize = 12.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = TradigooTextPrimary
        )
    }
}
