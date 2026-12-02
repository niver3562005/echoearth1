package com.example.data.repository

import com.example.data.model.EnvironmentalObservation
import com.example.data.model.GeminiAnalysisRecord
import com.example.data.model.RecurringPattern
import com.example.data.model.ReviewStatus
import kotlinx.coroutines.flow.Flow

/**
 * Core repository abstraction for EchoEarth environmental observations,
 * memory patterns, and verification evidence logs.
 */
interface ObservationRepository {
    val observations: Flow<List<EnvironmentalObservation>>
    val recurringPatterns: Flow<List<RecurringPattern>>
    val evidenceRecords: Flow<List<GeminiAnalysisRecord>>

    suspend fun updateReviewStatus(observationId: String, newStatus: ReviewStatus)
}
