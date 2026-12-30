package com.tradigoo.app.ui.screens.auth

import android.app.Activity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tradigoo.app.R
import com.tradigoo.app.data.auth.GoogleAuthEvent
import com.tradigoo.app.data.auth.GoogleAuthHelper
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun RegisterScreen(
    initialRole: UserRole,
    onNavigateBack: () -> Unit,
    onNavigateToLogin: () -> Unit,
    onRegisterSuccess: (UserRole) -> Unit,
    viewModel: AuthViewModel = viewModel()
) {
    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsState()

    var role by remember { mutableStateOf(initialRole) }
    var name by remember { mutableStateOf("") }
    var businessName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var location by remember { mutableStateOf("") }
    var gstin by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var isGoogleLoading by remember { mutableStateOf(false) }

    val isRetailer = role == UserRole.RETAILER
    val primaryColor = if (isRetailer) TradigooNavy else TradigooEmerald
    val scrollState = rememberScrollState()

    val googleLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            GoogleAuthHelper.handleSignInResult(result.data, context)
        } else {
            isGoogleLoading = false
        }
    }

    LaunchedEffect(Unit) {
        GoogleAuthHelper.events.collect { event ->
            when (event) {
                is GoogleAuthEvent.Success -> {
                    isGoogleLoading = true
                    viewModel.signInWithGoogle(
                        idToken = event.idToken,
                        accessToken = event.accessToken,
                        refreshToken = event.refreshToken,
                        expiresAt = event.expiresAt,
                        role = role,
                        name = event.name ?: name.ifBlank { null },
                        email = event.email ?: email.ifBlank { null },
                        businessName = businessName.ifBlank { null },
                        phone = phone.ifBlank { null },
                        location = location.ifBlank { "India" }
                    )
                }
                is GoogleAuthEvent.Error -> {
                    isGoogleLoading = false
                    viewModel.setError(event.message)
                }
                is GoogleAuthEvent.Cancelled -> {
                    isGoogleLoading = false
                }
            }
        }
    }

    LaunchedEffect(uiState.isSuccess, uiState.user) {
        if (uiState.isSuccess && uiState.user != null) {
            isGoogleLoading = false
            onRegisterSuccess(uiState.user!!.role)
        }
    }

    LaunchedEffect(uiState.error) {
        if (uiState.error != null) {
            isGoogleLoading = false
        }
    }

    Scaffold(
        topBar = {
            TradigooTopBar(
                title = "Create Account",
                canNavigateBack = true,
                onNavigateBack = onNavigateBack
            )
        },
        contentWindowInsets = WindowInsets.safeDrawing,
        containerColor = TradigooBackground
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .imePadding()
                .verticalScroll(scrollState)
                .padding(horizontal = TradigooSpacing.xl, vertical = TradigooSpacing.lg),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Image(
                painter = painterResource(id = R.drawable.logo_tradigoo),
                contentDescription = "Tradigoo",
                modifier = Modifier
                    .fillMaxWidth(0.48f)
                    .height(38.dp),
                contentScale = ContentScale.Fit
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            // Role Switcher
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(TradigooRadius.lg))
                    .background(TradigooSurfaceElevated)
                    .padding(3.dp),
                horizontalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(TradigooRadius.md))
                        .background(if (isRetailer) TradigooSurface else Color.Transparent)
                        .clickable { role = UserRole.RETAILER }
                        .padding(vertical = 9.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Retailer (Buyer)",
                        style = MaterialTheme.typography.labelMedium.copy(
                            fontWeight = if (isRetailer) FontWeight.Bold else FontWeight.Medium
                        ),
                        color = if (isRetailer) TradigooNavy else TradigooTextSecondary
                    )
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(TradigooRadius.md))
                        .background(if (!isRetailer) TradigooSurface else Color.Transparent)
                        .clickable { role = UserRole.WHOLESALER }
                        .padding(vertical = 9.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "Wholesaler (Seller)",
                        style = MaterialTheme.typography.labelMedium.copy(
                            fontWeight = if (!isRetailer) FontWeight.Bold else FontWeight.Medium
                        ),
                        color = if (!isRetailer) TradigooEmeraldDark else TradigooTextSecondary
                    )
                }
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            Text(
                text = if (isRetailer) "Join Tradigoo Retail" else "Join Tradigoo Supplier",
                style = MaterialTheme.typography.displaySmall,
                color = TradigooTextPrimary,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(TradigooSpacing.xs))
            Text(
                text = if (isRetailer) {
                    "Buy directly from verified wholesalers with escrow protection."
                } else {
                    "Reach retail buyers nationwide with transparent escrow payouts."
                },
                style = MaterialTheme.typography.bodyMedium,
                color = TradigooTextSecondary,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            if (uiState.error != null) {
                TradigooInfoStrip(
                    icon = Icons.Outlined.ErrorOutline,
                    text = uiState.error!!,
                    containerColor = StatusErrorBg,
                    borderColor = StatusErrorBorder,
                    contentColor = StatusError,
                    iconTint = StatusError
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.md))
            }

            GoogleSignInButton(
                text = if (isRetailer) "Continue with Google as Retailer" else "Continue with Google as Wholesaler",
                isLoading = isGoogleLoading,
                onClick = {
                    viewModel.clearError()
                    isGoogleLoading = true
                    val client = GoogleAuthHelper.getGoogleSignInClient(context)
                    if (client != null) {
                        googleLauncher.launch(client.signInIntent)
                    } else {
                        GoogleAuthHelper.launchGoogleSignIn(context, role)
                    }
                }
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                HorizontalDivider(modifier = Modifier.weight(1f), color = TradigooDivider)
                Text(
                    text = "  or register with email  ",
                    style = MaterialTheme.typography.bodySmall,
                    color = TradigooTextTertiary
                )
                HorizontalDivider(modifier = Modifier.weight(1f), color = TradigooDivider)
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)) {
                TradigooTextField(
                    value = name,
                    onValueChange = {
                        name = it
                        viewModel.clearError()
                    },
                    label = if (isRetailer) "Full Name" else "Owner / Contact Name",
                    placeholder = "e.g., Rajesh Sharma",
                    leadingIcon = Icons.Outlined.Person
                )

                TradigooTextField(
                    value = businessName,
                    onValueChange = {
                        businessName = it
                        viewModel.clearError()
                    },
                    label = "Business Name",
                    placeholder = if (isRetailer) "e.g., Sharma Kirana Store" else "e.g., Bharat Agro Processing Ltd",
                    leadingIcon = Icons.Outlined.Business
                )

                TradigooTextField(
                    value = email,
                    onValueChange = {
                        email = it
                        viewModel.clearError()
                    },
                    label = "Business Email",
                    placeholder = "name@business.com",
                    leadingIcon = Icons.Outlined.Email,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
                )

                TradigooTextField(
                    value = phone,
                    onValueChange = { phone = it },
                    label = "Phone Number",
                    placeholder = "+91 98765 43210",
                    leadingIcon = Icons.Outlined.Phone,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone)
                )

                TradigooTextField(
                    value = location,
                    onValueChange = { location = it },
                    label = if (isRetailer) "City / State" else "Warehouse / Factory Location",
                    placeholder = if (isRetailer) "e.g., Jaipur, Rajasthan" else "e.g., MIDC Area, Nagpur",
                    leadingIcon = Icons.Outlined.LocationOn
                )

                if (!isRetailer) {
                    TradigooTextField(
                        value = gstin,
                        onValueChange = { gstin = it.uppercase() },
                        label = "GSTIN (Optional)",
                        placeholder = "27AAAAA0000A1Z5",
                        leadingIcon = Icons.Outlined.VerifiedUser
                    )
                }

                TradigooTextField(
                    value = password,
                    onValueChange = {
                        password = it
                        viewModel.clearError()
                    },
                    label = "Password (min. 6 characters)",
                    placeholder = "Create a secure password",
                    leadingIcon = Icons.Outlined.Lock,
                    visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    trailingIcon = {
                        IconButton(onClick = { passwordVisible = !passwordVisible }) {
                            Icon(
                                imageVector = if (passwordVisible) Icons.Outlined.Visibility else Icons.Outlined.VisibilityOff,
                                contentDescription = "Toggle password visibility",
                                tint = TradigooTextSecondary,
                                modifier = Modifier.size(TradigooIconSize.md)
                            )
                        }
                    },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password)
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.xl))

            TradigooPrimaryButton(
                text = if (isRetailer) "Create Retailer Account" else "Create Wholesaler Account",
                containerColor = primaryColor,
                isLoading = uiState.isLoading,
                onClick = {
                    viewModel.signUp(
                        email = email,
                        password = password,
                        name = name,
                        role = role,
                        businessName = businessName,
                        phone = phone,
                        location = location.ifEmpty { "India" },
                        gstin = gstin.takeIf { !isRetailer && it.isNotBlank() }
                    )
                }
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Already registered? ",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TradigooTextSecondary
                )
                Text(
                    text = "Sign in",
                    style = MaterialTheme.typography.labelLarge,
                    color = primaryColor,
                    modifier = Modifier
                        .clickable { onNavigateToLogin() }
                        .padding(horizontal = 4.dp, vertical = 4.dp)
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))
        }
    }
}
