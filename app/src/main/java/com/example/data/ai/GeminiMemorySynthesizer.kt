package com.example.data.ai

import android.util.Log
import com.example.data.conservation.SriLankaConservationRegistry
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.RecurringPattern
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

private const val TAG = "GeminiMemSynthesizer"

data class MemorySynthesisResult(
    val patternId: String,
    val corridorAssessment: String,
    val measurableOutcome: String,
    val advisoryEn: String,
    val advisorySi: String,
    val advisoryTa: String,
    val uncertaintyNote: String,
    val latencyMs: Long
)

/**
 * Synthesizes multiple spatially/temporally clustered environmental observations
 * into a trilingual (EN / SI / TA) community conservation dispatch via Firebase AI Logic.
 */
class GeminiMemorySynthesizer {

    private val synthesisSchema = Schema.obj(
        properties = mapOf(
            "corridor_assessment" to Schema.string(
                description = "Neutral 2-sentence cross-report synthesis of the cluster without alleging illegal activity"
            ),
            "measurable_conservation_outcome" to Schema.string(
                description = "Concrete, measurable environmental outcome (e.g., watershed turbidity check, canopy buffer patrol, wetland species survey)"
            ),
            "advisory_en" to Schema.string(
                description = "Clear English community & ranger verification dispatch (2-3 sentences)"
            ),
            "advisory_si" to Schema.string(
                description = "Natural, respectful Sinhala translation of the verification dispatch"
            ),
            "advisory_ta" to Schema.string(
                description = "Natural, respectful Tamil translation of the verification dispatch"
            ),
            "uncertainty_note" to Schema.string(
                description = "Explicit statement of evidence limitations and benign alternative causes"
            )
        )
    )

    private val model by lazy {
        Firebase.ai.generativeModel(
            modelName = ECHOEARTH_GEMINI_MODEL,
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = synthesisSchema
                temperature = 0.25f
            }
        )
    }

    suspend fun synthesizePattern(
        pattern: RecurringPattern,
        supportingObservations: List<EnvironmentalObservation>
    ): Result<MemorySynthesisResult> {
        if (supportingObservations.isEmpty()) {
            return Result.failure(IllegalArgumentException("No supporting observations linked to this cluster."))
        }

        val startMs = System.currentTimeMillis()
        val nearestReserve = SriLankaConservationRegistry.nearestReserve(supportingObservations.first().location)
        val prompt = buildString {
            appendLine("You are EchoEarth, a Sri Lankan environmental conservation synthesis assistant.")
            appendLine("Synthesize the following clustered field reports into a cautious, non-accusatory assessment and natural English, Sinhala, and Tamil verification advisories.")
            appendLine()
            appendLine("RESPONSIBLE AI RULES:")
            appendLine("1. NEVER accuse anyone of illegal activity; frame everything as a hypothesis requiring human verification.")
            appendLine("2. Focus on measurable ecological resilience outcomes (watershed health, habitat corridor protection, acoustic disturbance reduction).")
            appendLine("3. Provide natural, culturally respectful Sinhala (advisory_si) and Tamil (advisory_ta) dispatches.")
            appendLine()
            appendLine("CLUSTER SUMMARY:")
            appendLine("- Pattern ID: ${pattern.id}")
            appendLine("- Region: ${pattern.region} (Radius ~${pattern.radiusKm} km, ${pattern.dateWindow})")
            appendLine("- Nearest Reserve: ${nearestReserve.zone.name} (${nearestReserve.zone.designation}, ~${nearestReserve.distanceKm} km)")
            appendLine("- Dominant Category: ${pattern.category.displayName}")
            appendLine()
            appendLine("LINKED OBSERVATIONS:")
            supportingObservations.forEachIndexed { idx, obs ->
                appendLine("${idx + 1}. [${obs.id}] ${obs.title} (${obs.observedAtLabel}, Confidence ${obs.confidencePercent}%, Status ${obs.reviewStatus.label})")
                appendLine("   Site: ${obs.location.siteName} | Summary: ${obs.evidenceSummary}")
                appendLine("   Limitations: ${obs.limitations}")
            }
        }

        return try {
            val response = withTimeout(60_000L) {
                model.generateContent(content { text(prompt) })
            }
            val latencyMs = (System.currentTimeMillis() - startMs).coerceAtLeast(1L)
            val raw = response.text?.trim().orEmpty()
            if (raw.isBlank()) {
                return Result.failure(IllegalStateException("Gemini returned an empty synthesis response."))
            }
            Result.success(parseSynthesisJson(pattern.id, raw, latencyMs))
        } catch (e: TimeoutCancellationException) {
            Result.failure(Exception("Corridor brief synthesis timed out. Please retry.", e))
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Corridor synthesis failed", e)
            Result.failure(e)
        }
    }

    internal fun parseSynthesisJson(
        patternId: String,
        rawJson: String,
        latencyMs: Long
    ): MemorySynthesisResult {
        val json = JSONObject(rawJson)
        return MemorySynthesisResult(
            patternId = patternId,
            corridorAssessment = json.optString("corridor_assessment", "Cluster requires field confirmation.")
                .ifBlank { "Cluster requires field confirmation." },
            measurableOutcome = json.optString("measurable_conservation_outcome", "Targeted ranger verification reduces unnecessary patrols.")
                .ifBlank { "Targeted ranger verification reduces unnecessary patrols." },
            advisoryEn = json.optString("advisory_en", "Community verification requested for this corridor cluster.")
                .ifBlank { "Community verification requested for this corridor cluster." },
            advisorySi = json.optString("advisory_si", "මෙම පාරිසරික නිරීක්ෂණ සඳහා ක්ෂේත්‍ර පරීක්ෂාවක් අවශ්‍ය වේ.")
                .ifBlank { "මෙම පාරිසරික නිරීක්ෂණ සඳහා ක්ෂේත්‍ර පරීක්ෂාවක් අවශ්‍ය වේ." },
            advisoryTa = json.optString("advisory_ta", "இந்த சுற்றுச்சூழல் பதிவுகளுக்கு கள சரிபார்ப்பு தேவைப்படுகிறது.")
                .ifBlank { "இந்த சுற்றுச்சூழல் பதிவுகளுக்கு கள சரிபார்ப்பு தேவைப்படுகிறது." },
            uncertaintyNote = json.optString("uncertainty_note", "Adjacent observations may stem from distinct benign causes.")
                .ifBlank { "Adjacent observations may stem from distinct benign causes." },
            latencyMs = latencyMs
        )
    }
}
