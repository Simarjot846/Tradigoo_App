package com.tradigoo.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.tradigoo.app.ui.theme.*

@Composable
fun StatusBadge(
    status: String,
    modifier: Modifier = Modifier
) {
    val normalized = status.trim().lowercase()

    val style = when (normalized) {
        "payment_in_escrow", "payment_held" ->
            BadgeStyle(TradigooNavyBg, TradigooNavy, TradigooNavyMuted, TradigooNavy, "In Escrow")
        "payment_pending", "order_created" ->
            BadgeStyle(TradigooAmberBg, TradigooAmber, TradigooAmberBorder, TradigooAmber, "Pending")
        "shipped" ->
            BadgeStyle(TradigooGoldBg, TradigooGoldDark, TradigooGoldBorder, TradigooGoldDark, "Shipped")
        "courier_verified" ->
            BadgeStyle(TradigooGoldBg, TradigooGoldDark, TradigooGoldBorder, TradigooGoldDark, "Courier Verified")
        "delivered" ->
            BadgeStyle(TradigooBlueBg, TradigooBlue, TradigooBlue.copy(alpha = 0.22f), TradigooBlue, "Verify OTP")
        "inspection", "inspection_pending", "otp_confirmed" ->
            BadgeStyle(TradigooAmberBg, TradigooAmber, TradigooAmberBorder, TradigooAmber, "24h Inspection")
        "completed", "payment_released" ->
            BadgeStyle(TradigooEmeraldBg, TradigooEmeraldDark, TradigooEmeraldBorder, TradigooEmerald, "Completed")
        "disputed" ->
            BadgeStyle(StatusErrorBg, StatusError, StatusErrorBorder, StatusError, "Disputed")
        "refunded" ->
            BadgeStyle(TradigooSurfaceElevated, TradigooTextSecondary, TradigooCardBorder, TradigooTextTertiary, "Refunded")
        "cancelled" ->
            BadgeStyle(StatusErrorBg, StatusError, StatusErrorBorder, StatusError, "Cancelled")
        else ->
            BadgeStyle(
                TradigooNavyBg,
                TradigooNavy,
                TradigooNavyMuted,
                TradigooNavy,
                normalized.replace("_", " ").replaceFirstChar { it.uppercase() }
            )
    }

    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        modifier = modifier
            .clip(RoundedCornerShape(TradigooRadius.xs))
            .background(style.bg)
            .border(TradigooBorder.hairline, style.border, RoundedCornerShape(TradigooRadius.xs))
            .padding(horizontal = TradigooSpacing.sm, vertical = 3.dp)
    ) {
        Box(
            modifier = Modifier
                .size(5.dp)
                .clip(CircleShape)
                .background(style.dot)
        )
        Text(
            text = style.label,
            style = MaterialTheme.typography.labelSmall,
            color = style.fg,
            maxLines = 1,
            softWrap = false
        )
    }
}

private data class BadgeStyle(
    val bg: Color,
    val fg: Color,
    val border: Color,
    val dot: Color,
    val label: String
)
