package com.tradigoo.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.compose.SubcomposeAsyncImage
import com.tradigoo.app.ui.theme.*
import java.text.NumberFormat
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

@Composable
fun ProductThumbnail(
    imageUrl: String?,
    contentDescription: String,
    size: Dp = 56.dp,
    cornerRadius: Dp = TradigooRadius.md,
    modifier: Modifier = Modifier
) {
    TradigooProductImage(
        imageUrl = imageUrl,
        contentDescription = contentDescription,
        cornerRadius = cornerRadius,
        placeholderIconSize = (size * 0.38f).coerceIn(18.dp, 36.dp),
        modifier = modifier.size(size)
    )
}

/**
 * Aspect-ratio-safe product image container that fills whatever dimensions/aspectRatio
 * the parent layout supplies (e.g. square 1:1 in grids, 56dp thumbnail in rows, hero gallery).
 */
@Composable
fun TradigooProductImage(
    imageUrl: String?,
    contentDescription: String,
    modifier: Modifier = Modifier,
    cornerRadius: Dp = TradigooRadius.md,
    showBorder: Boolean = true,
    contentScale: ContentScale = ContentScale.Crop,
    placeholderIconSize: Dp = 28.dp
) {
    val shape = RoundedCornerShape(cornerRadius)
    Box(
        modifier = modifier
            .clip(shape)
            .background(TradigooImagePlaceholder)
            .then(
                if (showBorder) Modifier.border(TradigooBorder.hairline, TradigooDivider, shape)
                else Modifier
            ),
        contentAlignment = Alignment.Center
    ) {
        if (!imageUrl.isNullOrBlank()) {
            SubcomposeAsyncImage(
                model = imageUrl,
                contentDescription = contentDescription,
                contentScale = contentScale,
                modifier = Modifier.fillMaxSize(),
                loading = {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(TradigooImagePlaceholder),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Inventory2,
                            contentDescription = null,
                            tint = TradigooTextDisabled,
                            modifier = Modifier.size(placeholderIconSize)
                        )
                    }
                },
                error = {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(TradigooImagePlaceholder),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Inventory2,
                            contentDescription = null,
                            tint = TradigooTextTertiary.copy(alpha = 0.6f),
                            modifier = Modifier.size(placeholderIconSize)
                        )
                    }
                }
            )
        } else {
            Icon(
                imageVector = Icons.Outlined.Inventory2,
                contentDescription = contentDescription,
                tint = TradigooTextTertiary.copy(alpha = 0.6f),
                modifier = Modifier.size(placeholderIconSize)
            )
        }
    }
}

fun formatInr(amount: Double): String {
    return try {
        val formatter = NumberFormat.getCurrencyInstance(Locale("en", "IN"))
        formatter.maximumFractionDigits = if (amount % 1.0 == 0.0) 0 else 2
        formatter.format(amount)
    } catch (_: Exception) {
        "₹${amount.toInt()}"
    }
}

fun formatCompactInr(amount: Double): String {
    return when {
        amount >= 1_00_00_000 -> String.format(Locale("en", "IN"), "₹%.2fCr", amount / 1_00_00_000.0)
        amount >= 1_00_000 -> String.format(Locale("en", "IN"), "₹%.2fL", amount / 1_00_000.0)
        amount >= 1_000 -> formatInr(amount)
        else -> formatInr(amount)
    }
}

fun formatIsoDate(isoString: String?): String {
    if (isoString.isNullOrBlank()) return ""
    return try {
        val instant = try {
            Instant.parse(isoString)
        } catch (_: Exception) {
            OffsetDateTime.parse(isoString).toInstant()
        }
        val local = instant.atZone(ZoneId.systemDefault())
        DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH).format(local)
    } catch (_: Exception) {
        isoString.take(16).replace("T", " ")
    }
}

fun formatShortDate(isoString: String?): String {
    if (isoString.isNullOrBlank()) return ""
    return try {
        val instant = try {
            Instant.parse(isoString)
        } catch (_: Exception) {
            OffsetDateTime.parse(isoString).toInstant()
        }
        val local = instant.atZone(ZoneId.systemDefault())
        DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH).format(local)
    } catch (_: Exception) {
        isoString.take(10)
    }
}
