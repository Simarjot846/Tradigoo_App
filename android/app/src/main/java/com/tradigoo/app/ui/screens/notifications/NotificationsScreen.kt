package com.tradigoo.app.ui.screens.notifications

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.tradigoo.app.data.api.ApiNotificationItem
import com.tradigoo.app.ui.components.*
import com.tradigoo.app.ui.theme.*

@Composable
fun NotificationsScreen(
    notifications: List<ApiNotificationItem>,
    unreadCount: Int,
    isLoading: Boolean,
    onBack: () -> Unit,
    onRefresh: () -> Unit,
    onMarkRead: (ApiNotificationItem) -> Unit,
    onMarkAllRead: () -> Unit,
    onOpenOrder: (() -> Unit)? = null
) {
    var showUnreadOnly by remember { mutableStateOf(false) }
    val visibleItems = remember(notifications, showUnreadOnly) {
        if (showUnreadOnly) notifications.filter { !it.isRead } else notifications
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(TradigooBackground)
    ) {
        Surface(color = TradigooSurface, modifier = Modifier.fillMaxWidth()) {
            Column {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = TradigooSpacing.sm, vertical = TradigooSpacing.sm),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        IconButton(onClick = onBack, modifier = Modifier.size(36.dp)) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Back",
                                tint = TradigooTextPrimary,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                        Spacer(modifier = Modifier.width(TradigooSpacing.xs))
                        Column {
                            Text(
                                text = "Notifications",
                                style = MaterialTheme.typography.headlineSmall,
                                color = TradigooTextPrimary
                            )
                            Text(
                                text = if (unreadCount > 0) "$unreadCount unread" else "All caught up",
                                style = MaterialTheme.typography.bodySmall,
                                color = TradigooTextSecondary
                            )
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = onRefresh, modifier = Modifier.size(36.dp)) {
                            Icon(
                                imageVector = Icons.Default.Refresh,
                                contentDescription = "Refresh",
                                tint = TradigooNavy,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                        if (unreadCount > 0) {
                            IconButton(onClick = onMarkAllRead, modifier = Modifier.size(36.dp)) {
                                Icon(
                                    imageVector = Icons.Default.DoneAll,
                                    contentDescription = "Mark all read",
                                    tint = TradigooNavy,
                                    modifier = Modifier.size(TradigooIconSize.lg)
                                )
                            }
                        }
                    }
                }
                HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
            }
        }

        // Compact Pill Filters
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = TradigooSpacing.screenHorizontal, vertical = TradigooSpacing.sm),
            horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
        ) {
            listOf(false to "All", true to if (unreadCount > 0) "Unread ($unreadCount)" else "Unread").forEach { (isUnreadTab, label) ->
                val selected = showUnreadOnly == isUnreadTab
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(TradigooRadius.pill))
                        .background(if (selected) TradigooNavy else TradigooSurface)
                        .border(
                            TradigooBorder.hairline,
                            if (selected) TradigooNavy else TradigooCardBorder,
                            RoundedCornerShape(TradigooRadius.pill)
                        )
                        .clickable { showUnreadOnly = isUnreadTab }
                        .padding(horizontal = TradigooSpacing.md, vertical = 6.dp)
                ) {
                    Text(
                        text = label,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                        ),
                        color = if (selected) Color.White else TradigooTextSecondary
                    )
                }
            }
        }

        if (isLoading && notifications.isEmpty()) {
            ProductListSkeleton(count = 4, modifier = Modifier.padding(TradigooSpacing.screenHorizontal))
        } else if (visibleItems.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f),
                contentAlignment = Alignment.Center
            ) {
                TradigooEmptyState(
                    icon = Icons.Outlined.Notifications,
                    title = if (showUnreadOnly) "No unread notifications" else "No notifications yet",
                    message = "Order updates, dispatch alerts and quality confirmations appear here."
                )
            }
        } else {
            LazyColumn(
                contentPadding = PaddingValues(
                    start = TradigooSpacing.screenHorizontal,
                    end = TradigooSpacing.screenHorizontal,
                    bottom = TradigooSpacing.xxl
                ),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm),
                modifier = Modifier
                    .fillMaxSize()
                    .weight(1f)
            ) {
                items(visibleItems, key = { it.id }) { item ->
                    TradigooCard(
                        cornerRadius = TradigooRadius.lg,
                        containerColor = if (item.isRead) TradigooSurface else TradigooNavyBg.copy(alpha = 0.7f),
                        borderColor = if (item.isRead) TradigooCardBorder else TradigooNavyMuted,
                        contentPadding = PaddingValues(TradigooSpacing.cardPadding),
                        onClick = {
                            onMarkRead(item)
                            if (item.entityType == "order" || item.entityType == "dispute") {
                                onOpenOrder?.invoke()
                            }
                        }
                    ) {
                        Row(verticalAlignment = Alignment.Top) {
                            if (!item.isRead) {
                                Box(
                                    modifier = Modifier
                                        .padding(top = 6.dp, end = TradigooSpacing.sm)
                                        .size(7.dp)
                                        .clip(CircleShape)
                                        .background(TradigooGoldDark)
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = item.title,
                                        style = MaterialTheme.typography.titleSmall,
                                        color = TradigooTextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                                    Text(
                                        text = formatShortDate(item.createdAt),
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Normal),
                                        color = TradigooTextTertiary
                                    )
                                }
                                Spacer(modifier = Modifier.height(3.dp))
                                Text(
                                    text = item.message,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextSecondary
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
