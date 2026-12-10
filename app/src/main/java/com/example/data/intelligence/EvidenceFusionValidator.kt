package com.example.data.intelligence

import com.example.data.ai.GeminiStructuredResult
import com.example.data.conservation.ConservationContext
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceQualityRating
import com.example.data.model.HotspotRiskLevel
import com.example.data.model.IntelligenceBreakdown
import com.example.data.model.MultimodalConsistencyStatus
import com.example.data.model.ObservationCategory

data class FusedIntelligenceResult(
    val calibratedConfidencePercent: Int,
    val breakdown: IntelligenceBreakdown,
    val fusedLimitations: String,
    val fusedNextStep: String
)

/**
 * Stage 4 — Multimodal Evidence Fusion & Responsible AI Guardrail Validator.
 * Cross-checks Stage 1 deterministic diagnostics, Stage 2 Gemini findings,
 * Stage 3A conservation context, and Stage 3B corridor risk without inventing certainty.
 */
object EvidenceFusionValidator {

    private val accusatoryTerms = listOf(
        "illegal logging",
        "poacher confirmed",
        "criminal act",
        "guilty of",
        "proven illegal"
    )

    fun fuse(
        stage1: Stage1EvidenceDiagnostics,
        gemini: GeminiStructuredResult,
        conservationContext: ConservationContext,
        historicalObservations: List<EnvironmentalObservation>
    ): FusedIntelligenceResult {
        val conflicts = gemini.multimodalConflicts.toMutableList()

        // Cross-check acoustic/visual mismatch honestly
        val descClaimsSound = gemini.category == ObservationCategory.UNUSUAL_ENVIRONMENTAL_NOISE ||
            gemini.category == ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY
        if (descClaimsSound && !stage1.audioAttached && stage1.imageAttached) {
            conflicts.add("Sound-related category inferred without attached audio recording.")
        }
        if (stage1.isImageDarkOrBlurry && gemini.confidencePercent > 75) {
            conflicts.add("High model classification score paired with low image clarity/exposure.")
        }

        // Compute fused evidence quality score (calibrated independently of model confidence)
        val combinedQualityScore = ((stage1.objectiveQualityScore + gemini.evidenceQualityScore) / 2)
            .let { if (stage1.isImageDarkOrBlurry) minOf(it, 64) else it }
            .coerceIn(5, 98)

        val qualityRating = when {
            combinedQualityScore >= 78 && !stage1.isImageDarkOrBlurry -> EvidenceQualityRating.HIGH
            combinedQualityScore >= 52 -> EvidenceQualityRating.MODERATE
            combinedQualityScore >= 30 -> EvidenceQualityRating.LOW
            else -> EvidenceQualityRating.INSUFFICIENT
        }

        val modalityCount = listOf(stage1.imageAttached, stage1.audioAttached, true).count { it }
        val consistencyStatus = when {
            conflicts.isNotEmpty() -> MultimodalConsistencyStatus.CONTRADICTORY
            modalityCount <= 1 -> MultimodalConsistencyStatus.SINGLE_MODALITY
            gemini.multimodalConsistencyStatus == MultimodalConsistencyStatus.SUPPORTED ->
                MultimodalConsistencyStatus.SUPPORTED
            else -> MultimodalConsistencyStatus.PARTIALLY_SUPPORTED
        }

        // Calibrate classification confidence conservatively when evidence quality is low or contradictory
        var calibratedConfidence = gemini.confidencePercent
        if (consistencyStatus == MultimodalConsistencyStatus.CONTRADICTORY) {
            calibratedConfidence = minOf(calibratedConfidence, 65)
        }
        if (qualityRating == EvidenceQualityRating.LOW || qualityRating == EvidenceQualityRating.INSUFFICIENT) {
            calibratedConfidence = minOf(calibratedConfidence, 58)
        }

        // Determine corridor hotspot indicator from historical memory
        val corridorRisk = PredictiveRiskEngine.analyzeCorridorRisk(historicalObservations)
            .firstOrNull { it.corridorName == conservationContext.nearestReserve.name }
            ?.riskLevel ?: HotspotRiskLevel.BASELINE

        val limitationParts = buildList {
            add(sanitizeNonAccusatory(gemini.limitations))
            stage1.diagnosticNotes.forEach { add(it) }
            if (conflicts.isNotEmpty()) {
                add("Modality conflicts: ${conflicts.joinToString("; ")}")
            }
            add(conservationContext.advisoryDisclaimer)
        }.distinct()

        val nextStep = if (qualityRating == EvidenceQualityRating.LOW ||
            qualityRating == EvidenceQualityRating.INSUFFICIENT ||
            stage1.isImageDarkOrBlurry
        ) {
            "Request clearer daytime photograph / additional audio sample and complete human review."
        } else {
            sanitizeNonAccusatory(gemini.suggestedNextStep)
        }

        val breakdown = IntelligenceBreakdown(
            schemaVersion = "echoearth-v2.0",
            evidenceQualityScore = combinedQualityScore,
            evidenceQualityRating = qualityRating,
            multimodalConsistencyStatus = consistencyStatus,
            multimodalConflicts = conflicts.distinct(),
            imageFindings = gemini.imageFindings,
            audioFindings = gemini.audioFindings,
            textFindings = gemini.textFindings,
            acousticEnergyBars = stage1.acousticEnergyBars,
            hotspotRiskLevel = corridorRisk,
            nearestReserveName = conservationContext.nearestReserve.name,
            nearestReserveDistanceKm = conservationContext.distanceKm,
            pipelineStagesExecuted = listOf(
                "Stage 1: Image (${if (stage1.imageAttached) "${stage1.imageWidthPx}x${stage1.imageHeightPx}" else "none"}) & Audio (${stage1.audioDurationSec}s)",
                "Stage 2: Gemini 2.5 Multimodal Extraction",
                "Stage 3A: Conservation Context (${conservationContext.nearestReserve.name})",
                "Stage 3B: Corridor Memory & Risk (${corridorRisk.name})",
                "Stage 4: Evidence Fusion & Responsible AI Gate"
            )
        )

        return FusedIntelligenceResult(
            calibratedConfidencePercent = calibratedConfidence.coerceIn(0, 100),
            breakdown = breakdown,
            fusedLimitations = limitationParts.joinToString(" ").take(1450),
            fusedNextStep = nextStep.take(950)
        )
    }

    fun sanitizeNonAccusatory(text: String): String {
        var cleaned = text
        for (term in accusatoryTerms) {
            if (cleaned.contains(term, ignoreCase = true)) {
                cleaned = cleaned.replace(term, "unverified activity requiring human review", ignoreCase = true)
            }
        }
        return cleaned
    }
}
