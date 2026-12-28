package com.tradigoo.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.ui.theme.*

/**
 * Instagram-inspired horizontal business credibility stats row for Wholesalers.
 * Uses real completed orders, active listings, GST verification, and +50 pts per completed order.
 */
@Composable
fun WholesalerCredibilityRow(
    completedOrders: Int,
    activeListings: Int? = null,
    gstVerified: Boolean = false,
    modifier: Modifier = Modifier,
    showExplanation: Boolean = true
) {
    val safeCompleted = completedOrders.coerceAtLeast(0)
    val credibilityPoints = safeCompleted * 50

    Column(modifier = modifier.fillMaxWidth()) {
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = TradigooSurface,
            border = BorderStroke(1.dp, TradigooCardBorder),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 12.dp, horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                CredibilityMetric(
                    value = safeCompleted.toString(),
                    label = "Completed",
                    modifier = Modifier.weight(1f)
                )
                if (activeListings != null) {
                    VerticalStatDivider()
                    CredibilityMetric(
                        value = activeListings.coerceAtLeast(0).toString(),
                        label = "Listings",
                        modifier = Modifier.weight(1f)
                    )
                }
                VerticalStatDivider()
                CredibilityMetric(
                    value = if (gstVerified) "Verified" else "Pending",
                    label = "GST Status",
                    valueColor = if (gstVerified) TradigooEmeraldDark else TradigooTextSecondary,
                    modifier = Modifier.weight(1f)
                )
                VerticalStatDivider()
                CredibilityMetric(
                    value = "$credibilityPoints pts",
                    label = "Credibility",
                    valueColor = TradigooGoldDark,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        if (showExplanation) {
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Credibility points are awarded strictly at +50 pts per completed order. Pending, cancelled, or disputed orders earn 0 points.",
                fontSize = 11.sp,
                color = TradigooTextTertiary,
                lineHeight = 15.sp
            )
        }
    }
}

@Composable
private fun CredibilityMetric(
    value: String,
    label: String,
    valueColor: androidx.compose.ui.graphics.Color = TradigooTextPrimary,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier.padding(horizontal = 2.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            text = value,
            fontSize = 14.sp,
            fontWeight = FontWeight.Bold,
            color = valueColor,
            maxLines = 1,
            textAlign = TextAlign.Center
        )
        Spacer(modifier = Modifier.height(2.dp))
        Text(
            text = label.uppercase(),
            fontSize = 9.5.sp,
            fontWeight = FontWeight.Medium,
            color = TradigooTextTertiary,
            maxLines = 1,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
private fun VerticalStatDivider() {
    Box(
        modifier = Modifier
            .width(1.dp)
            .height(28.dp)
            .clip(RoundedCornerShape(1.dp))
            .background(TradigooCardBorder)
    )
}
