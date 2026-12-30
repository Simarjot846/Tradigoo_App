package com.tradigoo.app.ui.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.tradigoo.app.ui.theme.*

@Composable
fun rememberTradigooShimmerBrush(): Brush {
    val transition = rememberInfiniteTransition(label = "tradigoo_shimmer")
    val translate by transition.animateFloat(
        initialValue = 0f,
        targetValue = 900f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1100, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_translate"
    )
    return Brush.linearGradient(
        colors = listOf(TradigooShimmerBase, TradigooShimmerHighlight, TradigooShimmerBase),
        start = Offset(translate - 300f, 0f),
        end = Offset(translate, 220f)
    )
}

@Composable
fun SkeletonBlock(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = TradigooRadius.xs
) {
    val brush = rememberTradigooShimmerBrush()
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(cornerRadius))
            .background(brush)
    )
}

@Composable
fun ProductGridSkeleton(
    rows: Int = 2,
    modifier: Modifier = Modifier
) {
    val brush = rememberTradigooShimmerBrush()
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
    ) {
        repeat(rows) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
            ) {
                repeat(2) {
                    Surface(
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        color = TradigooSurface,
                        border = BorderStroke(TradigooBorder.hairline, TradigooCardBorder),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(modifier = Modifier.padding(TradigooSpacing.xs)) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(1.08f)
                                    .clip(RoundedCornerShape(TradigooRadius.md))
                                    .background(brush)
                            )
                            Column(
                                modifier = Modifier.padding(TradigooSpacing.sm),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Box(Modifier.fillMaxWidth(0.4f).height(8.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                                Box(Modifier.fillMaxWidth(0.9f).height(12.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                                Box(Modifier.fillMaxWidth(0.6f).height(10.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                                Spacer(Modifier.height(4.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Box(Modifier.width(54.dp).height(14.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                                    Box(Modifier.width(46.dp).height(24.dp).clip(RoundedCornerShape(6.dp)).background(brush))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ProductListSkeleton(
    count: Int = 4,
    modifier: Modifier = Modifier
) {
    val brush = rememberTradigooShimmerBrush()
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(TradigooSpacing.listGap)
    ) {
        repeat(count) {
            Surface(
                shape = RoundedCornerShape(TradigooRadius.lg),
                color = TradigooSurface,
                border = BorderStroke(TradigooBorder.hairline, TradigooCardBorder),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(modifier = Modifier.padding(TradigooSpacing.cardPaddingCompact)) {
                    Box(
                        modifier = Modifier
                            .size(84.dp)
                            .clip(RoundedCornerShape(TradigooRadius.md))
                            .background(brush)
                    )
                    Spacer(modifier = Modifier.width(TradigooSpacing.md))
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(Modifier.fillMaxWidth(0.45f).height(9.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                        Box(Modifier.fillMaxWidth(0.85f).height(13.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                        Box(Modifier.fillMaxWidth(0.6f).height(10.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Box(Modifier.width(72.dp).height(16.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                            Box(Modifier.width(56.dp).height(28.dp).clip(RoundedCornerShape(8.dp)).background(brush))
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun DashboardKpiSkeleton(modifier: Modifier = Modifier) {
    val brush = rememberTradigooShimmerBrush()
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
    ) {
        repeat(2) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(TradigooSpacing.gridGutter)
            ) {
                repeat(2) {
                    Surface(
                        shape = RoundedCornerShape(TradigooRadius.lg),
                        color = TradigooSurface,
                        border = BorderStroke(TradigooBorder.hairline, TradigooCardBorder),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(
                            modifier = Modifier.padding(TradigooSpacing.cardPadding),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Box(Modifier.fillMaxWidth(0.55f).height(10.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                            Box(Modifier.fillMaxWidth(0.75f).height(20.dp).clip(RoundedCornerShape(4.dp)).background(brush))
                        }
                    }
                }
            }
        }
    }
}
