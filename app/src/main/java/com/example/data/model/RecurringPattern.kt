package com.example.data.model

data class RecurringPattern(
    val id: String,
    val title: String,
    val category: ObservationCategory,
    val region: String,
    val radiusKm: Double,
    val dateWindow: String,
    val patternConfidenceLabel: String,
    val summary: String,
    val supportingObservationIds: List<String>,
    val dataOrigin: DataOrigin
)
