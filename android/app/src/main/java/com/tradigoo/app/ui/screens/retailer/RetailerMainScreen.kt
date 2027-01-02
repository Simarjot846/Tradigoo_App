package com.tradigoo.app.ui.screens.retailer

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material.icons.outlined.Storefront
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tradigoo.app.data.payment.RazorpayCheckoutBridge
import com.tradigoo.app.domain.model.Order
import com.tradigoo.app.domain.model.Product
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.components.ChatMessage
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
    val context = LocalContext.current
    val hostActivity = remember(context) { context.findActivity() }
    var selectedTab by remember { mutableStateOf<RetailerTab>(RetailerTab.Home) }
    var selectedProduct by remember { mutableStateOf<Product?>(null) }
    var selectedWholesalerId by remember { mutableStateOf<String?>(null) }
    var checkoutTarget by remember { mutableStateOf<CheckoutTarget?>(null) }
    var confirmedOrders by remember { mutableStateOf<List<Order>?>(null) }
    var selectedOrderId by remember { mutableStateOf<String?>(null) }
    var selectedOrderFallback by remember { mutableStateOf<Order?>(null) }
    var showAiAssistant by remember { mutableStateOf(false) }
    var showNotifications by remember { mutableStateOf(false) }
    val chatHistory = remember { mutableStateListOf<ChatMessage>() }

    val selectedOrder = selectedOrderId?.let { id ->
        uiState.orders.firstOrNull { it.id == id } ?: selectedOrderFallback?.takeIf { it.id == id }
    }

    val snackbarHostState = remember { SnackbarHostState() }
    val cartCount = uiState.cartItems.size
    val isInDetailView = selectedProduct != null ||
        selectedWholesalerId != null ||
        checkoutTarget != null ||
        confirmedOrders != null ||
        selectedOrder != null ||
        showNotifications

    // Clean system back-stack handling for sub-screens and non-home tabs
    BackHandler(
        enabled = showNotifications ||
            confirmedOrders != null ||
            checkoutTarget != null ||
            selectedWholesalerId != null ||
            selectedOrder != null ||
            selectedProduct != null ||
            selectedTab != RetailerTab.Home
    ) {
        when {
            showNotifications -> showNotifications = false
            confirmedOrders != null -> {
                confirmedOrders = null
                selectedTab = RetailerTab.Orders
            }
            checkoutTarget != null -> checkoutTarget = null
            selectedWholesalerId != null -> {
                selectedWholesalerId = null
                viewModel.clearWholesalerProfile()
            }
            selectedOrder != null -> {
                selectedOrderId = null
                selectedOrderFallback = null
            }
            selectedProduct != null -> {
                selectedProduct = null
                viewModel.clearProductDetail()
            }
            selectedTab != RetailerTab.Home -> selectedTab = RetailerTab.Home
        }
    }

    LaunchedEffect(uiState.error, uiState.actionMessage) {
        val msg = uiState.error ?: uiState.actionMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.clearFeedback()
        }
    }

    LaunchedEffect(selectedTab) {
        if (selectedTab == RetailerTab.Cart) {
            viewModel.refreshCart()
        }
    }

    LaunchedEffect(Unit) {
        RazorpayCheckoutBridge.events.collect { event ->
            viewModel.handleRazorpayEvent(event) { verifiedOrders ->
                checkoutTarget = null
                selectedProduct = null
                viewModel.clearProductDetail()
                confirmedOrders = verifiedOrders
            }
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
        snackbarHost = {
            SnackbarHost(
                hostState = snackbarHostState,
                modifier = Modifier.padding(
                    bottom = if (checkoutTarget != null || selectedProduct != null) 76.dp else 0.dp
                )
            )
        },
        topBar = {
            if (!isInDetailView) {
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
                        subtitle = if (selectedTab == RetailerTab.Home) businessSubtitle else null,
                        userRole = UserRole.RETAILER,
                        // Cart already has a dedicated bottom navigation tab with badge — avoid duplicate badge.
                        unreadNotificationCount = uiState.unreadNotificationCount,
                        onNotificationsClick = {
                            viewModel.loadNotifications()
                            showNotifications = true
                        },
                        userInitials = uiState.user?.name ?: "RP",
                        onProfileClick = { selectedTab = RetailerTab.Profile },
                        applyStatusBarInsets = !isPreview
                    )
                }
            }
        },
        floatingActionButton = {
            if (!isInDetailView && selectedTab != RetailerTab.Cart) {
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
            if (!isInDetailView) {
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

                        val isHome = selectedTab == RetailerTab.Home
                        NavigationBarItem(
                            selected = isHome,
                            onClick = { selectedTab = RetailerTab.Home },
                            icon = {
                                Icon(
                                    imageVector = if (isHome) Icons.Filled.Home else Icons.Outlined.Home,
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

                        val isMarket = selectedTab == RetailerTab.Discover
                        NavigationBarItem(
                            selected = isMarket,
                            onClick = { selectedTab = RetailerTab.Discover },
                            icon = {
                                Icon(
                                    imageVector = if (isMarket) Icons.Filled.Storefront else Icons.Outlined.Storefront,
                                    contentDescription = "Market",
                                    modifier = Modifier.size(22.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = "Market",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (isMarket) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = navColors
                        )

                        val isCart = selectedTab == RetailerTab.Cart
                        NavigationBarItem(
                            selected = isCart,
                            onClick = { selectedTab = RetailerTab.Cart },
                            icon = {
                                BadgedBox(
                                    badge = {
                                        if (cartCount > 0) {
                                            Badge(
                                                containerColor = TradigooGoldDark,
                                                contentColor = Color.White
                                            ) {
                                                Text(
                                                    text = if (cartCount > 99) "99+" else cartCount.toString(),
                                                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                                                    color = Color.White
                                                )
                                            }
                                        }
                                    }
                                ) {
                                    Icon(
                                        imageVector = if (isCart) Icons.Filled.ShoppingCart else Icons.Outlined.ShoppingCart,
                                        contentDescription = "Cart",
                                        modifier = Modifier.size(22.dp)
                                    )
                                }
                            },
                            label = {
                                Text(
                                    text = "Cart",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = if (isCart) FontWeight.Bold else FontWeight.Medium
                                    ),
                                    maxLines = 1,
                                    softWrap = false,
                                    overflow = TextOverflow.Ellipsis
                                )
                            },
                            colors = navColors
                        )

                        val isOrders = selectedTab == RetailerTab.Orders
                        NavigationBarItem(
                            selected = isOrders,
                            onClick = { selectedTab = RetailerTab.Orders },
                            icon = {
                                Icon(
                                    imageVector = if (isOrders) Icons.AutoMirrored.Filled.ReceiptLong else Icons.AutoMirrored.Outlined.ReceiptLong,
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

                        val isProfile = selectedTab == RetailerTab.Profile
                        NavigationBarItem(
                            selected = isProfile,
                            onClick = { selectedTab = RetailerTab.Profile },
                            icon = {
                                Icon(
                                    imageVector = if (isProfile) Icons.Filled.Person else Icons.Outlined.Person,
                                    contentDescription = "Profile",
                                    modifier = Modifier.size(22.dp)
                                )
                            },
                            label = {
                                Text(
                                    text = "Profile",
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
            if (confirmedOrders != null) {
                val placed = confirmedOrders!!
                RetailerOrderConfirmationScreen(
                    orders = placed,
                    onViewOrderDetail = { order ->
                        confirmedOrders = null
                        checkoutTarget = null
                        selectedProduct = null
                        viewModel.clearProductDetail()
                        selectedOrderFallback = order
                        selectedOrderId = order.id
                        selectedTab = RetailerTab.Orders
                    },
                    onGoToMyOrders = {
                        confirmedOrders = null
                        checkoutTarget = null
                        selectedProduct = null
                        viewModel.clearProductDetail()
                        selectedOrderId = null
                        selectedOrderFallback = null
                        selectedTab = RetailerTab.Orders
                    },
                    onContinueShopping = {
                        confirmedOrders = null
                        checkoutTarget = null
                        selectedProduct = null
                        viewModel.clearProductDetail()
                        selectedOrderId = null
                        selectedOrderFallback = null
                        selectedTab = RetailerTab.Home
                    }
                )
            } else if (checkoutTarget != null) {
                val currentTarget = checkoutTarget!!
                RetailerCheckoutScreen(
                    target = currentTarget,
                    user = uiState.user,
                    isActionLoading = uiState.isActionLoading,
                    isPaymentVerifying = uiState.isPaymentVerifying,
                    pendingVerification = uiState.pendingPaymentVerification,
                    paymentStatusMessage = uiState.paymentStatusMessage,
                    onBack = {
                        viewModel.clearPaymentStatusMessage()
                        checkoutTarget = null
                    },
                    onPayWithRazorpayDirect = { prod, qty ->
                        val activity = hostActivity
                        if (activity != null) {
                            viewModel.startRazorpayDirectCheckout(activity, prod, qty)
                        }
                    },
                    onPayWithRazorpayCart = {
                        val activity = hostActivity
                        if (activity != null) {
                            viewModel.startRazorpayCartCheckout(activity)
                        }
                    },
                    onRetryVerification = {
                        viewModel.retryPendingPaymentVerification { verifiedOrders ->
                            checkoutTarget = null
                            selectedProduct = null
                            viewModel.clearProductDetail()
                            confirmedOrders = verifiedOrders
                        }
                    },
                    onPlaceDirectOrder = { prod, qty ->
                        viewModel.placeDirectOrder(prod, qty) { createdOrder ->
                            checkoutTarget = null
                            selectedProduct = null
                            viewModel.clearProductDetail()
                            confirmedOrders = listOf(createdOrder)
                        }
                    },
                    onPlaceCartOrders = {
                        viewModel.checkoutFromCart { createdList ->
                            checkoutTarget = null
                            confirmedOrders = createdList
                        }
                    }
                )
            } else if (selectedWholesalerId != null) {
                val sellerId = selectedWholesalerId!!
                LaunchedEffect(sellerId) {
                    viewModel.loadWholesalerProfile(sellerId)
                }
                RetailerWholesalerProfileScreen(
                    sellerId = sellerId,
                    wholesalerSummary = uiState.viewedWholesalerSummary,
                    allProducts = uiState.viewedWholesalerProducts.ifEmpty {
                        uiState.products.filter { it.sellerId == sellerId }
                    },
                    trustScore = uiState.viewedWholesalerTrustScore,
                    isLoadingTrust = uiState.isWholesalerTrustLoading || uiState.isWholesalerLoading,
                    onBack = {
                        selectedWholesalerId = null
                        viewModel.clearWholesalerProfile()
                    },
                    onSelectProduct = { prod ->
                        selectedWholesalerId = null
                        viewModel.clearWholesalerProfile()
                        selectedProduct = prod
                        viewModel.loadProductDetail(prod)
                    },
                    onQuickAddToCart = { prod ->
                        viewModel.addToCart(prod, prod.minOrderQuantity.coerceAtLeast(1))
                    }
                )
            } else if (selectedOrder != null) {
                RetailerOrderDetailScreen(
                    order = selectedOrder,
                    isActionLoading = uiState.isActionLoading,
                    onBack = {
                        selectedOrderId = null
                        selectedOrderFallback = null
                    },
                    onOpenWholesaler = { sid ->
                        selectedWholesalerId = sid
                    },
                    onVerifyOtp = { orderId, code -> viewModel.verifyOrderOtp(orderId, code) },
                    onConfirmQuality = { orderId -> viewModel.confirmOrderQuality(orderId) },
                    onRaiseDispute = { orderId, reason, uri -> viewModel.raiseDispute(orderId, reason, uri) }
                )
            } else if (selectedProduct != null) {
                val baseProd = selectedProduct!!
                val displayProd = uiState.productDetailOverride?.takeIf { it.id == baseProd.id } ?: baseProd
                LaunchedEffect(baseProd.id) {
                    viewModel.loadProductDetail(baseProd)
                }
                RetailerProductDetailScreen(
                    product = displayProd,
                    allProducts = uiState.products,
                    wholesalerTrustScore = uiState.viewedWholesalerTrustScore,
                    isActionLoading = uiState.isActionLoading,
                    onBack = {
                        selectedProduct = null
                        viewModel.clearProductDetail()
                    },
                    onAddToCart = { p, qty -> viewModel.addToCart(p, qty) },
                    onBuyNow = { p, qty ->
                        checkoutTarget = CheckoutTarget.DirectProduct(p, qty)
                    },
                    onOpenWholesaler = { sid ->
                        selectedWholesalerId = sid
                    },
                    onSelectProduct = { nextProd ->
                        selectedProduct = nextProd
                        viewModel.loadProductDetail(nextProd)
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
                        onProductClick = { prod ->
                            selectedProduct = prod
                            prod.sellerId?.let { viewModel.loadWholesalerTrustScore(it) }
                        },
                        onWholesalerClick = { sid ->
                            selectedWholesalerId = sid
                        },
                        onAddToCart = { product ->
                            viewModel.addToCart(product)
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
                        onRaiseDispute = { orderId, reason, uri -> viewModel.raiseDispute(orderId, reason, uri) },
                        onOrderClick = { order ->
                            selectedOrderFallback = order
                            selectedOrderId = order.id
                        }
                    )
                }
                RetailerTab.Cart -> {
                    RetailerCartScreen(
                        cartItems = uiState.cartItems,
                        isActionLoading = uiState.isActionLoading,
                        onUpdateQuantity = { id, qty -> viewModel.updateCartQuantity(id, qty) },
                        onRemoveItem = { id -> viewModel.removeFromCart(id) },
                        onCheckout = {
                            if (uiState.cartItems.isNotEmpty()) {
                                checkoutTarget = CheckoutTarget.FromCart(uiState.cartItems)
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
                selectedTab = RetailerTab.Orders
            }
        )
    }
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}
