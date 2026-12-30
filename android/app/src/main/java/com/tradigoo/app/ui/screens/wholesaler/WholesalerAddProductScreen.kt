package com.tradigoo.app.ui.screens.wholesaler

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.outlined.AddPhotoAlternate
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import coil.compose.SubcomposeAsyncImage
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun WholesalerAddProductScreen(
    isSubmitting: Boolean = false,
    onProductPublished: (
        name: String,
        category: String,
        basePrice: Double,
        unit: String,
        minOrderQuantity: Int,
        description: String,
        imageUri: Uri?,
        batchNumber: String?,
        onSuccess: () -> Unit
    ) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var selectedCategory by remember { mutableStateOf("Grains") }
    var basePrice by remember { mutableStateOf("") }
    var selectedUnit by remember { mutableStateOf("kg") }
    var minOrderQuantity by remember { mutableStateOf("100") }
    var batchNumber by remember { mutableStateOf("") }
    var description by remember { mutableStateOf("") }
    var selectedImageUri by remember { mutableStateOf<Uri?>(null) }

    var categoryDropdownExpanded by remember { mutableStateOf(false) }
    var unitDropdownExpanded by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val imagePickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) selectedImageUri = uri
    }

    val categories = remember {
        listOf("Grains", "Pulses", "Oils", "Spices", "Sweeteners", "Flours", "Beverages", "Electronics", "Home & Kitchen")
    }
    val units = remember { listOf("kg", "ltr", "ton", "box", "quintal", "pcs") }
    val scrollState = rememberScrollState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
            .imePadding()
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
                    text = "Add Wholesale SKU",
                    style = MaterialTheme.typography.headlineMedium,
                    color = TradigooTextPrimary
                )
                Text(
                    text = "List bulk inventory for verified retailers.",
                    style = MaterialTheme.typography.bodySmall,
                    color = TradigooTextSecondary
                )
            }
            HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
        }

        // Scrollable Grouped Sections
        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(scrollState)
                .padding(TradigooSpacing.screenHorizontal),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            if (errorMessage != null) {
                TradigooInfoStrip(
                    icon = Icons.Outlined.ErrorOutline,
                    text = errorMessage!!,
                    containerColor = StatusErrorBg,
                    borderColor = StatusErrorBorder,
                    contentColor = StatusError,
                    iconTint = StatusError
                )
            }

            // Section 1: Product Media
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Product Photo",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Text(
                    text = "Optional · Max 5 MB · Clear square photos convert better",
                    style = MaterialTheme.typography.bodySmall,
                    color = TradigooTextTertiary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                if (selectedImageUri != null) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(164.dp)
                            .clip(RoundedCornerShape(TradigooRadius.md))
                            .border(TradigooBorder.hairline, TradigooCardBorder, RoundedCornerShape(TradigooRadius.md))
                    ) {
                        SubcomposeAsyncImage(
                            model = selectedImageUri,
                            contentDescription = "Selected product photo",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                        IconButton(
                            onClick = { selectedImageUri = null },
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(TradigooSpacing.sm)
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(TradigooNavy.copy(alpha = 0.8f))
                        ) {
                            Icon(
                                imageVector = Icons.Default.Close,
                                contentDescription = "Remove photo",
                                tint = TradigooSurface,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(112.dp)
                            .clip(RoundedCornerShape(TradigooRadius.md))
                            .background(TradigooSurfaceSubtle)
                            .border(TradigooBorder.standard, TradigooCardBorder, RoundedCornerShape(TradigooRadius.md))
                            .clickable(enabled = !isSubmitting) { imagePickerLauncher.launch("image/*") },
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(
                                imageVector = Icons.Outlined.AddPhotoAlternate,
                                contentDescription = null,
                                tint = TradigooNavy,
                                modifier = Modifier.size(26.dp)
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "Tap to upload product image",
                                style = MaterialTheme.typography.labelMedium,
                                color = TradigooNavy
                            )
                        }
                    }
                }
            }

            // Section 2: Core Product Details
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Core Details",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                TradigooTextField(
                    value = name,
                    onValueChange = {
                        name = it
                        errorMessage = null
                    },
                    label = "Product Name",
                    placeholder = "e.g., Premium Sortex Sharbati Wheat"
                )

                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                Text(
                    text = "Category",
                    style = MaterialTheme.typography.labelMedium,
                    color = TradigooTextSecondary,
                    modifier = Modifier.padding(bottom = TradigooSpacing.xs)
                )
                ExposedDropdownMenuBox(
                    expanded = categoryDropdownExpanded,
                    onExpandedChange = { categoryDropdownExpanded = !categoryDropdownExpanded }
                ) {
                    OutlinedTextField(
                        value = selectedCategory,
                        onValueChange = {},
                        readOnly = true,
                        textStyle = MaterialTheme.typography.bodyLarge,
                        trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = categoryDropdownExpanded) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .menuAnchor(MenuAnchorType.PrimaryNotEditable, enabled = !isSubmitting),
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = TradigooSurface,
                            unfocusedContainerColor = TradigooSurface,
                            focusedBorderColor = TradigooNavy,
                            unfocusedBorderColor = TradigooCardBorder
                        )
                    )
                    ExposedDropdownMenu(
                        expanded = categoryDropdownExpanded,
                        onDismissRequest = { categoryDropdownExpanded = false }
                    ) {
                        categories.forEach { cat ->
                            DropdownMenuItem(
                                text = { Text(cat, style = MaterialTheme.typography.bodyLarge) },
                                onClick = {
                                    selectedCategory = cat
                                    categoryDropdownExpanded = false
                                }
                            )
                        }
                    }
                }
            }

            // Section 3: Pricing & MOQ
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Pricing & MOQ",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    TradigooTextField(
                        value = basePrice,
                        onValueChange = {
                            basePrice = it
                            errorMessage = null
                        },
                        label = "Base Price (₹)",
                        placeholder = "36.50",
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        modifier = Modifier.weight(1.4f)
                    )

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Unit",
                            style = MaterialTheme.typography.labelMedium,
                            color = TradigooTextSecondary,
                            modifier = Modifier.padding(bottom = TradigooSpacing.xs)
                        )
                        ExposedDropdownMenuBox(
                            expanded = unitDropdownExpanded,
                            onExpandedChange = { unitDropdownExpanded = !unitDropdownExpanded }
                        ) {
                            OutlinedTextField(
                                value = selectedUnit,
                                onValueChange = {},
                                readOnly = true,
                                textStyle = MaterialTheme.typography.bodyLarge,
                                trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = unitDropdownExpanded) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .menuAnchor(MenuAnchorType.PrimaryNotEditable, enabled = !isSubmitting),
                                shape = RoundedCornerShape(TradigooRadius.lg),
                                colors = OutlinedTextFieldDefaults.colors(
                                    focusedContainerColor = TradigooSurface,
                                    unfocusedContainerColor = TradigooSurface,
                                    focusedBorderColor = TradigooNavy,
                                    unfocusedBorderColor = TradigooCardBorder
                                )
                            )
                            ExposedDropdownMenu(
                                expanded = unitDropdownExpanded,
                                onDismissRequest = { unitDropdownExpanded = false }
                            ) {
                                units.forEach { u ->
                                    DropdownMenuItem(
                                        text = { Text(u, style = MaterialTheme.typography.bodyLarge) },
                                        onClick = {
                                            selectedUnit = u
                                            unitDropdownExpanded = false
                                        }
                                    )
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                TradigooTextField(
                    value = minOrderQuantity,
                    onValueChange = {
                        minOrderQuantity = it.filter(Char::isDigit)
                        errorMessage = null
                    },
                    label = "Minimum Order Quantity (MOQ)",
                    placeholder = "100",
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number)
                )
            }

            // Section 4: Batch & Specifications
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Specifications & Batch",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                TradigooTextField(
                    value = batchNumber,
                    onValueChange = { batchNumber = it },
                    label = "Batch Number (Optional)",
                    placeholder = "LOT-2026A"
                )

                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                TradigooTextField(
                    value = description,
                    onValueChange = { description = it },
                    label = "Origin & Packaging Notes",
                    placeholder = "e.g., Double cleaned, packed in 50kg gunny bags.",
                    singleLine = false,
                    maxLines = 3
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.xs))
        }

        // Sticky Publish Footer Bar
        Surface(
            color = TradigooSurface,
            shadowElevation = TradigooElevation.bar,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column {
                HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = TradigooSpacing.screenHorizontal, vertical = TradigooSpacing.md)
                ) {
                    TradigooPrimaryButton(
                        text = if (isSubmitting) "Publishing..." else "Publish Listing",
                        isLoading = isSubmitting,
                        enabled = !isSubmitting,
                        onClick = {
                            val priceNum = basePrice.toDoubleOrNull()
                            val moqNum = minOrderQuantity.toIntOrNull()

                            if (name.isBlank() || priceNum == null || priceNum <= 0 || moqNum == null || moqNum <= 0) {
                                errorMessage = "Enter a valid product name, base price, and MOQ."
                            } else {
                                errorMessage = null
                                onProductPublished(
                                    name,
                                    selectedCategory,
                                    priceNum,
                                    selectedUnit,
                                    moqNum,
                                    description.ifBlank { "Direct wholesale stock." },
                                    selectedImageUri,
                                    batchNumber.takeIf { it.isNotBlank() }
                                ) {
                                    name = ""
                                    basePrice = ""
                                    batchNumber = ""
                                    description = ""
                                    selectedImageUri = null
                                }
                            }
                        }
                    )
                }
            }
        }
    }
}
