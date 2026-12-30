package com.tradigoo.app.ui.screens.wholesaler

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
fun WholesalerProfileScreen(
    user: User?,
    trustScore: ApiTrustScoreResponse?,
    activeListingsCount: Int? = null,
    isSavingProfile: Boolean = false,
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
        // Compact Business Identity Header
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
                        text = (user?.name?.take(2) ?: "WP").uppercase(),
                        style = MaterialTheme.typography.titleLarge,
                        color = TradigooGoldLight
                    )
                }

                Spacer(modifier = Modifier.width(TradigooSpacing.md))

                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = user?.businessName?.takeIf { it.isNotBlank() }
                            ?: user?.name
                            ?: "Wholesale Partner",
                        style = MaterialTheme.typography.titleLarge,
                        color = TradigooTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = user?.name ?: "Contact Name",
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    val gstVerified = user?.gstVerified == true
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(TradigooRadius.xs))
                            .background(if (gstVerified) TradigooEmeraldBg else TradigooGoldBg)
                            .border(
                                TradigooBorder.hairline,
                                if (gstVerified) TradigooEmeraldBorder else TradigooGoldBorder,
                                RoundedCornerShape(TradigooRadius.xs)
                            )
                            .padding(horizontal = TradigooSpacing.sm, vertical = 2.dp)
                    ) {
                        Text(
                            text = if (gstVerified) "GST Verified Supplier" else "Wholesaler Account",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (gstVerified) TradigooEmeraldDark else TradigooGoldDark
                        )
                    }
                }
            }
        }

        // Full Trust Score Card (preserves exact +50 eligible completed-order logic)
        TradigooTrustScore(
            trustScore = trustScore,
            activeListings = activeListingsCount,
            gstVerifiedFallback = user?.gstVerified == true,
            completedOrdersFallback = user?.successfulOrders ?: 0,
            compact = false
        )

        // Detailed Business Information (sole canonical location — not duplicated on dashboard)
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

            ProfileInfoRow(label = "Official Email", value = user?.email ?: "Not Available")
            ProfileDivider()
            ProfileInfoRow(label = "Contact Phone", value = user?.phone?.takeIf { it.isNotBlank() } ?: "Not Added")
            ProfileDivider()
            ProfileInfoRow(label = "Facility Location", value = user?.location?.takeIf { it.isNotBlank() } ?: "India")
            if (!user?.businessAddress.isNullOrBlank()) {
                ProfileDivider()
                ProfileInfoRow(label = "Address", value = user?.businessAddress ?: "")
            }
            if (!user?.pinCode.isNullOrBlank()) {
                ProfileDivider()
                ProfileInfoRow(label = "PIN Code", value = user?.pinCode ?: "")
            }
            ProfileDivider()
            ProfileInfoRow(label = "GSTIN", value = user?.gstNumber?.takeIf { it.isNotBlank() } ?: "Not Provided")
            ProfileDivider()
            ProfileInfoRow(
                label = "GST Status",
                value = when {
                    user?.gstVerified == true -> "Verified"
                    !user?.gstNumber.isNullOrBlank() -> "Submitted (Under Review)"
                    else -> "Not Added"
                }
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
            title = { Text("Edit Supplier Profile", style = MaterialTheme.typography.titleLarge) },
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
                        label = { Text("Business / Mill Name") },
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
                        label = { Text("GSTIN (15-Char)") },
                        singleLine = true,
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = editAddress,
                        onValueChange = { editAddress = it },
                        label = { Text("Warehouse / Mill Address") },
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
private fun ProfileInfoRow(label: String, value: String) {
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
private fun ProfileDivider() {
    HorizontalDivider(
        color = TradigooDivider,
        modifier = Modifier.padding(vertical = TradigooSpacing.sm)
    )
}
