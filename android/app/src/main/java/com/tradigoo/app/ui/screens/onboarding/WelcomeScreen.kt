package com.tradigoo.app.ui.screens.onboarding

import android.app.Activity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.QrCode2
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tradigoo.app.R
import com.tradigoo.app.data.auth.GoogleAuthEvent
import com.tradigoo.app.data.auth.GoogleAuthHelper
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.screens.auth.AuthViewModel
import com.tradigoo.app.ui.theme.*

@Composable
fun WelcomeScreen(
    onNavigateToRoleSelection: () -> Unit,
    onNavigateToLogin: () -> Unit,
    onGoogleSignInSuccess: (UserRole) -> Unit = {},
    viewModel: AuthViewModel = viewModel()
) {
    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsState()
    val scrollState = rememberScrollState()

    var isGoogleLoading by remember { mutableStateOf(false) }
    var localError by remember { mutableStateOf<String?>(null) }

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
                        role = event.role,
                        name = event.name,
                        email = event.email
                    )
                }
                is GoogleAuthEvent.Error -> {
                    isGoogleLoading = false
                    localError = event.message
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
            onGoogleSignInSuccess(uiState.user!!.role)
        }
    }

    LaunchedEffect(uiState.error) {
        if (uiState.error != null) {
            isGoogleLoading = false
            localError = uiState.error
        }
    }

    Scaffold(
        containerColor = TradigooBackground,
        contentWindowInsets = WindowInsets.safeDrawing,
        bottomBar = {
            Surface(
                modifier = Modifier
                    .fillMaxWidth()
                    .navigationBarsPadding(),
                color = TradigooSurface,
                shadowElevation = TradigooElevation.bar
            ) {
                Column {
                    HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = TradigooSpacing.xl, vertical = TradigooSpacing.md),
                        verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        TradigooPrimaryButton(
                            text = "Get Started",
                            onClick = onNavigateToRoleSelection
                        )

                        GoogleSignInButton(
                            text = "Continue with Google",
                            isLoading = isGoogleLoading,
                            onClick = {
                                localError = null
                                isGoogleLoading = true
                                val role = viewModel.getSelectedRole()
                                val client = GoogleAuthHelper.getGoogleSignInClient(context)
                                if (client != null) {
                                    googleLauncher.launch(client.signInIntent)
                                } else {
                                    GoogleAuthHelper.launchGoogleSignIn(context, role)
                                }
                            }
                        )

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 2.dp),
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "Already have an account? ",
                                style = MaterialTheme.typography.bodyMedium,
                                color = TradigooTextSecondary
                            )
                            Text(
                                text = "Sign In",
                                style = MaterialTheme.typography.labelLarge,
                                color = TradigooGoldDark,
                                modifier = Modifier
                                    .clickable { onNavigateToLogin() }
                                    .padding(horizontal = 4.dp, vertical = 4.dp)
                            )
                        }

                        Text(
                            text = "By continuing, you agree to Tradigoo's Terms of Trade and Escrow Policy.",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                            color = TradigooTextTertiary,
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(scrollState)
                .padding(horizontal = TradigooSpacing.xl, vertical = TradigooSpacing.lg),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(modifier = Modifier.height(TradigooSpacing.xl))

            Image(
                painter = painterResource(id = R.drawable.logo_tradigoo),
                contentDescription = "Tradigoo",
                modifier = Modifier
                    .fillMaxWidth(0.58f)
                    .height(44.dp),
                contentScale = ContentScale.Fit
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(TradigooRadius.pill))
                    .background(TradigooGoldBg)
                    .border(TradigooBorder.hairline, TradigooGoldBorder, RoundedCornerShape(TradigooRadius.pill))
                    .padding(horizontal = TradigooSpacing.md, vertical = 5.dp)
            ) {
                Text(
                    text = "DIRECT FACTORY-TO-RETAIL B2B",
                    style = MaterialTheme.typography.labelSmall,
                    color = TradigooGoldDark
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.md))

            Text(
                text = "Smarter wholesale sourcing starts here.",
                style = MaterialTheme.typography.displayMedium,
                color = TradigooTextPrimary,
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.sm))

            Text(
                text = "Discover verified wholesale suppliers, compare MOQs and transact confidently with escrow protection.",
                style = MaterialTheme.typography.bodyLarge,
                color = TradigooTextSecondary,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = TradigooSpacing.sm)
            )

            if (localError != null) {
                Spacer(modifier = Modifier.height(TradigooSpacing.md))
                TradigooInfoStrip(
                    icon = Icons.Outlined.ErrorOutline,
                    text = localError!!,
                    containerColor = StatusErrorBg,
                    borderColor = StatusErrorBorder,
                    contentColor = StatusError,
                    iconTint = StatusError
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.xl))

            // Clean Platform Assurance Card (vector icons, zero emojis)
            TradigooCard(
                cornerRadius = TradigooRadius.xl,
                contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge),
                modifier = Modifier.fillMaxWidth()
            ) {
                AssuranceRow(
                    icon = Icons.Outlined.Shield,
                    iconBg = TradigooEmeraldBg,
                    iconTint = TradigooEmerald,
                    title = "Escrow Protected Payments",
                    subtitle = "Funds held securely until OTP & 24h inspection complete."
                )
                HorizontalDivider(
                    color = TradigooDivider,
                    modifier = Modifier.padding(vertical = TradigooSpacing.md)
                )
                AssuranceRow(
                    icon = Icons.Outlined.QrCode2,
                    iconBg = TradigooNavyBg,
                    iconTint = TradigooNavy,
                    title = "OTP Delivery Verification",
                    subtitle = "Confirm received stock quality before payout release."
                )
                HorizontalDivider(
                    color = TradigooDivider,
                    modifier = Modifier.padding(vertical = TradigooSpacing.md)
                )
                AssuranceRow(
                    icon = Icons.Outlined.VerifiedUser,
                    iconBg = TradigooGoldBg,
                    iconTint = TradigooGoldDark,
                    title = "Verified Business Identity",
                    subtitle = "Direct supplier profiles backed by real order history."
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.xl))
        }
    }
}

@Composable
private fun AssuranceRow(
    icon: ImageVector,
    iconBg: androidx.compose.ui.graphics.Color,
    iconTint: androidx.compose.ui.graphics.Color,
    title: String,
    subtitle: String
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .clip(RoundedCornerShape(TradigooRadius.md))
                .background(iconBg),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = iconTint,
                modifier = Modifier.size(TradigooIconSize.lg)
            )
        }
        Spacer(modifier = Modifier.width(TradigooSpacing.md))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall,
                color = TradigooTextPrimary
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = TradigooTextSecondary
            )
        }
    }
}
