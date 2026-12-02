package com.example.ui.screens.dashboard

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.conservation.SriLankaConservationRegistry
import com.example.data.intelligence.PredictiveRiskEngine
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceModality
import com.example.data.model.ObservationCategory
import com.example.data.model.RecurringPattern
import com.example.data.model.ReviewStatus
import com.example.data.repository.FirestoreObservationRepository
import com.example.ui.components.CorridorWatchSummary
import com.example.ui.components.SustainabilityMetrics
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

private const val TAG = "DashboardVM"

data class DashboardUiState(
    val totalObservations: Int = 0,
    val controlledSampleCount: Int = 0,
    val liveObservationCount: Int = 0,
    val pendingHumanReviewsCount: Int = 0,
    val recurringPatternsCount: Int = 0,
    val categoryCounts: Map<ObservationCategory, Int> = emptyMap(),
    val dailyActivityCounts: List<Int> = List(7) { 0 },
    val sustainabilityMetrics: SustainabilityMetrics = SustainabilityMetrics(),
    val corridorWatchlist: List<CorridorWatchSummary> = emptyList(),
    val selectedCorridor: String? = null,
    val selectedCategory: ObservationCategory? = null,
    val showPendingOnly: Boolean = false,
    val searchQuery: String = "",
    val filteredObservations: List<EnvironmentalObservation> = emptyList(),
    val recurringPatterns: List<RecurringPattern> = emptyList(),
    val selectedObservation: EnvironmentalObservation? = null,
    val errorMessage: String? = null
)

class DashboardViewModel(
    private val firestoreRepository: FirestoreObservationRepository,
    private val currentUserId: String
) : ViewModel() {

    private val selectedCategoryFlow = MutableStateFlow<ObservationCategory?>(null)
    private val selectedCorridorFlow = MutableStateFlow<String?>(null)
    private val showPendingOnlyFlow = MutableStateFlow(false)
    private val searchQueryFlow = MutableStateFlow("")
    private val selectedObservationIdFlow = MutableStateFlow<String?>(null)
    private val errorMessageFlow = MutableStateFlow<String?>(null)

    private val combinedObservationsFlow = firestoreRepository
        .observeCombinedObservations(currentUserId)
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            val root = firestoreError ?: error
            Log.w(TAG, "Failed to observe Firestore observations", root)
            errorMessageFlow.value = root.message ?: "Unable to sync live observations."
            emit(emptyList())
        }

    private val combinedPatternsFlow = firestoreRepository
        .observeCombinedPatterns(currentUserId)
        .catch { error ->
            val firestoreError = generateSequence(error) { it.cause }
                .filterIsInstance<FirebaseFirestoreException>()
                .firstOrNull()
            if (firestoreError == null && error is CancellationException) throw error
            Log.w(TAG, "Failed to observe Firestore patterns", firestoreError ?: error)
            emit(emptyList())
        }

    private val filterStateFlow = combine(
        selectedCategoryFlow,
        selectedCorridorFlow,
        showPendingOnlyFlow,
        searchQueryFlow,
        selectedObservationIdFlow
    ) { category, corridor, pendingOnly, query, selectedId ->
        FilterSelection(category, corridor, pendingOnly, query, selectedId)
    }

    val uiState: StateFlow<DashboardUiState> = combine(
        combinedObservationsFlow,
        combinedPatternsFlow,
        filterStateFlow,
        errorMessageFlow
    ) { observations, patterns, filter, errMsg ->
        val categoryCounts = ObservationCategory.entries.associateWith { cat ->
            observations.count { it.category == cat }
        }

        val dailyCounts = (0..6).map { day ->
            observations.count { it.dayBucketIndex == day }
        }

        val pendingCount = observations.count {
            it.reviewStatus == ReviewStatus.PENDING_HUMAN_REVIEW || it.reviewStatus == ReviewStatus.IN_REVIEW
        }

        val proximityById = observations.associate { obs ->
            obs.id to SriLankaConservationRegistry.nearestReserve(obs.location)
        }

        val reserveBufferCount = proximityById.values.count { it.distanceKm <= 10.0 }
        val verifiedCount = observations.count { it.reviewStatus == ReviewStatus.HUMAN_VERIFIED }
        val verificationRate = if (observations.isNotEmpty()) {
            (verifiedCount * 100) / observations.size
        } else 0

        val multimodalCount = observations.count { obs ->
            val hasMedia = EvidenceModality.PHOTO in obs.evidenceModalities ||
                EvidenceModality.AUDIO in obs.evidenceModalities
            hasMedia && EvidenceModality.GPS in obs.evidenceModalities
        }
        val multimodalRate = if (observations.isNotEmpty()) {
            (multimodalCount * 100) / observations.size
        } else 0

        val activeZones = proximityById.values
            .filter { it.distanceKm <= 25.0 }
            .map { it.zone.name }
            .toSet()

        val corridorWatchlist = SriLankaConservationRegistry.protectedZones.mapNotNull { zone ->
            val matching = observations.filter { obs ->
                val prox = proximityById[obs.id]
                prox?.zone?.name == zone.name && prox.distanceKm <= 25.0
            }
            if (matching.isEmpty()) null
            else CorridorWatchSummary(
                name = zone.name,
                district = zone.coordinate.district,
                designation = zone.designation,
                totalReports = matching.size,
                pendingReports = matching.count {
                    it.reviewStatus == ReviewStatus.PENDING_HUMAN_REVIEW ||
                        it.reviewStatus == ReviewStatus.IN_REVIEW
                }
            )
        }.sortedByDescending { it.totalReports }

        val filtered = observations.filter { obs ->
            val matchesCategory = filter.category == null || obs.category == filter.category
            val matchesCorridor = filter.corridor == null ||
                proximityById[obs.id]?.zone?.name == filter.corridor
            val matchesPending = !filter.pendingOnly ||
                obs.reviewStatus == ReviewStatus.PENDING_HUMAN_REVIEW ||
                obs.reviewStatus == ReviewStatus.IN_REVIEW
            val trimmed = filter.query.trim()
            val matchesQuery = trimmed.isEmpty() ||
                obs.title.contains(trimmed, ignoreCase = true) ||
                obs.location.siteName.contains(trimmed, ignoreCase = true) ||
                obs.location.district.contains(trimmed, ignoreCase = true) ||
                obs.id.contains(trimmed, ignoreCase = true)
            matchesCategory && matchesCorridor && matchesPending && matchesQuery
        }.let { list ->
            if (filter.pendingOnly) {
                list.sortedByDescending { PredictiveRiskEngine.activeLearningPriorityScore(it) }
            } else {
                list
            }
        }

        DashboardUiState(
            totalObservations = observations.size,
            controlledSampleCount = observations.count { it.dataOrigin == DataOrigin.CONTROLLED_SAMPLE },
            liveObservationCount = observations.count { it.dataOrigin != DataOrigin.CONTROLLED_SAMPLE },
            pendingHumanReviewsCount = pendingCount,
            recurringPatternsCount = patterns.size,
            categoryCounts = categoryCounts,
            dailyActivityCounts = dailyCounts,
            sustainabilityMetrics = SustainabilityMetrics(
                reserveBufferReports = reserveBufferCount,
                humanVerificationRatePercent = verificationRate,
                multimodalCoveragePercent = multimodalRate,
                activeCorridorsCount = activeZones.size
            ),
            corridorWatchlist = corridorWatchlist,
            selectedCorridor = filter.corridor,
            selectedCategory = filter.category,
            showPendingOnly = filter.pendingOnly,
            searchQuery = filter.query,
            filteredObservations = filtered,
            recurringPatterns = patterns,
            selectedObservation = observations.firstOrNull { it.id == filter.selectedId },
            errorMessage = errMsg
        )
    }
        .flowOn(Dispatchers.Default)
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5_000),
            initialValue = DashboardUiState()
        )

    fun selectCategory(category: ObservationCategory?) {
        selectedCategoryFlow.value = category
    }

    fun selectCorridor(corridorName: String?) {
        selectedCorridorFlow.value = corridorName
    }

    fun togglePendingOnly() {
        showPendingOnlyFlow.value = !showPendingOnlyFlow.value
    }

    fun setPendingOnly(enabled: Boolean) {
        showPendingOnlyFlow.value = enabled
    }

    fun updateSearchQuery(query: String) {
        searchQueryFlow.value = query
    }

    fun openObservation(observationId: String) {
        selectedObservationIdFlow.value = observationId
    }

    fun closeObservation() {
        selectedObservationIdFlow.value = null
    }

    fun dismissError() {
        errorMessageFlow.value = null
    }

    fun updateReviewStatus(observationId: String, newStatus: ReviewStatus, reviewerNote: String? = null) {
        viewModelScope.launch {
            val result = firestoreRepository.updateReviewStatus(
                userId = currentUserId,
                observationId = observationId,
                newStatus = newStatus,
                reviewerNote = reviewerNote
            )
            result.onFailure { err ->
                errorMessageFlow.value = err.localizedMessage ?: "Failed to update review status."
            }
        }
    }

    fun logReviewCorrection(
        observation: EnvironmentalObservation,
        correctedCategory: ObservationCategory,
        newStatus: ReviewStatus,
        reviewerNote: String? = null
    ) {
        if (observation.id.startsWith("OBS-SL-")) return
        viewModelScope.launch {
            firestoreRepository.saveReviewCorrection(
                userId = currentUserId,
                observation = observation,
                correctedCategory = correctedCategory,
                newStatus = newStatus,
                reviewerNote = reviewerNote
            ).onFailure { err ->
                errorMessageFlow.value = err.localizedMessage ?: "Failed to log review correction."
            }
        }
    }

    private data class FilterSelection(
        val category: ObservationCategory?,
        val corridor: String?,
        val pendingOnly: Boolean,
        val query: String,
        val selectedId: String?
    )
}
