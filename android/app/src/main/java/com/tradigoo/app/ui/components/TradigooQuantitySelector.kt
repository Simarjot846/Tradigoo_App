package com.tradigoo.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.ui.theme.*

/**
 * Standardized Tradigoo quantity control: [ − ] [ editable numeric input ] [ + ]
 * Strictly enforces MOQ and optional max stock.
 */
@Composable
fun TradigooQuantitySelector(
    quantity: Int,
    min: Int = 1,
    max: Int = 1_000_000,
    unit: String? = null,
    enabled: Boolean = true,
    compact: Boolean = false,
    onQuantityChange: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val safeMin = min.coerceAtLeast(1)
    val safeMax = max.coerceAtLeast(safeMin)
    var draftText by remember(quantity) { mutableStateOf(quantity.toString()) }
    var isFocused by remember { mutableStateOf(false) }

    val controlHeight = if (compact) 30.dp else TradigooControlHeight.stepper
    val btnWidth = if (compact) 30.dp else 34.dp

    fun clamp(raw: Int): Int = raw.coerceIn(safeMin, safeMax)

    fun commitDraft() {
        val parsed = draftText.toIntOrNull()
        val resolved = if (parsed == null) safeMin else clamp(parsed)
        draftText = resolved.toString()
        if (resolved != quantity) {
            onQuantityChange(resolved)
        }
    }

    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .clip(RoundedCornerShape(TradigooRadius.sm))
            .background(TradigooSurface)
            .border(TradigooBorder.standard, TradigooCardBorder, RoundedCornerShape(TradigooRadius.sm))
            .height(controlHeight)
    ) {
        val canDecrement = enabled && quantity > safeMin
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .width(btnWidth)
                .fillMaxHeight()
                .clickable(enabled = canDecrement) {
                    val next = clamp(quantity - 1)
                    draftText = next.toString()
                    onQuantityChange(next)
                }
        ) {
            Text(
                text = "−",
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.Bold,
                    fontSize = if (compact) 15.sp else 17.sp
                ),
                color = if (canDecrement) TradigooNavy else TradigooTextDisabled
            )
        }

        VerticalDivider(color = TradigooDivider, modifier = Modifier.fillMaxHeight())

        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .widthIn(min = if (compact) 42.dp else 52.dp, max = if (compact) 68.dp else 88.dp)
                .fillMaxHeight()
                .background(TradigooSurfaceSubtle)
                .padding(horizontal = TradigooSpacing.xs)
        ) {
            BasicTextField(
                value = draftText,
                onValueChange = { incoming ->
                    draftText = incoming.filter(Char::isDigit).take(7)
                },
                enabled = enabled,
                singleLine = true,
                textStyle = TradigooTextStyles.numericInput.copy(
                    textAlign = TextAlign.Center,
                    fontSize = if (compact) 12.sp else 13.sp
                ),
                cursorBrush = SolidColor(TradigooNavy),
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Number,
                    imeAction = ImeAction.Done
                ),
                keyboardActions = KeyboardActions(
                    onDone = { commitDraft() }
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .onFocusChanged { focusState ->
                        if (isFocused && !focusState.isFocused) {
                            commitDraft()
                        }
                        isFocused = focusState.isFocused
                    }
            )
        }

        VerticalDivider(color = TradigooDivider, modifier = Modifier.fillMaxHeight())

        val canIncrement = enabled && quantity < safeMax
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .width(btnWidth)
                .fillMaxHeight()
                .clickable(enabled = canIncrement) {
                    val next = clamp(quantity + 1)
                    draftText = next.toString()
                    onQuantityChange(next)
                }
        ) {
            Text(
                text = "+",
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.Bold,
                    fontSize = if (compact) 15.sp else 17.sp
                ),
                color = if (canIncrement) TradigooNavy else TradigooTextDisabled
            )
        }

        if (!unit.isNullOrBlank()) {
            VerticalDivider(color = TradigooDivider, modifier = Modifier.fillMaxHeight())
            Text(
                text = unit,
                style = MaterialTheme.typography.labelSmall,
                color = TradigooTextSecondary,
                modifier = Modifier.padding(horizontal = TradigooSpacing.sm)
            )
        }
    }
}
