package com.example.ui.screens.memory

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Hub
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.RecurringPattern
import com.example.data.repository.FirestoreObservationRepository
import com.example.ui.components.CategoryBadge
import com.example.ui.components.DataOriginBadge
import com.example.ui.components.ObservationDetailSheet
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.AmberReview
import com.example.ui.theme.CanopyOutlineSubtle
import com.example.ui.theme.DeepCanopyContainer
import com.example.ui.theme.ForestEmerald
import com.example.ui.theme.SignalCoral
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EnvironmentalMemoryScreen(
    currentUserId: String,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val repository = remember(context) { FirestoreObservationRepository(context) }

    var streamError by remember { mutableStateOf<String?>(null) }
    val patterns by remember(repository, currentUserId) {
        repository.observeCombinedPatterns(currentUserId)
            .catch { err ->
                streamError = err.localizedMessage ?: "Failed to load Environmental Memory clusters."
                emit(emptyList())
            }
    }.collectAsStateWithLifecycle(initialValue = emptyList())

    val observations by remember(repository, currentUserId) {
        repository.observeCombinedObservations(currentUserId)
            .catch { emit(emptyList()) }
    }.collectAsStateWithLifecycle(initialValue = emptyList())

    val livePatterns = remember(patterns) { patterns.filter { it.dataOrigin != DataOrigin.CONTROLLED_SAMPLE } }
    val samplePatterns = remember(patterns) { patterns.filter { it.dataOrigin == DataOrigin.CONTROLLED_SAMPLE } }
    var selectedObservation by remember { mutableStateOf<EnvironmentalObservation?>(null) }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("environmental_memory_screen"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item(key = "memory_header") {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Environmental Memory",
                    style = MaterialTheme.typography.headlineSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Compares live Firestore & sample observations by Haversine distance (≤5 km), category, and 14-day window to surface candidate recurring patterns.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        streamError?.let { err ->
            item(key = "memory_error") {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = MaterialTheme.shapes.small,
                    color = SignalCoral.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, SignalCoral.copy(alpha = 0.4f))
                ) {
                    Text(
                        text = err,
                        style = MaterialTheme.typography.bodySmall,
                        color = SignalCoral,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }
        }

        item(key = "live_patterns_header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Live Memory Clusters (${livePatterns.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = ForestEmerald
                )
                DataOriginBadge(origin = DataOrigin.LIVE_GEMINI)
            }
        }

        if (livePatterns.isEmpty()) {
            item(key = "live_patterns_empty") {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = MaterialTheme.shapes.medium,
                    color = MaterialTheme.colorScheme.surfaceContainer,
                    border = BorderStroke(1.dp, ForestEmerald.copy(alpha = 0.35f))
                ) {
                    Row(
                        modifier = Modifier.padding(14.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Hub,
                            contentDescription = null,
                            tint = ForestEmerald,
                            modifier = Modifier.size(22.dp)
                        )
                        Text(
                            text = "0 live recurring clusters detected yet. Submit 2+ observations in the same corridor within 5 km and 14 days to automatically detect candidate environmental patterns.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        } else {
            items(livePatterns, key = { it.id }) { pattern ->
                MemoryPatternCard(
                    pattern = pattern,
                    observations = observations,
                    isLive = true,
                    onInspectObservation = { selectedObservation = it }
                )
            }
        }

        item(key = "sample_patterns_header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Controlled Sample Patterns (${samplePatterns.size})",
                    style = MaterialTheme.typography.titleMedium,
                    color = AmberReview
                )
                DataOriginBadge(origin = DataOrigin.CONTROLLED_SAMPLE)
            }
        }

        items(samplePatterns, key = { it.id }) { pattern ->
            MemoryPatternCard(
                pattern = pattern,
                observations = observations,
                isLive = false,
                onInspectObservation = { selectedObservation = it }
            )
        }

        item(key = "memory_responsible_notice") {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.small,
                color = MaterialTheme.colorScheme.surfaceContainerLow,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Shield,
                        contentDescription = null,
                        tint = ForestEmerald,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Nearby observations may have distinct benign causes. Environmental Memory only suggests candidate clusters for human verification.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }

    selectedObservation?.let { selected ->
        val current = observations.firstOrNull { it.id == selected.id } ?: selected
        ObservationDetailSheet(
            observation = current,
            onDismiss = { selectedObservation = null },
            onUpdateReviewStatus = { id, status, note ->
                scope.launch {
                    val res = repository.updateReviewStatus(currentUserId, id, status, note)
                    if (res.isFailure) {
                        streamError = res.exceptionOrNull()?.localizedMessage ?: "Failed to update review status."
                    }
                }
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MemoryPatternCard(
    pattern: RecurringPattern,
    observations: List<EnvironmentalObservation>,
    isLive: Boolean,
    onInspectObservation: (EnvironmentalObservation) -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = if (isLive) DeepCanopyContainer.copy(alpha = 0.4f) else MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(
            1.dp,
            if (isLive) ForestEmerald.copy(alpha = 0.45f) else CanopyOutlineSubtle
        )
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
                    text = pattern.id,
                    style = MaterialTheme.typography.labelMedium,
                    color = AcousticTeal
                )
                DataOriginBadge(origin = pattern.dataOrigin)
            }

            Text(
                text = pattern.title,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface
            )

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                CategoryBadge(category = pattern.category)
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerHigh
                ) {
                    Text(
                        text = "Radius ${pattern.radiusKm} km · ${pattern.dateWindow}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            Text(
                text = pattern.summary,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Text(
                text = pattern.patternConfidenceLabel,
                style = MaterialTheme.typography.labelSmall,
                color = AmberReview
            )

            Text(
                text = "Linked Supporting Reports (Tap to inspect)",
                style = MaterialTheme.typography.labelMedium,
                color = ForestEmerald
            )

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                pattern.supportingObservationIds.forEach { obsId ->
                    val linkedObs = observations.firstOrNull { it.id == obsId }
                    Surface(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable(enabled = linkedObs != null) {
                                if (linkedObs != null) onInspectObservation(linkedObs)
                            },
                        shape = RoundedCornerShape(8.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerHigh,
                        border = BorderStroke(1.dp, AcousticTeal.copy(alpha = 0.45f))
                    ) {
                        Text(
                            text = if (linkedObs != null) "${linkedObs.id} · ${linkedObs.location.district}" else obsId,
                            style = MaterialTheme.typography.labelSmall,
                            color = AcousticTeal,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                        )
                    }
                }
            }
        }
    }
}
