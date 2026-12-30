package com.tradigoo.app.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.Storefront
import androidx.compose.material.icons.outlined.Warehouse
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.tradigoo.app.domain.model.UserRole
import com.tradigoo.app.ui.theme.*

@Composable
fun RoleCard(
    role: UserRole,
    isSelected: Boolean,
    onSelect: () -> Unit,
    modifier: Modifier = Modifier
) {
    val isRetailer = role == UserRole.RETAILER
    val primaryColor = if (isRetailer) TradigooNavy else TradigooEmerald
    val lightBgColor = if (isRetailer) TradigooNavyBg else TradigooEmeraldBg

    val borderColor by animateColorAsState(
        targetValue = if (isSelected) primaryColor else TradigooCardBorder,
        label = "border_color"
    )

    val title = if (isRetailer) "Join as a Retailer" else "Join as a Wholesaler"
    val subtitle = if (isRetailer) "Buy wholesale for your retail store" else "List & sell bulk inventory"
    val description = if (isRetailer) {
        "Discover products, compare verified suppliers and source stock with escrow protection."
    } else {
        "Reach retail buyers, showcase your catalog and manage wholesale fulfillment."
    }

    val features = if (isRetailer) {
        listOf(
            "Direct sourcing from wholesale suppliers",
            "Escrow protection until OTP & inspection",
            "Transparent pricing & order tracking"
        )
    } else {
        listOf(
            "Direct access to registered retail buyers",
            "Escrow-protected payout release workflow",
            "Track listings, MOQs & Trust Score"
        )
    }

    val ctaText = if (isRetailer) "Continue as Retailer" else "Continue as Wholesaler"

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(TradigooRadius.xl))
            .clickable { onSelect() },
        shape = RoundedCornerShape(TradigooRadius.xl),
        color = if (isSelected) lightBgColor.copy(alpha = 0.45f) else TradigooSurface,
        border = BorderStroke(
            width = if (isSelected) TradigooBorder.emphasis else TradigooBorder.standard,
            color = borderColor
        ),
        shadowElevation = TradigooElevation.none
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(TradigooSpacing.cardPaddingLarge)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f)
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(TradigooRadius.md))
                            .background(lightBgColor),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isRetailer) Icons.Outlined.Storefront else Icons.Outlined.Warehouse,
                            contentDescription = null,
                            tint = primaryColor,
                            modifier = Modifier.size(TradigooIconSize.lg)
                        )
                    }

                    Spacer(modifier = Modifier.width(TradigooSpacing.md))

                    Column {
                        Text(
                            text = title,
                            style = MaterialTheme.typography.titleLarge,
                            color = TradigooTextPrimary
                        )
                        Text(
                            text = subtitle,
                            style = MaterialTheme.typography.bodySmall,
                            color = primaryColor
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .size(22.dp)
                        .clip(CircleShape)
                        .border(
                            width = if (isSelected) 0.dp else TradigooBorder.emphasis,
                            color = if (isSelected) primaryColor else TradigooBorderStrong,
                            shape = CircleShape
                        )
                        .background(if (isSelected) primaryColor else Color.Transparent),
                    contentAlignment = Alignment.Center
                ) {
                    if (isSelected) {
                        Icon(
                            imageVector = Icons.Default.Check,
                            contentDescription = "Selected",
                            tint = TradigooSurface,
                            modifier = Modifier.size(TradigooIconSize.xs)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.sm))

            Text(
                text = description,
                style = MaterialTheme.typography.bodyMedium,
                color = TradigooTextSecondary
            )

            Spacer(modifier = Modifier.height(TradigooSpacing.md))

            Column(verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)) {
                features.forEach { feature ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Box(
                            modifier = Modifier
                                .size(16.dp)
                                .clip(CircleShape)
                                .background(primaryColor.copy(alpha = 0.12f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.Check,
                                contentDescription = null,
                                tint = primaryColor,
                                modifier = Modifier.size(11.dp)
                            )
                        }
                        Spacer(modifier = Modifier.width(TradigooSpacing.sm))
                        Text(
                            text = feature,
                            style = MaterialTheme.typography.bodyMedium,
                            color = TradigooTextPrimary,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(TradigooSpacing.md))

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(TradigooControlHeight.inlineButton)
                    .clip(RoundedCornerShape(TradigooRadius.md))
                    .background(if (isSelected) primaryColor else lightBgColor),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = ctaText,
                    style = MaterialTheme.typography.labelLarge,
                    color = if (isSelected) TradigooSurface else primaryColor
                )
            }
        }
    }
}
