package com.tradigoo.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.tradigoo.app.ui.theme.*

@Composable
fun TradigooEmptyState(
    icon: ImageVector,
    title: String,
    message: String,
    modifier: Modifier = Modifier,
    iconTint: Color = TradigooTextTertiary,
    iconBackground: Color = TradigooSurfaceElevated,
    actionLabel: String? = null,
    onActionClick: (() -> Unit)? = null
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = TradigooSpacing.xxl, vertical = TradigooSpacing.xxxl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .size(56.dp)
                .clip(CircleShape)
                .background(iconBackground),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = iconTint,
                modifier = Modifier.size(26.dp)
            )
        }

        Spacer(modifier = Modifier.height(TradigooSpacing.md))

        Text(
            text = title,
            style = MaterialTheme.typography.titleLarge,
            color = TradigooTextPrimary,
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(TradigooSpacing.xs))

        Text(
            text = message,
            style = MaterialTheme.typography.bodyMedium,
            color = TradigooTextSecondary,
            textAlign = TextAlign.Center
        )

        if (!actionLabel.isNullOrBlank() && onActionClick != null) {
            Spacer(modifier = Modifier.height(TradigooSpacing.lg))
            TradigooCompactButton(
                text = actionLabel,
                onClick = onActionClick,
                modifier = Modifier.height(TradigooControlHeight.inlineButton)
            )
        }
    }
}
