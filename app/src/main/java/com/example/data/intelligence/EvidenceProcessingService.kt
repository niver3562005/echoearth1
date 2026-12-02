package com.example.data.intelligence

import android.graphics.Bitmap
import android.graphics.Color
import com.example.data.model.EvidenceQualityRating
import com.example.data.model.GeoCoordinate
import kotlin.math.abs

data class Stage1EvidenceDiagnostics(
    val imageAttached: Boolean,
    val imageWidthPx: Int,
    val imageHeightPx: Int,
    val meanBrightness0To255: Int,
    val edgeSharpnessScore: Int,
    val isImageDarkOrBlurry: Boolean,
    val audioAttached: Boolean,
    val audioDurationSec: Int,
    val isValidGps: Boolean,
    val objectiveQualityScore: Int,
    val objectiveQualityRating: EvidenceQualityRating,
    val diagnosticNotes: List<String>,
    val acousticEnergyBars: List<Int>
)

/**
 * Stage 1 — Deterministic Evidence Processing Engine.
 * Evaluates photo exposure/sharpness/resolution, GPS coordinates, and audio envelope telemetry
 * on-device prior to Gemini inference so evidence quality is never overstated.
 */
object EvidenceProcessingService {

    fun processEvidence(
        photoBitmap: Bitmap?,
        audioBytes: ByteArray?,
        audioMimeType: String?,
        audioDurationSec: Int?,
        amplitudeHistory: List<Int> = emptyList(),
        location: GeoCoordinate,
        description: String
    ): Stage1EvidenceDiagnostics {
        val notes = mutableListOf<String>()
        var score = 35 // baseline for GPS + text

        val validGps = location.latitude in -90.0..90.0 &&
            location.longitude in -180.0..180.0 &&
            !(location.latitude == 0.0 && location.longitude == 0.0)
        if (validGps) {
            score += 10
        } else {
            notes.add("Coordinates missing or unverified; manual fallback applied.")
        }

        if (description.trim().length >= 20) {
            score += 10
        } else {
            notes.add("Short text description limits contextual detail.")
        }

        var width = 0
        var height = 0
        var meanLuma = 0
        var sharpness = 0
        var darkOrBlurry = false

        if (photoBitmap != null) {
            width = photoBitmap.width
            height = photoBitmap.height
            val (luma, edge) = evaluateBitmapMetrics(photoBitmap)
            meanLuma = luma
            sharpness = edge

            if (width < 320 || height < 240) {
                darkOrBlurry = true
                notes.add("Low-resolution photograph (${width}x${height}); small canopy or species details may be indistinct.")
                score += 10
            } else {
                score += 20
            }

            if (meanLuma < 42) {
                darkOrBlurry = true
                notes.add("Low-light image (mean brightness $meanLuma/255); shadow regions may obscure features.")
                score -= 10
            } else if (meanLuma > 235) {
                darkOrBlurry = true
                notes.add("Overexposed image (mean brightness $meanLuma/255); highlights may wash out texture.")
                score -= 5
            }

            if (sharpness < 8) {
                darkOrBlurry = true
                notes.add("Low edge contrast / motion blur detected (sharpness $sharpness); visual certainty reduced.")
                score -= 12
            }
        } else {
            notes.add("No photograph attached; visual verification unavailable.")
        }

        val audioOk = audioBytes != null && audioBytes.isNotEmpty() && !audioMimeType.isNullOrBlank()
        val duration = (audioDurationSec ?: 0).coerceAtLeast(0)
        val normalizedBars = if (audioOk) {
            if (amplitudeHistory.isNotEmpty()) {
                amplitudeHistory.takeLast(24).map { it.coerceIn(5, 100) }
            } else {
                deriveCoarseEnvelope(audioBytes!!)
            }
        } else {
            emptyList()
        }

        if (audioOk) {
            score += if (duration >= 5) 20 else 12
            if (duration in 1..4) {
                notes.add("Very short audio clip (${duration}s); may miss intermittent acoustic events.")
            }
        } else {
            notes.add("No field audio recording attached.")
        }

        val clampedScore = score.coerceIn(10, 98)
        val rating = when {
            clampedScore >= 78 && !darkOrBlurry -> EvidenceQualityRating.HIGH
            clampedScore >= 52 -> EvidenceQualityRating.MODERATE
            clampedScore >= 30 -> EvidenceQualityRating.LOW
            else -> EvidenceQualityRating.INSUFFICIENT
        }

        return Stage1EvidenceDiagnostics(
            imageAttached = photoBitmap != null,
            imageWidthPx = width,
            imageHeightPx = height,
            meanBrightness0To255 = meanLuma,
            edgeSharpnessScore = sharpness,
            isImageDarkOrBlurry = darkOrBlurry,
            audioAttached = audioOk,
            audioDurationSec = duration,
            isValidGps = validGps,
            objectiveQualityScore = clampedScore,
            objectiveQualityRating = rating,
            diagnosticNotes = notes,
            acousticEnergyBars = normalizedBars
        )
    }

    internal fun evaluateBitmapMetrics(bitmap: Bitmap): Pair<Int, Int> {
        val w = bitmap.width
        val h = bitmap.height
        if (w <= 2 || h <= 2) return 0 to 0

        val stepX = (w / 32).coerceAtLeast(1)
        val stepY = (h / 32).coerceAtLeast(1)

        var lumaSum = 0L
        var edgeSum = 0L
        var count = 0

        var y = stepY
        while (y < h - stepY) {
            var x = stepX
            while (x < w - stepX) {
                val p = bitmap.getPixel(x, y)
                val pRight = bitmap.getPixel(x + stepX, y)
                val pDown = bitmap.getPixel(x, y + stepY)

                val luma = ((Color.red(p) * 299) + (Color.green(p) * 587) + (Color.blue(p) * 114)) / 1000
                val lumaR = ((Color.red(pRight) * 299) + (Color.green(pRight) * 587) + (Color.blue(pRight) * 114)) / 1000
                val lumaD = ((Color.red(pDown) * 299) + (Color.green(pDown) * 587) + (Color.blue(pDown) * 114)) / 1000

                lumaSum += luma
                edgeSum += abs(luma - lumaR) + abs(luma - lumaD)
                count++
                x += stepX
            }
            y += stepY
        }

        if (count == 0) return 0 to 0
        return (lumaSum / count).toInt() to ((edgeSum / count) / 2).toInt()
    }

    private fun deriveCoarseEnvelope(bytes: ByteArray): List<Int> {
        if (bytes.isEmpty()) return emptyList()
        val bucketCount = 16
        val step = (bytes.size / bucketCount).coerceAtLeast(1)
        return (0 until bucketCount).map { idx ->
            val start = idx * step
            val end = ((idx + 1) * step).coerceAtMost(bytes.size)
            var sum = 0
            for (i in start until end) {
                sum += abs(bytes[i].toInt())
            }
            val avg = sum / (end - start).coerceAtLeast(1)
            ((avg / 128.0) * 85.0 + 15.0).toInt().coerceIn(12, 96)
        }
    }
}
