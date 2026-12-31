package com.tradigoo.app.ui.screens.wholesaler

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Business
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.outlined.AddCircleOutline
import androidx.compose.material.icons.outlined.Business
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.LocalShipping
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.components.ChatMessage
import com.tradigoo.app.ui.components.TradigooAiAssistantDialog
import com.tradigoo.app.ui.components.TradigooTopBar
import com.tradigoo.app.ui.navigation.WholesalerTab
import com.tradigoo.app.ui.screens.notifications.NotificationsScreen
import com.tradigoo.app.ui.theme.*

@Composable
fun WholesalerMainScreen(
    onLogout: () -> Unit,
    isPreview: Boolean = false,
    onExitPreview: (() -> Unit)? = null,
    viewModel: WholesalerViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    var selectedTab by remember { mutableStateOf<WholesalerTab>(WholesalerTab.Home) }
    var showAiAssistant by remember { mutableStateOf(false) }
    var showNotifications by remember { mutableStateOf(false) }
    val chatHistory = remember { mutableStateListOf<ChatMessage>() }
    val snackbarHostState = remember { SnackbarHostState() }

    BackHandler(enabled = showNotifications || selectedTab != WholesalerTab.Home) {
        when {
            showNotifications -> showNotifications = false
            selectedTab != WholesalerTab.Home -> selectedTab = WholesalerTab.Home
        }
    }

    LaunchedEffect(uiState.error, uiState.actionMessage) {
        val message = uiState.error ?: uiState.actionMessage
        if (!message.isNullOrBlank()) {
            snackbarHostState.showSnackbar(message)
            viewModel.clearFeedback()
        }
    }

    val businessSubtitle = remember(uiState.user?.businessName, uiState.user?.location) {
        val biz = uiState.user?.businessName?.takeIf { it.isNotBlank() }
        val loc = uiState.user?.location?.takeIf { it.isNotBlank() }
        when {
            biz != null && loc != null -> "$biz · $loc"
            biz != null -> biz
            loc != null -> loc
            else -> null
        }
    }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            if (!showNotifications) {
                Column {
                    if (isPreview) {
                        Surface(
                            color = TradigooGoldBg,
                            border = BorderStroke(TradigooBorder.hairline, TradigooGoldBorder),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .statusBarsPadding()
                                    .padding(horizontal = TradigooSpacing.lg, vertical = TradigooSpacing.xs),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "ADMIN PREVIEW (FOUNDER)",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TradigooNavy,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                if (onExitPreview != null) {
                                    TextButton(
                                        onClick = onExitPreview,
                                        contentPadding = PaddingValues(horizontal = TradigooSpacing.sm, vertical = 0.dp)
                                    ) {
                                        Text(
                                            text = "Exit",
                                            style = MaterialTheme.typography.labelMedium,
                                            color = TradigooNavy
                                        )
                                    }
                                }
                            }
                        }
                    }

                    TradigooTopBar(
                        subtitle = if (selectedTab == WholesalerTab.Home) businessSubtitle else null,
                        userRole = UserRole.WHOLESALER,
                        unreadNotificationCount = uiState.unreadNotificationCount,
                        onNotificationsClick = {
                            viewModel.loadNotifications()
                            showNotifications = true
                        },
                        userInitials = uiState.user?.name ?: "WP",
                        onProfileClick = { selectedTab = WholesalerTab.Profile },
                        applyStatusBarInsets = !isPreview
                    )
                }
            }
        },
        floatingActionButton = {
            if (!showNotifications && selectedTab != WholesalerTab.AddProduct) {
                FloatingActionButton(
                    onClick = { showAiAssistant = true },
                    containerColor = TradigooNavy,
                    contentColor = TradigooGoldLight,
                    shape = CircleShape,
                    elevation = FloatingActionButtonDefaults.elevation(
                        defaultElevation = TradigooElevation.floating,
                        pressedElevation = TradigooElevation.raised
                    ),
                    modifier = Modifier.size(46.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.AutoAwesome,
                        contentDescription = "Tradigoo Trade Assistant",
                        modifier = Modifier.size(TradigooIconSize.lg)
                    )
                }
            }
        },
        bottomBar = {
            if (!showNotifications) {
                Column {
                    HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
                    NavigationBar(
                        containerColor = TradigooSurface,
                        tonalElevation = TradigooElevation.none,
                        windowInsets = NavigationBarDefaults.windowInsets,
                        modifier = Modifier.heightIn(min = TradigooControlHeight.bottomBar)
                    ) {
                        val navColors = NavigationBarItemDefaults.colors(
                            selectedIconColor = TradigooNavy,
                            selectedTextColor = TradigooNavy,
                            indicatorColor = TradigooGoldBg,
                            unselectedIconColor = TradigooTextTertiary,
                            unselectedTextColor = TradigooTextTertiary
                        )

                        val isHome = selectedTab == WholesalerTab.Home
                        NavigationBarItem(
                            selected = isHome,
                            onClick = { selectedTab = WholesalerTab.Home },
                            icon = {
                                Icon(
                                    imageVector = if (isHome) Icons.Filled.Dashboard else Icons.Outlined.Dashboard,
                                    contentDescription = "Home",
                                    modifier = Modifier.size(22.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = "Home",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (isHome) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = navColors
                        )

                        val isInventory = selectedTab == WholesalerTab.Inventory
                        NavigationBarItem(
                            selected = isInventory,
                            onClick = { selectedTab = WholesalerTab.Inventory },
                            icon = {
                                Icon(
                                    imageVector = if (isInventory) Icons.Filled.Inventory2 else Icons.Outlined.Inventory2,
                                    contentDescription = "Inventory",
                                    modifier = Modifier.size(22.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = "Inventory",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (isInventory) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = navColors
                        )

                        val isAdd = selectedTab == WholesalerTab.AddProduct
                        NavigationBarItem(
                            selected = isAdd,
                            onClick = { selectedTab = WholesalerTab.AddProduct },
                            icon = {
                                Icon(
                                    imageVector = if (isAdd) Icons.Filled.AddCircle else Icons.Outlined.AddCircleOutline,
                                    contentDescription = "Add SKU",
                                    modifier = Modifier.size(22.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = "Add SKU",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (isAdd) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = navColors
                        )

                        val isOrders = selectedTab == WholesalerTab.Orders
                        NavigationBarItem(
                            selected = isOrders,
                            onClick = { selectedTab = WholesalerTab.Orders },
                            icon = {
                                Icon(
                                    imageVector = if (isOrders) Icons.Filled.LocalShipping else Icons.Outlined.LocalShipping,
                                    contentDescription = "Orders",
                                    modifier = Modifier.size(22.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = "Orders",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (isOrders) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = navColors
                        )

                        val isProfile = selectedTab == WholesalerTab.Profile
                        NavigationBarItem(
                            selected = isProfile,
                            onClick = { selectedTab = WholesalerTab.Profile },
                            icon = {
                                Icon(
                                    imageVector = if (isProfile) Icons.Filled.Business else Icons.Outlined.Business,
                                    contentDescription = "Business",
                                    modifier = Modifier.size(22.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = "Business",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (isProfile) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = navColors
                        )
                    }
                }
            }
        },
        containerColor = TradigooBackground
    ) { paddingValues ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(paddingValues)
        ) {
            when (selectedTab) {
                WholesalerTab.Home -> {
                    WholesalerHomeScreen(
                        user = uiState.user,
                        trustScore = uiState.trustScore,
                        inventory = uiState.inventory,
                        orders = uiState.receivedOrders,
                        isLoading = uiState.isLoading,
                        onRefresh = { viewModel.loadData() },
                        onNavigateToAddProduct = { selectedTab = WholesalerTab.AddProduct },
                        onNavigateToOrders = { selectedTab = WholesalerTab.Orders }
                    )
                }
                WholesalerTab.Inventory -> {
                    WholesalerInventoryScreen(
                        inventory = uiState.inventory,
                        isActionLoading = uiState.isActionLoading,
                        onNavigateToAddProduct = { selectedTab = WholesalerTab.AddProduct },
                        onUpdateProduct = { id, name, cat, price, unit, moq, desc, active, onDone ->
                            viewModel.updateProduct(id, name, cat, price, unit, moq, desc, active, onDone)
                        },
                        onDeleteProduct = { viewModel.deleteProduct(it) }
                    )
                }
                WholesalerTab.AddProduct -> {
                    WholesalerAddProductScreen(
                        isSubmitting = uiState.isActionLoading,
                        onProductPublished = { name, cat, price, unit, moq, desc, imageUri, batch, onSuccess ->
                            viewModel.addProduct(name, cat, price, unit, moq, desc, imageUri, batch) {
                                onSuccess()
                                selectedTab = WholesalerTab.Inventory
                            }
                        }
                    )
                }
                WholesalerTab.Orders -> {
                    WholesalerOrdersScreen(
                        orders = uiState.receivedOrders,
                        isActionLoading = uiState.isActionLoading,
                        onRefresh = { viewModel.loadData() },
                        onUpdateStatus = { id, status -> viewModel.updateOrderStatus(id, status) }
                    )
                }
                WholesalerTab.Profile -> {
                    WholesalerProfileScreen(
                        user = uiState.user,
                        trustScore = uiState.trustScore,
                        activeListingsCount = uiState.inventory.count { it.isActive },
                        isSavingProfile = uiState.isActionLoading,
                        onUpdateProfile = { name, phone, business, location, gst, address, pin, onSaved ->
                            viewModel.updateProfile(name, phone, business, location, gst, address, pin, onSaved)
                        },
                        onLogout = {
                            viewModel.logout()
                            onLogout()
                        }
                    )
                }
            }
        }
    }

    if (showAiAssistant) {
        TradigooAiAssistantDialog(
            role = UserRole.WHOLESALER,
            onDismiss = { showAiAssistant = false },
            conversationHistory = chatHistory
        )
    }

    if (showNotifications) {
        NotificationsScreen(
            notifications = uiState.notifications,
            unreadCount = uiState.unreadNotificationCount,
            isLoading = uiState.isLoading,
            onBack = { showNotifications = false },
            onRefresh = { viewModel.loadNotifications() },
            onMarkRead = { viewModel.markNotificationRead(it) },
            onMarkAllRead = { viewModel.markAllNotificationsRead() },
            onOpenOrder = {
                showNotifications = false
                selectedTab = WholesalerTab.Orders
            }
        )
    }
}
