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
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.ui.components.EyebrowLabel
import com.tradigoo.app.ui.components.ProductGridRow
import com.tradigoo.app.ui.components.categoryIcon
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
    val categories = listOf("All", "Grains", "Pulses", "Oils", "Spices", "Sweeteners", "Flours", "Beverages", "Electronics", "Fashion")
    val sortOptions = listOf(
        "relevance" to "Featured",
        "price-low" to "Price: Low-High",
        "price-high" to "Price: High-Low",
        "moq-low" to "Lowest MOQ",
        "trust" to "Wholesaler Record"
    )
    val productRows = remember(products) { products.chunked(2) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Navy marketplace header — matches the website's dark hero band with gold underline
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(TradigooBrandGradient)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Column {
                EyebrowLabel("Wholesale Marketplace", color = TradigooGoldLight)
                Text(
                    text = "Source verified inventory",
                    style = MaterialTheme.typography.headlineMedium,
                    color = Color.White,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchChanged,
                placeholder = {
                    Text(
                        text = "Search rice, spices, oils, suppliers...",
                        fontSize = 13.5.sp,
                        color = TradigooTextTertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                },
                leadingIcon = {
                    Icon(
                        imageVector = Icons.Default.Search,
                        contentDescription = "Search",
                        tint = TradigooTextTertiary,
                        modifier = Modifier.size(19.dp)
                    )
                },
                trailingIcon = {
                    if (searchQuery.isNotEmpty()) {
                        IconButton(onClick = { onSearchChanged("") }) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Clear search",
                                tint = TradigooTextSecondary,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }
                },
                singleLine = true,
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
        }
        Box(
            Modifier
                .fillMaxWidth()
                .height(2.dp)
                .background(TradigooGold)
        )

        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            contentPadding = PaddingValues(start = 14.dp, end = 14.dp, top = 12.dp, bottom = 92.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(key = "categories_row") {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    items(categories) { category ->
                        val isSelected = selectedCategory.equals(category, ignoreCase = true)
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (isSelected) TradigooNavy else TradigooSurface)
                                .border(
                                    1.dp,
                                    if (isSelected) TradigooNavy else TradigooCardBorder,
                                    RoundedCornerShape(10.dp)
                                )
                                .clickable { onCategorySelected(category) }
                                .padding(horizontal = 12.dp, vertical = 8.dp)
                        ) {
                            if (category != "All") {
                                Icon(
                                    imageVector = categoryIcon(category),
                                    contentDescription = null,
                                    tint = if (isSelected) TradigooGoldLight else TradigooBlue,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(Modifier.width(5.dp))
                            }
                            Text(
                                text = category,
                                fontSize = 12.5.sp,
                                fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                color = if (isSelected) Color.White else TradigooTextPrimary,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }

            item(key = "filters_row") {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    item {
                        FilterChip(
                            selected = verifiedOnly,
                            onClick = { onVerifiedOnlyChanged(!verifiedOnly) },
                            label = { Text("GST Verified", fontSize = 12.sp, maxLines = 1, softWrap = false) },
                            leadingIcon = {
                                Icon(
                                    imageVector = Icons.Default.VerifiedUser,
                                    contentDescription = null,
                                    modifier = Modifier.size(15.dp)
                                )
                            },
                            shape = RoundedCornerShape(8.dp),
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = TradigooSurface,
                                selectedContainerColor = TradigooEmeraldBg,
                                selectedLabelColor = TradigooEmeraldDark,
                                selectedLeadingIconColor = TradigooEmerald
                            )
                        )
                    }

                    items(sortOptions) { (key, label) ->
                        val isSortActive = sortOption == key
                        FilterChip(
                            selected = isSortActive,
                            onClick = { onSortChanged(key) },
                            label = { Text(label, fontSize = 12.sp, maxLines = 1, softWrap = false) },
                            shape = RoundedCornerShape(8.dp),
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = TradigooSurface,
                                selectedContainerColor = TradigooGoldBg,
                                selectedLabelColor = TradigooNavy
                            )
                        )
                    }
                }
            }

            item(key = "listing_count_row") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "${products.size} wholesale listings",
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TradigooTextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    TextButton(
                        onClick = onRefresh,
                        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                    ) {
                        Icon(
                            Icons.Default.Refresh,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp),
                            tint = TradigooBlue
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Refresh", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = TradigooBlue)
                    }
                }
            }

            if (isLoading && products.isEmpty()) {
                item(key = "loading_state") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 48.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(color = TradigooNavy)
                    }
                }
            } else if (products.isEmpty()) {
                item(key = "empty_state") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(TradigooSurface)
                            .border(1.dp, TradigooCardBorder, RoundedCornerShape(16.dp))
                            .padding(horizontal = 20.dp, vertical = 36.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            imageVector = Icons.Default.Storefront,
                            contentDescription = null,
                            tint = TradigooTextTertiary,
                            modifier = Modifier.size(36.dp)
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "No products found",
                            style = MaterialTheme.typography.titleMedium,
                            color = TradigooTextPrimary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = if (searchQuery.isNotBlank()) {
                                "No matching wholesale listings for \"$searchQuery\"."
                            } else {
                                "No active wholesale listings match the selected filters."
                            },
                            fontSize = 13.sp,
                            color = TradigooTextSecondary,
                            textAlign = TextAlign.Center
                        )
                    }
                }
            } else {
                items(productRows, key = { row -> row.joinToString("|") { it.id } }) { row ->
                    ProductGridRow(
                        rowItems = row,
                        onProductClick = onProductClick,
                        onWholesalerClick = onWholesalerClick,
                        onAddToCart = { p -> onAddToCart(p, p.minOrderQuantity.coerceAtLeast(1)) }
                    )
                }
            }
        }
    }
}
