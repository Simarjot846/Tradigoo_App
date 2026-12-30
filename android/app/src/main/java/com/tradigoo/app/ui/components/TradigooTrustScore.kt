package com.tradigoo.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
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
 * Dedicated Wholesaler-ONLY Tradigoo Trust Score card.
 *
 * Strictly renders the authoritative backend payload from /api/trust-score/{userId}:
 * - Never fabricates a maximum score denominator (no /1000).
 * - Never adds arbitrary bonus points.
 * - Circular ring represents the real fulfillment ratio (completedOrders / totalOrders).
 * - Rule: +50 points for every successfully completed eligible order.
 */
@Composable
fun TradigooTrustScore(
    trustScore: ApiTrustScoreResponse?,
    activeListings: Int? = null,
    gstVerifiedFallback: Boolean = false,
    completedOrdersFallback: Int = 0,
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

    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = TradigooSurface),
        border = BorderStroke(1.dp, TradigooCardBorder)
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            // Navy & Gold Header Band
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(TradigooBackground)
                    .padding(horizontal = 16.dp, vertical = 14.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.WorkspacePremium,
                        contentDescription = null,
                        tint = TradigooGoldDark,
                        modifier = Modifier.size(22.dp)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Tradigoo Trust Score",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = TradigooTextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (backendLabel != null) {
                            Text(
                                text = backendLabel,
                                fontSize = 11.5.sp,
                                color = TradigooGoldDark,
                                fontWeight = FontWeight.Medium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Circular Fulfillment Ring + Backend Score
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Box(
                        modifier = Modifier.size(96.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val strokePx = 8.dp.toPx()
                            drawArc(
                                color = Color(0xFFE2E8F0),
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
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                color = TradigooTextPrimary,
                                maxLines = 1
                            )
                            Text(
                                text = "points",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = TradigooGoldDark
                            )
                        }
                    }

                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "Verified reliability record",
                            fontSize = 11.5.sp,
                            color = TradigooTextSecondary
                        )
                        Text(
                            text = if (totalOrders > 0) {
                                "$fulfillmentRate% fulfillment ($completedOrders/$totalOrders orders)"
                            } else {
                                "No completed orders yet"
                            },
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = TradigooTextPrimary
                        )
                        if (totalOrders > 0) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(6.dp)
                                    .clip(RoundedCornerShape(3.dp))
                                    .background(Color(0xFFE2E8F0))
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth(fulfillmentRate / 100f)
                                        .fillMaxHeight()
                                        .clip(RoundedCornerShape(3.dp))
                                        .background(TradigooGoldGradient)
                                )
                            }
                        }
                        Text(
                            text = trustScore?.methodology
                                ?: "Exactly +50 points for every successfully completed eligible order. Other orders award 0 points.",
                            fontSize = 11.sp,
                            color = TradigooTextTertiary,
                            lineHeight = 15.sp
                        )
                    }
                }

                HorizontalDivider(color = TradigooCardBorder.copy(alpha = 0.7f))

                // Hairline-divided verified factors
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Verified account record",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TradigooTextSecondary
                    )

                    TrustFactorRow(
                        icon = Icons.Default.CheckCircle,
                        iconTint = if (completedOrders > 0) TradigooEmerald else TradigooTextTertiary,
                        label = "Completed orders",
                        note = "+50 pts per completed order",
                        value = completedOrders.toString(),
                        valueColor = if (completedOrders > 0) TradigooEmeraldDark else TradigooTextPrimary
                    )

                    HorizontalDivider(color = TradigooCardBorder.copy(alpha = 0.5f))

                    TrustFactorRow(
                        icon = if (gstVerified) Icons.Default.VerifiedUser else Icons.Default.Schedule,
                        iconTint = if (gstVerified) TradigooEmerald else TradigooGoldDark,
                        label = "GST verification",
                        note = "Informational · 0 bonus pts",
                        value = if (gstVerified) "Verified" else "Pending",
                        valueColor = if (gstVerified) TradigooEmeraldDark else TradigooGoldDark
                    )

                    HorizontalDivider(color = TradigooCardBorder.copy(alpha = 0.5f))

                    TrustFactorRow(
                        icon = Icons.Default.Warning,
                        iconTint = if (disputedOrders > 0) StatusError else TradigooTextTertiary,
                        label = "Disputed orders",
                        note = "Disputed orders earn 0 pts",
                        value = disputedOrders.toString(),
                        valueColor = if (disputedOrders > 0) StatusError else TradigooTextPrimary
                    )

                    if (activeListings != null) {
                        HorizontalDivider(color = TradigooCardBorder.copy(alpha = 0.5f))
                        TrustFactorRow(
                            icon = Icons.Default.Inventory2,
                            iconTint = TradigooBlue,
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
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = iconTint,
                modifier = Modifier.size(18.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = label,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    color = TradigooTextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = note,
                    fontSize = 10.5.sp,
                    color = TradigooTextTertiary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = value,
            fontSize = 13.sp,
            fontWeight = FontWeight.Bold,
            color = valueColor,
            maxLines = 1
        )
    }
}
