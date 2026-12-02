package com.example.ui.screens.memory

import android.content.Intent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Hub
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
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
import android.graphics.Bitmap
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.material.icons.outlined.Compare
import androidx.compose.material.icons.outlined.PhotoLibrary
import androidx.compose.material.icons.outlined.TrendingUp
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import com.example.core.media.decodeScaledBitmap
import com.example.data.ai.GeminiMemorySynthesizer
import com.example.data.ai.MemorySynthesisResult
import com.example.data.conservation.SriLankaConservationRegistry
import com.example.data.intelligence.ChangeDetectionReport
import com.example.data.intelligence.ChangeDetectionService
import com.example.data.intelligence.HotspotRiskIndicator
import com.example.data.intelligence.PredictiveRiskEngine
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.HotspotRiskLevel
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
import com.example.ui.theme.ObsidianCanvas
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
    val synthesizer = remember { GeminiMemorySynthesizer() }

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

    val synthesisByPattern = remember { mutableStateMapOf<String, MemorySynthesisResult>() }
    val synthesizingIds = remember { mutableStateMapOf<String, Boolean>() }
    val synthesisErrors = remember { mutableStateMapOf<String, String>() }

    val changeDetector = remember { ChangeDetectionService() }

    val livePatterns = remember(patterns) { patterns.filter { it.dataOrigin != DataOrigin.CONTROLLED_SAMPLE } }
    val samplePatterns = remember(patterns) { patterns.filter { it.dataOrigin == DataOrigin.CONTROLLED_SAMPLE } }
    val hotspotRisks = remember(observations) {
        PredictiveRiskEngine.analyzeCorridorRisk(observations)
    }
    var selectedObservation by remember { mutableStateOf<EnvironmentalObservation?>(null) }

    var beforeBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var afterBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var selectedCompareSite by remember {
        mutableStateOf(SriLankaConservationRegistry.protectedZones.first().name)
    }
    var isComparingPhotos by remember { mutableStateOf(false) }
    var changeReport by remember { mutableStateOf<ChangeDetectionReport?>(null) }
    var changeError by remember { mutableStateOf<String?>(null) }

    val beforePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                beforeBitmap = decodeScaledBitmap(context, uri, maxDimension = 1024)
                changeReport = null
            }
        }
    }
    val afterPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                afterBitmap = decodeScaledBitmap(context, uri, maxDimension = 1024)
                changeReport = null
            }
        }
    }

    val triggerSynthesis: (RecurringPattern) -> Unit = { pattern ->
        val linked = observations.filter { it.id in pattern.supportingObservationIds }
        synthesizingIds[pattern.id] = true
        synthesisErrors.remove(pattern.id)
        scope.launch {
            synthesizer.synthesizePattern(pattern, linked)
                .onSuccess { res ->
                    synthesisByPattern[pattern.id] = res
                }
                .onFailure { err ->
                    synthesisErrors[pattern.id] = err.localizedMessage ?: "Unable to synthesize brief right now."
                }
            synthesizingIds[pattern.id] = false
        }
    }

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
                    text = "Clusters observations by distance (≤5 km), category, and 14-day window, and synthesizes trilingual (EN · SI · TA) conservation briefs via Gemini AI.",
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

        item(key = "risk_indicators_header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Outlined.TrendingUp,
                        contentDescription = null,
                        tint = AmberReview,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        text = "Corridor Risk Indicators (${hotspotRisks.size})",
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
                Text(
                    text = "Advisory Only",
                    style = MaterialTheme.typography.labelSmall,
                    color = AmberReview
                )
            }
        }

        if (hotspotRisks.isNotEmpty()) {
            item(key = "risk_indicators_cards") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    hotspotRisks.take(4).forEach { risk ->
                        CorridorRiskIndicatorCard(risk = risk)
                    }
                }
            }
        }

        item(key = "change_detection_studio") {
            ChangeDetectionStudioCard(
                beforeBitmap = beforeBitmap,
                afterBitmap = afterBitmap,
                selectedSite = selectedCompareSite,
                isComparing = isComparingPhotos,
                report = changeReport,
                error = changeError,
                onPickBefore = {
                    beforePicker.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                },
                onPickAfter = {
                    afterPicker.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                },
                onSelectSite = { selectedCompareSite = it },
                onRunCompare = {
                    val b = beforeBitmap
                    val a = afterBitmap
                    if (b != null && a != null) {
                        isComparingPhotos = true
                        changeError = null
                        scope.launch {
                            changeDetector.comparePhotographs(b, a, selectedCompareSite)
                                .onSuccess { changeReport = it }
                                .onFailure { changeError = it.localizedMessage ?: "Comparison failed." }
                            isComparingPhotos = false
                        }
                    }
                }
            )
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
                    isSynthesizing = synthesizingIds[pattern.id] == true,
                    synthesisResult = synthesisByPattern[pattern.id],
                    synthesisError = synthesisErrors[pattern.id],
                    onSynthesize = { triggerSynthesis(pattern) },
                    onShareDispatch = { text ->
                        val intent = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_SUBJECT, "EchoEarth Corridor Advisory: ${pattern.title}")
                            putExtra(Intent.EXTRA_TEXT, text)
                        }
                        context.startActivity(Intent.createChooser(intent, "Share Corridor Advisory"))
                    },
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
                isSynthesizing = synthesizingIds[pattern.id] == true,
                synthesisResult = synthesisByPattern[pattern.id],
                synthesisError = synthesisErrors[pattern.id],
                onSynthesize = { triggerSynthesis(pattern) },
                onShareDispatch = { text ->
                    val intent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_SUBJECT, "EchoEarth Corridor Advisory: ${pattern.title}")
                        putExtra(Intent.EXTRA_TEXT, text)
                    }
                    context.startActivity(Intent.createChooser(intent, "Share Corridor Advisory"))
                },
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
            },
            onLogCorrection = { _, correctedCat, newStatus, note ->
                if (!current.id.startsWith("OBS-SL-")) {
                    scope.launch {
                        repository.saveReviewCorrection(currentUserId, current, correctedCat, newStatus, note)
                    }
                }
            }
        )
    }
}

@Composable
private fun CorridorRiskIndicatorCard(risk: HotspotRiskIndicator) {
    val accent = when (risk.riskLevel) {
        HotspotRiskLevel.HIGH_REVIEW_PRIORITY -> SignalCoral
        HotspotRiskLevel.ELEVATED -> AmberReview
        HotspotRiskLevel.BASELINE -> ForestEmerald
    }
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, accent.copy(alpha = 0.45f))
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = risk.corridorName,
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = risk.frequencyDeltaLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = accent
                )
            }
            Text(
                text = risk.riskLevel.label,
                style = MaterialTheme.typography.labelMedium,
                color = accent
            )
            Text(
                text = risk.rationale,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Text(
                text = risk.advisoryDisclaimer,
                style = MaterialTheme.typography.labelSmall,
                color = AmberReview
            )
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ChangeDetectionStudioCard(
    beforeBitmap: Bitmap?,
    afterBitmap: Bitmap?,
    selectedSite: String,
    isComparing: Boolean,
    report: ChangeDetectionReport?,
    error: String?,
    onPickBefore: () -> Unit,
    onPickAfter: () -> Unit,
    onSelectSite: (String) -> Unit,
    onRunCompare: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .testTag("change_detection_studio_card"),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, AcousticTeal.copy(alpha = 0.4f))
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Outlined.Compare, contentDescription = null, tint = AcousticTeal, modifier = Modifier.size(20.dp))
                Text(
                    text = "Before & After Change Detection",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
            Text(
                text = "Compare an older baseline photograph and a newer photo from the same corridor. Combines Excess-Green (ExG) vegetation index metrics with Gemini visual comparison while flagging lighting or angle confounders.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                SriLankaConservationRegistry.protectedZones.take(4).forEach { zone ->
                    FilterChip(
                        selected = selectedSite == zone.name,
                        onClick = { onSelectSite(zone.name) },
                        label = { Text(zone.name.substringBefore(" "), style = MaterialTheme.typography.labelSmall) }
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .height(110.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .clickable(onClick = onPickBefore),
                    color = MaterialTheme.colorScheme.surfaceContainerHigh,
                    border = BorderStroke(1.dp, CanopyOutlineSubtle)
                ) {
                    if (beforeBitmap != null) {
                        Image(
                            bitmap = beforeBitmap.asImageBitmap(),
                            contentDescription = "Older baseline field photograph",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    } else {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(8.dp)) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(Icons.Outlined.PhotoLibrary, contentDescription = null, tint = AcousticTeal)
                                Text("Older Baseline", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }

                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .height(110.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .clickable(onClick = onPickAfter),
                    color = MaterialTheme.colorScheme.surfaceContainerHigh,
                    border = BorderStroke(1.dp, CanopyOutlineSubtle)
                ) {
                    if (afterBitmap != null) {
                        Image(
                            bitmap = afterBitmap.asImageBitmap(),
                            contentDescription = "Newer follow-up field photograph",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    } else {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(8.dp)) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Icon(Icons.Outlined.PhotoLibrary, contentDescription = null, tint = ForestEmerald)
                                Text("Newer Follow-Up", style = MaterialTheme.typography.labelSmall)
                            }
                        }
                    }
                }
            }

            Button(
                onClick = onRunCompare,
                enabled = beforeBitmap != null && afterBitmap != null && !isComparing,
                colors = ButtonDefaults.buttonColors(
                    containerColor = AcousticTeal,
                    contentColor = ObsidianCanvas
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .minimumInteractiveComponentSize()
                    .testTag("btn_run_change_detection")
            ) {
                if (isComparing) {
                    CircularProgressIndicator(modifier = Modifier.size(16.dp), color = ObsidianCanvas, strokeWidth = 2.dp)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Comparing Photographs...")
                } else {
                    Text("Compare Before & After (Gemini + ExG)")
                }
            }

            error?.let {
                Text(text = it, style = MaterialTheme.typography.bodySmall, color = SignalCoral)
            }

            report?.let { res ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(10.dp),
                    color = MaterialTheme.colorScheme.surfaceContainerHigh,
                    border = BorderStroke(1.dp, ForestEmerald.copy(alpha = 0.4f))
                ) {
                    Column(
                        modifier = Modifier.padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Text(
                            text = "Significance: ${res.changeSignificance} · ExG Δ=${"%.3f".format(res.visualMetrics.greenCanopyIndexDelta)} · Structural Diff ${res.visualMetrics.structuralChangePercent}%",
                            style = MaterialTheme.typography.labelMedium,
                            color = ForestEmerald
                        )
                        Text(
                            text = "Vegetation: ${res.vegetationChangeSummary}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "Water / Surface: ${res.waterOrLandCoverChangeSummary}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = "Lighting / Angle Confounders: ${res.lightingWeatherConfounders}",
                            style = MaterialTheme.typography.bodySmall,
                            color = AmberReview
                        )
                        Text(
                            text = "Limitations: ${res.limitations}",
                            style = MaterialTheme.typography.labelSmall,
                            color = AmberReview
                        )
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MemoryPatternCard(
    pattern: RecurringPattern,
    observations: List<EnvironmentalObservation>,
    isLive: Boolean,
    isSynthesizing: Boolean,
    synthesisResult: MemorySynthesisResult?,
    synthesisError: String?,
    onSynthesize: () -> Unit,
    onShareDispatch: (String) -> Unit,
    onInspectObservation: (EnvironmentalObservation) -> Unit
) {
    var selectedLang by remember { mutableStateOf("EN") }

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

            Button(
                onClick = onSynthesize,
                enabled = !isSynthesizing,
                colors = ButtonDefaults.buttonColors(
                    containerColor = ForestEmerald,
                    contentColor = ObsidianCanvas
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .minimumInteractiveComponentSize()
                    .testTag("btn_synthesize_${pattern.id}")
            ) {
                if (isSynthesizing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(16.dp),
                        color = ObsidianCanvas,
                        strokeWidth = 2.dp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Synthesizing Trilingual Brief...", maxLines = 1)
                } else {
                    Icon(Icons.Outlined.AutoAwesome, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = if (synthesisResult == null) "Generate Trilingual Brief (Gemini AI)" else "Regenerate Corridor Brief",
                        maxLines = 1
                    )
                }
            }

            synthesisError?.let { err ->
                Text(
                    text = err,
                    style = MaterialTheme.typography.bodySmall,
                    color = SignalCoral
                )
            }

            AnimatedVisibility(visible = synthesisResult != null) {
                synthesisResult?.let { res ->
                    val activeDispatch = when (selectedLang) {
                        "SI" -> res.advisorySi
                        "TA" -> res.advisoryTa
                        else -> res.advisoryEn
                    }
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                        color = MaterialTheme.colorScheme.surfaceContainerHigh,
                        border = BorderStroke(1.dp, AcousticTeal.copy(alpha = 0.45f))
                    ) {
                        Column(
                            modifier = Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Gemini Corridor Synthesis (${res.latencyMs}ms)",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = AcousticTeal
                                )
                                DataOriginBadge(origin = DataOrigin.LIVE_GEMINI)
                            }
                            Text(
                                text = res.corridorAssessment,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = "Conservation Outcome: ${res.measurableOutcome}",
                                style = MaterialTheme.typography.bodySmall,
                                color = ForestEmerald
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf("EN" to "English", "SI" to "සිංහල", "TA" to "தமிழ்").forEach { (code, label) ->
                                    FilterChip(
                                        selected = selectedLang == code,
                                        onClick = { selectedLang = code },
                                        label = { Text(label) }
                                    )
                                }
                            }
                            Text(
                                text = activeDispatch,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = "Limitations: ${res.uncertaintyNote}",
                                style = MaterialTheme.typography.bodySmall,
                                color = AmberReview
                            )
                            OutlinedButton(
                                onClick = {
                                    onShareDispatch(
                                        "${pattern.title}\n\n[$selectedLang Dispatch]\n$activeDispatch\n\nConservation Outcome: ${res.measurableOutcome}\nLimitations: ${res.uncertaintyNote}"
                                    )
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(Icons.Outlined.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Share $selectedLang Community Dispatch")
                            }
                        }
                    }
                }
            }
        }
    }
}
