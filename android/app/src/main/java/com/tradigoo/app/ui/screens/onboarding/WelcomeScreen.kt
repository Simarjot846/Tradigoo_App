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
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import com.tradigoo.app.ui.components.EyebrowLabel
import com.tradigoo.app.ui.components.TradigooGoldTextGradient
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tradigoo.app.R
import com.tradigoo.app.data.auth.GoogleAuthEvent
import com.tradigoo.app.data.auth.GoogleAuthHelper
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.components.GoogleSignInButton
import com.tradigoo.app.ui.components.TradigooGradientButton
import com.tradigoo.app.ui.components.TradigooOutlineButton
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

    // Google Sign-In Activity Launcher for Play Services flow
    val googleLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            GoogleAuthHelper.handleSignInResult(result.data, context)
        } else {
            isGoogleLoading = false
        }
    }

    // Observe global Google Auth Events (from Play Services or OAuth deep links)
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
        containerColor = TradigooNavyDeep,
        contentWindowInsets = WindowInsets.safeDrawing,
        bottomBar = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TradigooNavyDeep)
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp)
                    .padding(top = 12.dp, bottom = 14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Button(
                    onClick = onNavigateToRoleSelection,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp),
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = TradigooGold, contentColor = TradigooNavy)
                ) {
                    Text("Create Trade Account", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.width(8.dp))
                    Icon(Icons.Default.ArrowForward, contentDescription = null, modifier = Modifier.size(18.dp))
                }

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
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Already have an account? ", fontSize = 14.sp, color = Color(0xFFCBD5E1))
                    Text(
                        text = "Sign In",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = TradigooGoldLight,
                        modifier = Modifier
                            .clickable { onNavigateToLogin() }
                            .padding(horizontal = 4.dp, vertical = 6.dp)
                    )
                }

                Text(
                    text = "By continuing, you agree to Tradigoo's Terms of Trade and Escrow Policy.",
                    fontSize = 11.sp,
                    color = Color(0xFF94A3B8),
                    textAlign = TextAlign.Center,
                    lineHeight = 15.sp,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .background(TradigooBrandGradient)
                .verticalScroll(scrollState)
        ) {
            // Thin gold hairline across the top, like the website hero
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(Brush.horizontalGradient(listOf(Color.Transparent, TradigooGold.copy(alpha = 0.6f), Color.Transparent)))
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 20.dp)
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(TradigooSurface)
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.logo_tradigoo),
                        contentDescription = "Tradigoo",
                        modifier = Modifier
                            .height(28.dp)
                            .widthIn(max = 160.dp),
                        contentScale = ContentScale.Fit
                    )
                }

                Spacer(Modifier.height(28.dp))

                EyebrowLabel("B2B Wholesale Commerce & Escrow", color = TradigooGoldLight)

                Spacer(Modifier.height(12.dp))

                Text(
                    text = buildAnnotatedString {
                        append("Direct wholesale sourcing, ")
                        withStyle(SpanStyle(brush = TradigooGoldTextGradient)) {
                            append("protected by escrow.")
                        }
                    },
                    style = MaterialTheme.typography.displayLarge,
                    color = Color.White
                )

                Spacer(Modifier.height(14.dp))

                Text(
                    text = "Connect directly with GST-verified Indian wholesalers and mills, compare transparent MOQ and bulk pricing, and settle securely through Tradigoo Escrow until OTP-verified delivery and inspection.",
                    fontSize = 15.sp,
                    lineHeight = 23.sp,
                    color = Color(0xFFCBD5E1)
                )

                if (localError != null) {
                    Spacer(Modifier.height(14.dp))
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(StatusErrorBg)
                            .padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.ErrorOutline, contentDescription = null, tint = StatusError, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(localError ?: "", color = StatusError, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                    }
                }

                Spacer(Modifier.height(22.dp))
                HorizontalDivider(color = Color.White.copy(alpha = 0.15f))
                Spacer(Modifier.height(16.dp))

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    HeroStat("Escrow Hold", "Released post-inspection", 1f, Modifier.weight(1f))
                    HeroStat("GST Verified", "Transparent supplier KYC", 0.7f, Modifier.weight(1f))
                    HeroStat("OTP Delivery", "QR & courier handover", 0.45f, Modifier.weight(1f))
                }

                Spacer(Modifier.height(24.dp))

                TradeFlowPanel()

                Spacer(Modifier.height(12.dp))
            }
        }
    }
}

@Composable
private fun HeroStat(title: String, caption: String, goldAlpha: Float, modifier: Modifier = Modifier) {
    Row(modifier = modifier.height(IntrinsicSize.Min)) {
        Box(
            Modifier
                .width(2.dp)
                .fillMaxHeight()
                .background(TradigooGold.copy(alpha = goldAlpha))
        )
        Spacer(Modifier.width(8.dp))
        Column {
            Text(title, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = Color.White, maxLines = 1)
            Text(caption, fontSize = 11.sp, lineHeight = 14.sp, color = Color(0xFFCBD5E1))
        }
    }
}

private data class FlowStep(val step: String, val icon: ImageVector, val title: String, val desc: String)

private val TradeFlowSteps = listOf(
    FlowStep("01", Icons.Default.Search, "Discover Verified Inventory", "Filter by category, GST-verified wholesalers, MOQ, and live bulk pricing."),
    FlowStep("02", Icons.Default.Inventory, "Lock Funds in Escrow", "Category-accurate GST invoicing with payment safeguarded during transit."),
    FlowStep("03", Icons.Default.LocalShipping, "QR & Delivery OTP Scan", "Confirm dispatch and physical handover before the 24-hour inspection window."),
    FlowStep("04", Icons.Default.Description, "Automated GST & Payouts", "Guaranteed settlement to wholesalers once inspection closes cleanly.")
)

@Composable
private fun TradeFlowPanel() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color.White.copy(alpha = 0.05f))
            .border(1.dp, TradigooGold.copy(alpha = 0.35f), RoundedCornerShape(16.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                EyebrowLabel("Tradigoo Trade Flow", color = TradigooGoldLight)
                Text(
                    "Protected B2B Settlement",
                    style = MaterialTheme.typography.titleLarge,
                    color = Color.White,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(TradigooGold.copy(alpha = 0.15f))
                    .border(1.dp, TradigooGold.copy(alpha = 0.4f), RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Default.Shield, contentDescription = null, tint = TradigooGoldLight, modifier = Modifier.size(20.dp))
            }
        }
        HorizontalDivider(color = Color.White.copy(alpha = 0.10f))
        TradeFlowSteps.forEach { item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(TradigooNavyDeep.copy(alpha = 0.7f))
                    .border(1.dp, Color.White.copy(alpha = 0.10f), RoundedCornerShape(12.dp))
                    .padding(12.dp),
                verticalAlignment = Alignment.Top
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(TradigooGold.copy(alpha = 0.15f))
                        .border(1.dp, TradigooGold.copy(alpha = 0.35f), RoundedCornerShape(10.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(item.icon, contentDescription = null, tint = TradigooGoldLight, modifier = Modifier.size(17.dp))
                }
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            item.title,
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = Color.White,
                            modifier = Modifier.weight(1f)
                        )
                        Text(item.step, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TradigooGoldLight.copy(alpha = 0.8f))
                    }
                    Text(
                        item.desc,
                        fontSize = 12.sp,
                        lineHeight = 17.sp,
                        color = Color(0xFFCBD5E1),
                        modifier = Modifier.padding(top = 2.dp)
                    )
                }
            }
        }
    }
}
