package com.example.data.ai

import android.graphics.Bitmap
import android.util.Log
import com.example.data.model.DataOrigin
import com.example.data.model.GeminiAnalysisRecord
import com.example.data.model.GeoCoordinate
import com.example.data.model.ObservationCategory
import com.example.data.model.ProcessingStatus
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.withTimeout
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID

private const val TAG = "GeminiEnvAnalyzer"
const val ECHOEARTH_GEMINI_MODEL = "gemini-3.8-flash"

data class GeminiObservationInput(
    val observationId: String,
    val description: String,
    val languageCode: String,
    val location: GeoCoordinate,
    val photoBitmap: Bitmap? = null,
    val audioBytes: ByteArray? = null,
    val audioMimeType: String? = null,
    val audioDurationSec: Int? = null
)

data class GeminiStructuredResult(
    val title: String,
    val category: ObservationCategory,
    val summary: String,
    val evidenceDescription: String,
    val potentialEnvironmentalConcern: String,
    val confidencePercent: Int,
    val limitations: String,
    val requiresHumanReview: Boolean,
    val suggestedNextStep: String,
    val evidenceRecord: GeminiAnalysisRecord
)

/**
 * Multimodal Gemini AI analyzer via Firebase AI Logic (`Firebase.ai`).
 * Uses strict JSON schema output (`Schema.obj`) and records an authentic
 * [GeminiAnalysisRecord] for every live invocation (both success and failure).
 */
class GeminiEnvironmentalAnalyzer {

    private val observationSchema = Schema.obj(
        properties = mapOf(
            "title" to Schema.string(description = "Concise 5-10 word neutral title describing the environmental observation"),
            "category" to Schema.enumeration(
                values = ObservationCategory.entries.map { it.wireKey },
                description = "Best matching standardized environmental observation category"
            ),
            "summary" to Schema.string(description = "Concise 1-2 sentence explanation of the observation in English"),
            "evidence_description" to Schema.string(description = "Objective description of visual, acoustic, and text clues present"),
            "potential_environmental_concern" to Schema.string(description = "Cautious, non-accusatory statement of potential environmental relevance"),
            "confidence" to Schema.integer(description = "Confidence score from 0 to 100 reflecting evidence quality"),
            "limitations" to Schema.string(description = "Explicit evidence gaps, uncertainties, or alternative benign explanations"),
            "requires_human_review" to Schema.boolean(description = "Always true unless trivial and fully unambiguous; human review is required"),
            "suggested_next_step" to Schema.string(description = "Practical, safe next step for a community reviewer or ranger")
        )
    )

    private val model by lazy {
        Firebase.ai.generativeModel(
            modelName = ECHOEARTH_GEMINI_MODEL,
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = observationSchema
                temperature = 0.2f
            }
        )
    }

    suspend fun analyze(input: GeminiObservationInput): Result<GeminiStructuredResult> {
        val reportId = "EVD-LIVE-${UUID.randomUUID().toString().take(8).uppercase(Locale.US)}"
        val requestStartMs = System.currentTimeMillis()
        val requestIso = formatIsoUtc(requestStartMs)
        val hasPhoto = input.photoBitmap != null
        val hasAudio = input.audioBytes != null && input.audioBytes.isNotEmpty() && !input.audioMimeType.isNullOrBlank()

        val systemAndFieldPrompt = buildPrompt(input, hasPhoto, hasAudio)

        return try {
            val response = withTimeout(60_000L) {
                model.generateContent(
                    content {
                        text(systemAndFieldPrompt)
                        input.photoBitmap?.let { bmp ->
                            image(bmp)
                        }
                        if (hasAudio && input.audioBytes != null && input.audioMimeType != null) {
                            // Keep inline media safely under 20MB limit
                            if (input.audioBytes.size < 18 * 1024 * 1024) {
                                inlineData(input.audioBytes, input.audioMimeType)
                            }
                        }
                    }
                )
            }

            val responseEndMs = System.currentTimeMillis()
            val responseIso = formatIsoUtc(responseEndMs)
            val latencyMs = (responseEndMs - requestStartMs).coerceAtLeast(1L)
            val rawJson = response.text?.trim().orEmpty()

            if (rawJson.isBlank()) {
                val emptyError = "Gemini returned an empty response payload."
                val failedLog = buildFailureLog(
                    reportId = reportId,
                    observationId = input.observationId,
                    requestIso = requestIso,
                    responseIso = responseIso,
                    latencyMs = latencyMs,
                    status = ProcessingStatus.INCOMPLETE,
                    hasPhoto = hasPhoto,
                    hasAudio = hasAudio,
                    errorMessage = emptyError
                )
                return Result.failure(AnalysisFailureException(emptyError, failedLog))
            }

            val parsed = parseStructuredJson(
                rawJson = rawJson,
                reportId = reportId,
                observationId = input.observationId,
                requestIso = requestIso,
                responseIso = responseIso,
                latencyMs = latencyMs,
                hasPhoto = hasPhoto,
                hasAudio = hasAudio
            )
            Result.success(parsed)
        } catch (e: TimeoutCancellationException) {
            val responseEndMs = System.currentTimeMillis()
            val msg = "Gemini analysis timed out after 60 seconds. Please check connectivity and try again."
            Log.e(TAG, msg, e)
            val log = buildFailureLog(
                reportId = reportId,
                observationId = input.observationId,
                requestIso = requestIso,
                responseIso = formatIsoUtc(responseEndMs),
                latencyMs = (responseEndMs - requestStartMs).coerceAtLeast(1L),
                status = ProcessingStatus.FAILED,
                hasPhoto = hasPhoto,
                hasAudio = hasAudio,
                errorMessage = msg
            )
            Result.failure(AnalysisFailureException(msg, log, e))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            val responseEndMs = System.currentTimeMillis()
            val msg = e.localizedMessage ?: "Gemini analysis failed unexpectedly."
            Log.e(TAG, "Gemini AI Logic failure: $msg", e)
            val log = buildFailureLog(
                reportId = reportId,
                observationId = input.observationId,
                requestIso = requestIso,
                responseIso = formatIsoUtc(responseEndMs),
                latencyMs = (responseEndMs - requestStartMs).coerceAtLeast(1L),
                status = ProcessingStatus.FAILED,
                hasPhoto = hasPhoto,
                hasAudio = hasAudio,
                errorMessage = msg.take(800)
            )
            Result.failure(AnalysisFailureException(msg, log, e))
        }
    }

    internal fun parseStructuredJson(
        rawJson: String,
        reportId: String,
        observationId: String,
        requestIso: String,
        responseIso: String,
        latencyMs: Long,
        hasPhoto: Boolean,
        hasAudio: Boolean
    ): GeminiStructuredResult {
        val json = JSONObject(rawJson)
        val wireCategory = json.optString("category", ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION.wireKey)
        val category = ObservationCategory.entries.firstOrNull { it.wireKey == wireCategory }
            ?: ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION

        val title = json.optString("title", "Environmental field observation")
            .ifBlank { "Environmental field observation" }
            .take(180)
        val summary = json.optString("summary", "Structured environmental observation generated.")
            .ifBlank { "Structured environmental observation generated." }
            .take(1500)
        val evidenceDesc = json.optString("evidence_description", "See attached community evidence.")
            .ifBlank { "See attached community evidence." }
            .take(1500)
        val concern = json.optString("potential_environmental_concern", "Requires human verification to assess environmental impact.")
            .ifBlank { "Requires human verification to assess environmental impact." }
            .take(1000)
        val confidence = json.optInt("confidence", 50).coerceIn(0, 100)
        val limitations = json.optString("limitations", "AI output is assistive only; ground verification required.")
            .ifBlank { "AI output is assistive only; ground verification required." }
            .take(1500)
        // Enforce Responsible AI invariant: human review is always required before verification
        val requiresReview = true
        val nextStep = json.optString("suggested_next_step", "Route to local volunteer reviewer for ground confirmation.")
            .ifBlank { "Route to local volunteer reviewer for ground confirmation." }
            .take(1000)

        val record = GeminiAnalysisRecord(
            reportId = reportId,
            observationId = observationId,
            modelIdentifier = ECHOEARTH_GEMINI_MODEL,
            requestTimestampIso = requestIso,
            responseTimestampIso = responseIso,
            processedAtLabel = responseIso,
            latencyMs = latencyMs,
            status = ProcessingStatus.SUCCESS,
            structuredCategory = category,
            confidencePercent = confidence,
            rawJsonResponse = rawJson.take(7900),
            rationale = evidenceDesc,
            limitations = limitations,
            hasPhotoPayload = hasPhoto,
            hasAudioPayload = hasAudio,
            errorMessage = null,
            dataOrigin = DataOrigin.LIVE_GEMINI
        )

        return GeminiStructuredResult(
            title = title,
            category = category,
            summary = summary,
            evidenceDescription = evidenceDesc,
            potentialEnvironmentalConcern = concern,
            confidencePercent = confidence,
            limitations = limitations,
            requiresHumanReview = requiresReview,
            suggestedNextStep = nextStep,
            evidenceRecord = record
        )
    }

    private fun buildFailureLog(
        reportId: String,
        observationId: String,
        requestIso: String,
        responseIso: String,
        latencyMs: Long,
        status: ProcessingStatus,
        hasPhoto: Boolean,
        hasAudio: Boolean,
        errorMessage: String
    ): GeminiAnalysisRecord = GeminiAnalysisRecord(
        reportId = reportId,
        observationId = observationId,
        modelIdentifier = ECHOEARTH_GEMINI_MODEL,
        requestTimestampIso = requestIso,
        responseTimestampIso = responseIso,
        processedAtLabel = responseIso,
        latencyMs = latencyMs,
        status = status,
        structuredCategory = ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION,
        confidencePercent = 0,
        rawJsonResponse = "",
        rationale = "Analysis did not complete.",
        limitations = "No AI classification available due to error.",
        hasPhotoPayload = hasPhoto,
        hasAudioPayload = hasAudio,
        errorMessage = errorMessage.take(950),
        dataOrigin = DataOrigin.LIVE_GEMINI
    )

    private fun buildPrompt(
        input: GeminiObservationInput,
        hasPhoto: Boolean,
        hasAudio: Boolean
    ): String = buildString {
        appendLine("You are EchoEarth, an assistive environmental intelligence analyzer for Sri Lanka.")
        appendLine("Analyze the community field submission below and produce a strict structured JSON observation.")
        appendLine()
        appendLine("RESPONSIBLE AI RULES (MANDATORY):")
        appendLine("1. NEVER claim or confirm that illegal activity (such as illegal logging or poaching) occurred.")
        appendLine("2. NEVER identify an exact wildlife species unless clearly and unambiguously visible/audible; otherwise state uncertainty.")
        appendLine("3. Always state concrete evidence limitations and plausible benign explanations.")
        appendLine("4. Always set requires_human_review = true.")
        appendLine("5. Understand Sinhala (SI), Tamil (TA), English (EN), and romanized Singlish/Tanglish code-mixed field descriptions accurately, preserving local context while responding in clear English.")
        appendLine()
        appendLine("SUBMISSION METADATA:")
        appendLine("- Observation ID: ${input.observationId}")
        appendLine("- Language: ${input.languageCode}")
        appendLine("- Location: ${input.location.siteName}, ${input.location.district} (${input.location.latitude}, ${input.location.longitude})")
        appendLine("- Photo Attached: $hasPhoto")
        appendLine("- Audio Attached: $hasAudio (${input.audioDurationSec ?: 0}s)")
        appendLine("- Observer Description: ${input.description}")
    }

    private fun formatIsoUtc(epochMs: Long): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date(epochMs))
    }
}

class AnalysisFailureException(
    message: String,
    val evidenceLog: GeminiAnalysisRecord,
    cause: Throwable? = null
) : Exception(message, cause)
