package com.tradigoo.app.ui.screens.founder

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.BuildConfig
import com.tradigoo.app.data.api.ApiFounderStats
import com.tradigoo.app.data.local.SessionManager
import com.tradigoo.app.data.repository.AdminRepository
import com.tradigoo.app.data.repository.AuthRepository
import com.tradigoo.app.domain.model.Resource
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FounderDashboardScreen(
    onPreviewRetailer: () -> Unit,
    onPreviewWholesaler: () -> Unit,
    onOpenEmployeePortal: () -> Unit,
    onLogout: () -> Unit
) {
    val context = LocalContext.current
    val repository = remember { AdminRepository(context) }
    val authRepository = remember { AuthRepository(context) }
    val sessionManager = remember { SessionManager.getInstance(context) }
    val currentUser = sessionManager.getUser()
    val coroutineScope = rememberCoroutineScope()

    var stats by remember { mutableStateOf<ApiFounderStats?>(null) }
    var isLoading by remember { mutableStateOf(true) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    fun loadStats() {
        isLoading = true
        errorMsg = null
        coroutineScope.launch {
            when (val res = repository.getFounderStats()) {
                is Resource.Success -> stats = res.data
                is Resource.Error -> errorMsg = res.message
                else -> {}
            }
            isLoading = false
        }
    }

    LaunchedEffect(Unit) { loadStats() }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            Column {
                TopAppBar(
                    windowInsets = WindowInsets.statusBars,
                    title = {
                        Column {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    text = "Founder Console",
                                    style = MaterialTheme.typography.headlineSmall,
                                    color = TradigooTextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(1f, fill = false)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(TradigooRadius.xs))
                                        .background(TradigooGoldBg)
                                        .border(TradigooBorder.hairline, TradigooGoldBorder, RoundedCornerShape(TradigooRadius.xs))
                                        .padding(horizontal = 6.dp, vertical = 2.dp)
                                ) {
                                    Text(
                                        text = "FOUNDER",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = TradigooGoldDark,
                                        maxLines = 1,
                                        softWrap = false
                                    )
                                }
                            }
                            Text(
                                text = currentUser?.email ?: "Platform Oversight",
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    },
                    actions = {
                        IconButton(onClick = { loadStats() }) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Refresh",
                                tint = TradigooNavy,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                        IconButton(
                            onClick = {
                                authRepository.logout()
                                onLogout()
                            }
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Outlined.Logout,
                                contentDescription = "Sign Out",
                                tint = StatusError,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = TradigooSurface)
                )
                HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
            }
        },
        containerColor = TradigooBackground
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .navigationBarsPadding(),
            contentPadding = PaddingValues(
                start = TradigooSpacing.screenHorizontal,
                end = TradigooSpacing.screenHorizontal,
                top = TradigooSpacing.md,
                bottom = TradigooSpacing.xxl
            ),
            verticalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            // Workspace Previews
            item {
                TradigooCard(
                    cornerRadius = TradigooRadius.lg,
                    contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.Visibility,
                            contentDescription = null,
                            tint = TradigooNavy,
                            modifier = Modifier.size(TradigooIconSize.md)
                        )
                        Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                        Text(
                            text = "Workspace Previews",
                            style = MaterialTheme.typography.titleMedium,
                            color = TradigooTextPrimary
                        )
                    }
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "Inspect retailer, wholesaler and operations views.",
                        style = MaterialTheme.typography.bodySmall,
                        color = TradigooTextSecondary
                    )
                    Spacer(modifier = Modifier.height(TradigooSpacing.md))
                    Row(horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)) {
                        TradigooCompactButton(
                            text = "Retailer",
                            containerColor = TradigooNavy,
                            onClick = onPreviewRetailer,
                            modifier = Modifier.weight(1f).height(TradigooControlHeight.inlineButton)
                        )
                        TradigooCompactButton(
                            text = "Wholesaler",
                            containerColor = TradigooEmerald,
                            onClick = onPreviewWholesaler,
                            modifier = Modifier.weight(1f).height(TradigooControlHeight.inlineButton)
                        )
                        TradigooCompactButton(
                            text = "Ops Portal",
                            containerColor = TradigooGoldDark,
                            onClick = onOpenEmployeePortal,
                            modifier = Modifier.weight(1f).height(TradigooControlHeight.inlineButton)
                        )
                    }
                }
            }

            // Backend Health Strip
            item {
                TradigooCard(
                    cornerRadius = TradigooRadius.md,
                    contentPadding = PaddingValues(horizontal = TradigooSpacing.md, vertical = 10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(TradigooEmerald)
                            )
                            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                            Text(
                                text = "Backend Services",
                                style = MaterialTheme.typography.labelMedium,
                                color = TradigooTextPrimary
                            )
                        }
                        Text(
                            text = "HTTPS · Supabase · API",
                            style = MaterialTheme.typography.labelSmall,
                            color = TradigooTextSecondary
                        )
                    }
                }
            }

            if (isLoading) {
                item { DashboardKpiSkeleton() }
            } else if (stats != null) {
                val s = stats!!
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)) {
                        TradigooSectionHeader(title = "Live Platform Metrics")

                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)) {
                            FounderMetricCard(
                                title = "Gross GMV",
                                value = formatCompactInr(s.platformTransactionVolume),
                                subtitle = "Total order volume",
                                accentColor = TradigooEmeraldDark,
                                modifier = Modifier.weight(1f)
                            )
                            FounderMetricCard(
                                title = "Total Orders",
                                value = "${s.totalOrders}",
                                subtitle = "${s.pendingOrders} pending · ${s.completedOrders} done",
                                accentColor = TradigooNavy,
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)) {
                            FounderMetricCard(
                                title = "Retailers",
                                value = "${s.totalRetailers}",
                                subtitle = "Active buyers",
                                accentColor = TradigooNavy,
                                modifier = Modifier.weight(1f)
                            )
                            FounderMetricCard(
                                title = "Wholesalers",
                                value = "${s.totalWholesalers}",
                                subtitle = "${s.pendingSupplierVerification} pending GST",
                                accentColor = TradigooGoldDark,
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)) {
                            FounderMetricCard(
                                title = "Active SKUs",
                                value = "${s.totalActiveProducts}",
                                subtitle = "Live catalog",
                                accentColor = TradigooEmeraldDark,
                                modifier = Modifier.weight(1f)
                            )
                            FounderMetricCard(
                                title = "Open Disputes",
                                value = "${s.pendingDisputes}",
                                subtitle = "Needs review",
                                accentColor = if (s.pendingDisputes > 0) StatusError else TradigooEmeraldDark,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            } else if (errorMsg != null) {
                item {
                    TradigooCard(
                        cornerRadius = TradigooRadius.lg,
                        containerColor = StatusErrorBg,
                        borderColor = StatusErrorBorder,
                        contentPadding = PaddingValues(TradigooSpacing.cardPadding)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = errorMsg!!,
                                style = MaterialTheme.typography.bodySmall,
                                color = StatusError,
                                modifier = Modifier.weight(1f)
                            )
                            TextButton(onClick = { loadStats() }) {
                                Text("Retry", style = MaterialTheme.typography.labelMedium, color = TradigooNavy)
                            }
                        }
                    }
                }
            }

            item {
                TradigooCard(
                    cornerRadius = TradigooRadius.lg,
                    contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge)
                ) {
                    Text(
                        text = "Platform Configuration",
                        style = MaterialTheme.typography.titleMedium,
                        color = TradigooTextPrimary
                    )
                    Spacer(modifier = Modifier.height(TradigooSpacing.sm))
                    AuditLogRow(label = "Signed-In Admin", value = currentUser?.email ?: "Founder")
                    HorizontalDivider(color = TradigooDivider, modifier = Modifier.padding(vertical = TradigooSpacing.sm))
                    AuditLogRow(label = "API Endpoint", value = BuildConfig.API_BASE_URL)
                    HorizontalDivider(color = TradigooDivider, modifier = Modifier.padding(vertical = TradigooSpacing.sm))
                    AuditLogRow(label = "Escrow Window", value = "24h Inspection Active")
                }
            }
        }
    }
}

@Composable
private fun FounderMetricCard(
    title: String,
    value: String,
    subtitle: String,
    accentColor: Color,
    modifier: Modifier = Modifier
) {
    TradigooCard(
        cornerRadius = TradigooRadius.lg,
        contentPadding = PaddingValues(TradigooSpacing.cardPadding),
        modifier = modifier
    ) {
        Text(text = title, style = MaterialTheme.typography.bodySmall, color = TradigooTextSecondary)
        Spacer(modifier = Modifier.height(4.dp))
        Text(text = value, style = TradigooTextStyles.kpiValue, color = accentColor, maxLines = 1)
        Spacer(modifier = Modifier.height(2.dp))
        Text(text = subtitle, style = MaterialTheme.typography.labelSmall, color = TradigooTextTertiary, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun AuditLogRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, style = MaterialTheme.typography.bodySmall, color = TradigooTextSecondary)
        Spacer(modifier = Modifier.width(TradigooSpacing.md))
        Text(
            text = value,
            style = MaterialTheme.typography.labelSmall,
            color = TradigooTextPrimary,
            textAlign = TextAlign.End,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f)
        )
    }
}
