package com.example.data.intelligence

import com.example.data.conservation.SriLankaConservationRegistry
import com.example.data.memory.EnvironmentalMemoryEngine
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.HotspotRiskLevel
import com.example.data.model.MultimodalConsistencyStatus
import com.example.data.model.ReviewStatus

data class HotspotRiskIndicator(
    val corridorName: String,
    val designation: String,
    val riskLevel: HotspotRiskLevel,
    val recent7dCount: Int,
    val previous7dCount: Int,
    val frequencyDeltaLabel: String,
    val supportingObservationIds: List<String>,
    val rationale: String,
    val advisoryDisclaimer: String = "Risk indicator for review prioritization only — not a prediction or confirmation of environmental harm."
)

/**
 * Stage 3B+ — Predictive Risk & Active Learning Prioritization Engine.
 * Evaluates temporal cadence anomalies across 14-day Sri Lanka corridor buffers and
 * prioritizes uncertain, contradictory, or low-evidence-quality reports for human review.
 */
object PredictiveRiskEngine {

    fun analyzeCorridorRisk(
        observations: List<EnvironmentalObservation>,
        referenceNowMs: Long = System.currentTimeMillis()
    ): List<HotspotRiskIndicator> {
        if (observations.isEmpty()) return emptyList()

        val sevenDaysMs = 7L * 86_400_000L
        val fourteenDaysMs = 14L * 86_400_000L

        return SriLankaConservationRegistry.protectedZones.mapNotNull { zone ->
            val corridorObs = observations.filter { obs ->
                EnvironmentalMemoryEngine.haversineDistanceKm(obs.location, zone.coordinate) <= 15.0
            }
            if (corridorObs.isEmpty()) return@mapNotNull null

            val recent7d = corridorObs.filter { obs ->
                obs.dayBucketIndex >= 0 && obs.dayBucketIndex <= 6 &&
                    (obs.createdEpochMs <= 0L || (referenceNowMs - obs.createdEpochMs) <= sevenDaysMs)
            }
            val prior7d = corridorObs.filter { obs ->
                obs.createdEpochMs > 0L &&
                    (referenceNowMs - obs.createdEpochMs) in (sevenDaysMs + 1)..fourteenDaysMs
            }

            val recentCount = recent7d.size
            val prevCount = prior7d.size
            val delta = recentCount - prevCount

            val hasRecurringCategory = corridorObs.groupBy { it.category }.any { it.value.size >= 2 }
            val riskLevel = when {
                (recentCount >= 3 || (recentCount >= 2 && delta > 0)) && hasRecurringCategory ->
                    HotspotRiskLevel.HIGH_REVIEW_PRIORITY
                recentCount >= 2 || hasRecurringCategory ->
                    HotspotRiskLevel.ELEVATED
                else -> HotspotRiskLevel.BASELINE
            }

            val deltaLabel = when {
                delta > 0 -> "+$delta vs prior 7d"
                delta < 0 -> "$delta vs prior 7d"
                else -> "Steady vs prior 7d"
            }

            val rationale = "${corridorObs.size} observation(s) logged within 15 km of ${zone.name}; " +
                "$recentCount in the latest 7-day window ($deltaLabel)."

            HotspotRiskIndicator(
                corridorName = zone.name,
                designation = zone.designation,
                riskLevel = riskLevel,
                recent7dCount = recentCount,
                previous7dCount = prevCount,
                frequencyDeltaLabel = deltaLabel,
                supportingObservationIds = corridorObs.map { it.id },
                rationale = rationale
            )
        }.sortedWith(
            compareByDescending<HotspotRiskIndicator> { it.riskLevel.ordinal }
                .thenByDescending { it.recent7dCount }
        )
    }

    /**
     * Active Learning Priority Score (0..100):
     * Higher scores place uncertain, contradictory, or low-evidence pending reports
     * at the top of the Human Review Queue for ground-truth labeling.
     */
    fun activeLearningPriorityScore(obs: EnvironmentalObservation): Int {
        if (obs.reviewStatus == ReviewStatus.HUMAN_VERIFIED) return 0
        var priority = 100 - obs.confidencePercent
        if (obs.intelligence.multimodalConsistencyStatus == MultimodalConsistencyStatus.CONTRADICTORY) {
            priority += 35
        } else if (obs.intelligence.multimodalConsistencyStatus == MultimodalConsistencyStatus.PARTIALLY_SUPPORTED) {
            priority += 15
        }
        if (obs.intelligence.evidenceQualityScore < 55) {
            priority += 20
        }
        if (obs.reviewStatus == ReviewStatus.NEEDS_MORE_EVIDENCE) {
            priority += 15
        }
        return priority.coerceIn(0, 100)
    }
}
