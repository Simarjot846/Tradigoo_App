package com.tradigoo.app.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.tradigoo.app.R
import com.tradigoo.app.ui.theme.*

/**
 * Primary solid Deep Navy CTA button (clean, restrained — no heavy gradient glow).
 */
@Composable
fun TradigooPrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isLoading: Boolean = false,
    containerColor: Color = TradigooNavy,
    contentColor: Color = TradigooSurface,
    leadingIcon: ImageVector? = null,
    height: Dp = TradigooControlHeight.primaryButton
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled && !isLoading) 0.985f else 1f,
        animationSpec = tween(durationMillis = 100),
        label = "primary_btn_press"
    )

    Button(
        onClick = onClick,
        enabled = enabled && !isLoading,
        interactionSource = interactionSource,
        shape = RoundedCornerShape(TradigooRadius.lg),
        elevation = ButtonDefaults.buttonElevation(
            defaultElevation = TradigooElevation.none,
            pressedElevation = TradigooElevation.none
        ),
        colors = ButtonDefaults.buttonColors(
            containerColor = containerColor,
            contentColor = contentColor,
            disabledContainerColor = TradigooBorderStrong,
            disabledContentColor = TradigooSurface
        ),
        contentPadding = PaddingValues(horizontal = TradigooSpacing.lg),
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .scale(scale)
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                color = contentColor,
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp
            )
        } else {
            if (leadingIcon != null) {
                Icon(
                    imageVector = leadingIcon,
                    contentDescription = null,
                    modifier = Modifier.size(TradigooIconSize.md)
                )
                Spacer(modifier = Modifier.width(TradigooSpacing.sm))
            }
            Text(
                text = text,
                style = MaterialTheme.typography.labelLarge,
                color = contentColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Backward-compatible primary button wrapper. Defaults to restrained solid navy feel.
 */
@Composable
fun TradigooGradientButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isLoading: Boolean = false,
    gradient: Brush = SolidColor(TradigooNavy)
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled && !isLoading) 0.985f else 1f,
        animationSpec = tween(durationMillis = 100),
        label = "button_press"
    )

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(TradigooControlHeight.primaryButton)
            .scale(scale)
            .clip(RoundedCornerShape(TradigooRadius.lg))
            .background(
                if (enabled) gradient else SolidColor(TradigooBorderStrong)
            )
            .clickable(
                interactionSource = interactionSource,
                indication = ripple(color = Color.White.copy(alpha = 0.25f)),
                enabled = enabled && !isLoading,
                onClick = onClick
            ),
        contentAlignment = Alignment.Center
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                color = TradigooSurface,
                modifier = Modifier.size(20.dp),
                strokeWidth = 2.dp
            )
        } else {
            Text(
                text = text,
                style = MaterialTheme.typography.labelLarge,
                color = TradigooSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Secondary outlined button with crisp hairline border and clean charcoal/navy label.
 */
@Composable
fun TradigooOutlineButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    borderColor: Color = TradigooCardBorder,
    contentColor: Color = TradigooTextPrimary,
    leadingIcon: ImageVector? = null,
    height: Dp = TradigooControlHeight.primaryButton
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier
            .fillMaxWidth()
            .height(height),
        shape = RoundedCornerShape(TradigooRadius.lg),
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = TradigooSurface,
            contentColor = contentColor,
            disabledContainerColor = TradigooSurfaceSubtle,
            disabledContentColor = TradigooTextDisabled
        ),
        border = BorderStroke(TradigooBorder.standard, if (enabled) borderColor else TradigooDivider),
        contentPadding = PaddingValues(horizontal = TradigooSpacing.lg)
    ) {
        if (leadingIcon != null) {
            Icon(
                imageVector = leadingIcon,
                contentDescription = null,
                modifier = Modifier.size(TradigooIconSize.md)
            )
            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
        }
        Text(
            text = text,
            style = MaterialTheme.typography.labelLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * Compact inline button used on product cards (e.g., "ADD", "Source", "Edit").
 */
@Composable
fun TradigooCompactButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    outlined: Boolean = false,
    containerColor: Color = TradigooNavy,
    contentColor: Color = if (outlined) TradigooNavy else TradigooSurface
) {
    val shape = RoundedCornerShape(TradigooRadius.sm)
    if (outlined) {
        OutlinedButton(
            onClick = onClick,
            enabled = enabled,
            shape = shape,
            border = BorderStroke(TradigooBorder.standard, TradigooNavy.copy(alpha = 0.28f)),
            colors = ButtonDefaults.outlinedButtonColors(
                containerColor = TradigooSurface,
                contentColor = contentColor
            ),
            contentPadding = PaddingValues(horizontal = TradigooSpacing.md, vertical = 0.dp),
            modifier = modifier.height(TradigooControlHeight.compact)
        ) {
            Text(
                text = text,
                style = MaterialTheme.typography.labelMedium,
                color = contentColor,
                maxLines = 1,
                softWrap = false
            )
        }
    } else {
        Button(
            onClick = onClick,
            enabled = enabled,
            shape = shape,
            elevation = ButtonDefaults.buttonElevation(0.dp, 0.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = containerColor,
                contentColor = contentColor
            ),
            contentPadding = PaddingValues(horizontal = TradigooSpacing.md, vertical = 0.dp),
            modifier = modifier.height(TradigooControlHeight.compact)
        ) {
            Text(
                text = text,
                style = MaterialTheme.typography.labelMedium,
                color = contentColor,
                maxLines = 1,
                softWrap = false
            )
        }
    }
}

@Composable
fun GoogleSignInButton(
    text: String = "Continue with Google",
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isLoading: Boolean = false
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (isPressed && enabled && !isLoading) 0.985f else 1f,
        animationSpec = tween(durationMillis = 100),
        label = "google_button_press"
    )

    OutlinedButton(
        onClick = onClick,
        enabled = enabled && !isLoading,
        interactionSource = interactionSource,
        modifier = modifier
            .fillMaxWidth()
            .height(TradigooControlHeight.primaryButton)
            .scale(scale),
        shape = RoundedCornerShape(TradigooRadius.lg),
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = TradigooSurface,
            contentColor = TradigooTextPrimary,
            disabledContainerColor = TradigooSurfaceElevated,
            disabledContentColor = TradigooTextDisabled
        ),
        border = BorderStroke(TradigooBorder.standard, TradigooCardBorder),
        contentPadding = PaddingValues(horizontal = TradigooSpacing.lg)
    ) {
        if (isLoading) {
            CircularProgressIndicator(
                color = TradigooNavy,
                modifier = Modifier.size(18.dp),
                strokeWidth = 2.dp
            )
            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
            Text(
                text = "Connecting with Google...",
                style = MaterialTheme.typography.labelLarge,
                color = TradigooTextSecondary
            )
        } else {
            Image(
                painter = painterResource(id = R.drawable.ic_google_logo),
                contentDescription = "Google",
                modifier = Modifier.size(TradigooIconSize.md)
            )
            Spacer(modifier = Modifier.width(TradigooSpacing.md))
            Text(
                text = text,
                style = MaterialTheme.typography.labelLarge,
                color = TradigooTextPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
