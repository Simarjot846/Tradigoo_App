package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.CartItem
import com.tradigoo.app.domain.model.TaxCalculator
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerCartScreen(
    cartItems: List<CartItem>,
    isActionLoading: Boolean,
    onUpdateQuantity: (String, Int) -> Unit,
    onRemoveItem: (String) -> Unit,
    onCheckout: () -> Unit,
    onExploreProducts: () -> Unit
) {
    val totals = TaxCalculator.calculateCartTotals(cartItems)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Slim Header Band
        Surface(
            color = TradigooSurface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        horizontal = TradigooSpacing.screenHorizontal,
                        vertical = TradigooSpacing.md
                    )
            ) {
                Text(
                    text = "Wholesale Cart",
                    style = MaterialTheme.typography.headlineMedium,
                    color = TradigooTextPrimary
                )
                Text(
                    text = if (cartItems.isEmpty()) "No items staged"
                    else "${cartItems.size} item${if (cartItems.size == 1) "" else "s"} ready for escrow checkout",
                    style = MaterialTheme.typography.bodySmall,
                    color = TradigooTextSecondary
                )
            }
            HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
        }

        if (cartItems.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                TradigooEmptyState(
                    icon = Icons.Outlined.ShoppingCart,
                    title = "Your cart is empty",
                    message = "Add wholesale products from verified suppliers to place an escrow-protected order.",
                    actionLabel = "Browse Marketplace",
                    onActionClick = onExploreProducts
                )
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                contentPadding = PaddingValues(
                    start = TradigooSpacing.screenHorizontal,
                    end = TradigooSpacing.screenHorizontal,
                    top = TradigooSpacing.md,
                    bottom = TradigooSpacing.lg
                ),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.listGap)
            ) {
                items(cartItems, key = { it.id }) { item ->
                    val moq = item.minOrderQuantity.coerceAtLeast(1)
                    val gstRate = item.gstRate
                    TradigooCard(
                        cornerRadius = TradigooRadius.lg,
                        contentPadding = PaddingValues(TradigooSpacing.cardPadding)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.Top
                        ) {
                            TradigooProductImage(
                                imageUrl = item.imageUrl,
                                contentDescription = item.productName,
                                cornerRadius = TradigooRadius.md,
                                placeholderIconSize = 22.dp,
                                modifier = Modifier.size(64.dp)
                            )

                            Spacer(modifier = Modifier.width(TradigooSpacing.md))

                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = item.productName,
                                            style = MaterialTheme.typography.titleSmall,
                                            color = TradigooTextPrimary,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        val metaLine = buildString {
                                            if (!item.sellerBusinessName.isNullOrBlank()) {
                                                append(item.sellerBusinessName)
                                                append(" · ")
                                            }
                                            append("$gstRate% GST · MOQ $moq")
                                        }
                                        Text(
                                            text = metaLine,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TradigooTextSecondary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    IconButton(
                                        onClick = { onRemoveItem(item.id) },
                                        enabled = !isActionLoading,
                                        modifier = Modifier.size(28.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Outlined.DeleteOutline,
                                            contentDescription = "Remove item",
                                            tint = StatusError,
                                            modifier = Modifier.size(TradigooIconSize.md)
                                        )
                                    }
                                }

                                Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = formatInr(item.totalPrice),
                                            style = TradigooTextStyles.priceCompact,
                                            color = TradigooNavy,
                                            maxLines = 1
                                        )
                                        Text(
                                            text = "${formatInr(item.basePrice)}/${item.unit}",
                                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                                            color = TradigooTextTertiary,
                                            maxLines = 1
                                        )
                                    }

                                    Spacer(modifier = Modifier.width(TradigooSpacing.sm))

                                    TradigooQuantitySelector(
                                        quantity = item.quantity,
                                        min = moq,
                                        compact = true,
                                        enabled = !isActionLoading,
                                        onQuantityChange = { nextQty -> onUpdateQuantity(item.id, nextQty) }
                                    )
                                }
                            }
                        }
                    }
                }

                // Bill Summary Card
                item(key = "bill_summary") {
                    TradigooCard(
                        cornerRadius = TradigooRadius.lg,
                        contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
                    ) {
                        Text(
                            text = "Bill Summary",
                            style = MaterialTheme.typography.titleMedium,
                            color = TradigooTextPrimary
                        )
                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                        BillRow("Subtotal", formatInr(totals.subtotal))
                        Spacer(modifier = Modifier.height(6.dp))
                        BillRow("GST (Category Slabs)", formatInr(totals.gstTotal))
                        Spacer(modifier = Modifier.height(6.dp))
                        BillRow(
                            label = "Buyer Platform Fee",
                            value = "FREE (₹0)",
                            valueColor = TradigooEmeraldDark
                        )
                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                        HorizontalDivider(color = TradigooDivider)
                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Total Payable",
                                style = MaterialTheme.typography.titleMedium,
                                color = TradigooTextPrimary
                            )
                            Text(
                                text = formatInr(totals.grandTotal),
                                style = TradigooTextStyles.priceMedium,
                                color = TradigooNavy
                            )
                        }
                    }
                }

                item(key = "escrow_notice") {
                    TradigooInfoStrip(
                        icon = Icons.Outlined.Shield,
                        text = "100% Escrow Protection: funds are released only after delivery OTP verification and 24-hour inspection.",
                        containerColor = TradigooEmeraldBg,
                        borderColor = TradigooEmeraldBorder,
                        contentColor = TradigooEmeraldDark,
                        iconTint = TradigooEmerald
                    )
                }
            }

            // Sticky Bottom Checkout Bar (Zepto / Blinkit / Amazon standard)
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
                            .padding(horizontal = TradigooSpacing.screenHorizontal, vertical = TradigooSpacing.md),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
                    ) {
                        Column {
                            Text(
                                text = formatInr(totals.grandTotal),
                                style = TradigooTextStyles.priceMedium,
                                color = TradigooNavy
                            )
                            Text(
                                text = "incl. GST",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                                color = TradigooTextTertiary
                            )
                        }

                        TradigooPrimaryButton(
                            text = "Place Escrow Order",
                            isLoading = isActionLoading,
                            height = 44.dp,
                            onClick = onCheckout,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun BillRow(
    label: String,
    value: String,
    valueColor: androidx.compose.ui.graphics.Color = TradigooTextPrimary
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = TradigooTextSecondary
        )
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium,
            color = valueColor
        )
    }
}
