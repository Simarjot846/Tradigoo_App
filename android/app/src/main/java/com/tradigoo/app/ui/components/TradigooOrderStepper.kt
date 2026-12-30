package com.tradigoo.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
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
 * Compact escrow lifecycle stepper mapped strictly to Order.normalizedStatus().
 */
@Composable
fun TradigooOrderStepper(
    normalizedStatus: String,
    modifier: Modifier = Modifier
) {
    val steps = listOf("Escrow", "Shipped", "OTP", "Inspect", "Done")
    val currentIndex = when (normalizedStatus) {
        "payment_pending", "payment_in_escrow" -> 0
        "shipped", "courier_verified" -> 1
        "delivered" -> 2
        "inspection" -> 3
        "completed" -> 4
        else -> -1
    }

    if (currentIndex < 0) return

    Column(modifier = modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            steps.forEachIndexed { index, _ ->
                val isDone = index < currentIndex || normalizedStatus == "completed"
                val isCurrent = index == currentIndex && normalizedStatus != "completed"
                val dotColor = when {
                    isDone -> TradigooEmerald
                    isCurrent -> TradigooNavy
                    else -> TradigooCardBorder
                }

                Box(
                    modifier = Modifier
                        .size(if (isCurrent) 10.dp else 8.dp)
                        .clip(CircleShape)
                        .background(dotColor)
                )

                if (index < steps.lastIndex) {
                    val lineColor = if (index < currentIndex) TradigooEmerald else TradigooDivider
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(2.dp)
                            .clip(RoundedCornerShape(1.dp))
                            .background(lineColor)
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(4.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            steps.forEachIndexed { index, label ->
                val isActive = index == currentIndex
                val isReached = index <= currentIndex
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontSize = 9.sp,
                        fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium
                    ),
                    color = when {
                        isActive -> TradigooNavy
                        isReached -> TradigooEmeraldDark
                        else -> TradigooTextDisabled
                    },
                    textAlign = when (index) {
                        0 -> TextAlign.Start
                        steps.lastIndex -> TextAlign.End
                        else -> TextAlign.Center
                    }
                )
            }
        }
    }
}
