package com.tradigoo.app.ui.screens.auth

import android.app.Activity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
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
fun LoginScreen(
    onNavigateBack: () -> Unit,
    onNavigateToRegister: () -> Unit,
    onNavigateToForgotPassword: () -> Unit,
    onLoginSuccess: (UserRole) -> Unit,
    viewModel: AuthViewModel = viewModel()
) {
    val context = LocalContext.current
    val uiState by viewModel.uiState.collectAsState()

    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var isGoogleLoading by remember { mutableStateOf(false) }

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
                        role = event.role,
                        name = event.name,
                        email = event.email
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
            onLoginSuccess(uiState.user!!.role)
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
                title = "Sign In",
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

            Text(
                text = "Welcome back",
                style = MaterialTheme.typography.displayMedium,
                color = TradigooTextPrimary,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(TradigooSpacing.xs))
            Text(
                text = "Sign in to manage your B2B sourcing and orders.",
                style = MaterialTheme.typography.bodyMedium,
                color = TradigooTextSecondary,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.xl))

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
                text = "Continue with Google",
                isLoading = isGoogleLoading,
                onClick = {
                    viewModel.clearError()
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

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                HorizontalDivider(modifier = Modifier.weight(1f), color = TradigooDivider)
                Text(
                    text = "  or continue with email  ",
                    style = MaterialTheme.typography.bodySmall,
                    color = TradigooTextTertiary
                )
                HorizontalDivider(modifier = Modifier.weight(1f), color = TradigooDivider)
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.lg))

            TradigooTextField(
                value = email,
                onValueChange = {
                    email = it
                    viewModel.clearError()
                },
                label = "Email Address",
                placeholder = "name@business.com",
                leadingIcon = Icons.Outlined.Email,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.md))

            TradigooTextField(
                value = password,
                onValueChange = {
                    password = it
                    viewModel.clearError()
                },
                label = "Password",
                placeholder = "Enter your password",
                leadingIcon = Icons.Outlined.Lock,
                visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                trailingIcon = {
                    IconButton(onClick = { passwordVisible = !passwordVisible }) {
                        Icon(
                            imageVector = if (passwordVisible) Icons.Outlined.Visibility else Icons.Outlined.VisibilityOff,
                            contentDescription = if (passwordVisible) "Hide password" else "Show password",
                            tint = TradigooTextSecondary,
                            modifier = Modifier.size(TradigooIconSize.md)
                        )
                    }
                },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password)
            )

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = TradigooSpacing.xs),
                horizontalArrangement = Arrangement.End
            ) {
                Text(
                    text = "Forgot password?",
                    style = MaterialTheme.typography.labelMedium,
                    color = TradigooNavy,
                    modifier = Modifier
                        .clickable { onNavigateToForgotPassword() }
                        .padding(horizontal = TradigooSpacing.xs, vertical = TradigooSpacing.sm)
                )
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.md))

            TradigooPrimaryButton(
                text = "Sign In",
                isLoading = uiState.isLoading,
                onClick = { viewModel.signIn(email, password) }
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.xl))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Don't have an account yet? ",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TradigooTextSecondary
                )
                Text(
                    text = "Register",
                    style = MaterialTheme.typography.labelLarge,
                    color = TradigooGoldDark,
                    modifier = Modifier
                        .clickable { onNavigateToRegister() }
                        .padding(horizontal = 4.dp, vertical = 4.dp)
                )
            }
        }
    }
}
