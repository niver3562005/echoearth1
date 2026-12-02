package com.example.data.ai

import com.example.data.model.GeminiAnalysisRecord
import com.example.data.model.GeoCoordinate

/**
 * Contract for multimodal environmental intelligence analysis
 * across photos, environmental audio, GPS, and Sinhala/Tamil/English descriptions.
 */
interface EnvironmentalIntelligenceService {
    suspend fun analyzeObservation(request: AnalysisRequest): Result<GeminiAnalysisRecord>
}

data class AnalysisRequest(
    val observationId: String,
    val description: String,
    val languageCode: String,
    val location: GeoCoordinate,
    val hasPhoto: Boolean,
    val hasAudio: Boolean
)
