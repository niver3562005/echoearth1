package com.example.data.model

enum class ProcessingStatus(val label: String) {
    CONTROLLED_BASELINE("Controlled Baseline"),
    SUCCESS("Success"),
    FAILED("Failed"),
    INCOMPLETE("Incomplete")
}

data class GeminiAnalysisRecord(
    val reportId: String,
    val observationId: String,
    val modelIdentifier: String,
    val schemaVersion: String = "echoearth-v2.0",
    val requestTimestampIso: String = "",
    val responseTimestampIso: String = "",
    val processedAtLabel: String,
    val latencyMs: Long = 0L,
    val status: ProcessingStatus,
    val structuredCategory: ObservationCategory,
    val confidencePercent: Int,
    val evidenceQualityScore: Int = confidencePercent,
    val multimodalStatus: String = "single_modality",
    val rawJsonResponse: String = "",
    val rationale: String,
    val limitations: String,
    val hasPhotoPayload: Boolean = false,
    val hasAudioPayload: Boolean = false,
    val errorMessage: String? = null,
    val dataOrigin: DataOrigin
)
