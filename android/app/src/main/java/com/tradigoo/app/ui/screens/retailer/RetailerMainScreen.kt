package com.tradigoo.app.ui.screens.retailer

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.components.TradigooAiAssistantDialog
import com.tradigoo.app.ui.components.TradigooTopBar
import com.tradigoo.app.ui.navigation.RetailerTab
import com.tradigoo.app.ui.screens.notifications.NotificationsScreen
import com.tradigoo.app.ui.theme.*

@Composable
fun RetailerMainScreen(
    onLogout: () -> Unit,
    isPreview: Boolean = false,
    onExitPreview: (() -> Unit)? = null,
    viewModel: RetailerViewModel = viewModel()
) {
    val uiState by viewModel.uiState.collectAsState()
    var selectedTab by remember { mutableStateOf<RetailerTab>(RetailerTab.Home) }
    var selectedProduct by remember { mutableStateOf<Product?>(null) }
    var selectedWholesalerId by remember { mutableStateOf<String?>(null) }
    var showAiAssistant by remember { mutableStateOf(false) }
    var showNotifications by remember { mutableStateOf(false) }

    val snackbarHostState = remember { SnackbarHostState() }
    val cartCount = uiState.cartItems.size

    LaunchedEffect(uiState.error, uiState.actionMessage) {
        val msg = uiState.error ?: uiState.actionMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.clearFeedback()
        }
    }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        topBar = {
            Column {
                if (isPreview) {
                    Surface(
                        color = TradigooGoldBg,
                        border = BorderStroke(1.dp, TradigooGold.copy(alpha = 0.4f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .statusBarsPadding()
                                .padding(horizontal = 16.dp, vertical = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "ADMIN PREVIEW MODE (FOUNDER)",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = TradigooNavy,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (onExitPreview != null) {
                                TextButton(onClick = onExitPreview) {
                                    Text("Exit Preview", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TradigooNavy)
                                }
                            }
                        }
                    }
                }

                TradigooTopBar(
                    userRole = UserRole.RETAILER,
                    cartCount = cartCount,
                    onCartClick = { selectedTab = RetailerTab.Cart },
                    unreadNotificationCount = uiState.unreadNotificationCount,
                    onNotificationsClick = {
                        viewModel.loadNotifications()
                        showNotifications = true
                    },
                    userInitials = uiState.user?.name ?: "RP",
                    onProfileClick = { selectedTab = RetailerTab.Profile },
                    applyStatusBarInsets = !isPreview,
                    onSearch = { query ->
                        viewModel.searchProducts(query)
                        selectedProduct = null
                        selectedWholesalerId = null
                        selectedTab = RetailerTab.Discover
                    },
                    searchPlaceholder = "Search rice, spices, oils, suppliers..."
                )
            }
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAiAssistant = true },
                containerColor = TradigooNavy,
                contentColor = TradigooGoldLight,
                shape = CircleShape,
                modifier = Modifier.size(50.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.AutoAwesome,
                    contentDescription = "Tradigoo Trade Assistant",
                    modifier = Modifier.size(22.dp)
                )
            }
        },
        bottomBar = {
            Column {
                HorizontalDivider(color = TradigooCardBorder, thickness = 1.dp)
                NavigationBar(
                    containerColor = TradigooSurface,
                    tonalElevation = 0.dp,
                    windowInsets = NavigationBarDefaults.windowInsets
                ) {
                    val navColors = NavigationBarItemDefaults.colors(
                        selectedIconColor = TradigooNavy,
                        selectedTextColor = TradigooNavy,
                        indicatorColor = TradigooGoldBg,
                        unselectedIconColor = TradigooTextTertiary,
                        unselectedTextColor = TradigooTextTertiary
                    )

                    NavigationBarItem(
                        selected = selectedTab == RetailerTab.Home && selectedProduct == null && selectedWholesalerId == null,
                        onClick = {
                            selectedProduct = null
                            selectedWholesalerId = null
                            selectedTab = RetailerTab.Home
                        },
                        icon = { Icon(Icons.Default.Home, contentDescription = "Home") },
                        label = {
                            Text("Home", fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
                        },
                        colors = navColors
                    )

                    NavigationBarItem(
                        selected = selectedTab == RetailerTab.Discover && selectedProduct == null && selectedWholesalerId == null,
                        onClick = {
                            selectedProduct = null
                            selectedWholesalerId = null
                            selectedTab = RetailerTab.Discover
                        },
                        icon = { Icon(Icons.Default.Storefront, contentDescription = "Market") },
                        label = {
                            Text("Market", fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
                        },
                        colors = navColors
                    )

                    NavigationBarItem(
                        selected = selectedTab == RetailerTab.Orders && selectedProduct == null && selectedWholesalerId == null,
                        onClick = {
                            selectedProduct = null
                            selectedWholesalerId = null
                            selectedTab = RetailerTab.Orders
                        },
                        icon = { Icon(Icons.Default.ReceiptLong, contentDescription = "Orders") },
                        label = {
                            Text("Orders", fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
                        },
                        colors = navColors
                    )

                    NavigationBarItem(
                        selected = selectedTab == RetailerTab.Cart && selectedProduct == null && selectedWholesalerId == null,
                        onClick = {
                            selectedProduct = null
                            selectedWholesalerId = null
                            selectedTab = RetailerTab.Cart
                        },
                        icon = {
                            BadgedBox(
                                badge = {
                                    if (cartCount > 0) {
                                        Badge(
                                            containerColor = TradigooGoldDark,
                                            contentColor = Color.White
                                        ) {
                                            Text(text = if (cartCount > 99) "99+" else cartCount.toString())
                                        }
                                    }
                                }
                            ) {
                                Icon(Icons.Default.ShoppingCart, contentDescription = "Cart")
                            }
                        },
                        label = {
                            Text("Cart", fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
                        },
                        colors = navColors
                    )

                    NavigationBarItem(
                        selected = selectedTab == RetailerTab.Profile && selectedProduct == null && selectedWholesalerId == null,
                        onClick = {
                            selectedProduct = null
                            selectedWholesalerId = null
                            selectedTab = RetailerTab.Profile
                        },
                        icon = { Icon(Icons.Default.Person, contentDescription = "Profile") },
                        label = {
                            Text("Profile", fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis)
                        },
                        colors = navColors
                    )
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
            if (selectedWholesalerId != null) {
                val sellerId = selectedWholesalerId!!
                LaunchedEffect(sellerId) {
                    viewModel.loadWholesalerTrustScore(sellerId)
                }
                RetailerWholesalerProfileScreen(
                    sellerId = sellerId,
                    allProducts = uiState.products,
                    trustScore = uiState.viewedWholesalerTrustScore,
                    isLoadingTrust = uiState.isWholesalerTrustLoading,
                    onBack = { selectedWholesalerId = null },
                    onSelectProduct = { prod ->
                        selectedWholesalerId = null
                        selectedProduct = prod
                        prod.sellerId?.let { viewModel.loadWholesalerTrustScore(it) }
                    },
                    onQuickAddToCart = { prod ->
                        viewModel.addToCart(prod, prod.minOrderQuantity.coerceAtLeast(1))
                    }
                )
            } else if (selectedProduct != null) {
                val prod = selectedProduct!!
                LaunchedEffect(prod.sellerId) {
                    prod.sellerId?.let { viewModel.loadWholesalerTrustScore(it) }
                }
                RetailerProductDetailScreen(
                    product = prod,
                    allProducts = uiState.products,
                    wholesalerTrustScore = uiState.viewedWholesalerTrustScore,
                    onBack = { selectedProduct = null },
                    onAddToCart = { p, qty -> viewModel.addToCart(p, qty) },
                    onBuyNow = { p, qty ->
                        viewModel.addToCart(p, qty) {
                            selectedProduct = null
                            selectedTab = RetailerTab.Cart
                        }
                    },
                    onOpenWholesaler = { sid ->
                        selectedWholesalerId = sid
                    },
                    onSelectProduct = { nextProd ->
                        selectedProduct = nextProd
                        nextProd.sellerId?.let { viewModel.loadWholesalerTrustScore(it) }
                    }
                )
            } else when (selectedTab) {
                RetailerTab.Home -> {
                    RetailerHomeScreen(
                        user = uiState.user,
                        trustScore = uiState.trustScore,
                        products = uiState.products,
                        orders = uiState.orders,
                        isLoading = uiState.isLoading,
                        onRefresh = { viewModel.loadData() },
                        onCategorySelected = { cat ->
                            viewModel.selectCategory(cat)
                            selectedTab = RetailerTab.Discover
                        },
                        onNavigateToDiscover = { selectedTab = RetailerTab.Discover },
                        onNavigateToOrders = { selectedTab = RetailerTab.Orders },
                        onSearch = { query ->
                            viewModel.searchProducts(query)
                            selectedTab = RetailerTab.Discover
                        },
                        onProductClick = { prod ->
                            selectedProduct = prod
                            prod.sellerId?.let { viewModel.loadWholesalerTrustScore(it) }
                        },
                        onWholesalerClick = { sid ->
                            selectedWholesalerId = sid
                        },
                        onAddToCart = { product ->
                            viewModel.addToCart(product) {
                                selectedTab = RetailerTab.Cart
                            }
                        }
                    )
                }
                RetailerTab.Discover -> {
                    RetailerMarketplaceScreen(
                        products = uiState.filteredProducts,
                        selectedCategory = uiState.selectedCategory,
                        searchQuery = uiState.searchQuery,
                        sortOption = uiState.sortOption,
                        verifiedOnly = uiState.verifiedOnly,
                        isLoading = uiState.isLoading,
                        onRefresh = { viewModel.loadData() },
                        onCategorySelected = { viewModel.selectCategory(it) },
                        onSearchChanged = { viewModel.searchProducts(it) },
                        onSortChanged = { viewModel.setSortOption(it) },
                        onVerifiedOnlyChanged = { viewModel.toggleVerifiedOnly(it) },
                        onProductClick = { prod ->
                            selectedProduct = prod
                            prod.sellerId?.let { viewModel.loadWholesalerTrustScore(it) }
                        },
                        onWholesalerClick = { sid ->
                            selectedWholesalerId = sid
                        },
                        onAddToCart = { product, quantity ->
                            viewModel.addToCart(product, quantity)
                        }
                    )
                }
                RetailerTab.Orders -> {
                    RetailerOrdersScreen(
                        orders = uiState.orders,
                        isLoading = uiState.isLoading,
                        isActionLoading = uiState.isActionLoading,
                        onRefresh = { viewModel.loadData() },
                        onExploreMarketplace = { selectedTab = RetailerTab.Discover },
                        onVerifyOtp = { orderId, code -> viewModel.verifyOrderOtp(orderId, code) },
                        onConfirmQuality = { orderId -> viewModel.confirmOrderQuality(orderId) },
                        onRaiseDispute = { orderId, reason, uri -> viewModel.raiseDispute(orderId, reason, uri) }
                    )
                }
                RetailerTab.Cart -> {
                    RetailerCartScreen(
                        cartItems = uiState.cartItems,
                        isActionLoading = uiState.isActionLoading,
                        onUpdateQuantity = { id, qty -> viewModel.updateCartQuantity(id, qty) },
                        onRemoveItem = { id -> viewModel.removeFromCart(id) },
                        onCheckout = {
                            viewModel.checkout {
                                selectedTab = RetailerTab.Orders
                            }
                        },
                        onExploreProducts = { selectedTab = RetailerTab.Discover }
                    )
                }
                RetailerTab.Profile -> {
                    RetailerProfileScreen(
                        user = uiState.user,
                        trustScore = uiState.trustScore,
                        isSavingProfile = uiState.isActionLoading,
                        onUpdateProfile = { name, phone, businessName, location, gst, addr, pin, done ->
                            viewModel.updateProfile(name, phone, businessName, location, gst, addr, pin, done)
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
            role = UserRole.RETAILER,
            onDismiss = { showAiAssistant = false }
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
                selectedTab = RetailerTab.Orders
            }
        )
    }
}
