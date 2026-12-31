package com.tradigoo.app.ui.screens.retailer

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AttachFile
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.*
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
fun RetailerOrderDetailScreen(
    order: Order,
    isActionLoading: Boolean,
    onBack: () -> Unit,
    onOpenWholesaler: (String) -> Unit,
    onVerifyOtp: (String, String) -> Unit,
    onConfirmQuality: (String) -> Unit,
    onRaiseDispute: (String, String, Uri?) -> Unit
) {
    val scrollState = rememberScrollState()
    val status = order.normalizedStatus()

    var showOtpDialog by remember { mutableStateOf(false) }
    var otpInput by remember { mutableStateOf(order.otp.orEmpty()) }

    var showDisputeDialog by remember { mutableStateOf(false) }
    var disputeReason by remember { mutableStateOf("") }
    var selectedEvidenceUri by remember { mutableStateOf<Uri?>(null) }

    val evidencePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        selectedEvidenceUri = uri
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        TradigooTopBar(
            title = "Order #${order.id.take(8).uppercase()}",
            subtitle = formatIsoDate(order.createdAt),
            canNavigateBack = true,
            onNavigateBack = onBack
        )

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(scrollState)
                .padding(TradigooSpacing.screenHorizontal),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            // Status & Escrow Timeline
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Order Status",
                        style = MaterialTheme.typography.titleMedium,
                        color = TradigooTextPrimary
                    )
                    StatusBadge(status = order.status)
                }

                if (status !in setOf("disputed", "cancelled", "refunded")) {
                    Spacer(modifier = Modifier.height(TradigooSpacing.md))
                    TradigooOrderStepper(normalizedStatus = status)
                }

                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                when (status) {
                    "payment_pending" -> TradigooInfoStrip(
                        icon = Icons.Outlined.Schedule,
                        text = "Payment is pending verification. This order is not marked as paid.",
                        containerColor = TradigooAmberBg,
                        borderColor = TradigooAmberBorder,
                        contentColor = TradigooAmber,
                        iconTint = TradigooAmber
                    )
                    "payment_in_escrow" -> TradigooInfoStrip(
                        icon = Icons.Outlined.Shield,
                        text = "Held securely in Tradigoo Escrow awaiting dispatch.",
                        containerColor = TradigooNavyBg,
                        borderColor = TradigooNavyMuted,
                        contentColor = TradigooNavy,
                        iconTint = TradigooNavy
                    )
                    "shipped", "courier_verified", "delivered" -> TradigooInfoStrip(
                        icon = Icons.Outlined.LocalShipping,
                        text = "Verify the 6-digit delivery OTP when your shipment arrives to start your 24h inspection.",
                        containerColor = TradigooGoldBg,
                        borderColor = TradigooGoldBorder,
                        contentColor = TradigooNavy,
                        iconTint = TradigooGoldDark
                    )
                    "inspection" -> TradigooInfoStrip(
                        icon = Icons.Outlined.FactCheck,
                        text = buildString {
                            append("OTP verified — inspect goods before confirming quality.")
                            if (!order.inspectionDeadline.isNullOrBlank()) {
                                append(" Deadline: ${formatIsoDate(order.inspectionDeadline)}")
                            }
                        },
                        containerColor = TradigooAmberBg,
                        borderColor = TradigooAmberBorder,
                        contentColor = TradigooAmber,
                        iconTint = TradigooAmber
                    )
                    "completed" -> TradigooInfoStrip(
                        icon = Icons.Outlined.CheckCircle,
                        text = "Quality confirmed and order completed.",
                        containerColor = TradigooEmeraldBg,
                        borderColor = TradigooEmeraldBorder,
                        contentColor = TradigooEmeraldDark,
                        iconTint = TradigooEmerald
                    )
                    "disputed" -> TradigooInfoStrip(
                        icon = Icons.Outlined.ReportProblem,
                        text = "Dispute under review" + (order.disputeReason?.let { ": $it" } ?: "."),
                        containerColor = StatusErrorBg,
                        borderColor = StatusErrorBorder,
                        contentColor = StatusError,
                        iconTint = StatusError
                    )
                    else -> {}
                }

                if (!order.otp.isNullOrBlank() && status in setOf("payment_pending", "payment_in_escrow", "shipped", "courier_verified", "delivered")) {
                    Spacer(modifier = Modifier.height(TradigooSpacing.md))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(TradigooRadius.md))
                            .background(TradigooSurfaceSubtle)
                            .padding(horizontal = TradigooSpacing.md, vertical = TradigooSpacing.sm),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Delivery OTP",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary
                        )
                        Text(
                            text = order.otp,
                            style = TradigooTextStyles.priceCompact,
                            color = TradigooNavy
                        )
                    }
                }
            }

            // Product Card
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
            ) {
                Text(
                    text = "Purchased Product",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.md))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TradigooProductImage(
                        imageUrl = order.imageUrl,
                        contentDescription = order.productName,
                        cornerRadius = TradigooRadius.md,
                        placeholderIconSize = 24.dp,
                        modifier = Modifier.size(68.dp)
                    )
                    Spacer(modifier = Modifier.width(TradigooSpacing.md))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = order.productName,
                            style = MaterialTheme.typography.titleSmall,
                            color = TradigooTextPrimary,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (!order.category.isNullOrBlank()) {
                            Text(
                                text = order.category,
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextTertiary
                            )
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "${order.quantity} ${order.unit} × ${formatInr(order.unitPrice)}",
                            style = MaterialTheme.typography.bodySmall,
                            color = TradigooTextSecondary
                        )
                    }
                }

                Spacer(modifier = Modifier.height(TradigooSpacing.md))
                HorizontalDivider(color = TradigooDivider)
                Spacer(modifier = Modifier.height(TradigooSpacing.md))

                OrderDetailRow("Full Order ID", order.id)
                Spacer(modifier = Modifier.height(6.dp))
                OrderDetailRow("Unit Price", "${formatInr(order.unitPrice)} / ${order.unit}")
                Spacer(modifier = Modifier.height(6.dp))
                OrderDetailRow("Quantity", "${order.quantity} ${order.unit}")
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Total Order Amount",
                        style = MaterialTheme.typography.titleSmall,
                        color = TradigooTextPrimary
                    )
                    Text(
                        text = formatInr(order.totalAmount),
                        style = TradigooTextStyles.priceMedium,
                        color = TradigooNavy
                    )
                }
            }

            // Actual Wholesaler Information Card
            TradigooCard(
                cornerRadius = TradigooRadius.lg,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge),
                onClick = if (order.sellerId.isNotBlank()) {
                    { onOpenWholesaler(order.sellerId) }
                } else null
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(RoundedCornerShape(TradigooRadius.md))
                            .background(TradigooNavy),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = (order.sellerBusinessName ?: "S").take(1).uppercase(),
                            style = MaterialTheme.typography.titleMedium,
                            color = TradigooGoldLight
                        )
                    }
                    Spacer(modifier = Modifier.width(TradigooSpacing.md))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "SUPPLIER",
                            style = TradigooTextStyles.eyebrow
                        )
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                text = order.sellerBusinessName ?: "Supplier",
                                style = MaterialTheme.typography.titleSmall,
                                color = TradigooTextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false)
                            )
                            if (order.sellerGstVerified) {
                                Spacer(modifier = Modifier.width(4.dp))
                                Icon(
                                    imageVector = Icons.Default.VerifiedUser,
                                    contentDescription = "GST Verified",
                                    tint = TradigooEmerald,
                                    modifier = Modifier.size(13.dp)
                                )
                            }
                        }
                        if (!order.sellerLocation.isNullOrBlank()) {
                            Text(
                                text = order.sellerLocation,
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextSecondary
                            )
                        }
                    }
                    Icon(
                        imageVector = Icons.Default.ChevronRight,
                        contentDescription = "View wholesaler",
                        tint = TradigooTextTertiary
                    )
                }
            }

            // Action Buttons matching existing order lifecycle
            when (status) {
                "shipped", "courier_verified", "delivered" -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                    ) {
                        TradigooPrimaryButton(
                            text = "Verify OTP",
                            enabled = !isActionLoading,
                            height = 44.dp,
                            onClick = {
                                otpInput = order.otp.orEmpty()
                                showOtpDialog = true
                            },
                            modifier = Modifier.weight(1f)
                        )
                        TradigooOutlineButton(
                            text = "Dispute",
                            borderColor = StatusErrorBorder,
                            contentColor = StatusError,
                            enabled = !isActionLoading,
                            height = 44.dp,
                            onClick = {
                                disputeReason = ""
                                selectedEvidenceUri = null
                                showDisputeDialog = true
                            },
                            modifier = Modifier.weight(0.8f)
                        )
                    }
                }
                "inspection" -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                    ) {
                        TradigooPrimaryButton(
                            text = "Confirm Quality",
                            containerColor = TradigooEmerald,
                            isLoading = isActionLoading,
                            enabled = !isActionLoading,
                            height = 44.dp,
                            onClick = { onConfirmQuality(order.id) },
                            modifier = Modifier.weight(1f)
                        )
                        TradigooOutlineButton(
                            text = "Dispute",
                            borderColor = StatusErrorBorder,
                            contentColor = StatusError,
                            enabled = !isActionLoading,
                            height = 44.dp,
                            onClick = {
                                disputeReason = ""
                                selectedEvidenceUri = null
                                showDisputeDialog = true
                            },
                            modifier = Modifier.weight(0.8f)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.xl))
        }
    }

    if (showOtpDialog) {
        AlertDialog(
            onDismissRequest = { showOtpDialog = false },
            containerColor = TradigooSurface,
            title = { Text("Verify Delivery OTP", style = MaterialTheme.typography.titleLarge) },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    Text(
                        text = "Enter the 6-digit OTP for ${order.productName} to begin your 24-hour inspection window.",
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
                        onVerifyOtp(order.id, otpInput)
                        showOtpDialog = false
                    },
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                ) {
                    Text("Verify OTP", style = MaterialTheme.typography.labelLarge, color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showOtpDialog = false }) { Text("Cancel") }
            }
        )
    }

    if (showDisputeDialog) {
        AlertDialog(
            onDismissRequest = { showDisputeDialog = false },
            containerColor = TradigooSurface,
            title = { Text("Raise Dispute", style = MaterialTheme.typography.titleLarge, color = StatusError) },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    Text(
                        text = "Describe the quality or quantity issue for ${order.productName}.",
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
                        onRaiseDispute(order.id, disputeReason, selectedEvidenceUri)
                        showDisputeDialog = false
                    },
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = StatusError)
                ) {
                    Text("Submit Dispute", style = MaterialTheme.typography.labelLarge, color = Color.White)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDisputeDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun OrderDetailRow(label: String, value: String) {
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
        Spacer(modifier = Modifier.width(TradigooSpacing.md))
        Text(
            text = value,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
            color = TradigooTextPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f, fill = false)
        )
    }
}
