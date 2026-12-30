package com.tradigoo.app.ui.screens.role

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.tradigoo.app.data.local.SessionManager
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.components.RoleCard
import com.tradigoo.app.ui.components.TradigooPrimaryButton
import com.tradigoo.app.ui.components.TradigooTopBar
import com.tradigoo.app.ui.theme.*

@Composable
fun RoleSelectionScreen(
    onNavigateBack: () -> Unit,
    onRoleSelected: (UserRole) -> Unit
) {
    val context = LocalContext.current
    val sessionManager = remember { SessionManager.getInstance(context) }
    var selectedRole by remember { mutableStateOf(sessionManager.getSelectedRole()) }
    val scrollState = rememberScrollState()

    Scaffold(
        topBar = {
            TradigooTopBar(
                title = "Select Account Type",
                canNavigateBack = true,
                onNavigateBack = onNavigateBack
            )
        },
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
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = TradigooSpacing.xl, vertical = TradigooSpacing.md)
                    ) {
                        TradigooPrimaryButton(
                            text = if (selectedRole == UserRole.RETAILER) "Register as Retailer" else "Register as Wholesaler",
                            containerColor = if (selectedRole == UserRole.RETAILER) TradigooNavy else TradigooEmerald,
                            onClick = {
                                sessionManager.saveSelectedRole(selectedRole)
                                onRoleSelected(selectedRole)
                            }
                        )
                    }
                }
            }
        },
        containerColor = TradigooBackground
    ) { paddingValues ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
                .verticalScroll(scrollState)
                .padding(TradigooSpacing.xl),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.xs)) {
                Text(
                    text = "How will you use Tradigoo?",
                    style = MaterialTheme.typography.displaySmall,
                    color = TradigooTextPrimary
                )
                Text(
                    text = "Choose your operating model to customize your workspace and order workflow.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TradigooTextSecondary
                )
            }

            RoleCard(
                role = UserRole.RETAILER,
                isSelected = selectedRole == UserRole.RETAILER,
                onSelect = { selectedRole = UserRole.RETAILER }
            )

            RoleCard(
                role = UserRole.WHOLESALER,
                isSelected = selectedRole == UserRole.WHOLESALER,
                onSelect = { selectedRole = UserRole.WHOLESALER }
            )
        }
    }
}
