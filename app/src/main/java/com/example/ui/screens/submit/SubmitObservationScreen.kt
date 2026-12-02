package com.example.ui.screens.submit

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AudioFile
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.GpsFixed
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material.icons.outlined.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.core.media.AudioPreviewPlayer
import com.example.core.media.EnvironmentalAudioRecorder
import com.example.core.media.SRI_LANKA_CORRIDORS
import com.example.core.media.decodeScaledBitmap
import com.example.core.media.fetchDeviceLocation
import com.example.core.media.readAudioFromUri
import com.example.data.ai.GeminiEnvironmentalAnalyzer
import com.example.data.model.DataOrigin
import com.example.data.repository.FirestoreObservationRepository
import com.example.ui.components.CategoryBadge
import com.example.ui.components.DataOriginBadge
import com.example.ui.components.LiveAcousticWaveformCanvas
import com.example.ui.theme.AcousticTeal
import com.example.ui.theme.AmberReview
import com.example.ui.theme.CanopyOutlineSubtle
import com.example.ui.theme.DeepCanopyContainer
import com.example.ui.theme.ForestEmerald
import com.example.ui.theme.ObsidianCanvas
import com.example.ui.theme.SignalCoral
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SubmitObservationScreen(
    currentUserId: String,
    onNavigateToMap: () -> Unit,
    onNavigateToEvidence: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val viewModel: SubmitObservationViewModel = viewModel(
        key = currentUserId,
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY])
                SubmitObservationViewModel(
                    firestoreRepository = FirestoreObservationRepository(app),
                    analyzer = GeminiEnvironmentalAnalyzer(),
                    currentUserId = currentUserId
                )
            }
        }
    )

    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val recorder = remember(context) { EnvironmentalAudioRecorder(context) }
    val player = remember { AudioPreviewPlayer() }
    var isPlayingAudio by remember { mutableStateOf(false) }
    var mediaFeedback by remember { mutableStateOf<String?>(null) }
    var micAmplitudes by remember { mutableStateOf(List(24) { 0.08f }) }

    DisposableEffect(Unit) {
        onDispose {
            recorder.stopSilently()
            player.stop()
        }
    }

    LaunchedEffect(state.isRecordingAudio) {
        if (state.isRecordingAudio) {
            var tick = 0
            while (tick < 240) {
                delay(125L)
                tick += 1
                val level = recorder.currentNormalizedAmplitude()
                micAmplitudes = micAmplitudes.drop(1) + level
                if (tick % 8 == 0) {
                    viewModel.setRecordingState(true, tick / 8, (level * 100f).toInt())
                }
            }
            micAmplitudes = List(24) { 0.08f }
            recorder.stopAndReadPayload().onSuccess { clip ->
                viewModel.setAudioClip(clip)
                viewModel.setRecordingState(false, 0)
            }.onFailure { err ->
                mediaFeedback = err.localizedMessage
                viewModel.setRecordingState(false, 0)
            }
        } else {
            micAmplitudes = List(24) { 0.08f }
        }
    }

    // Zero-permission Android Photo Picker
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
        onResult = { uri ->
            if (uri != null) {
                scope.launch {
                    val bmp = decodeScaledBitmap(context, uri, maxDimension = 1024)
                    if (bmp != null) {
                        viewModel.setPhoto(bmp)
                        mediaFeedback = null
                    } else {
                        mediaFeedback = "Unable to decode selected image."
                    }
                }
            }
        }
    )

    // Zero-permission SAF Audio File Picker
    val audioPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument(),
        onResult = { uri ->
            if (uri != null) {
                scope.launch {
                    readAudioFromUri(context, uri).onSuccess { clip ->
                        viewModel.setAudioClip(clip)
                        mediaFeedback = null
                    }.onFailure { err ->
                        mediaFeedback = err.localizedMessage
                    }
                }
            }
        }
    )

    // Runtime RECORD_AUDIO permission launcher
    val recordAudioPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
        onResult = { granted ->
            if (granted) {
                recorder.startRecording().onSuccess {
                    viewModel.setRecordingState(true, 0)
                    mediaFeedback = null
                }.onFailure { err ->
                    mediaFeedback = "Microphone unavailable (${err.localizedMessage}). Upload an audio file or describe the sound in text."
                }
            } else {
                mediaFeedback = "Microphone permission denied. You can still upload an audio file or describe the sound below."
            }
        }
    )

    // Runtime ACCESS_COARSE_LOCATION permission launcher
    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
        onResult = { granted ->
            if (granted) {
                scope.launch {
                    fetchDeviceLocation(context).onSuccess { coord ->
                        viewModel.setLocation(coord, fromGps = true)
                        mediaFeedback = null
                    }.onFailure { err ->
                        mediaFeedback = err.localizedMessage
                    }
                }
            } else {
                mediaFeedback = "Location permission denied — select a Sri Lanka corridor manually below."
            }
        }
    )

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("submit_observation_screen"),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item(key = "submit_header") {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Submit Environmental Observation",
                    style = MaterialTheme.typography.headlineSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Capture photo, 10–20s environmental audio, GPS, and multilingual description for Gemini AI Logic analysis.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }

        // Quick Sri Lanka corridor scenario templates (executes full multimodal Gemini + Firestore pipeline)
        item(key = "field_scenario_presets") {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = "Quick Field Templates (5 Sri Lanka Corridors)",
                    style = MaterialTheme.typography.labelMedium,
                    color = AcousticTeal
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    FIELD_SCENARIO_PRESETS.forEach { preset ->
                        FilterChip(
                            selected = false,
                            onClick = { viewModel.applyPreset(preset) },
                            label = { Text(preset.label) }
                        )
                    }
                }
            }
        }

        mediaFeedback?.let { feedback ->
            item(key = "media_feedback") {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = MaterialTheme.shapes.small,
                    color = AmberReview.copy(alpha = 0.14f),
                    border = BorderStroke(1.dp, AmberReview.copy(alpha = 0.4f))
                ) {
                    Text(
                        text = feedback,
                        style = MaterialTheme.typography.bodySmall,
                        color = AmberReview,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }
        }

        item(key = "language_selector") {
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
                    Text(
                        text = "Observation Language (English · සිංහල · தமிழ்)",
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("EN" to "English", "SI" to "සිංහල", "TA" to "தமிழ்").forEach { (code, label) ->
                            FilterChip(
                                selected = state.languageCode == code,
                                onClick = { viewModel.setLanguage(code) },
                                label = { Text("$code · $label") }
                            )
                        }
                    }
                }
            }
        }

        // Photo & Audio Capture
        item(key = "media_capture") {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "Multimodal Field Evidence",
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = {
                                photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            },
                            modifier = Modifier
                                .weight(1f)
                                .minimumInteractiveComponentSize()
                                .testTag("btn_pick_photo")
                        ) {
                            Icon(Icons.Outlined.PhotoCamera, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (state.photoBitmap == null) "Add Photo" else "Change Photo", maxLines = 1)
                        }

                        OutlinedButton(
                            onClick = {
                                if (state.isRecordingAudio) {
                                    recorder.stopAndReadPayload().onSuccess { clip ->
                                        viewModel.setAudioClip(clip)
                                    }.onFailure { err ->
                                        mediaFeedback = err.localizedMessage
                                    }
                                    viewModel.setRecordingState(false, 0)
                                } else {
                                    val granted = ContextCompat.checkSelfPermission(
                                        context,
                                        Manifest.permission.RECORD_AUDIO
                                    ) == PackageManager.PERMISSION_GRANTED
                                    if (granted) {
                                        recorder.startRecording().onSuccess {
                                            viewModel.setRecordingState(true, 0)
                                            mediaFeedback = null
                                        }.onFailure { err ->
                                            mediaFeedback = "Microphone unavailable (${err.localizedMessage}). Upload an audio file or describe the sound."
                                        }
                                    } else {
                                        recordAudioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                    }
                                }
                            },
                            colors = if (state.isRecordingAudio) {
                                ButtonDefaults.outlinedButtonColors(contentColor = SignalCoral)
                            } else {
                                ButtonDefaults.outlinedButtonColors()
                            },
                            modifier = Modifier
                                .weight(1f)
                                .minimumInteractiveComponentSize()
                                .testTag("btn_record_audio")
                        ) {
                            Icon(
                                imageVector = if (state.isRecordingAudio) Icons.Outlined.Stop else Icons.Outlined.Mic,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = if (state.isRecordingAudio) "Stop (${state.recordingSeconds}s)" else "Record Audio",
                                maxLines = 1
                            )
                        }
                    }

                    if (state.isRecordingAudio) {
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = MaterialTheme.shapes.small,
                            color = MaterialTheme.colorScheme.surfaceContainerHigh
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = "Live Acoustic Input Level",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = AcousticTeal
                                    )
                                    Text(
                                        text = "${state.recordingSeconds}s / 30s",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = SignalCoral
                                    )
                                }
                                LiveAcousticWaveformCanvas(amplitudes = micAmplitudes)
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = { audioPickerLauncher.launch(arrayOf("audio/*")) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .minimumInteractiveComponentSize()
                            .testTag("btn_upload_audio")
                    ) {
                        Icon(Icons.Outlined.AudioFile, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Upload Audio File (WAV / MP3 / M4A)")
                    }

                    state.photoBitmap?.let { bmp ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Image(
                                bitmap = bmp.asImageBitmap(),
                                contentDescription = "Selected field photograph preview",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .weight(1f)
                                    .height(140.dp)
                                    .clip(MaterialTheme.shapes.small)
                            )
                            IconButton(onClick = { viewModel.setPhoto(null) }) {
                                Icon(Icons.Outlined.DeleteOutline, contentDescription = "Remove photo", tint = SignalCoral)
                            }
                        }
                    }

                    state.audioClip?.let { clip ->
                        Surface(
                            modifier = Modifier.fillMaxWidth(),
                            shape = MaterialTheme.shapes.small,
                            color = MaterialTheme.colorScheme.surfaceContainerHigh
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "Audio Attached · ${clip.durationSec}s (${clip.mimeType})",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = AcousticTeal
                                    )
                                    Text(
                                        text = "${clip.bytes.size / 1024} KB · ${clip.displayName}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                IconButton(
                                    onClick = {
                                        if (isPlayingAudio) {
                                            player.stop()
                                            isPlayingAudio = false
                                        } else {
                                            player.playBytes(context, clip.bytes) {
                                                isPlayingAudio = false
                                            }.onSuccess {
                                                isPlayingAudio = true
                                            }.onFailure { err ->
                                                mediaFeedback = err.localizedMessage
                                            }
                                        }
                                    }
                                ) {
                                    Icon(
                                        imageVector = if (isPlayingAudio) Icons.Outlined.Stop else Icons.Outlined.PlayArrow,
                                        contentDescription = "Preview audio",
                                        tint = ForestEmerald
                                    )
                                }
                                IconButton(
                                    onClick = {
                                        player.stop()
                                        isPlayingAudio = false
                                        viewModel.setAudioClip(null)
                                    }
                                ) {
                                    Icon(Icons.Outlined.DeleteOutline, contentDescription = "Remove audio", tint = SignalCoral)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Description & GPS / Manual Location
        item(key = "description_and_location") {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.surfaceContainer,
                border = BorderStroke(1.dp, CanopyOutlineSubtle)
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    OutlinedTextField(
                        value = state.description,
                        onValueChange = viewModel::updateDescription,
                        label = { Text("Field Description (${state.languageCode})") },
                        placeholder = { Text("Describe machinery sounds, bird calls, tree clearing, or water changes...") },
                        minLines = 3,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("submit_description_input")
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = state.selectedLocation.siteName,
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = String.format(
                                    Locale.US,
                                    "%.4f° N, %.4f° E · %s (%s)",
                                    state.selectedLocation.latitude,
                                    state.selectedLocation.longitude,
                                    state.selectedLocation.district,
                                    if (state.isGpsCaptured) "GPS Fix" else "Manual Corridor"
                                ),
                                style = MaterialTheme.typography.labelSmall,
                                color = AcousticTeal
                            )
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
                                            viewModel.setLocation(coord, fromGps = true)
                                            mediaFeedback = null
                                        }.onFailure { err ->
                                            mediaFeedback = err.localizedMessage
                                        }
                                    }
                                } else {
                                    locationPermissionLauncher.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
                                }
                            },
                            modifier = Modifier
                                .minimumInteractiveComponentSize()
                                .testTag("btn_capture_gps")
                        ) {
                            Icon(Icons.Outlined.GpsFixed, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Capture GPS")
                        }
                    }

                    Text(
                        text = "Manual Sri Lanka Corridor Fallback",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        SRI_LANKA_CORRIDORS.forEach { corridor ->
                            FilterChip(
                                selected = state.selectedLocation.siteName == corridor.siteName,
                                onClick = { viewModel.setLocation(corridor, fromGps = false) },
                                label = { Text(corridor.district) }
                            )
                        }
                    }
                }
            }
        }

        // Submit Button
        item(key = "submit_action") {
            val isAnalyzing = state.analysisState is SubmitAnalysisState.Analyzing
            Button(
                onClick = viewModel::submitWithGemini,
                enabled = !isAnalyzing,
                colors = ButtonDefaults.buttonColors(
                    containerColor = ForestEmerald,
                    contentColor = ObsidianCanvas
                ),
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
                    .minimumInteractiveComponentSize()
                    .testTag("btn_analyze_gemini")
            ) {
                if (isAnalyzing) {
                    CircularProgressIndicator(
                        modifier = Modifier.size(20.dp),
                        color = ObsidianCanvas,
                        strokeWidth = 2.dp
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Text("Analyzing via Gemini AI Logic...", style = MaterialTheme.typography.labelLarge)
                } else {
                    Icon(Icons.Outlined.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Analyze with Gemini & Save", style = MaterialTheme.typography.labelLarge)
                }
            }
        }

        // Live Analysis Result or Error
        item(key = "analysis_result") {
            when (val status = state.analysisState) {
                is SubmitAnalysisState.Idle -> {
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
                            Icon(Icons.Outlined.Shield, contentDescription = null, tint = ForestEmerald, modifier = Modifier.size(20.dp))
                            Text(
                                text = "Every Gemini analysis logs model ID, timestamps, and limitations to Firestore and enters as Pending Human Review.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
                is SubmitAnalysisState.Analyzing -> Unit
                is SubmitAnalysisState.Error -> {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.medium,
                        color = SignalCoral.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, SignalCoral.copy(alpha = 0.45f))
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = status.message,
                                style = MaterialTheme.typography.bodyMedium,
                                color = SignalCoral
                            )
                            if (status.canSaveManualFallback) {
                                OutlinedButton(
                                    onClick = viewModel::saveManualFallback,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text("Save Without AI (Manual Fallback)")
                                }
                            }
                        }
                    }
                }
                is SubmitAnalysisState.Success -> {
                    val obs = status.observation
                    val res = status.structuredResult
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = MaterialTheme.shapes.medium,
                        color = DeepCanopyContainer.copy(alpha = 0.65f),
                        border = BorderStroke(1.dp, ForestEmerald.copy(alpha = 0.55f))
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
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Outlined.CheckCircle, contentDescription = null, tint = ForestEmerald, modifier = Modifier.size(18.dp))
                                    Text(
                                        text = "Saved · ${obs.id}",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = ForestEmerald
                                    )
                                }
                                DataOriginBadge(origin = DataOrigin.LIVE_GEMINI)
                            }

                            Text(
                                text = obs.title,
                                style = MaterialTheme.typography.titleMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )

                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                CategoryBadge(category = res.category)
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = MaterialTheme.colorScheme.surfaceContainerHigh
                                ) {
                                    Text(
                                        text = "Model ${obs.confidencePercent}% · Quality ${obs.intelligence.evidenceQualityScore}% · ${res.evidenceRecord.latencyMs}ms",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = AcousticTeal,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = MaterialTheme.colorScheme.surfaceContainerHigh
                                ) {
                                    Text(
                                        text = obs.intelligence.multimodalConsistencyStatus.label,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = ForestEmerald,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }
                            }

                            if (obs.intelligence.nearestReserveName.isNotBlank()) {
                                Text(
                                    text = "Geospatial Context: ${obs.intelligence.nearestReserveName} (~${obs.intelligence.nearestReserveDistanceKm ?: 0.0} km)",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = ForestEmerald
                                )
                            }

                            Text(
                                text = res.summary,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurface
                            )

                            if (obs.intelligence.multimodalConflicts.isNotEmpty()) {
                                Text(
                                    text = "Modality Conflicts: ${obs.intelligence.multimodalConflicts.joinToString("; ")}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = SignalCoral
                                )
                            }

                            Text(
                                text = "Limitations: ${obs.limitations}",
                                style = MaterialTheme.typography.bodySmall,
                                color = AmberReview
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                OutlinedButton(
                                    onClick = onNavigateToMap,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("View on Map", maxLines = 1)
                                }
                                Button(
                                    onClick = onNavigateToEvidence,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = ForestEmerald,
                                        contentColor = ObsidianCanvas
                                    ),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("Evidence Log", maxLines = 1)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
