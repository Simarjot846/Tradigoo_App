package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.ViewAgenda
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerMarketplaceScreen(
    products: List<Product>,
    selectedCategory: String,
    searchQuery: String,
    sortOption: String,
    verifiedOnly: Boolean,
    isLoading: Boolean,
    onRefresh: () -> Unit,
    onCategorySelected: (String) -> Unit,
    onSearchChanged: (String) -> Unit,
    onSortChanged: (String) -> Unit,
    onVerifiedOnlyChanged: (Boolean) -> Unit,
    onProductClick: (Product) -> Unit,
    onWholesalerClick: (String) -> Unit,
    onAddToCart: (Product, Int) -> Unit
) {
    var isGridView by remember { mutableStateOf(true) }

    val categories = remember {
        listOf("All", "Grains", "Pulses", "Oils", "Spices", "Sweeteners", "Flours", "Beverages", "Electronics", "Fashion")
    }
    val sortOptions = remember {
        listOf(
            "relevance" to "Featured",
            "price-low" to "Price: Low",
            "price-high" to "Price: High",
            "moq-low" to "Lowest MOQ",
            "trust" to "Top Record"
        )
    }
    val productRows = remember(products) { products.chunked(2) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Pinned Search + Grid/List Toggle Header
        Surface(
            color = TradigooSurface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(
                        horizontal = TradigooSpacing.screenHorizontal,
                        vertical = TradigooSpacing.sm
                    ),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    TradigooSearchField(
                        value = searchQuery,
                        onValueChange = onSearchChanged,
                        placeholder = "Search product, category or supplier...",
                        modifier = Modifier.weight(1f)
                    )

                    Box(
                        modifier = Modifier
                            .size(TradigooControlHeight.searchBar)
                            .clip(RoundedCornerShape(TradigooRadius.lg))
                            .background(TradigooSurfaceSubtle)
                            .border(TradigooBorder.standard, TradigooCardBorder, RoundedCornerShape(TradigooRadius.lg))
                            .clickable { isGridView = !isGridView },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isGridView) Icons.Outlined.ViewAgenda else Icons.Outlined.GridView,
                            contentDescription = if (isGridView) "Switch to list view" else "Switch to grid view",
                            tint = TradigooNavy,
                            modifier = Modifier.size(TradigooIconSize.lg)
                        )
                    }
                }

                // Category Chips
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(categories) { category ->
                        val isSelected = selectedCategory.equals(category, ignoreCase = true)
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.sm))
                                .background(if (isSelected) TradigooNavy else TradigooSurfaceSubtle)
                                .border(
                                    TradigooBorder.hairline,
                                    if (isSelected) TradigooNavy else TradigooCardBorder,
                                    RoundedCornerShape(TradigooRadius.sm)
                                )
                                .clickable { onCategorySelected(category) }
                                .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
                        ) {
                            Text(
                                text = category,
                                style = MaterialTheme.typography.labelMedium.copy(
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                ),
                                color = if (isSelected) Color.White else TradigooTextPrimary,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }
            HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
        }

        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            contentPadding = PaddingValues(
                start = TradigooSpacing.screenHorizontal,
                end = TradigooSpacing.screenHorizontal,
                top = TradigooSpacing.sm,
                bottom = 84.dp
            ),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
        ) {
            // Compact Filter & Sort Rail
            item(key = "filters_row") {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    item {
                        CompactFilterPill(
                            label = "GST Verified",
                            selected = verifiedOnly,
                            selectedBg = TradigooEmeraldBg,
                            selectedBorder = TradigooEmeraldBorder,
                            selectedFg = TradigooEmeraldDark,
                            leadingIcon = Icons.Default.VerifiedUser,
                            onClick = { onVerifiedOnlyChanged(!verifiedOnly) }
                        )
                    }
                    items(sortOptions) { (key, label) ->
                        CompactFilterPill(
                            label = label,
                            selected = sortOption == key,
                            selectedBg = TradigooGoldBg,
                            selectedBorder = TradigooGoldBorder,
                            selectedFg = TradigooNavy,
                            onClick = { onSortChanged(key) }
                        )
                    }
                }
            }

            // Listing Count + Refresh Bar
            item(key = "listing_count_row") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${products.size} wholesale listing${if (products.size == 1) "" else "s"}",
                        style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        color = TradigooTextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .clip(RoundedCornerShape(TradigooRadius.xs))
                            .clickable { onRefresh() }
                            .padding(horizontal = TradigooSpacing.xs, vertical = 2.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh",
                            tint = TradigooNavy,
                            modifier = Modifier.size(TradigooIconSize.xs)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "Refresh",
                            style = MaterialTheme.typography.labelSmall,
                            color = TradigooNavy
                        )
                    }
                }
            }

            if (isLoading && products.isEmpty()) {
                item(key = "loading_state") {
                    if (isGridView) ProductGridSkeleton(rows = 3)
                    else ProductListSkeleton(count = 4)
                }
            } else if (products.isEmpty()) {
                item(key = "empty_state") {
                    TradigooEmptyState(
                        icon = Icons.Outlined.Inventory2,
                        title = "No Products Found",
                        message = if (searchQuery.isNotBlank()) {
                            "No wholesale listings matched \"$searchQuery\"."
                        } else {
                            "No active listings match the selected filters."
                        },
                        actionLabel = if (searchQuery.isNotBlank() || verifiedOnly || selectedCategory != "All") {
                            "Reset Filters"
                        } else "Refresh",
                        onActionClick = {
                            if (searchQuery.isNotBlank() || verifiedOnly || selectedCategory != "All") {
                                onSearchChanged("")
                                onCategorySelected("All")
                                onVerifiedOnlyChanged(false)
                            } else {
                                onRefresh()
                            }
                        }
                    )
                }
            } else if (isGridView) {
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
                                onClick = { onProductClick(product) },
                                onAddClick = { onAddToCart(product, product.minOrderQuantity.coerceAtLeast(1)) },
                                onWholesalerClick = onWholesalerClick,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        if (rowProducts.size == 1) {
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            } else {
                items(products, key = { it.id }) { product ->
                    TradigooProductListCard(
                        product = product,
                        onClick = { onProductClick(product) },
                        onAddClick = { onAddToCart(product, product.minOrderQuantity.coerceAtLeast(1)) },
                        onWholesalerClick = onWholesalerClick
                    )
                }
            }
        }
    }
}

@Composable
private fun CompactFilterPill(
    label: String,
    selected: Boolean,
    selectedBg: Color,
    selectedBorder: Color,
    selectedFg: Color,
    leadingIcon: androidx.compose.ui.graphics.vector.ImageVector? = null,
    onClick: () -> Unit
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        modifier = Modifier
            .clip(RoundedCornerShape(TradigooRadius.pill))
            .background(if (selected) selectedBg else TradigooSurface)
            .border(
                TradigooBorder.hairline,
                if (selected) selectedBorder else TradigooCardBorder,
                RoundedCornerShape(TradigooRadius.pill)
            )
            .clickable { onClick() }
            .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
    ) {
        if (leadingIcon != null) {
            Icon(
                imageVector = leadingIcon,
                contentDescription = null,
                tint = if (selected) selectedFg else TradigooTextTertiary,
                modifier = Modifier.size(13.dp)
            )
        }
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
            ),
            color = if (selected) selectedFg else TradigooTextSecondary,
            maxLines = 1,
            softWrap = false
        )
    }
}
