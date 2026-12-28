package com.tradigoo.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tradigoo.app.ui.theme.*

/**
 * Standardized Tradigoo quantity control: [ − ] [ editable numeric input ] [ + ]
 * Strictly enforces MOQ and optional max stock. No +10 / -10 / +100 shortcuts.
 */
@Composable
fun TradigooQuantitySelector(
    quantity: Int,
    min: Int = 1,
    max: Int = 1_000_000,
    unit: String? = null,
    enabled: Boolean = true,
    onQuantityChange: (Int) -> Unit,
    modifier: Modifier = Modifier
) {
    val safeMin = min.coerceAtLeast(1)
    val safeMax = max.coerceAtLeast(safeMin)
    var draftText by remember(quantity) { mutableStateOf(quantity.toString()) }
    var isFocused by remember { mutableStateOf(false) }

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
            .clip(RoundedCornerShape(10.dp))
            .background(TradigooSurface)
            .border(1.dp, TradigooCardBorder, RoundedCornerShape(10.dp))
            .height(38.dp)
    ) {
        TextButton(
            enabled = enabled && quantity > safeMin,
            onClick = {
                val next = clamp(quantity - 1)
                draftText = next.toString()
                onQuantityChange(next)
            },
            contentPadding = PaddingValues(0.dp),
            modifier = Modifier
                .width(38.dp)
                .fillMaxHeight()
        ) {
            Text(
                text = "−",
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                color = if (enabled && quantity > safeMin) TradigooTextPrimary else TradigooTextTertiary
            )
        }

        VerticalDivider(color = TradigooCardBorder, modifier = Modifier.fillMaxHeight())

        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .widthIn(min = 56.dp, max = 96.dp)
                .fillMaxHeight()
                .background(TradigooBackground)
                .padding(horizontal = 6.dp)
        ) {
            BasicTextField(
                value = draftText,
                onValueChange = { incoming ->
                    val digitsOnly = incoming.filter(Char::isDigit).take(7)
                    draftText = digitsOnly
                },
                enabled = enabled,
                singleLine = true,
                textStyle = TextStyle(
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = TradigooTextPrimary,
                    textAlign = TextAlign.Center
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

        VerticalDivider(color = TradigooCardBorder, modifier = Modifier.fillMaxHeight())

        TextButton(
            enabled = enabled && quantity < safeMax,
            onClick = {
                val next = clamp(quantity + 1)
                draftText = next.toString()
                onQuantityChange(next)
            },
            contentPadding = PaddingValues(0.dp),
            modifier = Modifier
                .width(38.dp)
                .fillMaxHeight()
        ) {
            Text(
                text = "+",
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                color = if (enabled && quantity < safeMax) TradigooTextPrimary else TradigooTextTertiary
            )
        }

        if (!unit.isNullOrBlank()) {
            VerticalDivider(color = TradigooCardBorder, modifier = Modifier.fillMaxHeight())
            Text(
                text = unit,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                color = TradigooTextSecondary,
                modifier = Modifier.padding(horizontal = 8.dp)
            )
        }
    }
}
