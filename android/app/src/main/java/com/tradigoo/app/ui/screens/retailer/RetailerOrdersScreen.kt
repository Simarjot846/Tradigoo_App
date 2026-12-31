package com.tradigoo.app.ui.screens.retailer

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
import androidx.compose.material.icons.filled.AttachFile
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerOrdersScreen(
    orders: List<Order>,
    isLoading: Boolean,
    isActionLoading: Boolean,
    onRefresh: () -> Unit,
    onExploreMarketplace: () -> Unit,
    onVerifyOtp: (String, String) -> Unit,
    onConfirmQuality: (String) -> Unit,
    onRaiseDispute: (String, String, Uri?) -> Unit,
    onOrderClick: (Order) -> Unit = {}
) {
    var selectedFilter by remember { mutableStateOf("All") }
    var otpTargetOrder by remember { mutableStateOf<Order?>(null) }
    var otpInput by remember { mutableStateOf("") }

    var disputeTargetOrder by remember { mutableStateOf<Order?>(null) }
    var disputeReason by remember { mutableStateOf("") }
    var selectedEvidenceUri by remember { mutableStateOf<Uri?>(null) }

    val evidencePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        selectedEvidenceUri = uri
    }

    val filterTabs = listOf("All", "Active", "Inspection", "Completed", "Disputed")
    val filteredOrders = remember(orders, selectedFilter) {
        when (selectedFilter) {
            "Active" -> orders.filter {
                it.normalizedStatus() in setOf("payment_pending", "payment_in_escrow", "shipped", "courier_verified", "delivered")
            }
            "Inspection" -> orders.filter { it.normalizedStatus() == "inspection" }
            "Completed" -> orders.filter { it.normalizedStatus() == "completed" }
            "Disputed" -> orders.filter { it.normalizedStatus() == "disputed" }
            else -> orders
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        // Slim Header + Filter Chips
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
                            text = "My Orders",
                            style = MaterialTheme.typography.headlineMedium,
                            color = TradigooTextPrimary
                        )
                        Text(
                            text = "${orders.size} wholesale shipment${if (orders.size == 1) "" else "s"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary
                        )
                    }
                    IconButton(onClick = onRefresh, modifier = Modifier.size(36.dp)) {
                        Icon(
                            imageVector = Icons.Default.Refresh,
                            contentDescription = "Refresh orders",
                            tint = TradigooNavy,
                            modifier = Modifier.size(TradigooIconSize.lg)
                        )
                    }
                }

                LazyRow(
                    contentPadding = PaddingValues(horizontal = TradigooSpacing.screenHorizontal),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    items(filterTabs) { tab ->
                        val isSelected = selectedFilter == tab
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.pill))
                                .background(if (isSelected) TradigooNavy else TradigooSurfaceSubtle)
                                .border(
                                    TradigooBorder.hairline,
                                    if (isSelected) TradigooNavy else TradigooCardBorder,
                                    RoundedCornerShape(TradigooRadius.pill)
                                )
                                .clickable { selectedFilter = tab }
                                .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
                        ) {
                            Text(
                                text = tab,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium
                                ),
                                color = if (isSelected) Color.White else TradigooTextSecondary,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }
            }
            HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
        }

        if (isLoading && orders.isEmpty()) {
            ProductListSkeleton(
                count = 4,
                modifier = Modifier.padding(TradigooSpacing.screenHorizontal)
            )
        } else if (filteredOrders.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                TradigooEmptyState(
                    icon = Icons.AutoMirrored.Outlined.ReceiptLong,
                    title = if (orders.isEmpty()) "No orders placed yet" else "No orders in \"$selectedFilter\"",
                    message = if (orders.isEmpty()) {
                        "Explore wholesale products directly from verified suppliers."
                    } else {
                        "Switch filters to see your other orders."
                    },
                    actionLabel = if (orders.isEmpty()) "Browse Marketplace" else "Show All",
                    onActionClick = {
                        if (orders.isEmpty()) onExploreMarketplace() else selectedFilter = "All"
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
                items(filteredOrders, key = { it.id }) { order ->
                    val status = order.normalizedStatus()
                    TradigooCard(
                        cornerRadius = TradigooRadius.lg,
                        contentPadding = PaddingValues(TradigooSpacing.cardPadding),
                        onClick = { onOrderClick(order) }
                    ) {
                        // Top Meta Row
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "#${order.id.take(8).uppercase()} · ${formatShortDate(order.createdAt)}",
                                style = MaterialTheme.typography.labelSmall,
                                color = TradigooTextSecondary
                            )
                            StatusBadge(status = order.status)
                        }

                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                        // Product Thumbnail + Core Info
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            TradigooProductImage(
                                imageUrl = order.imageUrl,
                                contentDescription = order.productName,
                                cornerRadius = TradigooRadius.md,
                                placeholderIconSize = 20.dp,
                                modifier = Modifier.size(56.dp)
                            )
                            Spacer(modifier = Modifier.width(TradigooSpacing.md))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = order.productName,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = TradigooTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = order.sellerBusinessName ?: "Supplier",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = TradigooTextSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f, fill = false)
                                    )
                                    if (order.sellerGstVerified) {
                                        Spacer(modifier = Modifier.width(3.dp))
                                        Icon(
                                            imageVector = Icons.Default.VerifiedUser,
                                            contentDescription = "GST Verified",
                                            tint = TradigooEmerald,
                                            modifier = Modifier.size(12.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = "${order.quantity} ${order.unit} × ${formatInr(order.unitPrice)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextTertiary
                                )
                            }
                            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                            Text(
                                text = formatInr(order.totalAmount),
                                style = TradigooTextStyles.priceCompact,
                                color = TradigooNavy,
                                maxLines = 1
                            )
                        }

                        // Compact Escrow Lifecycle Stepper
                        if (status !in setOf("disputed", "cancelled", "refunded")) {
                            Spacer(modifier = Modifier.height(TradigooSpacing.md))
                            TradigooOrderStepper(normalizedStatus = status)
                        }

                        Spacer(modifier = Modifier.height(TradigooSpacing.sm))

                        when (status) {
                            "payment_pending" -> {
                                OrderNoticeStrip(
                                    bg = TradigooAmberBg,
                                    fg = TradigooAmber,
                                    text = buildString {
                                        append("Payment pending verification — not marked as paid.")
                                        if (!order.otp.isNullOrBlank()) append(" Delivery OTP: ${order.otp}")
                                    }
                                )
                            }
                            "payment_in_escrow" -> {
                                OrderNoticeStrip(
                                    bg = TradigooNavyBg,
                                    fg = TradigooNavy,
                                    text = buildString {
                                        append("Held in escrow awaiting dispatch.")
                                        if (!order.otp.isNullOrBlank()) append(" Delivery OTP: ${order.otp}")
                                    }
                                )
                            }
                            "shipped", "courier_verified", "delivered" -> {
                                OrderNoticeStrip(
                                    bg = TradigooGoldBg,
                                    fg = TradigooNavy,
                                    text = buildString {
                                        append("Verify 6-digit delivery OTP to start 24h inspection.")
                                        if (!order.otp.isNullOrBlank()) append(" OTP: ${order.otp}")
                                    }
                                )
                                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                                ) {
                                    TradigooCompactButton(
                                        text = "Verify OTP",
                                        enabled = !isActionLoading,
                                        onClick = {
                                            otpInput = order.otp ?: ""
                                            otpTargetOrder = order
                                        },
                                        modifier = Modifier.weight(1f).height(TradigooControlHeight.inlineButton)
                                    )
                                    TradigooCompactButton(
                                        text = "Dispute",
                                        outlined = true,
                                        contentColor = StatusError,
                                        enabled = !isActionLoading,
                                        onClick = {
                                            disputeReason = ""
                                            selectedEvidenceUri = null
                                            disputeTargetOrder = order
                                        },
                                        modifier = Modifier.height(TradigooControlHeight.inlineButton)
                                    )
                                }
                            }
                            "inspection" -> {
                                OrderNoticeStrip(
                                    bg = TradigooAmberBg,
                                    fg = TradigooAmber,
                                    text = buildString {
                                        append("OTP verified — inspect goods before confirming.")
                                        if (!order.inspectionDeadline.isNullOrBlank()) {
                                            append(" Ends: ${formatIsoDate(order.inspectionDeadline)}")
                                        }
                                    }
                                )
                                Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                                ) {
                                    TradigooCompactButton(
                                        text = "Confirm Quality",
                                        containerColor = TradigooEmerald,
                                        enabled = !isActionLoading,
                                        onClick = { onConfirmQuality(order.id) },
                                        modifier = Modifier.weight(1f).height(TradigooControlHeight.inlineButton)
                                    )
                                    TradigooCompactButton(
                                        text = "Dispute",
                                        outlined = true,
                                        contentColor = StatusError,
                                        enabled = !isActionLoading,
                                        onClick = {
                                            disputeReason = ""
                                            selectedEvidenceUri = null
                                            disputeTargetOrder = order
                                        },
                                        modifier = Modifier.height(TradigooControlHeight.inlineButton)
                                    )
                                }
                            }
                            "disputed" -> {
                                OrderNoticeStrip(
                                    bg = StatusErrorBg,
                                    fg = StatusError,
                                    text = "Dispute under review" + (order.disputeReason?.let { ": $it" } ?: ".")
                                )
                            }
                            "completed" -> {
                                OrderNoticeStrip(
                                    bg = TradigooEmeraldBg,
                                    fg = TradigooEmeraldDark,
                                    text = "Quality confirmed and order completed."
                                )
                            }
                            else -> {
                                OrderNoticeStrip(
                                    bg = TradigooSurfaceElevated,
                                    fg = TradigooTextSecondary,
                                    text = "Status: ${order.status.replace("_", " ").replaceFirstChar { it.uppercase() }}"
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    // OTP Verification Dialog
    if (otpTargetOrder != null) {
        val target = otpTargetOrder!!
        AlertDialog(
            onDismissRequest = { otpTargetOrder = null },
            containerColor = TradigooSurface,
            title = {
                Text("Verify Delivery OTP", style = MaterialTheme.typography.titleLarge)
            },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    Text(
                        text = "Enter the 6-digit OTP for ${target.productName} to begin your 24-hour inspection window.",
                        style = MaterialTheme.typography.bodyMedium
                    )
                    Spacer(modifier = Modifier.height(TradigooSpacing.md))
                    OutlinedTextField(
                        value = otpInput,
                        onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) otpInput = it },
                        label = { Text("6-Digit OTP") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = otpInput.length == 6 && !isActionLoading,
                    onClick = {
                        onVerifyOtp(target.id, otpInput)
                        otpTargetOrder = null
                    },
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                ) {
                    Text("Verify OTP", style = MaterialTheme.typography.labelLarge, color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { otpTargetOrder = null }) { Text("Cancel") }
            }
        )
    }

    // Raise Dispute + Evidence Upload Dialog
    if (disputeTargetOrder != null) {
        val target = disputeTargetOrder!!
        AlertDialog(
            onDismissRequest = { disputeTargetOrder = null },
            containerColor = TradigooSurface,
            title = {
                Text("Raise Escrow Dispute", style = MaterialTheme.typography.titleLarge, color = StatusError)
            },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    Text(
                        text = "Describe the quality or quantity issue for ${target.productName}. Escrow stays frozen until Operations resolves your claim.",
                        style = MaterialTheme.typography.bodyMedium
                    )
                    Spacer(modifier = Modifier.height(TradigooSpacing.md))
                    OutlinedTextField(
                        value = disputeReason,
                        onValueChange = { disputeReason = it },
                        label = { Text("Issue details (min 10 chars)") },
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        minLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(TradigooSpacing.md))
                    OutlinedButton(
                        onClick = { evidencePicker.launch("image/*") },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(TradigooRadius.sm)
                    ) {
                        Icon(Icons.Default.AttachFile, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (selectedEvidenceUri != null) "Photo attached" else "Attach photo evidence (optional)",
                            style = MaterialTheme.typography.labelMedium
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = disputeReason.trim().length >= 10 && !isActionLoading,
                    onClick = {
                        onRaiseDispute(target.id, disputeReason, selectedEvidenceUri)
                        disputeTargetOrder = null
                    },
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = StatusError)
                ) {
                    Text("Submit Dispute", style = MaterialTheme.typography.labelLarge, color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { disputeTargetOrder = null }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun OrderNoticeStrip(
    bg: Color,
    fg: Color,
    text: String
) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(TradigooRadius.sm))
            .background(bg)
            .padding(horizontal = TradigooSpacing.sm, vertical = 6.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.Medium),
            color = fg
        )
    }
}
