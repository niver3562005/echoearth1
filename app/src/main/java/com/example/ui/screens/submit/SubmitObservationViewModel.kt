package com.example.ui.screens.submit

import android.graphics.Bitmap
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.core.media.AudioClipPayload
import com.example.core.media.SRI_LANKA_CORRIDORS
import com.example.core.media.bitmapToBase64Thumbnail
import com.example.data.ai.AnalysisFailureException
import com.example.data.ai.GeminiEnvironmentalAnalyzer
import com.example.data.ai.GeminiObservationInput
import com.example.data.ai.GeminiStructuredResult
import com.example.data.conservation.SriLankaConservationRegistry
import com.example.data.intelligence.EvidenceFusionValidator
import com.example.data.intelligence.EvidenceProcessingService
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceModality
import com.example.data.model.GeoCoordinate
import com.example.data.model.ObservationCategory
import com.example.data.model.ReviewStatus
import com.example.data.repository.FirestoreObservationRepository
import com.example.data.repository.SampleObservationRepository
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.Locale
import java.util.UUID

sealed interface SubmitAnalysisState {
    data object Idle : SubmitAnalysisState
    data object Analyzing : SubmitAnalysisState
    data class Success(
        val observation: EnvironmentalObservation,
        val structuredResult: GeminiStructuredResult
    ) : SubmitAnalysisState
    data class Error(
        val message: String,
        val canSaveManualFallback: Boolean = true
    ) : SubmitAnalysisState
}

data class SubmitUiState(
    val languageCode: String = "EN",
    val description: String = "",
    val selectedLocation: GeoCoordinate = SRI_LANKA_CORRIDORS.first(),
    val isGpsCaptured: Boolean = false,
    val photoBitmap: Bitmap? = null,
    val audioClip: AudioClipPayload? = null,
    val isRecordingAudio: Boolean = false,
    val recordingSeconds: Int = 0,
    val amplitudeHistory: List<Int> = emptyList(),
    val analysisState: SubmitAnalysisState = SubmitAnalysisState.Idle
)

data class FieldScenarioPreset(
    val label: String,
    val description: String,
    val languageCode: String,
    val location: GeoCoordinate
)

val FIELD_SCENARIO_PRESETS = listOf(
    FieldScenarioPreset(
        label = "Machinery · Sinharaja",
        description = "Heavy diesel engine and earthmoving excavator noise heard for 15 minutes near the forest buffer trail.",
        languageCode = "EN",
        location = GeoCoordinate(6.4055, 80.4192, "Sinharaja Kudawa Trail", "Ratnapura")
    ),
    FieldScenarioPreset(
        label = "Wetland Birds · Gampaha",
        description = "Multiple white wading birds foraging near coastal mangrove roots at dawn; species unclear from distance.",
        languageCode = "EN",
        location = GeoCoordinate(7.0684, 79.8542, "Muthurajawela Wetland", "Gampaha")
    ),
    FieldScenarioPreset(
        label = "Canopy Clearing · Matale",
        description = "වන මායිමේ අලුතින් කපන ලද ගස් කඳන් කිහිපයක් සහ පඳුරු හෙළි කිරීමක් දක්නට ලැබුණි.",
        languageCode = "SI",
        location = GeoCoordinate(7.4621, 80.7850, "Knuckles Perimeter", "Matale")
    ),
    FieldScenarioPreset(
        label = "Canal Turbidity · Colombo",
        description = "சாலையோர வடிகால் கால்வாயில் மழை இல்லாத நிலையிலும் கலங்கிய நீர் தேங்கியுள்ளது.",
        languageCode = "TA",
        location = GeoCoordinate(6.9271, 79.8612, "Colombo Canal Point", "Colombo")
    ),
    FieldScenarioPreset(
        label = "Follow-Up · Kudawa",
        description = "Follow-up mechanical sawing sound heard 400 meters from the earlier Kudawa trail observation.",
        languageCode = "EN",
        location = GeoCoordinate(6.4078, 80.4205, "Sinharaja Kudawa Sector B", "Ratnapura")
    )
)

class SubmitObservationViewModel(
    private val firestoreRepository: FirestoreObservationRepository,
    private val analyzer: GeminiEnvironmentalAnalyzer,
    private val currentUserId: String
) : ViewModel() {

    private val _uiState = MutableStateFlow(SubmitUiState())
    val uiState: StateFlow<SubmitUiState> = _uiState.asStateFlow()

    fun setLanguage(code: String) {
        _uiState.update { it.copy(languageCode = code) }
    }

    fun updateDescription(text: String) {
        _uiState.update { it.copy(description = text) }
    }

    fun setLocation(coordinate: GeoCoordinate, fromGps: Boolean) {
        _uiState.update { it.copy(selectedLocation = coordinate, isGpsCaptured = fromGps) }
    }

    fun updateManualCoordinates(siteName: String, district: String, lat: Double, lon: Double) {
        _uiState.update {
            it.copy(
                selectedLocation = GeoCoordinate(lat, lon, siteName, district),
                isGpsCaptured = false
            )
        }
    }

    fun setPhoto(bitmap: Bitmap?) {
        _uiState.update { it.copy(photoBitmap = bitmap) }
    }

    fun setAudioClip(clip: AudioClipPayload?) {
        _uiState.update { it.copy(audioClip = clip) }
    }

    fun setRecordingState(recording: Boolean, seconds: Int = 0, amplitudeSample: Int? = null) {
        _uiState.update { state ->
            val nextHistory = when {
                recording && amplitudeSample != null -> (state.amplitudeHistory + amplitudeSample).takeLast(24)
                recording -> state.amplitudeHistory
                else -> state.amplitudeHistory
            }
            state.copy(
                isRecordingAudio = recording,
                recordingSeconds = seconds,
                amplitudeHistory = nextHistory
            )
        }
    }

    fun applyPreset(preset: FieldScenarioPreset) {
        _uiState.update {
            it.copy(
                languageCode = preset.languageCode,
                description = preset.description,
                selectedLocation = preset.location,
                isGpsCaptured = false,
                analysisState = SubmitAnalysisState.Idle
            )
        }
    }

    fun resetResult() {
        _uiState.update { it.copy(analysisState = SubmitAnalysisState.Idle) }
    }

    fun submitWithGemini() {
        val current = _uiState.value
        val desc = current.description.trim()
        if (desc.length < 5 && current.photoBitmap == null && current.audioClip == null) {
            _uiState.update {
                it.copy(
                    analysisState = SubmitAnalysisState.Error(
                        message = "Please add a field description (at least 5 characters), a photo, or an audio clip.",
                        canSaveManualFallback = false
                    )
                )
            }
            return
        }

        val effectiveDescription = desc.ifBlank {
            "Field media submission (${if (current.photoBitmap != null) "photo" else ""}${if (current.audioClip != null) " audio" else ""}) captured at ${current.selectedLocation.siteName}."
        }
        val obsId = "OBS-LIVE-${UUID.randomUUID().toString().take(8).uppercase(Locale.US)}"

        viewModelScope.launch {
            _uiState.update { it.copy(analysisState = SubmitAnalysisState.Analyzing) }

            // Stage 1: Deterministic Photo Exposure/Sharpness, GPS, and Audio Envelope Check
            val stage1 = EvidenceProcessingService.processEvidence(
                photoBitmap = current.photoBitmap,
                audioBytes = current.audioClip?.bytes,
                audioMimeType = current.audioClip?.mimeType,
                audioDurationSec = current.audioClip?.durationSec,
                amplitudeHistory = current.amplitudeHistory,
                location = current.selectedLocation,
                description = effectiveDescription
            )

            // Stage 2: Gemini 2.5 Multimodal Extraction
            val analysisResult = analyzer.analyze(
                GeminiObservationInput(
                    observationId = obsId,
                    description = effectiveDescription,
                    languageCode = current.languageCode,
                    location = current.selectedLocation,
                    photoBitmap = current.photoBitmap,
                    audioBytes = current.audioClip?.bytes,
                    audioMimeType = current.audioClip?.mimeType,
                    audioDurationSec = current.audioClip?.durationSec
                )
            )

            analysisResult.onSuccess { structured ->
                // Stage 3A & 3B: Sri Lanka Conservation Context + Historical Corridor Risk
                val conservationContext = SriLankaConservationRegistry.retrieveConservationContext(
                    current.selectedLocation
                )
                val existingHistory = runCatching {
                    firestoreRepository.observeCombinedObservations(currentUserId).first()
                }.getOrElse { SampleObservationRepository.observations.first() }
                // Stage 4: Multimodal Evidence Fusion & Responsible AI Guardrail Validation
                val fused = EvidenceFusionValidator.fuse(
                    stage1 = stage1,
                    gemini = structured,
                    conservationContext = conservationContext,
                    historicalObservations = existingHistory
                )

                val modalities = buildList {
                    if (current.photoBitmap != null) add(EvidenceModality.PHOTO)
                    if (current.audioClip != null) add(EvidenceModality.AUDIO)
                    add(EvidenceModality.TEXT)
                    add(EvidenceModality.GPS)
                }
                val thumbBase64 = current.photoBitmap?.let { bitmapToBase64Thumbnail(it) }

                val observation = EnvironmentalObservation(
                    id = obsId,
                    title = EvidenceFusionValidator.sanitizeNonAccusatory(structured.title),
                    description = effectiveDescription,
                    languageCode = current.languageCode,
                    category = structured.category,
                    confidencePercent = fused.calibratedConfidencePercent,
                    evidenceModalities = modalities,
                    evidenceSummary = EvidenceFusionValidator.sanitizeNonAccusatory(
                        "${structured.summary} ${structured.evidenceDescription}".trim()
                    ),
                    potentialConcern = EvidenceFusionValidator.sanitizeNonAccusatory(
                        structured.potentialEnvironmentalConcern
                    ),
                    limitations = fused.fusedLimitations,
                    suggestedNextStep = fused.fusedNextStep,
                    location = current.selectedLocation,
                    observedAtLabel = "Just now",
                    dayBucketIndex = 6,
                    createdEpochMs = System.currentTimeMillis(),
                    reviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW,
                    dataOrigin = DataOrigin.LIVE_GEMINI,
                    photoThumbnailBase64 = thumbBase64,
                    audioDurationSec = current.audioClip?.durationSec,
                    intelligence = fused.breakdown
                )

                val saveResult = firestoreRepository.saveObservationAndEvidence(
                    userId = currentUserId,
                    observation = observation,
                    evidenceLog = structured.evidenceRecord
                )

                saveResult.onSuccess {
                    _uiState.update {
                        it.copy(
                            analysisState = SubmitAnalysisState.Success(
                                observation = observation,
                                structuredResult = structured
                            )
                        )
                    }
                }.onFailure { dbErr ->
                    _uiState.update {
                        it.copy(
                            analysisState = SubmitAnalysisState.Error(
                                message = "Gemini succeeded, but saving to Firestore failed: ${dbErr.localizedMessage}",
                                canSaveManualFallback = false
                            )
                        )
                    }
                }
            }.onFailure { err ->
                if (err is CancellationException) throw err
                val failureLog = (err as? AnalysisFailureException)?.evidenceLog
                if (failureLog != null) {
                    // Record authentic failed Gemini telemetry in Evidence Centre
                    firestoreRepository.saveEvidenceLogOnly(currentUserId, failureLog)
                }
                _uiState.update {
                    it.copy(
                        analysisState = SubmitAnalysisState.Error(
                            message = err.localizedMessage ?: "Gemini analysis failed.",
                            canSaveManualFallback = true
                        )
                    )
                }
            }
        }
    }

    fun saveManualFallback() {
        val current = _uiState.value
        val desc = current.description.trim().ifBlank { "Manual fallback field observation." }
        val obsId = "OBS-MAN-${UUID.randomUUID().toString().take(8).uppercase(Locale.US)}"

        viewModelScope.launch {
            val modalities = buildList {
                if (current.photoBitmap != null) add(EvidenceModality.PHOTO)
                if (current.audioClip != null) add(EvidenceModality.AUDIO)
                add(EvidenceModality.TEXT)
                add(EvidenceModality.GPS)
            }
            val observation = EnvironmentalObservation(
                id = obsId,
                title = desc.take(64),
                description = desc,
                languageCode = current.languageCode,
                category = ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION,
                confidencePercent = 0,
                evidenceModalities = modalities,
                evidenceSummary = "Saved manually after Gemini AI was unavailable.",
                potentialConcern = "Unclassified — awaiting human review.",
                limitations = "No AI classification applied; saved via manual fallback.",
                suggestedNextStep = "Human reviewer to inspect attached evidence directly.",
                location = current.selectedLocation,
                observedAtLabel = "Just now",
                dayBucketIndex = 6,
                createdEpochMs = System.currentTimeMillis(),
                reviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW,
                dataOrigin = DataOrigin.MANUAL_FALLBACK,
                photoThumbnailBase64 = current.photoBitmap?.let { bitmapToBase64Thumbnail(it) },
                audioDurationSec = current.audioClip?.durationSec,
                intelligence = run {
                    val proximity = SriLankaConservationRegistry.nearestReserve(current.selectedLocation)
                    com.example.data.model.IntelligenceBreakdown(
                        schemaVersion = "echoearth-v2.0",
                        evidenceQualityScore = 25,
                        evidenceQualityRating = com.example.data.model.EvidenceQualityRating.INSUFFICIENT,
                        multimodalConsistencyStatus = com.example.data.model.MultimodalConsistencyStatus.SINGLE_MODALITY,
                        nearestReserveName = proximity.zone.name,
                        nearestReserveDistanceKm = proximity.distanceKm,
                        pipelineStagesExecuted = listOf("Manual Fallback (Gemini unavailable)")
                    )
                }
            )

            val fallbackLog = com.example.data.model.GeminiAnalysisRecord(
                reportId = "EVD-FALLBACK-${UUID.randomUUID().toString().take(8).uppercase(Locale.US)}",
                observationId = obsId,
                modelIdentifier = "manual-fallback-no-ai",
                requestTimestampIso = "N/A",
                responseTimestampIso = "N/A",
                processedAtLabel = "Manual Fallback",
                latencyMs = 0L,
                status = com.example.data.model.ProcessingStatus.INCOMPLETE,
                structuredCategory = ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION,
                confidencePercent = 0,
                rawJsonResponse = "",
                rationale = "User saved report manually after AI failure.",
                limitations = "Gemini analysis not completed.",
                hasPhotoPayload = current.photoBitmap != null,
                hasAudioPayload = current.audioClip != null,
                errorMessage = "Saved via manual fallback",
                dataOrigin = DataOrigin.LIVE_GEMINI
            )

            firestoreRepository.saveObservationAndEvidence(currentUserId, observation, fallbackLog)
                .onSuccess {
                    _uiState.update {
                        it.copy(
                            analysisState = SubmitAnalysisState.Error(
                                message = "Saved observation $obsId as MANUAL FALLBACK to Firestore (pending human review).",
                                canSaveManualFallback = false
                            )
                        )
                    }
                }
        }
    }
}
