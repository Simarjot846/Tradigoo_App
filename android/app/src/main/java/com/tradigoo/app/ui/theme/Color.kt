package com.tradigoo.app.ui.theme

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color

// ---------------------------------------------------------------------------
// Tradigoo Brand Identity — Deep Navy, Elegant Gold, Clean White & Off-White
// ---------------------------------------------------------------------------

// Primary: Deep Navy
val TradigooNavy = Color(0xFF0F1D32)
val TradigooNavySurface = Color(0xFF172A45)
val TradigooNavyLight = Color(0xFF2B4263)
val TradigooNavyBg = Color(0xFFEEF2F7)
val TradigooNavyMuted = Color(0xFFE4EBF3)

// Secondary: Elegant Burnished Gold
val TradigooGold = Color(0xFFC59D2E)
val TradigooGoldDark = Color(0xFF9A7714)
val TradigooGoldLight = Color(0xFFE8C96A)
val TradigooGoldBg = Color(0xFFFCF7E8)
val TradigooGoldBorder = Color(0xFFE7D394)

// Supporting Trust Blue (restrained — links / informational states)
val TradigooBlue = Color(0xFF1E3A8A)
val TradigooBlueDark = Color(0xFF172554)
val TradigooBlueLight = Color(0xFF2563EB)
val TradigooBlueBg = Color(0xFFEFF5FF)

// Legacy Accent alias (kept for compatibility with existing badges/calls)
val TradigooViolet = Color(0xFF3F46B5)
val TradigooVioletDark = Color(0xFF312E81)
val TradigooVioletLight = Color(0xFF6366F1)
val TradigooVioletBg = Color(0xFFEEF2FF)

// Verification & Positive Status: Restrained Emerald
val TradigooEmerald = Color(0xFF0B7A57)
val TradigooEmeraldDark = Color(0xFF086044)
val TradigooEmeraldLight = Color(0xFF34B38A)
val TradigooEmeraldBg = Color(0xFFECF7F3)
val TradigooEmeraldBorder = Color(0xFFB7DFD1)

// Caution / Pending Status: Restrained Amber
val TradigooAmber = Color(0xFFB45309)
val TradigooAmberBg = Color(0xFFFEF6E7)
val TradigooAmberBorder = Color(0xFFF3D6A3)

// Semantic Status Aliases
val StatusSuccess = TradigooEmerald
val StatusSuccessBg = TradigooEmeraldBg
val StatusWarning = TradigooAmber
val StatusWarningBg = TradigooAmberBg
val StatusInfo = TradigooBlue
val StatusInfoBg = TradigooBlueBg
val StatusError = Color(0xFFB91C1C)
val StatusErrorBg = Color(0xFFFEF2F2)
val StatusErrorBorder = Color(0xFFF5C2C2)

// Surfaces & Neutrals (Clean White & Cool Alabaster)
val TradigooBackground = Color(0xFFF6F7F9)
val TradigooSurface = Color(0xFFFFFFFF)
val TradigooSurfaceSubtle = Color(0xFFFAFBFD)
val TradigooSurfaceElevated = Color(0xFFF0F2F5)
val TradigooImagePlaceholder = Color(0xFFF3F4F6)

// Hairline Borders & Dividers
val TradigooCardBorder = Color(0xFFE5E8EE)
val TradigooDivider = Color(0xFFECEFF3)
val TradigooBorderStrong = Color(0xFFD1D6DF)

// Typography Neutrals (Dark Charcoal & Accessible Secondary Greys)
val TradigooTextPrimary = Color(0xFF111827)
val TradigooTextSecondary = Color(0xFF4B5563)
val TradigooTextTertiary = Color(0xFF6B7280)
val TradigooTextDisabled = Color(0xFF9CA3AF)
val TradigooOnDark = Color(0xFFFFFFFF)
val TradigooOnDarkMuted = Color(0xFFD1D9E6)

// Compatibility Aliases
val TradigooWarning = StatusWarning
val TradigooWarningBg = TradigooAmberBg
val TradigooError = StatusError
val TradigooErrorBg = StatusErrorBg

// Subtle Skeleton Shimmer Colors
val TradigooShimmerBase = Color(0xFFEBEEF2)
val TradigooShimmerHighlight = Color(0xFFF6F7F9)

// Restrained Brand Brushes (avoid heavy flashy gradients on routine UI)
val TradigooBrandGradient = Brush.horizontalGradient(
    colors = listOf(TradigooNavy, TradigooNavySurface)
)

val TradigooGoldGradient = Brush.horizontalGradient(
    colors = listOf(TradigooGoldDark, TradigooGold)
)

val TradigooCardGradient = Brush.verticalGradient(
    colors = listOf(TradigooNavySurface, TradigooNavy)
)

val TradigooEmeraldGradient = Brush.horizontalGradient(
    colors = listOf(TradigooEmerald, TradigooEmeraldDark)
)

val TradigooBlueGradient = Brush.horizontalGradient(
    colors = listOf(TradigooNavy, TradigooBlue)
)
