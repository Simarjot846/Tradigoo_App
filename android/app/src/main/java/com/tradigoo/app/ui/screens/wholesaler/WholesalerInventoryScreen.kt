package com.tradigoo.app.ui.screens.wholesaler

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun WholesalerInventoryScreen(
    inventory: List<Product>,
    isActionLoading: Boolean = false,
    onNavigateToAddProduct: () -> Unit,
    onUpdateProduct: (
        productId: String,
        name: String,
        category: String,
        basePrice: Double,
        unit: String,
        minOrderQuantity: Int,
        description: String,
        isActive: Boolean,
        onSuccess: () -> Unit
    ) -> Unit,
    onDeleteProduct: (String) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var statusFilter by remember { mutableStateOf("All") }
    var editingProduct by remember { mutableStateOf<Product?>(null) }
    var deletingProduct by remember { mutableStateOf<Product?>(null) }

    val filteredInventory = remember(inventory, searchQuery, statusFilter) {
        val q = searchQuery.trim()
        inventory.filter { product ->
            val matchStatus = when (statusFilter) {
                "Active" -> product.isActive
                "Paused" -> !product.isActive
                else -> true
            }
            val matchQuery = q.isBlank() ||
                product.name.contains(q, ignoreCase = true) ||
                product.category.contains(q, ignoreCase = true)
            matchStatus && matchQuery
        }
    }

    val activeCount = remember(inventory) { inventory.count { it.isActive } }
    val pausedCount = remember(inventory) { inventory.count { !it.isActive } }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Pinned Header + Search + Filters
        Surface(
            color = TradigooSurface,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = TradigooSpacing.md, bottom = TradigooSpacing.sm),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = TradigooSpacing.screenHorizontal),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Inventory",
                            style = MaterialTheme.typography.headlineMedium,
                            color = TradigooTextPrimary
                        )
                        Text(
                            text = "$activeCount active · $pausedCount paused · ${inventory.size} total SKUs",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary
                        )
                    }

                    TradigooCompactButton(
                        text = "+ Add SKU",
                        onClick = onNavigateToAddProduct
                    )
                }

                if (inventory.isNotEmpty()) {
                    TradigooSearchField(
                        value = searchQuery,
                        onValueChange = { searchQuery = it },
                        placeholder = "Search your SKUs or category...",
                        modifier = Modifier.padding(horizontal = TradigooSpacing.screenHorizontal)
                    )

                    LazyRow(
                        contentPadding = PaddingValues(horizontal = TradigooSpacing.screenHorizontal),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val tabs = listOf(
                            "All" to inventory.size,
                            "Active" to activeCount,
                            "Paused" to pausedCount
                        )
                        items(tabs) { (label, count) ->
                            val selected = statusFilter == label
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(TradigooRadius.pill))
                                    .background(if (selected) TradigooNavy else TradigooSurfaceSubtle)
                                    .border(
                                        TradigooBorder.hairline,
                                        if (selected) TradigooNavy else TradigooCardBorder,
                                        RoundedCornerShape(TradigooRadius.pill)
                                    )
                                    .clickable { statusFilter = label }
                                    .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
                            ) {
                                Text(
                                    text = "$label ($count)",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    color = if (selected) Color.White else TradigooTextSecondary,
                                    maxLines = 1,
                                    softWrap = false
                                )
                            }
                        }
                    }
                }
            }
            HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
        }

        if (inventory.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                TradigooEmptyState(
                    icon = Icons.Outlined.Inventory2,
                    title = "No listings in catalog",
                    message = "Publish wholesale products so retailers can discover and order from your business.",
                    actionLabel = "Add First SKU",
                    onActionClick = onNavigateToAddProduct
                )
            }
        } else if (filteredInventory.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                TradigooEmptyState(
                    icon = Icons.Outlined.Inventory2,
                    title = "No matching SKUs",
                    message = "Try clearing your search or switching status filters.",
                    actionLabel = "Show All",
                    onActionClick = {
                        searchQuery = ""
                        statusFilter = "All"
                    }
                )
            }
        } else {
            LazyColumn(
                contentPadding = PaddingValues(
                    start = TradigooSpacing.screenHorizontal,
                    end = TradigooSpacing.screenHorizontal,
                    top = TradigooSpacing.md,
                    bottom = 84.dp
                ),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.listGap),
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f)
            ) {
                items(filteredInventory, key = { it.id }) { product ->
                    TradigooCard(
                        cornerRadius = TradigooRadius.lg,
                        contentPadding = PaddingValues(TradigooSpacing.cardPadding)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.Top
                        ) {
                            TradigooProductImage(
                                imageUrl = product.imageUrl,
                                contentDescription = product.name,
                                cornerRadius = TradigooRadius.md,
                                placeholderIconSize = 22.dp,
                                modifier = Modifier.size(62.dp)
                            )

                            Spacer(modifier = Modifier.width(TradigooSpacing.md))

                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = product.name,
                                            style = MaterialTheme.typography.titleSmall,
                                            color = TradigooTextPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = "${product.category} · MOQ ${product.minOrderQuantity} ${product.unit}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = TradigooTextSecondary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                                        IconButton(
                                            onClick = { editingProduct = product },
                                            enabled = !isActionLoading,
                                            modifier = Modifier.size(30.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Outlined.Edit,
                                                contentDescription = "Edit SKU",
                                                tint = TradigooNavy,
                                                modifier = Modifier.size(17.dp)
                                            )
                                        }
                                        IconButton(
                                            onClick = { deletingProduct = product },
                                            enabled = !isActionLoading,
                                            modifier = Modifier.size(30.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Outlined.DeleteOutline,
                                                contentDescription = "Delete SKU",
                                                tint = StatusError,
                                                modifier = Modifier.size(17.dp)
                                            )
                                        }
                                    }
                                }

                                Spacer(modifier = Modifier.height(6.dp))

                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = "${formatInr(product.basePrice)}/${product.unit}",
                                        style = TradigooTextStyles.priceCompact,
                                        color = TradigooNavy
                                    )

                                    // Inline Live / Paused Toggle
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                                    ) {
                                        Text(
                                            text = if (product.isActive) "Active" else "Paused",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = if (product.isActive) TradigooEmeraldDark else TradigooAmber
                                        )
                                        Switch(
                                            checked = product.isActive,
                                            enabled = !isActionLoading,
                                            onCheckedChange = { nextActive ->
                                                onUpdateProduct(
                                                    product.id,
                                                    product.name,
                                                    product.category,
                                                    product.basePrice,
                                                    product.unit,
                                                    product.minOrderQuantity,
                                                    product.description,
                                                    nextActive
                                                ) {}
                                            },
                                            colors = SwitchDefaults.colors(
                                                checkedThumbColor = Color.White,
                                                checkedTrackColor = TradigooEmerald,
                                                uncheckedThumbColor = Color.White,
                                                uncheckedTrackColor = TradigooBorderStrong
                                            ),
                                            modifier = Modifier
                                                .scale(0.75f)
                                                .height(26.dp)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (editingProduct != null) {
        val target = editingProduct!!
        var editName by remember(target.id) { mutableStateOf(target.name) }
        var editCategory by remember(target.id) { mutableStateOf(target.category) }
        var editPrice by remember(target.id) { mutableStateOf(target.basePrice.toString()) }
        var editUnit by remember(target.id) { mutableStateOf(target.unit) }
        var editMoq by remember(target.id) { mutableStateOf(target.minOrderQuantity.toString()) }
        var editDesc by remember(target.id) { mutableStateOf(target.description) }
        var editActive by remember(target.id) { mutableStateOf(target.isActive) }

        AlertDialog(
            onDismissRequest = { editingProduct = null },
            containerColor = TradigooSurface,
            title = { Text("Edit Wholesale SKU", style = MaterialTheme.typography.titleLarge) },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    OutlinedTextField(
                        value = editName,
                        onValueChange = { editName = it },
                        label = { Text("Product Name") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editCategory,
                        onValueChange = { editCategory = it },
                        label = { Text("Category") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)) {
                        OutlinedTextField(
                            value = editPrice,
                            onValueChange = { editPrice = it },
                            label = { Text("Price (₹)") },
                            singleLine = true,
                            shape = RoundedCornerShape(TradigooRadius.lg),
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            modifier = Modifier.weight(1f)
                        )
                        OutlinedTextField(
                            value = editUnit,
                            onValueChange = { editUnit = it },
                            label = { Text("Unit") },
                            singleLine = true,
                            shape = RoundedCornerShape(TradigooRadius.lg),
                            modifier = Modifier.weight(0.8f)
                        )
                    }
                    OutlinedTextField(
                        value = editMoq,
                        onValueChange = { editMoq = it.filter(Char::isDigit) },
                        label = { Text("MOQ") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editDesc,
                        onValueChange = { editDesc = it },
                        label = { Text("Description") },
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        maxLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Visible in Marketplace",
                            style = MaterialTheme.typography.bodyMedium,
                            color = TradigooTextPrimary
                        )
                        Switch(
                            checked = editActive,
                            onCheckedChange = { editActive = it },
                            colors = SwitchDefaults.colors(
                                checkedThumbColor = Color.White,
                                checkedTrackColor = TradigooEmerald
                            )
                        )
                    }
                }
            },
            confirmButton = {
                val parsedPrice = editPrice.toDoubleOrNull()
                val parsedMoq = editMoq.toIntOrNull()
                Button(
                    enabled = !isActionLoading &&
                        editName.isNotBlank() &&
                        parsedPrice != null && parsedPrice > 0 &&
                        parsedMoq != null && parsedMoq > 0,
                    onClick = {
                        onUpdateProduct(
                            target.id,
                            editName,
                            editCategory,
                            parsedPrice!!,
                            editUnit.ifBlank { "kg" },
                            parsedMoq!!,
                            editDesc,
                            editActive
                        ) {
                            editingProduct = null
                        }
                    },
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                ) {
                    Text(
                        text = if (isActionLoading) "Saving..." else "Save SKU",
                        style = MaterialTheme.typography.labelLarge,
                        color = Color.White
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = { editingProduct = null }) { Text("Cancel") }
            }
        )
    }

    if (deletingProduct != null) {
        val target = deletingProduct!!
        AlertDialog(
            onDismissRequest = { deletingProduct = null },
            containerColor = TradigooSurface,
            title = { Text("Delete Listing?", style = MaterialTheme.typography.titleLarge) },
            text = {
                Text(
                    text = "Remove '${target.name}' from your catalog? Existing orders remain unaffected.",
                    style = MaterialTheme.typography.bodyMedium
                )
            },
            confirmButton = {
                Button(
                    enabled = !isActionLoading,
                    onClick = {
                        onDeleteProduct(target.id)
                        deletingProduct = null
                    },
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = StatusError)
                ) {
                    Text("Delete", style = MaterialTheme.typography.labelLarge, color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { deletingProduct = null }) { Text("Cancel") }
            }
        )
    }
}
