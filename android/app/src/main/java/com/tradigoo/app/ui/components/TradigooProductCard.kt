package com.tradigoo.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.TaxCalculator
import com.tradigoo.app.ui.theme.*

/**
 * Compact 2-column B2B product card inspired by Blinkit/Zepto density
 * and Amazon seller clarity. Uses strictly real Product fields.
 */
@Composable
fun TradigooProductGridCard(
    product: Product,
    onClick: () -> Unit,
    onAddClick: () -> Unit,
    onWholesalerClick: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val gstSlab = TaxCalculator.getGstRateForCategory(product.category)
    val sellerName = product.sellerBusinessName?.takeIf { it.isNotBlank() }
        ?: product.sellerName?.takeIf { it.isNotBlank() }
    val canOpenSeller = !product.sellerId.isNullOrBlank() && sellerName != null && onWholesalerClick != null

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(TradigooRadius.lg),
        color = TradigooSurface,
        border = BorderStroke(TradigooBorder.hairline, TradigooCardBorder),
        shadowElevation = TradigooElevation.none,
        modifier = modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Square 1:1 product media frame with restrained metadata badges
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(1.08f)
                    .padding(TradigooSpacing.xs)
            ) {
                TradigooProductImage(
                    imageUrl = product.imageUrl,
                    contentDescription = product.name,
                    cornerRadius = TradigooRadius.md,
                    showBorder = false,
                    placeholderIconSize = 30.dp,
                    modifier = Modifier.fillMaxSize()
                )

                // MOQ pill — top-left
                Box(
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(6.dp)
                        .clip(RoundedCornerShape(TradigooRadius.xs))
                        .background(TradigooSurface.copy(alpha = 0.94f))
                        .border(TradigooBorder.hairline, TradigooCardBorder, RoundedCornerShape(TradigooRadius.xs))
                        .padding(horizontal = 5.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = "MOQ ${product.minOrderQuantity}",
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                        color = TradigooNavy,
                        maxLines = 1,
                        softWrap = false
                    )
                }

                // GST slab badge — bottom-left
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(6.dp)
                        .clip(RoundedCornerShape(TradigooRadius.xs))
                        .background(TradigooNavy.copy(alpha = 0.84f))
                        .padding(horizontal = 5.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = "$gstSlab% GST",
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                        color = TradigooSurface,
                        maxLines = 1,
                        softWrap = false
                    )
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        start = TradigooSpacing.sm,
                        end = TradigooSpacing.sm,
                        top = TradigooSpacing.xs,
                        bottom = TradigooSpacing.sm
                    ),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                // Category micro-label
                Text(
                    text = product.category.ifBlank { "General" },
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.Medium,
                        fontSize = 10.sp
                    ),
                    color = TradigooTextTertiary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                // Product name (fixed 2-line max height keeps grid rows aligned)
                Text(
                    text = product.name,
                    style = MaterialTheme.typography.titleSmall,
                    color = TradigooTextPrimary,
                    minLines = 2,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                // Real Seller Identity Row
                if (sellerName != null) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .then(
                                if (canOpenSeller) {
                                    Modifier.clickable { onWholesalerClick?.invoke(product.sellerId!!) }
                                } else Modifier
                            )
                            .padding(vertical = 1.dp)
                    ) {
                        Text(
                            text = sellerName,
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false)
                        )
                        if (product.sellerGstVerified) {
                            Spacer(modifier = Modifier.width(3.dp))
                            Icon(
                                imageVector = Icons.Default.VerifiedUser,
                                contentDescription = "GST Verified",
                                tint = TradigooEmerald,
                                modifier = Modifier.size(11.dp)
                            )
                        }
                    }
                } else {
                    Text(
                        text = product.unit,
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextTertiary,
                        maxLines = 1
                    )
                }

                Spacer(modifier = Modifier.height(2.dp))

                // Price + Quick Add row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = formatInr(product.basePrice),
                            style = TradigooTextStyles.priceCompact,
                            color = TradigooTextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "per ${product.unit}",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = FontWeight.Normal,
                                fontSize = 9.sp
                            ),
                            color = TradigooTextTertiary,
                            maxLines = 1
                        )
                    }

                    Spacer(modifier = Modifier.width(TradigooSpacing.xs))

                    Box(
                        modifier = Modifier
                            .height(30.dp)
                            .clip(RoundedCornerShape(TradigooRadius.sm))
                            .background(TradigooSurface)
                            .border(TradigooBorder.standard, TradigooNavy, RoundedCornerShape(TradigooRadius.sm))
                            .clickable { onAddClick() }
                            .padding(horizontal = 9.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Text(
                                text = "ADD",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 10.sp
                                ),
                                color = TradigooNavy,
                                maxLines = 1,
                                softWrap = false
                            )
                            Icon(
                                imageVector = Icons.Default.Add,
                                contentDescription = "Add to cart",
                                tint = TradigooNavy,
                                modifier = Modifier.size(12.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Compact horizontal B2B product row (Amazon-style listing density).
 * Uses strictly real Product fields.
 */
@Composable
fun TradigooProductListCard(
    product: Product,
    onClick: () -> Unit,
    onAddClick: () -> Unit,
    onWholesalerClick: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val gstSlab = TaxCalculator.getGstRateForCategory(product.category)
    val sellerName = product.sellerBusinessName?.takeIf { it.isNotBlank() }
        ?: product.sellerName?.takeIf { it.isNotBlank() }
    val canOpenSeller = !product.sellerId.isNullOrBlank() && sellerName != null && onWholesalerClick != null

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(TradigooRadius.lg),
        color = TradigooSurface,
        border = BorderStroke(TradigooBorder.hairline, TradigooCardBorder),
        shadowElevation = TradigooElevation.none,
        modifier = modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(TradigooSpacing.cardPaddingCompact),
            verticalAlignment = Alignment.Top
        ) {
            TradigooProductImage(
                imageUrl = product.imageUrl,
                contentDescription = product.name,
                cornerRadius = TradigooRadius.md,
                placeholderIconSize = 26.dp,
                modifier = Modifier.size(84.dp)
            )

            Spacer(modifier = Modifier.width(TradigooSpacing.md))

            Column(modifier = Modifier.weight(1f)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${product.category.ifBlank { "General" }} · $gstSlab% GST",
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                        color = TradigooTextTertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    if (product.sellerTrustScore != null && product.sellerTrustScore > 0) {
                        Spacer(modifier = Modifier.width(TradigooSpacing.xs))
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.xs))
                                .background(TradigooGoldBg)
                                .padding(horizontal = 5.dp, vertical = 1.dp)
                        ) {
                            Text(
                                text = "Trust ${product.sellerTrustScore}",
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                                color = TradigooGoldDark,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(2.dp))

                Text(
                    text = product.name,
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                if (sellerName != null) {
                    Spacer(modifier = Modifier.height(2.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .then(
                                if (canOpenSeller) {
                                    Modifier.clickable { onWholesalerClick?.invoke(product.sellerId!!) }
                                } else Modifier
                            )
                    ) {
                        Text(
                            text = sellerName,
                            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
                            color = TradigooTextSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false)
                        )
                        if (product.sellerGstVerified) {
                            Spacer(modifier = Modifier.width(3.dp))
                            Icon(
                                imageVector = Icons.Default.VerifiedUser,
                                contentDescription = "GST Verified",
                                tint = TradigooEmerald,
                                modifier = Modifier.size(12.dp)
                            )
                        }
                        if (!product.sellerLocation.isNullOrBlank()) {
                            Text(
                                text = " · ${product.sellerLocation}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextTertiary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(
                                text = formatInr(product.basePrice),
                                style = TradigooTextStyles.priceMedium,
                                color = TradigooTextPrimary,
                                maxLines = 1
                            )
                            Text(
                                text = "/${product.unit}",
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextSecondary,
                                modifier = Modifier.padding(start = 2.dp, bottom = 1.dp)
                            )
                        }
                        Text(
                            text = "MOQ: ${product.minOrderQuantity} ${product.unit}",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                            color = TradigooTextTertiary,
                            maxLines = 1
                        )
                    }

                    TradigooCompactButton(
                        text = "Add",
                        onClick = onAddClick
                    )
                }
            }
        }
    }
}
