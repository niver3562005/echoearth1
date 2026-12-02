package com.example.data.intelligence

import android.graphics.Bitmap
import android.graphics.Color
import android.util.Log
import com.example.data.ai.ECHOEARTH_GEMINI_MODEL
import com.google.firebase.Firebase
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.withTimeout
import org.json.JSONObject
import kotlin.math.abs

private const val TAG = "ChangeDetectionSvc"

data class VisualDiffMetrics(
    val brightnessDelta: Int,
    val greenCanopyIndexDelta: Double,
    val structuralChangePercent: Int
)

data class ChangeDetectionReport(
    val vegetationChangeSummary: String,
    val waterOrLandCoverChangeSummary: String,
    val lightingWeatherConfounders: String,
    val changeSignificance: String,
    val limitations: String,
    val visualMetrics: VisualDiffMetrics,
    val requiresHumanReview: Boolean = true,
    val modelIdentifier: String = ECHOEARTH_GEMINI_MODEL,
    val latencyMs: Long = 0L
)

/**
 * Stage 3C — Before-and-After Environmental Change Detection Engine.
 * Combines deterministic pixel/Excess-Green vegetation index comparisons with
 * dual-image Gemini 3.8 Flash multimodal comparison while flagging lighting/camera confounders.
 */
class ChangeDetectionService {

    private val changeSchema = Schema.obj(
        properties = mapOf(
            "vegetation_change_summary" to Schema.string(description = "Objective visual differences in vegetation/canopy cover between baseline and newer photo"),
            "water_or_land_cover_change" to Schema.string(description = "Visible changes in water turbidity, soil exposure, or built surface"),
            "lighting_weather_camera_confounders" to Schema.string(description = "Differences attributable to sunlight, shadows, rain, haze, or camera framing"),
            "change_significance" to Schema.enumeration(
                values = listOf("MINIMAL", "MODERATE_VISUAL_SHIFT", "NOTABLE_VISUAL_SHIFT", "INCONCLUSIVE_CONFOUNDED"),
                description = "Overall significance after discounting lighting and angle differences"
            ),
            "limitations" to Schema.string(description = "Why smartphone comparison is not satellite-grade and requires field verification"),
            "requires_human_review" to Schema.boolean(description = "Always true")
        )
    )

    private val model by lazy {
        Firebase.ai.generativeModel(
            modelName = ECHOEARTH_GEMINI_MODEL,
            generationConfig = generationConfig {
                responseMimeType = "application/json"
                responseSchema = changeSchema
                temperature = 0.2f
            }
        )
    }

    suspend fun comparePhotographs(
        beforeBitmap: Bitmap,
        afterBitmap: Bitmap,
        siteContext: String
    ): Result<ChangeDetectionReport> {
        val metrics = computeDeterministicDiff(beforeBitmap, afterBitmap)
        val startMs = System.currentTimeMillis()
        val prompt = buildString {
            appendLine("You are EchoEarth Change Detection Analyst comparing an OLDER baseline photograph and a NEWER follow-up photograph from $siteContext, Sri Lanka.")
            appendLine("Deterministic pre-check metrics: brightness delta=${metrics.brightnessDelta}, Excess-Green vegetation index delta=${"%.3f".format(metrics.greenCanopyIndexDelta)}, structural pixel diff=${metrics.structuralChangePercent}%.")
            appendLine("MANDATORY RULES:")
            appendLine("1. Distinguish real vegetation/water/soil changes from sun angle, shadows, clouds, rain, or camera framing differences.")
            appendLine("2. Do NOT claim satellite-grade accuracy or illegal activity.")
            appendLine("3. Always set requires_human_review = true.")
        }

        return try {
            val response = withTimeout(60_000L) {
                model.generateContent(
                    content {
                        text(prompt)
                        text("OLDER BASELINE PHOTO:")
                        image(beforeBitmap)
                        text("NEWER FOLLOW-UP PHOTO:")
                        image(afterBitmap)
                    }
                )
            }
            val raw = response.text?.trim().orEmpty()
            if (raw.isBlank()) {
                return Result.failure(IllegalStateException("Change detection returned an empty response."))
            }
            val parsed = parseChangeJson(
                rawJson = raw,
                metrics = metrics,
                latencyMs = (System.currentTimeMillis() - startMs).coerceAtLeast(1L)
            )
            Result.success(parsed)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Dual-photo change detection failed", e)
            Result.failure(e)
        }
    }

    internal fun parseChangeJson(
        rawJson: String,
        metrics: VisualDiffMetrics,
        latencyMs: Long = 0L
    ): ChangeDetectionReport {
        val json = JSONObject(rawJson)
        return ChangeDetectionReport(
            vegetationChangeSummary = json.optString("vegetation_change_summary", "No conclusive vegetation change reported."),
            waterOrLandCoverChangeSummary = json.optString("water_or_land_cover_change", "No conclusive water or soil change reported."),
            lightingWeatherConfounders = json.optString("lighting_weather_camera_confounders", "Camera angle and ambient lighting differences may affect comparison."),
            changeSignificance = json.optString("change_significance", "INCONCLUSIVE_CONFOUNDED"),
            limitations = json.optString(
                "limitations",
                "Ground-level smartphone photos cannot substitute for calibrated orthorectified satellite change detection."
            ),
            visualMetrics = metrics,
            requiresHumanReview = true,
            latencyMs = latencyMs
        )
    }

    companion object {
        fun computeDeterministicDiff(before: Bitmap, after: Bitmap): VisualDiffMetrics {
            val grid = 16
            var lumaBefore = 0.0
            var lumaAfter = 0.0
            var exgBefore = 0.0
            var exgAfter = 0.0
            var changedCells = 0
            val total = grid * grid

            for (gy in 0 until grid) {
                for (gx in 0 until grid) {
                    val bx = ((gx + 0.5) / grid * before.width).toInt().coerceIn(0, before.width - 1)
                    val by = ((gy + 0.5) / grid * before.height).toInt().coerceIn(0, before.height - 1)
                    val ax = ((gx + 0.5) / grid * after.width).toInt().coerceIn(0, after.width - 1)
                    val ay = ((gy + 0.5) / grid * after.height).toInt().coerceIn(0, after.height - 1)

                    val bp = before.getPixel(bx, by)
                    val ap = after.getPixel(ax, ay)

                    val bl = (Color.red(bp) * 0.299 + Color.green(bp) * 0.587 + Color.blue(bp) * 0.114)
                    val al = (Color.red(ap) * 0.299 + Color.green(ap) * 0.587 + Color.blue(ap) * 0.114)
                    lumaBefore += bl
                    lumaAfter += al

                    // Excess Green Vegetation Index (ExG = (2G - R - B) / 255)
                    exgBefore += (2.0 * Color.green(bp) - Color.red(bp) - Color.blue(bp)) / 255.0
                    exgAfter += (2.0 * Color.green(ap) - Color.red(ap) - Color.blue(ap)) / 255.0

                    val colorDiff = abs(Color.red(bp) - Color.red(ap)) +
                        abs(Color.green(bp) - Color.green(ap)) +
                        abs(Color.blue(bp) - Color.blue(ap))
                    if (colorDiff > 75) changedCells++
                }
            }

            return VisualDiffMetrics(
                brightnessDelta = ((lumaAfter - lumaBefore) / total).toInt(),
                greenCanopyIndexDelta = ((exgAfter - exgBefore) / total),
                structuralChangePercent = ((changedCells * 100.0) / total).toInt().coerceIn(0, 100)
            )
        }
    }
}
