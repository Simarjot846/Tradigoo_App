package com.tradigoo.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.tradigoo.app.ui.theme.*

/**
 * Standard flat surface container with subtle hairline border and consistent radius.
 * Avoids heavy shadows and nested card clutter.
 */
@Composable
fun TradigooCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = TradigooRadius.lg,
    containerColor: Color = TradigooSurface,
    borderColor: Color = TradigooCardBorder,
    borderWidth: Dp = TradigooBorder.hairline,
    contentPadding: PaddingValues = PaddingValues(TradigooSpacing.cardPadding),
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(cornerRadius)
    if (onClick != null) {
        Surface(
            onClick = onClick,
            modifier = modifier,
            shape = shape,
            color = containerColor,
            border = BorderStroke(borderWidth, borderColor),
            shadowElevation = TradigooElevation.none
        ) {
            Column(modifier = Modifier.padding(contentPadding), content = content)
        }
    } else {
        Surface(
            modifier = modifier,
            shape = shape,
            color = containerColor,
            border = BorderStroke(borderWidth, borderColor),
            shadowElevation = TradigooElevation.none
        ) {
            Column(modifier = Modifier.padding(contentPadding), content = content)
        }
    }
}

/**
 * Consistent section title row with optional subtitle and trailing action link.
 */
@Composable
fun TradigooSectionHeader(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    actionText: String? = null,
    onActionClick: (() -> Unit)? = null
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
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
        if (!actionText.isNullOrBlank() && onActionClick != null) {
            Spacer(modifier = Modifier.width(TradigooSpacing.sm))
            Text(
                text = actionText,
                style = MaterialTheme.typography.labelMedium,
                color = TradigooGoldDark,
                maxLines = 1,
                softWrap = false,
                modifier = Modifier
                    .clip(RoundedCornerShape(TradigooRadius.xs))
                    .clickable { onActionClick() }
                    .padding(horizontal = TradigooSpacing.xs, vertical = TradigooSpacing.xs)
            )
        }
    }
}

/**
 * Compact Blinkit/Zepto-style search bar.
 * Set [readOnly] = true and pass [onClick] to use as a homepage search trigger.
 */
@Composable
fun TradigooSearchField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    readOnly: Boolean = false,
    onClick: (() -> Unit)? = null,
    onSearchAction: (() -> Unit)? = null,
    trailingContent: @Composable (() -> Unit)? = null
) {
    val shape = RoundedCornerShape(TradigooRadius.lg)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(TradigooControlHeight.searchBar)
            .clip(shape)
            .background(TradigooSurface)
            .border(TradigooBorder.standard, TradigooCardBorder, shape)
            .then(
                if (readOnly && onClick != null) Modifier.clickable { onClick() }
                else Modifier
            )
            .padding(horizontal = TradigooSpacing.md),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            imageVector = Icons.Outlined.Search,
            contentDescription = "Search",
            tint = TradigooNavy,
            modifier = Modifier.size(TradigooIconSize.md)
        )
        Spacer(modifier = Modifier.width(TradigooSpacing.sm))
        Box(
            modifier = Modifier.weight(1f),
            contentAlignment = Alignment.CenterStart
        ) {
            if (readOnly) {
                Text(
                    text = value.ifBlank { placeholder },
                    style = MaterialTheme.typography.bodyMedium,
                    color = if (value.isBlank()) TradigooTextTertiary else TradigooTextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            } else {
                if (value.isEmpty()) {
                    Text(
                        text = placeholder,
                        style = MaterialTheme.typography.bodyMedium,
                        color = TradigooTextTertiary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                BasicTextField(
                    value = value,
                    onValueChange = onValueChange,
                    singleLine = true,
                    textStyle = MaterialTheme.typography.bodyLarge,
                    cursorBrush = SolidColor(TradigooNavy),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { onSearchAction?.invoke() }),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
        if (!readOnly && value.isNotEmpty()) {
            IconButton(
                onClick = { onValueChange("") },
                modifier = Modifier.size(28.dp)
            ) {
                Icon(
                    imageVector = Icons.Default.Close,
                    contentDescription = "Clear search",
                    tint = TradigooTextTertiary,
                    modifier = Modifier.size(TradigooIconSize.sm)
                )
            }
        }
        if (trailingContent != null) {
            Spacer(modifier = Modifier.width(TradigooSpacing.xs))
            trailingContent()
        }
    }
}

/**
 * Slim restrained notice/trust strip (replaces heavy multi-line alert boxes).
 */
@Composable
fun TradigooInfoStrip(
    text: String,
    icon: ImageVector,
    modifier: Modifier = Modifier,
    containerColor: Color = TradigooSurfaceSubtle,
    borderColor: Color = TradigooDivider,
    contentColor: Color = TradigooTextSecondary,
    iconTint: Color = TradigooNavy
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(TradigooRadius.md))
            .background(containerColor)
            .border(TradigooBorder.hairline, borderColor, RoundedCornerShape(TradigooRadius.md))
            .padding(horizontal = TradigooSpacing.md, vertical = TradigooSpacing.sm),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.sm)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = iconTint,
            modifier = Modifier.size(TradigooIconSize.sm)
        )
        Text(
            text = text,
            style = MaterialTheme.typography.bodySmall,
            color = contentColor,
            modifier = Modifier.weight(1f)
        )
    }
}
