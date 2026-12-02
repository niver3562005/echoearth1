package com.example.ui.screens.dashboard

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.Category
import androidx.compose.material.icons.outlined.Clear
import androidx.compose.material.icons.outlined.Hub
import androidx.compose.material.icons.outlined.PendingActions
import androidx.compose.material.icons.outlined.Radar
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Sensors
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.R
import com.example.data.model.DataOrigin
import com.example.data.model.RecurringPattern
import com.example.data.repository.FirestoreObservationRepository
import com.example.ui.components.ActivityOverviewChart
import com.example.ui.components.CategoryBadge
import com.example.ui.components.CategoryDistributionPanel
import com.example.ui.components.CorridorWatchlistStrip
import com.example.ui.components.DataOriginBadge
import com.example.ui.components.ObservationCard
import com.example.ui.components.ObservationDetailSheet
import com.example.ui.components.SustainabilityImpactPanel
import com.example.ui.components.TelemetryMetricCard
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.AmberReview
import com.example.ui.theme.CanopyOutline
import com.example.ui.theme.CanopyOutlineSubtle
import com.example.ui.theme.ForestEmerald
import com.example.ui.theme.ObsidianCanvas
import com.example.ui.theme.SignalCoral
import com.example.ui.theme.SignalSky

@Composable
fun DashboardScreen(
    currentUserId: String,
    onNavigateToMap: () -> Unit,
    onNavigateToSubmit: () -> Unit,
    onNavigateToMemory: () -> Unit,
    onNavigateToEvidence: () -> Unit,
    modifier: Modifier = Modifier
) {
    val viewModel: DashboardViewModel = viewModel(
        key = currentUserId,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY])
                DashboardViewModel(
                    firestoreRepository = FirestoreObservationRepository(app),
                    currentUserId = currentUserId
                )
            }
        }
    )
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val isWide = maxWidth >= 720.dp

        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .testTag("dashboard_list"),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            state.errorMessage?.let { err ->
                item(key = "error_banner") {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.small,
                        color = SignalCoral.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, SignalCoral.copy(alpha = 0.45f))
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = err,
                                style = MaterialTheme.typography.bodySmall,
                                color = SignalCoral,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(onClick = viewModel::dismissError) {
                                Icon(Icons.Outlined.Clear, contentDescription = "Dismiss error", tint = SignalCoral)
                            }
                        }
                    }
                }
            }

            item(key = "hero_banner") {
                HeroIntelligenceBanner(
                    sampleCount = state.controlledSampleCount,
                    liveCount = state.liveObservationCount,
                    onSubmitClick = onNavigateToSubmit,
                    onMapClick = onNavigateToMap
                )
            }

            item(key = "kpi_grid") {
                DashboardKpiSection(
                    state = state,
                    isWide = isWide,
                    onTogglePendingFilter = { viewModel.togglePendingOnly() },
                    onNavigateToMemory = onNavigateToMemory,
                    onClearCategoryFilter = { viewModel.selectCategory(null) }
                )
            }

            item(key = "sustainability_impact") {
                SustainabilityImpactPanel(metrics = state.sustainabilityMetrics)
            }

            item(key = "corridor_watchlist") {
                CorridorWatchlistStrip(
                    corridors = state.corridorWatchlist,
                    selectedCorridor = state.selectedCorridor,
                    onSelectCorridor = viewModel::selectCorridor
                )
            }

            item(key = "analytics_section") {
                if (isWide) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        ActivityOverviewChart(
                            dailyCounts = state.dailyActivityCounts,
                            modifier = Modifier.weight(1f)
                        )
                        CategoryDistributionPanel(
                            counts = state.categoryCounts,
                            selectedCategory = state.selectedCategory,
                            onSelectCategory = viewModel::selectCategory,
                            modifier = Modifier.weight(1f)
                        )
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                        ActivityOverviewChart(dailyCounts = state.dailyActivityCounts)
                        CategoryDistributionPanel(
                            counts = state.categoryCounts,
                            selectedCategory = state.selectedCategory,
                            onSelectCategory = viewModel::selectCategory
                        )
                    }
                }
            }

            item(key = "patterns_preview") {
                RecurringPatternsPreviewSection(
                    patterns = state.recurringPatterns,
                    onViewAllMemory = onNavigateToMemory,
                    onInspectObservation = viewModel::openObservation
                )
            }

            item(key = "recent_header") {
                RecentObservationsHeader(
                    state = state,
                    onSearchChange = viewModel::updateSearchQuery,
                    onTogglePending = viewModel::togglePendingOnly,
                    onClearCategory = { viewModel.selectCategory(null) },
                    onClearCorridor = { viewModel.selectCorridor(null) },
                    onNavigateToEvidence = onNavigateToEvidence
                )
            }

            if (state.filteredObservations.isEmpty()) {
                item(key = "empty_filtered") {
                    EmptyObservationsCard(
                        onResetFilters = {
                            viewModel.selectCategory(null)
                            viewModel.selectCorridor(null)
                            viewModel.setPendingOnly(false)
                            viewModel.updateSearchQuery("")
                        }
                    )
                }
            } else {
                items(
                    items = state.filteredObservations,
                    key = { it.id }
                ) { observation ->
                    ObservationCard(
                        observation = observation,
                        onClick = { viewModel.openObservation(observation.id) }
                    )
                }
            }

            item(key = "responsible_ai_footer") {
                ResponsibleAiNoticeBanner()
            }
        }
    }

    state.selectedObservation?.let { selected ->
        ObservationDetailSheet(
            observation = selected,
            onDismiss = viewModel::closeObservation,
            onUpdateReviewStatus = { id, status, note ->
                viewModel.updateReviewStatus(id, status, note)
            },
            onLogCorrection = { _, correctedCat, newStatus, note ->
                viewModel.logReviewCorrection(selected, correctedCat, newStatus, note)
            }
        )
    }
}

@Composable
private fun HeroIntelligenceBanner(
    sampleCount: Int,
    liveCount: Int,
    onSubmitClick: () -> Unit,
    onMapClick: () -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(210.dp)
        ) {
            AsyncImage(
                model = R.drawable.img_sri_lanka_canopy_banner,
                contentDescription = "Sri Lankan rainforest canopy environmental telemetry banner",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                ObsidianCanvas.copy(alpha = 0.45f),
                                ObsidianCanvas.copy(alpha = 0.88f),
                                ObsidianCanvas.copy(alpha = 0.96f)
                            )
                        )
                    )
            )

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(18.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = ObsidianCanvas.copy(alpha = 0.72f),
                        border = BorderStroke(1.dp, ForestEmerald.copy(alpha = 0.4f))
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Radar,
                                contentDescription = null,
                                tint = ForestEmerald,
                                modifier = Modifier.size(14.dp)
                            )
                            Text(
                                text = "SRI LANKA ECOLOGICAL TELEMETRY",
                                style = MaterialTheme.typography.labelSmall,
                                color = ForestEmerald
                            )
                        }
                    }

                    DataOriginBadge(
                        origin = if (liveCount > 0) DataOrigin.LIVE_GEMINI else DataOrigin.CONTROLLED_SAMPLE
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Listen to the environment. Understand its changes. Protect what matters.",
                        style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "$liveCount live Firestore reports · $sampleCount controlled sample baselines",
                        style = MaterialTheme.typography.bodySmall,
                        color = AcousticTeal
                    )
                }

                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable(onClick = onSubmitClick)
                            .testTag("hero_submit_cta"),
                        shape = RoundedCornerShape(10.dp),
                        color = ForestEmerald
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = "Submit Field Report",
                                style = MaterialTheme.typography.labelLarge,
                                color = ObsidianCanvas
                            )
                            Icon(
                                imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
                                contentDescription = null,
                                tint = ObsidianCanvas,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }

                    Surface(
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable(onClick = onMapClick)
                            .testTag("hero_map_cta"),
                        shape = RoundedCornerShape(10.dp),
                        color = ObsidianCanvas.copy(alpha = 0.78f),
                        border = BorderStroke(1.dp, CanopyOutline)
                    ) {
                        Text(
                            text = "Explore Live Map",
                            style = MaterialTheme.typography.labelLarge,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DashboardKpiSection(
    state: DashboardUiState,
    isWide: Boolean,
    onTogglePendingFilter: () -> Unit,
    onNavigateToMemory: () -> Unit,
    onClearCategoryFilter: () -> Unit
) {
    if (isWide) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            TelemetryMetricCard(
                title = "Total Observations",
                value = state.totalObservations.toString(),
                subtitle = "${state.liveObservationCount} live · ${state.controlledSampleCount} sample",
                icon = Icons.Outlined.Sensors,
                accentColor = ForestEmerald,
                modifier = Modifier.weight(1f),
                onClick = onClearCategoryFilter
            )
            TelemetryMetricCard(
                title = "Pending Human Reviews",
                value = state.pendingHumanReviewsCount.toString(),
                subtitle = if (state.showPendingOnly) "Filter active (tap to show all)" else "Tap to filter review queue",
                icon = Icons.Outlined.PendingActions,
                accentColor = AmberReview,
                isHighlighted = state.showPendingOnly,
                modifier = Modifier.weight(1f),
                onClick = onTogglePendingFilter
            )
            TelemetryMetricCard(
                title = "Recurring Patterns",
                value = state.recurringPatternsCount.toString(),
                subtitle = "Spatial-temporal clusters",
                icon = Icons.Outlined.Hub,
                accentColor = AcousticTeal,
                modifier = Modifier.weight(1f),
                onClick = onNavigateToMemory
            )
            TelemetryMetricCard(
                title = "AI Categories",
                value = state.categoryCounts.size.toString(),
                subtitle = "Structured Responsible AI",
                icon = Icons.Outlined.Category,
                accentColor = SignalSky,
                modifier = Modifier.weight(1f)
            )
        }
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                TelemetryMetricCard(
                    title = "Observations",
                    value = state.totalObservations.toString(),
                    subtitle = "${state.liveObservationCount} live · ${state.controlledSampleCount} sample",
                    icon = Icons.Outlined.Sensors,
                    accentColor = ForestEmerald,
                    modifier = Modifier.weight(1f),
                    onClick = onClearCategoryFilter
                )
                TelemetryMetricCard(
                    title = "Pending Review",
                    value = state.pendingHumanReviewsCount.toString(),
                    subtitle = if (state.showPendingOnly) "Filter active" else "Tap to filter",
                    icon = Icons.Outlined.PendingActions,
                    accentColor = AmberReview,
                    isHighlighted = state.showPendingOnly,
                    modifier = Modifier.weight(1f),
                    onClick = onTogglePendingFilter
                )
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                TelemetryMetricCard(
                    title = "Recurring Patterns",
                    value = state.recurringPatternsCount.toString(),
                    subtitle = "Environmental Memory",
                    icon = Icons.Outlined.Hub,
                    accentColor = AcousticTeal,
                    modifier = Modifier.weight(1f),
                    onClick = onNavigateToMemory
                )
                TelemetryMetricCard(
                    title = "AI Categories",
                    value = state.categoryCounts.size.toString(),
                    subtitle = "5 active schemas",
                    icon = Icons.Outlined.Category,
                    accentColor = SignalSky,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun RecurringPatternsPreviewSection(
    patterns: List<RecurringPattern>,
    onViewAllMemory: () -> Unit,
    onInspectObservation: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Possible Recurring Patterns",
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Environmental Memory correlation across live & sample reports",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Surface(
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(onClick = onViewAllMemory)
                    .testTag("btn_open_memory"),
                shape = RoundedCornerShape(8.dp),
                color = MaterialTheme.colorScheme.surfaceContainerHigh
            ) {
                Text(
                    text = "Open Memory",
                    style = MaterialTheme.typography.labelSmall,
                    color = AcousticTeal,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                )
            }
        }

        patterns.forEach { pattern ->
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CategoryBadge(category = pattern.category)
                        DataOriginBadge(origin = pattern.dataOrigin)
                    }
                    Text(
                        text = pattern.title,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = pattern.summary,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Linked:",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        pattern.supportingObservationIds.take(3).forEach { obsId ->
                            Surface(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .clickable { onInspectObservation(obsId) },
                                shape = RoundedCornerShape(6.dp),
                                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                border = BorderStroke(1.dp, AcousticTeal.copy(alpha = 0.35f))
                            ) {
                                Text(
                                    text = obsId,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = AcousticTeal,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun RecentObservationsHeader(
    state: DashboardUiState,
    onSearchChange: (String) -> Unit,
    onTogglePending: () -> Unit,
    onClearCategory: () -> Unit,
    onClearCorridor: () -> Unit,
    onNavigateToEvidence: () -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Recent Observations (${state.filteredObservations.size})",
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Tap any observation to inspect evidence & review status",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Surface(
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(onClick = onNavigateToEvidence)
                    .testTag("btn_open_evidence"),
                shape = RoundedCornerShape(8.dp),
                color = MaterialTheme.colorScheme.surfaceContainerHigh
            ) {
                Text(
                    text = "Evidence",
                    style = MaterialTheme.typography.labelSmall,
                    color = ForestEmerald,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                )
            }
        }

        OutlinedTextField(
            value = state.searchQuery,
            onValueChange = onSearchChange,
            modifier = Modifier
                .fillMaxWidth()
                .testTag("dashboard_search_input"),
            singleLine = true,
            placeholder = { Text("Filter by district, site, or report ID...") },
            leadingIcon = {
                Icon(
                    imageVector = Icons.Outlined.Search,
                    contentDescription = "Search observations"
                )
            },
            trailingIcon = {
                if (state.searchQuery.isNotEmpty()) {
                    IconButton(onClick = { onSearchChange("") }) {
                        Icon(
                            imageVector = Icons.Outlined.Clear,
                            contentDescription = "Clear search"
                        )
                    }
                }
            },
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = ForestEmerald,
                unfocusedBorderColor = CanopyOutlineSubtle,
                focusedContainerColor = MaterialTheme.colorScheme.surfaceContainer,
                unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainer
            ),
            shape = MaterialTheme.shapes.small
        )

        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            FilterChip(
                selected = state.showPendingOnly,
                onClick = onTogglePending,
                label = { Text("Pending Human Review") },
                colors = FilterChipDefaults.filterChipColors(
                    selectedContainerColor = AmberReview.copy(alpha = 0.2f),
                    selectedLabelColor = AmberReview
                ),
                modifier = Modifier.testTag("chip_pending_filter")
            )

            state.selectedCategory?.let { cat ->
                FilterChip(
                    selected = true,
                    onClick = onClearCategory,
                    label = { Text("${cat.shortLabel} ×") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = cat.accentColor.copy(alpha = 0.2f),
                        selectedLabelColor = cat.accentColor
                    )
                )
            }

            state.selectedCorridor?.let { corridor ->
                FilterChip(
                    selected = true,
                    onClick = onClearCorridor,
                    label = { Text("${corridor.substringBefore(" ")} ×") },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = ForestEmerald.copy(alpha = 0.2f),
                        selectedLabelColor = ForestEmerald
                    )
                )
            }
        }
    }
}

@Composable
private fun EmptyObservationsCard(onResetFilters: () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Column(
            modifier = Modifier.padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = Icons.Outlined.Sensors,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(32.dp)
            )
            Text(
                text = "No matching observations",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "Clear active search or category filters to view observations.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(4.dp))
            Surface(
                modifier = Modifier
                    .minimumInteractiveComponentSize()
                    .clip(RoundedCornerShape(8.dp))
                    .clickable(onClick = onResetFilters),
                shape = RoundedCornerShape(8.dp),
                color = ForestEmerald
            ) {
                Text(
                    text = "Reset Filters",
                    style = MaterialTheme.typography.labelLarge,
                    color = ObsidianCanvas,
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)
                )
            }
        }
    }
}

@Composable
private fun ResponsibleAiNoticeBanner() {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = Icons.Outlined.Shield,
                contentDescription = null,
                tint = ForestEmerald,
                modifier = Modifier.size(20.dp)
            )
            Text(
                text = "Responsible AI Protocol: EchoEarth surfaces probabilistic environmental hypotheses with confidence and evidence limitations. Human verification is required before any report is marked verified.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
