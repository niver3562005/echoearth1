package com.example.data.model

import androidx.annotation.DrawableRes

enum class DataOrigin(val badgeLabel: String) {
    CONTROLLED_SAMPLE("CONTROLLED SAMPLE"),
    LIVE_GEMINI("LIVE GEMINI"),
    MANUAL_FALLBACK("MANUAL FALLBACK")
}

enum class ReviewStatus(val label: String) {
    PENDING_HUMAN_REVIEW("Pending Human Review"),
    IN_REVIEW("In Human Review"),
    HUMAN_VERIFIED("Human Verified"),
    NEEDS_MORE_EVIDENCE("Needs More Evidence")
}

enum class EvidenceModality(val shortLabel: String) {
    PHOTO("Photo"),
    AUDIO("Audio"),
    TEXT("Text"),
    GPS("GPS")
}

enum class EvidenceQualityRating(val label: String, val wireKey: String) {
    HIGH("High Quality", "high"),
    MODERATE("Moderate Quality", "moderate"),
    LOW("Low Quality", "low"),
    INSUFFICIENT("Insufficient Evidence", "insufficient")
}

enum class MultimodalConsistencyStatus(val label: String, val wireKey: String) {
    SUPPORTED("Supported Across Modalities", "supported"),
    PARTIALLY_SUPPORTED("Partially Supported", "partially_supported"),
    CONTRADICTORY("Conflicting Evidence Detected", "contradictory"),
    SINGLE_MODALITY("Single-Modality Submission", "single_modality")
}

enum class HotspotRiskLevel(val label: String) {
    BASELINE("Baseline Activity"),
    ELEVATED("Elevated Corridor Activity"),
    HIGH_REVIEW_PRIORITY("Emerging Hotspot · Review Priority")
}

data class GeoCoordinate(
    val latitude: Double,
    val longitude: Double,
    val siteName: String,
    val district: String
)

data class IntelligenceBreakdown(
    val schemaVersion: String = "echoearth-v2.0",
    val evidenceQualityScore: Int = 70,
    val evidenceQualityRating: EvidenceQualityRating = EvidenceQualityRating.MODERATE,
    val multimodalConsistencyStatus: MultimodalConsistencyStatus = MultimodalConsistencyStatus.SINGLE_MODALITY,
    val multimodalConflicts: List<String> = emptyList(),
    val imageFindings: List<String> = emptyList(),
    val audioFindings: List<String> = emptyList(),
    val textFindings: List<String> = emptyList(),
    val acousticEnergyBars: List<Int> = emptyList(),
    val hotspotRiskLevel: HotspotRiskLevel = HotspotRiskLevel.BASELINE,
    val nearestReserveName: String = "",
    val nearestReserveDistanceKm: Double? = null,
    val pipelineStagesExecuted: List<String> = listOf(
        "Stage 1: Evidence Quality & GPS Validation",
        "Stage 2: Gemini Multimodal Extraction",
        "Stage 3: Conservation & Memory Context",
        "Stage 4: Evidence Fusion & Responsible AI Gate"
    )
)

data class ReviewCorrectionRecord(
    val id: String,
    val observationId: String,
    val originalCategory: ObservationCategory,
    val correctedCategory: ObservationCategory,
    val reviewStatus: ReviewStatus,
    val reviewerNote: String,
    val evidenceQualityScore: Int,
    val eligibleForActiveLearning: Boolean,
    val modelIdentifier: String,
    val schemaVersion: String,
    val recordedAtIso: String
)

data class EnvironmentalObservation(
    val id: String,
    val title: String,
    val description: String,
    val languageCode: String,
    val category: ObservationCategory,
    val confidencePercent: Int,
    val evidenceModalities: List<EvidenceModality>,
    val evidenceSummary: String,
    val potentialConcern: String = "",
    val limitations: String,
    val suggestedNextStep: String = "Assign local volunteer or ranger for human review.",
    val location: GeoCoordinate,
    val observedAtLabel: String,
    val dayBucketIndex: Int, // 0..6 representing last 7 days
    val createdEpochMs: Long = 0L,
    val reviewStatus: ReviewStatus,
    val dataOrigin: DataOrigin,
    @DrawableRes val samplePhotoRes: Int? = null,
    val photoThumbnailBase64: String? = null,
    val audioDurationSec: Int? = null,
    val reviewerNote: String? = null,
    val intelligence: IntelligenceBreakdown = IntelligenceBreakdown()
)
