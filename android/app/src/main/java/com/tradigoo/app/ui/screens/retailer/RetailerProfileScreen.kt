package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.domain.model.User
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerProfileScreen(
    user: User?,
    trustScore: ApiTrustScoreResponse?,
    isSavingProfile: Boolean,
    onUpdateProfile: (
        name: String,
        phone: String?,
        businessName: String,
        location: String,
        gstNumber: String?,
        businessAddress: String?,
        pinCode: String?,
        onSaved: () -> Unit
    ) -> Unit,
    onLogout: () -> Unit
) {
    val scrollState = rememberScrollState()
    var showEditDialog by remember { mutableStateOf(false) }

    val completionFields = listOf(
        !user?.name.isNullOrBlank(),
        !user?.businessName.isNullOrBlank(),
        !user?.phone.isNullOrBlank(),
        !user?.location.isNullOrBlank(),
        !user?.businessAddress.isNullOrBlank(),
        !user?.gstNumber.isNullOrBlank()
    )
    val completionFraction = completionFields.count { it }.toFloat() / completionFields.size.toFloat()
    val completionPercent = (completionFraction * 100).toInt()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
            .verticalScroll(scrollState)
            .padding(
                start = TradigooSpacing.screenHorizontal,
                end = TradigooSpacing.screenHorizontal,
                top = TradigooSpacing.md,
                bottom = 84.dp
            ),
        verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
    ) {
        // Compact Profile Header
        TradigooCard(
            cornerRadius = TradigooRadius.lg,
            contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(54.dp)
                        .clip(CircleShape)
                        .background(TradigooNavy)
                        .border(TradigooBorder.emphasis, TradigooGold, CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = (user?.name?.take(2) ?: "RP").uppercase(),
                        style = MaterialTheme.typography.titleLarge,
                        color = TradigooGoldLight
                    )
                }

                Spacer(modifier = Modifier.width(TradigooSpacing.md))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = user?.name ?: "Retail Partner",
                        style = MaterialTheme.typography.titleLarge,
                        color = TradigooTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = user?.businessName?.takeIf { it.isNotBlank() } ?: "Retail Enterprise",
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(TradigooRadius.xs))
                            .background(TradigooGoldBg)
                            .border(TradigooBorder.hairline, TradigooGoldBorder, RoundedCornerShape(TradigooRadius.xs))
                            .padding(horizontal = TradigooSpacing.sm, vertical = 2.dp)
                    ) {
                        Text(
                            text = if (user?.gstVerified == true) "GST Verified Retailer" else "Registered Retailer",
                            style = MaterialTheme.typography.labelSmall,
                            color = TradigooGoldDark
                        )
                    }
                }
            }
        }

        // Compact Profile Completion
        TradigooCard(
            cornerRadius = TradigooRadius.lg,
            contentPadding = PaddingValues(TradigooSpacing.cardPadding)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Profile Completion",
                    style = MaterialTheme.typography.titleSmall,
                    color = TradigooTextPrimary
                )
                Text(
                    text = "$completionPercent%",
                    style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
                    color = TradigooNavy
                )
            }
            Spacer(modifier = Modifier.height(TradigooSpacing.sm))
            LinearProgressIndicator(
                progress = { completionFraction },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(3.dp)),
                color = TradigooNavy,
                trackColor = TradigooDivider
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Add delivery address and GSTIN for smoother invoicing.",
                style = MaterialTheme.typography.bodySmall,
                color = TradigooTextSecondary
            )
        }

        // Business Information Card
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
                    text = "Business Details",
                    style = MaterialTheme.typography.titleMedium,
                    color = TradigooTextPrimary
                )
                TextButton(
                    onClick = { showEditDialog = true },
                    contentPadding = PaddingValues(horizontal = TradigooSpacing.sm, vertical = 0.dp)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Edit,
                        contentDescription = null,
                        tint = TradigooNavy,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Text(
                        text = "Edit",
                        style = MaterialTheme.typography.labelMedium,
                        color = TradigooNavy
                    )
                }
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.sm))

            RetailerProfileRow(label = "Email", value = user?.email ?: "Not Available")
            RetailerProfileDivider()
            RetailerProfileRow(label = "Phone", value = user?.phone?.takeIf { it.isNotBlank() } ?: "Not Added")
            RetailerProfileDivider()
            RetailerProfileRow(label = "Region", value = user?.location?.takeIf { it.isNotBlank() } ?: "India")
            if (!user?.businessAddress.isNullOrBlank()) {
                RetailerProfileDivider()
                RetailerProfileRow(label = "Address", value = user?.businessAddress ?: "")
            }
            if (!user?.pinCode.isNullOrBlank()) {
                RetailerProfileDivider()
                RetailerProfileRow(label = "PIN Code", value = user?.pinCode ?: "")
            }
            RetailerProfileDivider()
            RetailerProfileRow(label = "GSTIN", value = user?.gstNumber?.takeIf { it.isNotBlank() } ?: "Not Added")
            RetailerProfileDivider()
            RetailerProfileRow(
                label = "Completed Orders",
                value = "${trustScore?.completedOrders ?: user?.successfulOrders ?: 0}"
            )
        }

        TradigooOutlineButton(
            text = "Sign Out",
            leadingIcon = Icons.AutoMirrored.Outlined.Logout,
            borderColor = TradigooCardBorder,
            contentColor = StatusError,
            onClick = onLogout
        )

        Text(
            text = "Tradigoo B2B Wholesale · India",
            style = MaterialTheme.typography.labelSmall,
            color = TradigooTextTertiary,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth()
        )
    }

    if (showEditDialog) {
        var editName by remember { mutableStateOf(user?.name ?: "") }
        var editPhone by remember { mutableStateOf(user?.phone ?: "") }
        var editBusiness by remember { mutableStateOf(user?.businessName ?: "") }
        var editLocation by remember { mutableStateOf(user?.location ?: "") }
        var editGstin by remember { mutableStateOf(user?.gstNumber ?: "") }
        var editAddress by remember { mutableStateOf(user?.businessAddress ?: "") }
        var editPin by remember { mutableStateOf(user?.pinCode ?: "") }

        AlertDialog(
            onDismissRequest = { showEditDialog = false },
            containerColor = TradigooSurface,
            title = { Text("Edit Business Profile", style = MaterialTheme.typography.titleLarge) },
            text = {
                Column(
                    modifier = Modifier.verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
                ) {
                    OutlinedTextField(
                        value = editName,
                        onValueChange = { editName = it },
                        label = { Text("Full Name") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editBusiness,
                        onValueChange = { editBusiness = it },
                        label = { Text("Business Name") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editPhone,
                        onValueChange = { editPhone = it },
                        label = { Text("Phone Number") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editLocation,
                        onValueChange = { editLocation = it },
                        label = { Text("City / State") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editGstin,
                        onValueChange = { editGstin = it.uppercase() },
                        label = { Text("GSTIN (Optional)") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editAddress,
                        onValueChange = { editAddress = it },
                        label = { Text("Shop / Warehouse Address") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editPin,
                        onValueChange = { if (it.length <= 6 && it.all(Char::isDigit)) editPin = it },
                        label = { Text("PIN Code") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    enabled = !isSavingProfile && editName.isNotBlank() && editBusiness.isNotBlank(),
                    onClick = {
                        onUpdateProfile(
                            editName,
                            editPhone.ifBlank { null },
                            editBusiness,
                            editLocation.ifBlank { "India" },
                            editGstin.ifBlank { null },
                            editAddress.ifBlank { null },
                            editPin.ifBlank { null }
                        ) {
                            showEditDialog = false
                        }
                    },
                    shape = RoundedCornerShape(TradigooRadius.sm),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooNavy)
                ) {
                    Text(
                        text = if (isSavingProfile) "Saving..." else "Save Changes",
                        style = MaterialTheme.typography.labelLarge,
                        color = Color.White
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = { showEditDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun RetailerProfileRow(label: String, value: String) {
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
            style = MaterialTheme.typography.labelMedium,
            color = TradigooTextPrimary,
            textAlign = TextAlign.End,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f)
        )
    }
}

@Composable
private fun RetailerProfileDivider() {
    HorizontalDivider(
        color = TradigooDivider,
        modifier = Modifier.padding(vertical = TradigooSpacing.sm)
    )
}
