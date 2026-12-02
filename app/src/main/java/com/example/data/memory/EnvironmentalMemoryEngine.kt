package com.example.data.memory

import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.GeoCoordinate
import com.example.data.model.RecurringPattern
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Environmental Memory Engine:
 * Compares live submitted observations by geographical proximity, category, and time window
 * to identify possible recurring patterns requiring human verification.
 *
 * Never claims identical cause or confirmed environmental danger automatically.
 */
object EnvironmentalMemoryEngine {

    private const val MAX_CLUSTER_RADIUS_KM = 5.0
    private const val MAX_WINDOW_DAYS = 14L

    fun detectLivePatterns(
        liveObservations: List<EnvironmentalObservation>
    ): List<RecurringPattern> {
        if (liveObservations.size < 2) return emptyList()

        val sorted = liveObservations.sortedByDescending { it.createdEpochMs }
        val visited = mutableSetOf<String>()
        val patterns = mutableListOf<RecurringPattern>()

        for (anchor in sorted) {
            if (anchor.id in visited) continue

            val cluster = sorted.filter { candidate ->
                val distKm = haversineDistanceKm(anchor.location, candidate.location)
                val withinDistance = distKm <= MAX_CLUSTER_RADIUS_KM
                val sameOrRelatedCategory = candidate.category == anchor.category ||
                    (anchor.category.name.startsWith("POSSIBLE_") && candidate.category.name.startsWith("POSSIBLE_"))
                val withinWindow = if (anchor.createdEpochMs > 0L && candidate.createdEpochMs > 0L) {
                    kotlin.math.abs(anchor.createdEpochMs - candidate.createdEpochMs) <= MAX_WINDOW_DAYS * 86_400_000L
                } else {
                    true
                }
                withinDistance && sameOrRelatedCategory && withinWindow
            }

            if (cluster.size >= 2) {
                cluster.forEach { visited.add(it.id) }
                val maxRadius = cluster.maxOf { haversineDistanceKm(anchor.location, it.location) }
                    .coerceAtLeast(0.2)
                val roundedRadius = ((maxRadius * 10.0).toInt() / 10.0)
                val ids = cluster.map { it.id }.sorted()
                val patternId = "PAT-LIVE-${ids.first().takeLast(6)}"

                patterns.add(
                    RecurringPattern(
                        id = patternId,
                        title = "${anchor.location.district} · ${anchor.category.shortLabel} Cluster (${cluster.size} reports)",
                        category = anchor.category,
                        region = "${anchor.location.siteName} · ${anchor.location.district}",
                        radiusKm = roundedRadius,
                        dateWindow = "Within $MAX_WINDOW_DAYS days",
                        patternConfidenceLabel = "AI-suggested spatial-temporal match (requires human verification)",
                        summary = "${cluster.size} live observations within ${roundedRadius} km share related ${anchor.category.displayName.lowercase()} signals. Nearby observations may have distinct causes; human verification is required.",
                        supportingObservationIds = ids,
                        dataOrigin = DataOrigin.LIVE_GEMINI
                    )
                )
            }
        }
        return patterns
    }

    fun haversineDistanceKm(a: GeoCoordinate, b: GeoCoordinate): Double {
        val earthRadiusKm = 6371.0
        val dLat = Math.toRadians(b.latitude - a.latitude)
        val dLon = Math.toRadians(b.longitude - a.longitude)
        val lat1 = Math.toRadians(a.latitude)
        val lat2 = Math.toRadians(b.latitude)

        val h = sin(dLat / 2).pow(2) + cos(lat1) * cos(lat2) * sin(dLon / 2).pow(2)
        val c = 2 * atan2(sqrt(h), sqrt(1 - h))
        return earthRadiusKm * c
    }
}
