package com.example.ui.screens.dashboard

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.ObservationCategory
import com.example.data.model.RecurringPattern
import com.example.data.model.ReviewStatus
import com.example.data.repository.FirestoreObservationRepository
import com.google.firebase.firestore.FirebaseFirestoreException
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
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

    val uiState: StateFlow<DashboardUiState> = combine(
        combinedObservationsFlow,
        combinedPatternsFlow,
        selectedCategoryFlow,
        showPendingOnlyFlow,
        searchQueryFlow,
        selectedObservationIdFlow,
        errorMessageFlow
    ) { values ->
        @Suppress("UNCHECKED_CAST")
        val observations = values[0] as List<EnvironmentalObservation>
        @Suppress("UNCHECKED_CAST")
        val patterns = values[1] as List<RecurringPattern>
        val selectedCategory = values[2] as ObservationCategory?
        val showPendingOnly = values[3] as Boolean
        val query = values[4] as String
        val selectedId = values[5] as String?
        val errMsg = values[6] as String?

        val categoryCounts = ObservationCategory.entries.associateWith { cat ->
            observations.count { it.category == cat }
        }

        val dailyCounts = (0..6).map { day ->
            observations.count { it.dayBucketIndex == day }
        }

        val pendingCount = observations.count {
            it.reviewStatus == ReviewStatus.PENDING_HUMAN_REVIEW || it.reviewStatus == ReviewStatus.IN_REVIEW
        }

        val filtered = observations.filter { obs ->
            val matchesCategory = selectedCategory == null || obs.category == selectedCategory
            val matchesPending = !showPendingOnly ||
                obs.reviewStatus == ReviewStatus.PENDING_HUMAN_REVIEW ||
                obs.reviewStatus == ReviewStatus.IN_REVIEW
            val trimmed = query.trim()
            val matchesQuery = trimmed.isEmpty() ||
                obs.title.contains(trimmed, ignoreCase = true) ||
                obs.location.siteName.contains(trimmed, ignoreCase = true) ||
                obs.location.district.contains(trimmed, ignoreCase = true) ||
                obs.id.contains(trimmed, ignoreCase = true)
            matchesCategory && matchesPending && matchesQuery
        }

        DashboardUiState(
            totalObservations = observations.size,
            controlledSampleCount = observations.count { it.dataOrigin == DataOrigin.CONTROLLED_SAMPLE },
            liveObservationCount = observations.count { it.dataOrigin != DataOrigin.CONTROLLED_SAMPLE },
            pendingHumanReviewsCount = pendingCount,
            recurringPatternsCount = patterns.size,
            categoryCounts = categoryCounts,
            dailyActivityCounts = dailyCounts,
            selectedCategory = selectedCategory,
            showPendingOnly = showPendingOnly,
            searchQuery = query,
            filteredObservations = filtered,
            recurringPatterns = patterns,
            selectedObservation = observations.firstOrNull { it.id == selectedId },
            errorMessage = errMsg
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = DashboardUiState()
    )

    fun selectCategory(category: ObservationCategory?) {
        selectedCategoryFlow.value = category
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
}
