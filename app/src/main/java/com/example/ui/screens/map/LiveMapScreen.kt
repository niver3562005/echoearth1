package com.example.ui.screens.map

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.GpsFixed
import androidx.compose.material.icons.outlined.MyLocation
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.core.media.fetchDeviceLocation
import com.example.data.conservation.ProtectedZone
import com.example.data.conservation.SriLankaConservationRegistry
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.GeoCoordinate
import com.example.data.model.ObservationCategory
import com.example.data.repository.FirestoreObservationRepository
import com.example.ui.components.DataOriginBadge
import com.example.ui.components.ObservationCard
import com.example.ui.components.ObservationDetailSheet
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.AmberReview
import com.example.ui.theme.CanopyOutline
import com.example.ui.theme.CanopyOutlineSubtle
import com.example.ui.theme.ForestEmerald
import com.example.ui.theme.ObsidianCanvas
import com.example.ui.theme.SignalCoral
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch
import java.util.Locale
import kotlin.math.hypot

private enum class DateWindowFilter(val label: String) {
    ALL("All Dates"),
    TODAY("Today"),
    LAST_7_DAYS("Last 7 Days")
}

private data class MapCluster(
    val center: Offset,
    val items: List<EnvironmentalObservation>,
    val hasRecurringLink: Boolean
)

@Composable
fun LiveMapScreen(
    currentUserId: String,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val repository = remember(context) { FirestoreObservationRepository(context) }

    var streamError by remember { mutableStateOf<String?>(null) }
    val observations by remember(repository, currentUserId) {
        repository.observeCombinedObservations(currentUserId)
            .catch { err ->
                streamError = err.localizedMessage ?: "Unable to stream live map observations."
                emit(emptyList())
            }
    }.collectAsStateWithLifecycle(initialValue = emptyList())

    val patterns by remember(repository, currentUserId) {
        repository.observeCombinedPatterns(currentUserId)
            .catch { emit(emptyList()) }
    }.collectAsStateWithLifecycle(initialValue = emptyList())

    val recurringIds = remember(patterns) {
        patterns.flatMap { it.supportingObservationIds }.toSet()
    }

    var selectedCategory by remember { mutableStateOf<ObservationCategory?>(null) }
    var selectedDateFilter by remember { mutableStateOf(DateWindowFilter.ALL) }
    var inspectedObservation by remember { mutableStateOf<EnvironmentalObservation?>(null) }
    var clusterSelection by remember { mutableStateOf<List<EnvironmentalObservation>>(emptyList()) }
    var deviceLocation by remember { mutableStateOf<GeoCoordinate?>(null) }
    var locationNotice by remember { mutableStateOf<String?>(null) }

    val locationLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
        onResult = { granted ->
            if (granted) {
                scope.launch {
                    fetchDeviceLocation(context).onSuccess { coord ->
                        deviceLocation = coord
                        locationNotice = null
                    }.onFailure { err ->
                        locationNotice = err.localizedMessage ?: "GPS unavailable; showing Sri Lanka ecological corridors."
                    }
                }
            } else {
                locationNotice = "Location permission denied; showing Sri Lanka ecological corridor fallback."
            }
        }
    )

    val filtered = remember(observations, selectedCategory, selectedDateFilter) {
        observations.filter { obs ->
            val categoryMatch = selectedCategory == null || obs.category == selectedCategory
            val dateMatch = when (selectedDateFilter) {
                DateWindowFilter.ALL -> true
                DateWindowFilter.TODAY -> obs.dayBucketIndex >= 6 ||
                    (obs.createdEpochMs > 0L && System.currentTimeMillis() - obs.createdEpochMs <= 86_400_000L)
                DateWindowFilter.LAST_7_DAYS -> obs.dayBucketIndex in 0..6 ||
                    (obs.createdEpochMs > 0L && System.currentTimeMillis() - obs.createdEpochMs <= 7 * 86_400_000L)
            }
            categoryMatch && dateMatch
        }
    }

    val liveCount = remember(filtered) { filtered.count { it.dataOrigin != DataOrigin.CONTROLLED_SAMPLE } }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("live_map_screen"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item(key = "map_header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Sri Lanka Intelligence Map",
                        style = MaterialTheme.typography.headlineSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "$liveCount live Firestore pins · ${filtered.size - liveCount} controlled sample pins",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                DataOriginBadge(
                    origin = if (liveCount > 0) DataOrigin.LIVE_GEMINI else DataOrigin.CONTROLLED_SAMPLE
                )
            }
        }

        streamError?.let { err ->
            item(key = "map_stream_error") {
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

        item(key = "gps_bar") {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.small,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.MyLocation,
                            contentDescription = null,
                            tint = if (deviceLocation != null) ForestEmerald else AcousticTeal,
                            modifier = Modifier.size(18.dp)
                        )
                        Column {
                            Text(
                                text = deviceLocation?.let {
                                    String.format(Locale.US, "GPS Fix: %.4f° N, %.4f° E", it.latitude, it.longitude)
                                } ?: "Device GPS: Corridor Fallback Ready",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            locationNotice?.let { notice ->
                                Text(
                                    text = notice,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = AmberReview
                                )
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = {
                            val granted = ContextCompat.checkSelfPermission(
                                context,
                                Manifest.permission.ACCESS_COARSE_LOCATION
                            ) == PackageManager.PERMISSION_GRANTED
                            if (granted) {
                                scope.launch {
                                    fetchDeviceLocation(context).onSuccess { coord ->
                                        deviceLocation = coord
                                        locationNotice = null
                                    }.onFailure { err ->
                                        locationNotice = err.localizedMessage
                                    }
                                }
                            } else {
                                locationLauncher.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                            }
                        },
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .testTag("btn_map_locate_gps")
                    ) {
                        Icon(Icons.Outlined.GpsFixed, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Locate")
                    }
                }
            }
        }

        item(key = "map_category_filters") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FilterChip(
                        selected = selectedCategory == null,
                        onClick = { selectedCategory = null },
                        label = { Text("All (${observations.size})") },
                        modifier = Modifier.testTag("map_filter_all")
                    )
                    ObservationCategory.entries.forEach { cat ->
                        FilterChip(
                            selected = selectedCategory == cat,
                            onClick = { selectedCategory = if (selectedCategory == cat) null else cat },
                            label = { Text(cat.shortLabel) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = cat.accentColor.copy(alpha = 0.2f),
                                selectedLabelColor = cat.accentColor
                            )
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    DateWindowFilter.entries.forEach { window ->
                        FilterChip(
                            selected = selectedDateFilter == window,
                            onClick = { selectedDateFilter = window },
                            label = { Text(window.label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = AcousticTeal.copy(alpha = 0.2f),
                                selectedLabelColor = AcousticTeal
                            )
                        )
                    }
                }
            }
        }

        item(key = "sri_lanka_interactive_canvas") {
            SriLankaInteractiveClusterMap(
                observations = filtered,
                recurringIds = recurringIds,
                deviceLocation = deviceLocation,
                onSelectObservation = { obs ->
                    clusterSelection = emptyList()
                    inspectedObservation = obs
                },
                onSelectCluster = { items ->
                    if (items.size == 1) {
                        clusterSelection = emptyList()
                        inspectedObservation = items.first()
                    } else {
                        clusterSelection = items
                    }
                }
            )
        }

        if (clusterSelection.isNotEmpty()) {
            item(key = "cluster_picker") {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = MaterialTheme.shapes.medium,
                    color = MaterialTheme.colorScheme.surfaceContainerHigh,
                    border = BorderStroke(1.dp, AcousticTeal.copy(alpha = 0.5f))
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "Cluster Contains ${clusterSelection.size} Reports — Tap to Inspect",
                            style = MaterialTheme.typography.labelLarge,
                            color = AcousticTeal
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            clusterSelection.forEach { obs ->
                                Surface(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(8.dp))
                                        .clickable { inspectedObservation = obs },
                                    shape = RoundedCornerShape(8.dp),
                                    color = MaterialTheme.colorScheme.surfaceContainer,
                                    border = BorderStroke(1.dp, obs.category.accentColor.copy(alpha = 0.5f))
                                ) {
                                    Text(
                                        text = "${obs.id} · ${obs.location.siteName}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = obs.category.accentColor,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        item(key = "map_list_title") {
            Text(
                text = "Filtered Field Coordinates (${filtered.size})",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface
            )
        }

        items(filtered, key = { it.id }) { obs ->
            ObservationCard(
                observation = obs,
                onClick = { inspectedObservation = obs }
            )
        }
    }

    inspectedObservation?.let { selected ->
        val current = observations.firstOrNull { it.id == selected.id } ?: selected
        ObservationDetailSheet(
            observation = current,
            onDismiss = { inspectedObservation = null },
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

@Composable
private fun SriLankaInteractiveClusterMap(
    observations: List<EnvironmentalObservation>,
    recurringIds: Set<String>,
    deviceLocation: GeoCoordinate?,
    onSelectObservation: (EnvironmentalObservation) -> Unit,
    onSelectCluster: (List<EnvironmentalObservation>) -> Unit
) {
    var zoom by remember { mutableFloatStateOf(1f) }
    var panOffset by remember { mutableStateOf(Offset.Zero) }
    var renderedClusters by remember { mutableStateOf<List<MapCluster>>(emptyList()) }
    var canvasSize by remember { mutableStateOf(IntSize.Zero) }
    var focusedZoneName by remember { mutableStateOf<String?>(null) }

    val focusCorridors = remember {
        listOf(
            "Sinharaja" to SriLankaConservationRegistry.protectedZones.firstOrNull { it.name.contains("Sinharaja") },
            "Knuckles" to SriLankaConservationRegistry.protectedZones.firstOrNull { it.name.contains("Knuckles") },
            "Muthurajawela" to SriLankaConservationRegistry.protectedZones.firstOrNull { it.name.contains("Muthurajawela") },
            "Bundala" to SriLankaConservationRegistry.protectedZones.firstOrNull { it.name.contains("Bundala") },
            "Horton Plains" to SriLankaConservationRegistry.protectedZones.firstOrNull { it.name.contains("Horton") }
        ).mapNotNull { (label, zone) -> zone?.let { label to it } }
    }

    val minLat = 5.85
    val maxLat = 9.90
    val minLon = 79.45
    val maxLon = 81.95

    fun focusOnZone(zone: ProtectedZone?) {
        if (zone == null) {
            focusedZoneName = null
            zoom = 1f
            panOffset = Offset.Zero
            return
        }
        focusedZoneName = zone.name
        val targetZoom = 2.4f
        zoom = targetZoom
        if (canvasSize.width > 0 && canvasSize.height > 0) {
            val w = canvasSize.width.toFloat()
            val h = canvasSize.height.toFloat()
            val nx = ((zone.coordinate.longitude - minLon) / (maxLon - minLon)).toFloat().coerceIn(0.08f, 0.92f)
            val ny = (1.0 - (zone.coordinate.latitude - minLat) / (maxLat - minLat)).toFloat().coerceIn(0.06f, 0.94f)
            val baseX = nx * w
            val baseY = ny * h
            val maxPanX = (targetZoom - 1f) * w * 0.6f
            val maxPanY = (targetZoom - 1f) * h * 0.6f
            panOffset = Offset(
                x = (-(baseX - w / 2f) * targetZoom).coerceIn(-maxPanX, maxPanX),
                y = (-(baseY - h / 2f) * targetZoom).coerceIn(-maxPanY, maxPanY)
            )
        } else {
            panOffset = Offset.Zero
        }
    }

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surfaceContainer,
        border = BorderStroke(1.dp, CanopyOutlineSubtle)
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                FilterChip(
                    selected = focusedZoneName == null,
                    onClick = { focusOnZone(null) },
                    label = { Text("All Island") },
                    modifier = Modifier.testTag("map_corridor_all"),
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = ForestEmerald.copy(alpha = 0.2f),
                        selectedLabelColor = ForestEmerald
                    )
                )
                focusCorridors.forEach { (shortLabel, zone) ->
                    FilterChip(
                        selected = focusedZoneName == zone.name,
                        onClick = {
                            if (focusedZoneName == zone.name) focusOnZone(null) else focusOnZone(zone)
                        },
                        label = { Text(shortLabel) },
                        modifier = Modifier.testTag("map_corridor_${shortLabel.lowercase().replace(" ", "_")}"),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = ForestEmerald.copy(alpha = 0.2f),
                            selectedLabelColor = ForestEmerald
                        )
                    )
                }
            }

            if (recurringIds.isNotEmpty()) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(10.dp),
                    color = AcousticTeal.copy(alpha = 0.10f),
                    border = BorderStroke(1.dp, AcousticTeal.copy(alpha = 0.35f))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(AcousticTeal)
                        )
                        Text(
                            text = "${recurringIds.size} recurring-pattern pins active · Tap teal concentric rings for Memory links",
                            style = MaterialTheme.typography.labelSmall,
                            color = AcousticTeal
                        )
                    }
                }
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(290.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(ObsidianCanvas.copy(alpha = 0.65f))
                    .onSizeChanged { canvasSize = it }
                    .pointerInput(canvasSize) {
                        detectTransformGestures { _, pan, gestureZoom, _ ->
                            val nextZoom = (zoom * gestureZoom).coerceIn(1f, 4f)
                            zoom = nextZoom
                            val maxPanX = (nextZoom - 1f) * maxOf(canvasSize.width.toFloat(), 400f) * 0.6f
                            val maxPanY = (nextZoom - 1f) * maxOf(canvasSize.height.toFloat(), 400f) * 0.6f
                            panOffset = Offset(
                                x = (panOffset.x + pan.x).coerceIn(-maxPanX, maxPanX),
                                y = (panOffset.y + pan.y).coerceIn(-maxPanY, maxPanY)
                            )
                        }
                    }
                    .pointerInput(renderedClusters) {
                        detectTapGestures { tapOffset ->
                            val hit = renderedClusters.minByOrNull { cluster ->
                                hypot(cluster.center.x - tapOffset.x, cluster.center.y - tapOffset.y)
                            }
                            if (hit != null && hypot(hit.center.x - tapOffset.x, hit.center.y - tapOffset.y) <= 44f) {
                                onSelectCluster(hit.items)
                            }
                        }
                    }
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val w = size.width
                    val h = size.height
                    val center = Offset(w / 2f, h / 2f)

                    // Telemetry grid
                    val gridStep = 36f * zoom.coerceAtMost(2f)
                    var x = (panOffset.x % gridStep + gridStep) % gridStep
                    while (x <= w) {
                        drawLine(CanopyOutline.copy(alpha = 0.25f), Offset(x, 0f), Offset(x, h), 1f)
                        x += gridStep
                    }
                    var y = (panOffset.y % gridStep + gridStep) % gridStep
                    while (y <= h) {
                        drawLine(CanopyOutline.copy(alpha = 0.25f), Offset(0f, y), Offset(w, y), 1f)
                        y += gridStep
                    }

                    fun project(lat: Double, lon: Double): Offset {
                        val nx = ((lon - minLon) / (maxLon - minLon)).toFloat().coerceIn(0.08f, 0.92f)
                        val ny = (1.0 - (lat - minLat) / (maxLat - minLat)).toFloat().coerceIn(0.06f, 0.94f)
                        val base = Offset(nx * w, ny * h)
                        return Offset(
                            x = center.x + (base.x - center.x) * zoom + panOffset.x,
                            y = center.y + (base.y - center.y) * zoom + panOffset.y
                        )
                    }

                    val islandPoints = listOf(
                        9.82 to 80.22, 9.65 to 80.02, 9.10 to 79.88, 8.35 to 79.82,
                        7.80 to 79.78, 7.05 to 79.84, 6.42 to 79.98, 6.02 to 80.22,
                        5.94 to 80.58, 6.12 to 81.15, 6.55 to 81.72, 7.25 to 81.86,
                        7.95 to 81.55, 8.62 to 81.20, 9.25 to 80.82, 9.82 to 80.22
                    ).map { (lat, lon) -> project(lat, lon) }

                    val islandPath = Path().apply {
                        moveTo(islandPoints.first().x, islandPoints.first().y)
                        islandPoints.drop(1).forEach { pt -> lineTo(pt.x, pt.y) }
                        close()
                    }

                    drawPath(path = islandPath, color = ForestEmerald.copy(alpha = 0.12f))
                    drawPath(
                        path = islandPath,
                        color = AcousticTeal.copy(alpha = 0.6f),
                        style = Stroke(width = 2.5f)
                    )

                    // Protected Reserve Sanctuary Rings
                    val dashEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 4f), 0f)
                    SriLankaConservationRegistry.protectedZones.forEach { zone ->
                        val zonePos = project(zone.coordinate.latitude, zone.coordinate.longitude)
                        val isFocused = focusedZoneName == zone.name
                        val ringRadius = (18f * zoom.coerceAtMost(2.2f)).coerceIn(16f, 36f)
                        drawCircle(
                            color = ForestEmerald.copy(alpha = if (isFocused) 0.16f else 0.06f),
                            radius = ringRadius,
                            center = zonePos
                        )
                        drawCircle(
                            color = ForestEmerald.copy(alpha = if (isFocused) 0.85f else 0.40f),
                            radius = ringRadius,
                            center = zonePos,
                            style = Stroke(
                                width = if (isFocused) 2.2f else 1.3f,
                                pathEffect = dashEffect
                            )
                        )
                        drawCircle(
                            color = ForestEmerald.copy(alpha = if (isFocused) 0.9f else 0.45f),
                            radius = if (isFocused) 3.5f else 2.2f,
                            center = zonePos
                        )
                    }

                    // Optional user GPS pin
                    deviceLocation?.let { gps ->
                        val gpsPos = project(gps.latitude, gps.longitude)
                        drawCircle(color = AcousticTeal.copy(alpha = 0.25f), radius = 20f, center = gpsPos)
                        drawCircle(color = Color.White, radius = 6f, center = gpsPos)
                        drawCircle(color = AcousticTeal, radius = 4f, center = gpsPos)
                    }

                    // Screen-space marker clustering
                    val clusters = mutableListOf<MutableList<Pair<EnvironmentalObservation, Offset>>>()
                    observations.forEach { obs ->
                        val pos = project(obs.location.latitude, obs.location.longitude)
                        val existing = clusters.firstOrNull { group ->
                            val cPos = group.first().second
                            hypot(cPos.x - pos.x, cPos.y - pos.y) < 30f
                        }
                        if (existing != null) {
                            existing.add(obs to pos)
                        } else {
                            clusters.add(mutableListOf(obs to pos))
                        }
                    }

                    renderedClusters = clusters.map { group ->
                        val avgX = group.map { it.second.x }.average().toFloat()
                        val avgY = group.map { it.second.y }.average().toFloat()
                        val items = group.map { it.first }
                        MapCluster(
                            center = Offset(avgX, avgY),
                            items = items,
                            hasRecurringLink = items.any { it.id in recurringIds }
                        )
                    }

                    renderedClusters.forEach { cluster ->
                        val primary = cluster.items.first()
                        val pos = cluster.center
                        if (cluster.hasRecurringLink) {
                            drawCircle(
                                color = AcousticTeal.copy(alpha = 0.35f),
                                radius = if (cluster.items.size > 1) 34f else 30f,
                                center = pos,
                                style = Stroke(width = 1.5f, pathEffect = dashEffect)
                            )
                            drawCircle(
                                color = AcousticTeal.copy(alpha = 0.78f),
                                radius = if (cluster.items.size > 1) 25f else 21f,
                                center = pos,
                                style = Stroke(width = 2.5f)
                            )
                        }
                        drawCircle(
                            color = primary.category.accentColor.copy(alpha = 0.25f),
                            radius = if (cluster.items.size > 1) 20f else 15f,
                            center = pos
                        )
                        drawCircle(
                            color = Color(0xFF0A0E0D),
                            radius = if (cluster.items.size > 1) 13f else 9f,
                            center = pos
                        )
                        drawCircle(
                            color = primary.category.accentColor,
                            radius = if (cluster.items.size > 1) 10f else 6f,
                            center = pos
                        )
                    }
                }

                // Coordinate + Zoom indicator badge
                Surface(
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(8.dp),
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.background.copy(alpha = 0.85f)
                ) {
                    Text(
                        text = focusedZoneName?.let { "$it · ${String.format(Locale.US, "%.1fx", zoom)}" }
                            ?: String.format(Locale.US, "5.9°N–9.8°N · %.1fx", zoom),
                        style = MaterialTheme.typography.labelSmall,
                        color = AcousticTeal,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }

                // Zoom Controls
                Column(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = MaterialTheme.colorScheme.background.copy(alpha = 0.88f),
                        border = BorderStroke(1.dp, CanopyOutlineSubtle)
                    ) {
                        Column {
                            IconButton(
                                onClick = { zoom = (zoom + 0.5f).coerceAtMost(4f) },
                                modifier = Modifier.size(40.dp)
                            ) {
                                Icon(Icons.Outlined.Add, contentDescription = "Zoom in", tint = ForestEmerald, modifier = Modifier.size(18.dp))
                            }
                            IconButton(
                                onClick = {
                                    zoom = (zoom - 0.5f).coerceAtLeast(1f)
                                    if (zoom == 1f) {
                                        panOffset = Offset.Zero
                                        focusedZoneName = null
                                    }
                                },
                                modifier = Modifier.size(40.dp)
                            ) {
                                Icon(Icons.Outlined.Remove, contentDescription = "Zoom out", tint = AcousticTeal, modifier = Modifier.size(18.dp))
                            }
                            IconButton(
                                onClick = { focusOnZone(null) },
                                modifier = Modifier.size(40.dp)
                            ) {
                                Icon(Icons.Outlined.Refresh, contentDescription = "Reset zoom", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }

                // Legend Pill
                Surface(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(8.dp),
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.background.copy(alpha = 0.85f)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(ForestEmerald)
                        )
                        Text(
                            text = "Pinch/drag · Dashed ring = reserve · Teal halo = pattern",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            if (observations.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    observations.forEach { obs ->
                        val isRecurring = obs.id in recurringIds
                        Surface(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .clickable { onSelectObservation(obs) },
                            shape = RoundedCornerShape(8.dp),
                            color = MaterialTheme.colorScheme.surfaceContainerHigh,
                            border = BorderStroke(
                                1.dp,
                                if (isRecurring) AcousticTeal else obs.category.accentColor.copy(alpha = 0.4f)
                            )
                        ) {
                            Text(
                                text = "${obs.id} · ${obs.location.district}" + if (isRecurring) " ★" else "",
                                style = MaterialTheme.typography.labelSmall,
                                color = obs.category.accentColor,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}
