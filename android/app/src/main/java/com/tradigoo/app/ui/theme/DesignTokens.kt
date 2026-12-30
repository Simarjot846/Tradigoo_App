package com.tradigoo.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.ui.unit.dp

/**
 * Centralized spacing tokens for consistent rhythm across all Tradigoo screens.
 */
object TradigooSpacing {
    val xxs = 2.dp
    val xs = 4.dp
    val sm = 8.dp
    val md = 12.dp
    val lg = 16.dp
    val xl = 20.dp
    val xxl = 24.dp
    val xxxl = 32.dp

    val screenHorizontal = 16.dp
    val screenVertical = 12.dp
    val sectionGap = 20.dp
    val cardPaddingCompact = 10.dp
    val cardPadding = 12.dp
    val cardPaddingLarge = 16.dp
    val gridGutter = 10.dp
    val listGap = 10.dp
    val chipGap = 8.dp
}

/**
 * Restrained corner-radius system (no overly bubbly 22dp+ routine cards).
 */
object TradigooRadius {
    val xs = 6.dp
    val sm = 8.dp
    val md = 10.dp
    val lg = 12.dp
    val xl = 14.dp
    val sheet = 20.dp
    val pill = 999.dp
}

/**
 * Flat-first elevation hierarchy using hairline borders before shadows.
 */
object TradigooElevation {
    val none = 0.dp
    val subtle = 1.dp
    val raised = 2.dp
    val bar = 4.dp
    val floating = 6.dp
}

object TradigooBorder {
    val hairline = 0.75.dp
    val standard = 1.dp
    val emphasis = 1.5.dp
}

object TradigooIconSize {
    val xxs = 12.dp
    val xs = 14.dp
    val sm = 16.dp
    val md = 18.dp
    val lg = 20.dp
    val xl = 24.dp
    val empty = 44.dp
}

object TradigooControlHeight {
    val compact = 32.dp
    val stepper = 34.dp
    val inlineButton = 38.dp
    val searchBar = 44.dp
    val primaryButton = 48.dp
    val topBar = 52.dp
    val bottomBar = 64.dp
    val minTouchTarget = 48.dp
}

val TradigooShapes = Shapes(
    extraSmall = RoundedCornerShape(TradigooRadius.xs),
    small = RoundedCornerShape(TradigooRadius.sm),
    medium = RoundedCornerShape(TradigooRadius.lg),
    large = RoundedCornerShape(TradigooRadius.xl),
    extraLarge = RoundedCornerShape(TradigooRadius.sheet)
)
