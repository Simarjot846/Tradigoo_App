package com.tradigoo.app.ui.screens.auth

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.ErrorOutline
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tradigoo.app.R
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun ForgotPasswordScreen(
    onNavigateBack: () -> Unit,
    viewModel: AuthViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    var email by remember { mutableStateOf("") }
    val scrollState = rememberScrollState()

    DisposableEffect(Unit) {
        onDispose { viewModel.clearResetState() }
    }

    Scaffold(
        topBar = {
            TradigooTopBar(
                title = "Reset Password",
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
                text = "Forgot Password?",
                style = MaterialTheme.typography.displaySmall,
                color = TradigooTextPrimary,
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(TradigooSpacing.xs))
            Text(
                text = "Enter your registered business email to receive password reset instructions.",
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

            if (uiState.resetSuccess) {
                TradigooInfoStrip(
                    icon = Icons.Outlined.CheckCircle,
                    text = uiState.resetMessage ?: "Check your inbox and spam folder for the password reset link.",
                    containerColor = TradigooEmeraldBg,
                    borderColor = TradigooEmeraldBorder,
                    contentColor = TradigooEmeraldDark,
                    iconTint = TradigooEmerald
                )
                Spacer(modifier = Modifier.height(TradigooSpacing.xl))
                TradigooOutlineButton(
                    text = "Back to Sign In",
                    onClick = onNavigateBack
                )
            } else {
                TradigooTextField(
                    value = email,
                    onValueChange = {
                        email = it
                        viewModel.clearError()
                    },
                    label = "Registered Email",
                    placeholder = "name@company.com",
                    leadingIcon = Icons.Outlined.Email,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
                )

                Spacer(modifier = Modifier.height(TradigooSpacing.xl))

                TradigooPrimaryButton(
                    text = "Send Reset Link",
                    isLoading = uiState.isLoading,
                    onClick = { viewModel.resetPassword(email) }
                )
            }
        }
    }
}
