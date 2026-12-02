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

data class GeoCoordinate(
    val latitude: Double,
    val longitude: Double,
    val siteName: String,
    val district: String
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
    val reviewerNote: String? = null
)
