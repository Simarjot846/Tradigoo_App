package com.tradigoo.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.TaxCalculator
import com.tradigoo.app.ui.theme.*
import kotlinx.coroutines.delay

/** Website emerald/amber/rose stock tones (text-emerald-700 / amber-700 / rose-600). */
private val StockGood = Color(0xFF047857)
private val StockLow = Color(0xFFB45309)
private val StockOut = Color(0xFFE11D48)

/** Gold gradient used on the website hero headline: from #E5C158 via #F3D98B to #C9A227. */
val TradigooGoldTextGradient = Brush.horizontalGradient(
    listOf(TradigooGoldLight, Color(0xFFF3D98B), TradigooGold)
)

fun categoryIcon(category: String?): ImageVector = when (category?.lowercase()?.trim()) {
    "grains", "rice", "wheat" -> Icons.Default.Grass
    "pulses", "dal" -> Icons.Default.Eco
    "oils", "edible oils" -> Icons.Default.WaterDrop
    "spices" -> Icons.Default.LocalFireDepartment
    "sweeteners", "sugar" -> Icons.Default.Cake
    "flours" -> Icons.Default.BakeryDining
    "beverages" -> Icons.Default.LocalCafe
    "electronics" -> Icons.Default.Devices
    "fashion" -> Icons.Default.Checkroom
    else -> Icons.Default.Inventory2
}

/** Uppercase tracked label — mirrors `text-xs font-bold uppercase tracking-[0.18em]`. */
@Composable
fun EyebrowLabel(text: String, color: Color = TradigooGoldDark, modifier: Modifier = Modifier) {
    Text(
        text = text.uppercase(),
        fontSize = 11.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = 1.8.sp,
        color = color,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
    )
}

/** Section header matching the website dashboard: display title, muted subtitle, blue link action. */
@Composable
fun WebSectionHeader(
    title: String,
    subtitle: String? = null,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Bottom,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.headlineSmall,
                color = TradigooTextPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = TradigooTextTertiary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
        }
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.width(8.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable { onAction() }
                    .padding(horizontal = 4.dp, vertical = 4.dp)
            ) {
                Text(
                    text = actionLabel,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = TradigooBlue,
                    maxLines = 1,
                    softWrap = false
                )
                Spacer(Modifier.width(2.dp))
                Icon(
                    Icons.Default.ArrowForward,
                    contentDescription = null,
                    tint = TradigooBlue,
                    modifier = Modifier.size(14.dp)
                )
            }
        }
    }
}

@Composable
private fun ProductImageFrame(product: Product, modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(4f / 3f)
            .background(TradigooBackground),
        contentAlignment = Alignment.Center
    ) {
        // Placeholder sits underneath; AsyncImage (not Subcompose) keeps intrinsic measurement working in grid rows.
        Box(
            Modifier
                .fillMaxSize()
                .background(TradigooNavyBg),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = categoryIcon(product.category),
                contentDescription = null,
                tint = TradigooBlue.copy(alpha = 0.45f),
                modifier = Modifier.size(36.dp)
            )
        }
        if (!product.imageUrl.isNullOrBlank()) {
            AsyncImage(
                model = product.imageUrl,
                contentDescription = product.name,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        }
    }
}

@Composable
fun SellerAvatar(name: String?, imageUrl: String?, size: Int = 28, enabled: Boolean = true) {
    Box(
        modifier = Modifier
            .size(size.dp)
            .clip(RoundedCornerShape((size / 3.5f).dp))
            .background(if (enabled) TradigooNavy else TradigooCardBorder)
            .border(1.dp, TradigooCardBorder, RoundedCornerShape((size / 3.5f).dp)),
        contentAlignment = Alignment.Center
    ) {
        if (enabled && !imageUrl.isNullOrBlank()) {
            AsyncImage(
                model = imageUrl,
                contentDescription = name,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        } else if (enabled && !name.isNullOrBlank()) {
            Text(
                text = name.take(1).uppercase(),
                fontSize = (size * 0.4f).sp,
                fontWeight = FontWeight.Bold,
                color = TradigooGoldLight
            )
        } else {
            Icon(
                Icons.Default.Business,
                contentDescription = null,
                tint = TradigooTextTertiary,
                modifier = Modifier.size((size * 0.5f).dp)
            )
        }
    }
}

/**
 * Grid product card — a 1:1 port of the website's `components/marketplace/product-card.tsx`
 * (grid layout): 4:3 media with GST + MOQ badges, category eyebrow, wholesaler strip,
 * stock/GST line, price with min lot, and stacked "View Details" / "Add to Cart" actions.
 */
@Composable
fun WholesaleProductCard(
    product: Product,
    onClick: () -> Unit,
    onWholesalerClick: (String) -> Unit,
    onAddToCart: () -> Unit,
    modifier: Modifier = Modifier
) {
    val moq = product.minOrderQuantity.coerceAtLeast(1)
    val pricing = remember(product.id, product.basePrice, moq) {
        TaxCalculator.calculateItemPricing(product.basePrice, moq, product.category)
    }
    val sellerName = product.sellerBusinessName?.takeIf { it.isNotBlank() }
        ?: product.sellerName?.takeIf { it.isNotBlank() }
    val hasSeller = !product.sellerId.isNullOrBlank() && sellerName != null
    val gstVerified = product.sellerGstVerified
    val isOut = !product.isActive

    var added by remember { mutableStateOf(false) }
    LaunchedEffect(added) {
        if (added) {
            delay(1600)
            added = false
        }
    }

    Card(
        modifier = modifier.clickable { onClick() },
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = TradigooSurface),
        border = BorderStroke(1.dp, TradigooCardBorder),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Box {
                ProductImageFrame(product)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    if (gstVerified) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .background(TradigooSurface.copy(alpha = 0.95f))
                                .border(1.dp, Color(0xFFA7F3D0), RoundedCornerShape(6.dp))
                                .padding(horizontal = 6.dp, vertical = 2.dp)
                        ) {
                            Icon(
                                Icons.Default.VerifiedUser,
                                contentDescription = null,
                                tint = StockGood,
                                modifier = Modifier.size(11.dp)
                            )
                            Spacer(Modifier.width(3.dp))
                            Text("GST", fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = StockGood)
                        }
                    } else {
                        Spacer(Modifier.width(1.dp))
                    }
                }
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(8.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(TradigooNavy.copy(alpha = 0.85f))
                        .padding(horizontal = 7.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = "MOQ $moq ${product.unit}",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Medium,
                        color = Color.White,
                        maxLines = 1
                    )
                }
            }
            HorizontalDivider(color = TradigooCardBorder.copy(alpha = 0.6f))

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = product.category.ifBlank { "Wholesale" }.uppercase(),
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.8.sp,
                    color = TradigooBlue,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = product.name,
                    style = MaterialTheme.typography.titleSmall,
                    fontSize = 13.5.sp,
                    lineHeight = 18.sp,
                    color = TradigooTextPrimary,
                    maxLines = 2,
                    minLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                // Wholesaler strip
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(TradigooBackground)
                        .border(1.dp, TradigooSurfaceElevated, RoundedCornerShape(12.dp))
                        .padding(8.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    SellerAvatar(sellerName, product.sellerImageUrl, size = 26, enabled = hasSeller)
                    Spacer(Modifier.width(8.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = sellerName ?: "Wholesaler profile unavailable",
                                fontSize = 11.sp,
                                fontWeight = if (hasSeller) FontWeight.SemiBold else FontWeight.Normal,
                                color = if (hasSeller) TradigooTextPrimary else TradigooTextTertiary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false)
                            )
                            if (gstVerified) {
                                Spacer(Modifier.width(3.dp))
                                Icon(
                                    Icons.Default.VerifiedUser,
                                    contentDescription = "GST Verified",
                                    tint = TradigooEmerald,
                                    modifier = Modifier.size(12.dp)
                                )
                            }
                        }
                        if (!product.sellerLocation.isNullOrBlank()) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    Icons.Default.LocationOn,
                                    contentDescription = null,
                                    tint = TradigooTextTertiary,
                                    modifier = Modifier.size(10.dp)
                                )
                                Spacer(Modifier.width(2.dp))
                                Text(
                                    text = product.sellerLocation,
                                    fontSize = 10.5.sp,
                                    color = TradigooTextTertiary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        if (hasSeller) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .padding(top = 2.dp)
                                    .clickable { onWholesalerClick(product.sellerId!!) }
                            ) {
                                Text(
                                    text = "View Wholesaler",
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = TradigooBlue,
                                    maxLines = 1
                                )
                                Icon(
                                    Icons.Default.NorthEast,
                                    contentDescription = null,
                                    tint = TradigooBlue,
                                    modifier = Modifier.size(11.dp)
                                )
                            }
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        text = if (isOut) "Out of stock" else "Available",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (isOut) StockOut else StockGood
                    )
                    Text(" · ", fontSize = 11.sp, color = TradigooCardBorder)
                    Text(
                        text = "${pricing.gstRate}% GST",
                        fontSize = 11.sp,
                        color = TradigooTextTertiary
                    )
                }

                HorizontalDivider(color = TradigooSurfaceElevated)

                Column {
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text(
                            text = formatInr(product.basePrice),
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold,
                            color = TradigooTextPrimary,
                            maxLines = 1
                        )
                        Text(
                            text = " / ${product.unit}",
                            fontSize = 11.sp,
                            fontFamily = FontFamily.Monospace,
                            color = TradigooTextTertiary,
                            maxLines = 1,
                            modifier = Modifier.padding(bottom = 2.dp)
                        )
                    }
                    Text(
                        text = "Min lot ${formatInr(pricing.taxableAmount)} + GST",
                        fontSize = 10.5.sp,
                        color = TradigooTextTertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    OutlinedButton(
                        onClick = onClick,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(34.dp),
                        shape = RoundedCornerShape(8.dp),
                        contentPadding = PaddingValues(horizontal = 8.dp),
                        border = BorderStroke(1.dp, Color(0xFFCBD5E1))
                    ) {
                        Text(
                            "View Details",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = TradigooTextPrimary,
                            maxLines = 1
                        )
                    }
                    Button(
                        onClick = {
                            if (!isOut) {
                                onAddToCart()
                                added = true
                            }
                        },
                        enabled = !isOut,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(34.dp),
                        shape = RoundedCornerShape(8.dp),
                        contentPadding = PaddingValues(horizontal = 8.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = TradigooBlue,
                            contentColor = Color.White
                        )
                    ) {
                        Icon(
                            imageVector = if (added) Icons.Default.Check else Icons.Default.ShoppingCart,
                            contentDescription = null,
                            tint = TradigooGoldLight,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(Modifier.width(5.dp))
                        Text(
                            text = if (added) "Added" else "Add to Cart",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1
                        )
                    }
                }
            }
        }
    }
}

/** Two-column product grid row, mirroring the website's `grid grid-cols-2 gap-3` mobile layout. */
@Composable
fun ProductGridRow(
    rowItems: List<Product>,
    onProductClick: (Product) -> Unit,
    onWholesalerClick: (String) -> Unit,
    onAddToCart: (Product) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Max),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        rowItems.forEach { product ->
            WholesaleProductCard(
                product = product,
                onClick = { onProductClick(product) },
                onWholesalerClick = onWholesalerClick,
                onAddToCart = { onAddToCart(product) },
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
            )
        }
        if (rowItems.size == 1) Spacer(Modifier.weight(1f))
    }
}
