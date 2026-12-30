package com.tradigoo.app.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.data.api.ApiTrustScoreResponse
import com.tradigoo.app.ui.theme.*
import kotlin.math.roundToInt

/**
 * Dedicated Wholesaler-ONLY Tradigoo Trust Score component.
 *
 * Strictly renders the authoritative backend payload from /api/trust-score/{userId}:
 * - Never fabricates a maximum score denominator (no /1000).
 * - Never modifies score calculation or +50 eligible completed-order reward logic.
 * - Circular ring represents the real fulfillment ratio (completedOrders / totalOrders).
 *
 * Pass [compact] = true for dashboard summaries (keeps Home clean and scannable).
 */
@Composable
fun TradigooTrustScore(
    trustScore: ApiTrustScoreResponse?,
    activeListings: Int? = null,
    gstVerifiedFallback: Boolean = false,
    completedOrdersFallback: Int = 0,
    compact: Boolean = false,
    modifier: Modifier = Modifier
) {
    val backendScore = trustScore?.score
    val completedOrders = (trustScore?.completedOrders ?: completedOrdersFallback).coerceAtLeast(0)
    val totalOrders = (trustScore?.totalOrders ?: completedOrders).coerceAtLeast(0)
    val disputedOrders = (trustScore?.disputedOrders ?: 0).coerceAtLeast(0)
    val gstVerified = trustScore?.gstVerified ?: gstVerifiedFallback
    val backendLabel = trustScore?.label?.takeIf { it.isNotBlank() }

    val fulfillmentRate = if (totalOrders > 0) {
        ((completedOrders.toFloat() / totalOrders.toFloat()) * 100f).roundToInt().coerceIn(0, 100)
    } else {
        0
    }
    val sweepAngle = if (totalOrders > 0) (fulfillmentRate / 100f) * 360f else 0f

    var showBreakdown by remember(compact) { mutableStateOf(!compact) }

    TradigooCard(
        cornerRadius = TradigooRadius.lg,
        contentPadding = PaddingValues(TradigooSpacing.cardPaddingLarge),
        modifier = modifier.fillMaxWidth()
    ) {
        // Top Header + Ring Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (compact) Modifier.clickable { showBreakdown = !showBreakdown }
                    else Modifier
                ),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.md)
        ) {
            // Crisp Gold Fulfillment Ring
            Box(
                modifier = Modifier.size(if (compact) 62.dp else 78.dp),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val strokePx = (if (compact) 5.5.dp else 6.5.dp).toPx()
                    drawArc(
                        color = TradigooDivider,
                        startAngle = 0f,
                        sweepAngle = 360f,
                        useCenter = false,
                        style = Stroke(width = strokePx, cap = StrokeCap.Round)
                    )
                    if (sweepAngle > 0f) {
                        drawArc(
                            brush = Brush.sweepGradient(
                                colors = listOf(TradigooGoldDark, TradigooGold, TradigooGoldLight, TradigooGoldDark)
                            ),
                            startAngle = -90f,
                            sweepAngle = sweepAngle,
                            useCenter = false,
                            style = Stroke(width = strokePx, cap = StrokeCap.Round)
                        )
                    }
                }

                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = (backendScore ?: 0).toString(),
                        style = MaterialTheme.typography.titleLarge.copy(
                            fontSize = if (compact) 15.sp else 19.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFeatureSettings = "tnum"
                        ),
                        color = TradigooNavy,
                        maxLines = 1
                    )
                    Text(
                        text = "pts",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 9.sp,
                            fontWeight = FontWeight.SemiBold
                        ),
                        color = TradigooGoldDark
                    )
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Trust Score",
                        style = MaterialTheme.typography.titleMedium,
                        color = TradigooTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (backendLabel != null) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(TradigooRadius.xs))
                                .background(TradigooGoldBg)
                                .border(TradigooBorder.hairline, TradigooGoldBorder, RoundedCornerShape(TradigooRadius.xs))
                                .padding(horizontal = 6.dp, vertical = 1.dp)
                        ) {
                            Text(
                                text = backendLabel,
                                style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp),
                                color = TradigooGoldDark,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                }

                Text(
                    text = if (totalOrders > 0) {
                        "$fulfillmentRate% fulfillment ($completedOrders/$totalOrders orders)"
                    } else {
                        "No completed orders yet"
                    },
                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                    color = TradigooTextSecondary
                )

                Text(
                    text = trustScore?.methodology
                        ?: "+50 pts per eligible completed order. Pending, cancelled or disputed earn 0.",
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.Normal,
                        lineHeight = 14.sp
                    ),
                    color = TradigooTextTertiary,
                    maxLines = if (compact) 2 else 3,
                    overflow = TextOverflow.Ellipsis
                )
            }

            if (compact) {
                Icon(
                    imageVector = if (showBreakdown) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                    contentDescription = "Toggle score details",
                    tint = TradigooTextTertiary,
                    modifier = Modifier.size(TradigooIconSize.lg)
                )
            }
        }

        AnimatedVisibility(visible = showBreakdown) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = TradigooSpacing.md),
                verticalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
            ) {
                HorizontalDivider(color = TradigooDivider)

                TrustFactorRow(
                    icon = Icons.Outlined.CheckCircle,
                    iconTint = if (completedOrders > 0) TradigooEmerald else TradigooTextTertiary,
                    label = "Completed orders",
                    note = "+50 pts per eligible order",
                    value = completedOrders.toString(),
                    valueColor = if (completedOrders > 0) TradigooEmeraldDark else TradigooTextPrimary
                )

                TrustFactorRow(
                    icon = if (gstVerified) Icons.Outlined.VerifiedUser else Icons.Outlined.Schedule,
                    iconTint = if (gstVerified) TradigooEmerald else TradigooGoldDark,
                    label = "GST verification",
                    note = "Informational · 0 bonus pts",
                    value = if (gstVerified) "Verified" else "Pending",
                    valueColor = if (gstVerified) TradigooEmeraldDark else TradigooGoldDark
                )

                TrustFactorRow(
                    icon = Icons.Outlined.ReportProblem,
                    iconTint = if (disputedOrders > 0) StatusError else TradigooTextTertiary,
                    label = "Disputed orders",
                    note = "Disputed orders earn 0 pts",
                    value = disputedOrders.toString(),
                    valueColor = if (disputedOrders > 0) StatusError else TradigooTextPrimary
                )

                if (activeListings != null) {
                    TrustFactorRow(
                        icon = Icons.Outlined.Inventory2,
                        iconTint = TradigooNavy,
                        label = "Active listings",
                        note = "Live catalog · 0 bonus pts",
                        value = activeListings.coerceAtLeast(0).toString(),
                        valueColor = TradigooTextPrimary
                    )
                }
            }
        }
    }
}

@Composable
private fun TrustFactorRow(
    icon: ImageVector,
    iconTint: Color,
    label: String,
    note: String,
    value: String,
    valueColor: Color
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = iconTint,
                modifier = Modifier.size(TradigooIconSize.sm)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                    color = TradigooTextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = note,
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.Normal,
                        fontSize = 9.5.sp
                    ),
                    color = TradigooTextTertiary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        Spacer(modifier = Modifier.width(TradigooSpacing.sm))
        Text(
            text = value,
            style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
            color = valueColor,
            maxLines = 1
        )
    }
}
