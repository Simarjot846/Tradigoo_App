package com.tradigoo.app.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.R
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.theme.*

@Composable
fun TradigooTopBar(
    title: String? = null,
    subtitle: String? = null,
    canNavigateBack: Boolean = false,
    onNavigateBack: () -> Unit = {},
    userRole: UserRole? = null,
    cartCount: Int = 0,
    onCartClick: (() -> Unit)? = null,
    unreadNotificationCount: Int = 0,
    onNotificationsClick: (() -> Unit)? = null,
    userInitials: String = "T",
    onProfileClick: (() -> Unit)? = null,
    applyStatusBarInsets: Boolean = true,
    showBottomDivider: Boolean = true
) {
    Surface(
        color = TradigooSurface,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .then(if (applyStatusBarInsets) Modifier.statusBarsPadding() else Modifier)
                    .heightIn(min = TradigooControlHeight.topBar)
                    .padding(horizontal = TradigooSpacing.md, vertical = TradigooSpacing.sm),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (canNavigateBack) {
                        IconButton(
                            onClick = onNavigateBack,
                            modifier = Modifier.size(36.dp)
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Back",
                                tint = TradigooTextPrimary,
                                modifier = Modifier.size(TradigooIconSize.lg)
                            )
                        }
                        Spacer(modifier = Modifier.width(TradigooSpacing.xs))
                    }

                    if (title != null) {
                        Column(modifier = Modifier.weight(1f, fill = false)) {
                            Text(
                                text = title,
                                style = MaterialTheme.typography.headlineSmall,
                                color = TradigooTextPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (!subtitle.isNullOrBlank()) {
                                Text(
                                    text = subtitle,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    } else {
                        Column(modifier = Modifier.weight(1f, fill = false)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Image(
                                    painter = painterResource(id = R.drawable.logo_tradigoo),
                                    contentDescription = "Tradigoo",
                                    modifier = Modifier
                                        .height(23.dp)
                                        .widthIn(min = 76.dp, max = 98.dp),
                                    contentScale = ContentScale.Fit
                                )

                                if (userRole != null) {
                                    Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                                    val isWholesaler = userRole == UserRole.WHOLESALER
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(TradigooRadius.xs))
                                            .background(if (isWholesaler) TradigooEmeraldBg else TradigooGoldBg)
                                            .border(
                                                TradigooBorder.hairline,
                                                if (isWholesaler) TradigooEmeraldBorder else TradigooGoldBorder,
                                                RoundedCornerShape(TradigooRadius.xs)
                                            )
                                            .padding(horizontal = 6.dp, vertical = 2.dp)
                                    ) {
                                        Text(
                                            text = userRole.displayName.uppercase(),
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                fontSize = 9.sp,
                                                letterSpacing = 0.5.sp
                                            ),
                                            color = if (isWholesaler) TradigooEmeraldDark else TradigooGoldDark,
                                            maxLines = 1,
                                            softWrap = false,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }
                            if (!subtitle.isNullOrBlank()) {
                                Text(
                                    text = subtitle,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = TradigooTextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.padding(top = 1.dp)
                                )
                            }
                        }
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    if (onNotificationsClick != null) {
                        BadgedBox(
                            badge = {
                                if (unreadNotificationCount > 0) {
                                    Badge(
                                        containerColor = TradigooGoldDark,
                                        contentColor = Color.White
                                    ) {
                                        Text(
                                            text = if (unreadNotificationCount > 99) "99+" else unreadNotificationCount.toString(),
                                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                                            color = Color.White
                                        )
                                    }
                                }
                            }
                        ) {
                            IconButton(
                                onClick = onNotificationsClick,
                                modifier = Modifier.size(36.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Notifications,
                                    contentDescription = "Notifications",
                                    tint = TradigooNavy,
                                    modifier = Modifier.size(TradigooIconSize.lg)
                                )
                            }
                        }
                    }
                    if (onCartClick != null) {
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
                            IconButton(
                                onClick = onCartClick,
                                modifier = Modifier.size(36.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.ShoppingCart,
                                    contentDescription = "Cart",
                                    tint = TradigooNavy,
                                    modifier = Modifier.size(TradigooIconSize.lg)
                                )
                            }
                        }
                    }

                    if (onProfileClick != null) {
                        Spacer(modifier = Modifier.width(TradigooSpacing.xs))
                        Box(
                            modifier = Modifier
                                .size(32.dp)
                                .clip(CircleShape)
                                .background(TradigooNavy)
                                .border(TradigooBorder.standard, TradigooGold, CircleShape)
                                .clickable { onProfileClick() },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = userInitials.trim().take(2).ifBlank { "T" }.uppercase(),
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp
                                ),
                                color = TradigooGoldLight,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
            if (showBottomDivider) {
                HorizontalDivider(color = TradigooDivider, thickness = TradigooBorder.hairline)
            }
        }
    }
}
