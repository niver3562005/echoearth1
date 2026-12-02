package com.example.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.model.DataOrigin
import com.example.data.model.ObservationCategory
import com.example.data.model.ReviewStatus
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.AmberReview
import com.example.ui.theme.AmberReviewContainer
import com.example.ui.theme.CanopyOutline
import com.example.ui.theme.CanopyOutlineSubtle
import com.example.ui.theme.DeepCanopyContainer
import com.example.ui.theme.ForestEmerald
import com.example.ui.theme.SignalCoral
import com.example.ui.theme.SignalCoralContainer
import com.example.ui.theme.SignalSky

@Composable
fun DataOriginBadge(
    origin: DataOrigin,
    modifier: Modifier = Modifier
) {
    val (bgColor, textColor, borderColor) = when (origin) {
        DataOrigin.CONTROLLED_SAMPLE -> Triple(
            AmberReviewContainer,
            AmberReview,
            AmberReview.copy(alpha = 0.45f)
        )
        DataOrigin.LIVE_GEMINI -> Triple(
            DeepCanopyContainer,
            ForestEmerald,
            ForestEmerald.copy(alpha = 0.55f)
        )
        DataOrigin.MANUAL_FALLBACK -> Triple(
            SignalSky.copy(alpha = 0.14f),
            SignalSky,
            SignalSky.copy(alpha = 0.45f)
        )
    }

    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(6.dp),
        color = bgColor,
        border = BorderStroke(1.dp, borderColor)
    ) {
        Text(
            text = origin.badgeLabel,
            style = MaterialTheme.typography.labelSmall,
            color = textColor,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
        )
    }
}

@Composable
fun ReviewStatusBadge(
    status: ReviewStatus,
    modifier: Modifier = Modifier
) {
    val (bgColor, fgColor) = when (status) {
        ReviewStatus.PENDING_HUMAN_REVIEW -> AmberReviewContainer to AmberReview
        ReviewStatus.IN_REVIEW -> SignalSky.copy(alpha = 0.14f) to SignalSky
        ReviewStatus.HUMAN_VERIFIED -> DeepCanopyContainer to ForestEmerald
        ReviewStatus.NEEDS_MORE_EVIDENCE -> SignalCoralContainer to SignalCoral
    }

    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(6.dp),
        color = bgColor
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(6.dp)
                    .clip(CircleShape)
                    .background(fgColor)
            )
            Text(
                text = status.label,
                style = MaterialTheme.typography.labelSmall,
                color = fgColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun CategoryBadge(
    category: ObservationCategory,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(6.dp),
        color = category.accentColor.copy(alpha = 0.14f),
        border = BorderStroke(1.dp, category.accentColor.copy(alpha = 0.35f))
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(6.dp)
                    .clip(CircleShape)
                    .background(category.accentColor)
            )
            Text(
                text = category.shortLabel,
                style = MaterialTheme.typography.labelSmall,
                color = category.accentColor,
                maxLines = 1
            )
        }
    }
}

@Composable
fun TelemetryMetricCard(
    title: String,
    value: String,
    subtitle: String,
    icon: ImageVector,
    accentColor: Color,
    modifier: Modifier = Modifier,
    isHighlighted: Boolean = false,
    onClick: (() -> Unit)? = null
) {
    val borderColor by animateColorAsState(
        targetValue = if (isHighlighted) accentColor else CanopyOutlineSubtle,
        animationSpec = tween(220),
        label = "metricBorder"
    )
    Surface(
        modifier = modifier
            .then(
                if (onClick != null) {
                    Modifier
                        .minimumInteractiveComponentSize()
                        .clip(MaterialTheme.shapes.medium)
                        .clickable(onClick = onClick)
                } else {
                    Modifier
                }
            ),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, borderColor),
        tonalElevation = 2.dp
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                Spacer(modifier = Modifier.width(8.dp))
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(9.dp))
                        .background(accentColor.copy(alpha = 0.14f)),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = accentColor,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            Text(
                text = value,
                style = MaterialTheme.typography.displaySmall,
                color = MaterialTheme.colorScheme.onSurface
            )

            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun ActivityOverviewChart(
    dailyCounts: List<Int>,
    modifier: Modifier = Modifier
) {
    val values = if (dailyCounts.isEmpty()) List(7) { 0 } else dailyCounts
    val maxVal = (values.maxOrNull() ?: 1).coerceAtLeast(2)
    val lineColor = AcousticTeal
    val fillTop = ForestEmerald.copy(alpha = 0.28f)
    val gridColor = CanopyOutline.copy(alpha = 0.35f)
    val dayLabels = listOf("D-6", "D-5", "D-4", "D-3", "D-2", "Yest", "Today")

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = "Environmental Activity Overview",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "7-day observation cadence across Sri Lanka corridors",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                DataOriginBadge(origin = DataOrigin.CONTROLLED_SAMPLE)
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF0A0F0E))
                    .padding(horizontal = 8.dp, vertical = 6.dp)
            ) {
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(132.dp)
                        .padding(top = 8.dp, bottom = 4.dp)
                ) {
                    val w = size.width
                    val h = size.height
                    val topPad = 12f
                    val bottomPad = 12f
                    val chartH = (h - topPad - bottomPad).coerceAtLeast(1f)

                    // Horizontal telemetry grid lines
                    for (i in 0..3) {
                        val y = topPad + (chartH / 3f) * i
                        drawLine(
                            color = gridColor,
                            start = Offset(0f, y),
                            end = Offset(w, y),
                            strokeWidth = 1f
                        )
                    }

                    val stepX = if (values.size > 1) w / (values.size - 1) else w
                    // Vertical telemetry cross-grid lines
                    for (idx in values.indices) {
                        val vx = idx * stepX
                        drawLine(
                            color = gridColor.copy(alpha = 0.22f),
                            start = Offset(vx, topPad),
                            end = Offset(vx, h),
                            strokeWidth = 1f
                        )
                    }

                    val points = values.mapIndexed { idx, count ->
                        val x = idx * stepX
                        val ratio = count.toFloat() / maxVal.toFloat()
                        val y = topPad + chartH * (1f - ratio)
                        Offset(x, y)
                    }

                    if (points.size >= 2) {
                        val strokePath = Path().apply {
                            moveTo(points.first().x, points.first().y)
                            for (i in 1 until points.size) {
                                val prev = points[i - 1]
                                val curr = points[i]
                                val midX = (prev.x + curr.x) / 2f
                                cubicTo(midX, prev.y, midX, curr.y, curr.x, curr.y)
                            }
                        }

                        val fillPath = Path().apply {
                            addPath(strokePath)
                            lineTo(points.last().x, h)
                            lineTo(points.first().x, h)
                            close()
                        }

                        drawPath(
                            path = fillPath,
                            brush = Brush.verticalGradient(
                                colors = listOf(fillTop, AcousticTeal.copy(alpha = 0.08f), Color.Transparent),
                                startY = topPad,
                                endY = h
                            )
                        )

                        // Luminous outer telemetry glow
                        drawPath(
                            path = strokePath,
                            color = AcousticTeal.copy(alpha = 0.22f),
                            style = Stroke(width = 11f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                        )

                        drawPath(
                            path = strokePath,
                            color = lineColor,
                            style = Stroke(width = 4f, cap = StrokeCap.Round, join = StrokeJoin.Round)
                        )
                    }

                    points.forEach { pt ->
                        drawCircle(
                            color = ForestEmerald.copy(alpha = 0.25f),
                            radius = 12f,
                            center = pt
                        )
                        drawCircle(
                            color = Color(0xFF0A0F0E),
                            radius = 7f,
                            center = pt
                        )
                        drawCircle(
                            color = ForestEmerald,
                            radius = 4.5f,
                            center = pt
                        )
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                dayLabels.take(values.size).forEachIndexed { idx, label ->
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "${values[idx]}",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = label,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun CategoryDistributionPanel(
    counts: Map<ObservationCategory, Int>,
    selectedCategory: ObservationCategory?,
    onSelectCategory: (ObservationCategory?) -> Unit,
    modifier: Modifier = Modifier
) {
    val maxCount = (counts.values.maxOrNull() ?: 1).coerceAtLeast(1)

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Environmental Categories",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Tap any category to filter observations",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (selectedCategory != null) {
                    Surface(
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { onSelectCategory(null) }
                            .testTag("clear_category_filter"),
                        shape = RoundedCornerShape(8.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerHigh
                    ) {
                        Text(
                            text = "Clear Filter",
                            style = MaterialTheme.typography.labelSmall,
                            color = AcousticTeal,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
            }

            ObservationCategory.entries.forEach { category ->
                val count = counts[category] ?: 0
                val isSelected = selectedCategory == category
                val ratio = count.toFloat() / maxCount.toFloat()

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(
                            if (isSelected) category.accentColor.copy(alpha = 0.12f)
                            else Color.Transparent
                        )
                        .clickable {
                            onSelectCategory(if (isSelected) null else category)
                        }
                        .padding(horizontal = 8.dp, vertical = 8.dp)
                        .testTag("category_row_${category.wireKey}"),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(category.accentColor)
                            )
                            Text(
                                text = category.displayName,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                        Text(
                            text = count.toString(),
                            style = MaterialTheme.typography.labelMedium,
                            color = category.accentColor
                        )
                    }

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(3.dp))
                            .background(MaterialTheme.colorScheme.surfaceContainerHighest)
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth(fraction = ratio.coerceIn(0.06f, 1f))
                                .height(6.dp)
                                .clip(RoundedCornerShape(3.dp))
                                .background(category.accentColor)
                        )
                    }
                }
            }
        }
    }
}

data class SustainabilityMetrics(
    val reserveBufferReports: Int = 0,
    val humanVerificationRatePercent: Int = 0,
    val multimodalCoveragePercent: Int = 0,
    val activeCorridorsCount: Int = 0
)

data class CorridorWatchSummary(
    val name: String,
    val district: String,
    val designation: String,
    val totalReports: Int,
    val pendingReports: Int
)

@Composable
fun SustainabilityImpactPanel(
    metrics: SustainabilityMetrics,
    modifier: Modifier = Modifier
) {
    val verificationSweep = (metrics.humanVerificationRatePercent.coerceIn(0, 100) / 100f) * 180f
    val multimodalSweep = (metrics.multimodalCoveragePercent.coerceIn(0, 100) / 100f) * 180f

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, ForestEmerald.copy(alpha = 0.35f))
    ) {
        Column(
            modifier = Modifier
                .drawBehind {
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(ForestEmerald.copy(alpha = 0.14f), Color.Transparent),
                            center = Offset(size.width * 0.12f, 0f),
                            radius = size.width * 0.75f
                        )
                    )
                }
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Measurable Conservation Impact",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "Reserve proximity, evidence density & human verification",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = DeepCanopyContainer
                ) {
                    Text(
                        text = "${metrics.activeCorridorsCount} CORRIDORS",
                        style = MaterialTheme.typography.labelSmall,
                        color = ForestEmerald,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            // Semi-circular Verification & Proof Arc Gauge (Akila-inspired)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF0B1110))
                    .padding(14.dp),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .width(126.dp)
                        .height(72.dp),
                    contentAlignment = Alignment.BottomCenter
                ) {
                    Canvas(modifier = Modifier.matchParentSize()) {
                        val strokeW = 14f
                        val arcSize = Size(size.width - strokeW, (size.width - strokeW))
                        val topLeft = Offset(strokeW / 2f, size.height - arcSize.height / 2f)

                        drawArc(
                            color = CanopyOutline.copy(alpha = 0.45f),
                            startAngle = 180f,
                            sweepAngle = 180f,
                            useCenter = false,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = strokeW, cap = StrokeCap.Round)
                        )
                        drawArc(
                            color = AcousticTeal.copy(alpha = 0.35f),
                            startAngle = 180f,
                            sweepAngle = multimodalSweep.coerceAtLeast(8f),
                            useCenter = false,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = strokeW, cap = StrokeCap.Round)
                        )
                        drawArc(
                            color = ForestEmerald,
                            startAngle = 180f,
                            sweepAngle = verificationSweep.coerceAtLeast(8f),
                            useCenter = false,
                            topLeft = topLeft,
                            size = arcSize,
                            style = Stroke(width = strokeW, cap = StrokeCap.Round)
                        )
                    }
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "${metrics.humanVerificationRatePercent}%",
                            style = MaterialTheme.typography.titleLarge,
                            color = ForestEmerald
                        )
                        Text(
                            text = "Verified",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(ForestEmerald)
                        )
                        Text(
                            text = "Human Verified: ${metrics.humanVerificationRatePercent}%",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(AcousticTeal)
                        )
                        Text(
                            text = "Multimodal Proof: ${metrics.multimodalCoveragePercent}%",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                    Text(
                        text = "${metrics.reserveBufferReports} observations within 10 km of Sri Lankan protected reserves.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ImpactMetricTile(
                    label = "Reserve Buffer (≤10km)",
                    value = "${metrics.reserveBufferReports}",
                    hint = "Reports near protected zones",
                    accent = ForestEmerald,
                    modifier = Modifier.weight(1f)
                )
                ImpactMetricTile(
                    label = "Human Verified",
                    value = "${metrics.humanVerificationRatePercent}%",
                    hint = "Confirmed by reviewers",
                    accent = AcousticTeal,
                    modifier = Modifier.weight(1f)
                )
                ImpactMetricTile(
                    label = "Multimodal Proof",
                    value = "${metrics.multimodalCoveragePercent}%",
                    hint = "Photo / Audio + GPS",
                    accent = SignalSky,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun ImpactMetricTile(
    label: String,
    value: String,
    hint: String,
    accent: Color,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(10.dp),
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Column(
            modifier = Modifier.padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = value,
                style = MaterialTheme.typography.headlineSmall,
                color = accent
            )
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = hint,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
fun CorridorWatchlistStrip(
    corridors: List<CorridorWatchSummary>,
    selectedCorridor: String?,
    onSelectCorridor: (String?) -> Unit,
    modifier: Modifier = Modifier
) {
    if (corridors.isEmpty()) return
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Protected Corridor Watchlist",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
            if (selectedCorridor != null) {
                Surface(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .clickable { onSelectCorridor(null) },
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerHigh
                ) {
                    Text(
                        text = "Show All",
                        style = MaterialTheme.typography.labelSmall,
                        color = AcousticTeal,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }
        }

        androidx.compose.foundation.lazy.LazyRow(
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            items(corridors.size) { index ->
                val corridor = corridors[index]
                val isSelected = selectedCorridor == corridor.name
                val verifiedRatio = if (corridor.totalReports > 0) {
                    ((corridor.totalReports - corridor.pendingReports).coerceAtLeast(0)).toFloat() / corridor.totalReports
                } else 0f

                Surface(
                    modifier = Modifier
                        .width(218.dp)
                        .minimumInteractiveComponentSize()
                        .clip(RoundedCornerShape(12.dp))
                        .clickable {
                            onSelectCorridor(if (isSelected) null else corridor.name)
                        }
                        .testTag("corridor_card_${corridor.district}"),
                    shape = RoundedCornerShape(12.dp),
                    color = if (isSelected) DeepCanopyContainer.copy(alpha = 0.7f) else MaterialTheme.colorScheme.surfaceContainer,
                    border = BorderStroke(
                        1.dp,
                        if (isSelected) ForestEmerald else CanopyOutlineSubtle
                    )
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier.size(34.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Canvas(modifier = Modifier.size(34.dp)) {
                                drawArc(
                                    color = AmberReview.copy(alpha = 0.35f),
                                    startAngle = -90f,
                                    sweepAngle = 360f,
                                    useCenter = false,
                                    style = Stroke(width = 5f, cap = StrokeCap.Round)
                                )
                                drawArc(
                                    color = ForestEmerald,
                                    startAngle = -90f,
                                    sweepAngle = (verifiedRatio * 360f).coerceAtLeast(18f),
                                    useCenter = false,
                                    style = Stroke(width = 5f, cap = StrokeCap.Round)
                                )
                            }
                            Text(
                                text = "${corridor.totalReports}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                        }
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(3.dp)
                        ) {
                            Text(
                                text = corridor.district.uppercase(),
                                style = MaterialTheme.typography.labelSmall,
                                color = AcousticTeal
                            )
                            Text(
                                text = corridor.name,
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = if (corridor.pendingReports > 0) {
                                    "${corridor.pendingReports} awaiting review"
                                } else {
                                    "All verified"
                                },
                                style = MaterialTheme.typography.labelSmall,
                                color = if (corridor.pendingReports > 0) AmberReview else ForestEmerald,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun LiveAcousticWaveformCanvas(
    amplitudes: List<Float>,
    modifier: Modifier = Modifier
) {
    val samples = if (amplitudes.isEmpty()) List(24) { 0.08f } else amplitudes
    val emerald = ForestEmerald
    val teal = AcousticTeal
    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(44.dp)
    ) {
        val barCount = samples.size.coerceAtLeast(1)
        val totalW = size.width
        val totalH = size.height
        val slotW = totalW / barCount
        val barW = (slotW * 0.56f).coerceAtLeast(3f)

        samples.forEachIndexed { idx, rawAmp ->
            val amp = rawAmp.coerceIn(0.08f, 1f)
            val barH = (totalH * amp).coerceAtLeast(5f)
            val x = idx * slotW + (slotW - barW) / 2f
            val y = (totalH - barH) / 2f
            drawRoundRect(
                color = if (amp > 0.65f) teal else emerald,
                topLeft = Offset(x, y),
                size = androidx.compose.ui.geometry.Size(barW, barH),
                cornerRadius = androidx.compose.ui.geometry.CornerRadius(barW / 2f, barW / 2f)
            )
        }
    }
}

