package com.example.data.repository

import android.content.Context
import androidx.annotation.Keep
import com.example.R
import com.example.data.memory.EnvironmentalMemoryEngine
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceModality
import com.example.data.model.GeminiAnalysisRecord
import com.example.data.model.GeoCoordinate
import com.example.data.model.ObservationCategory
import com.example.data.model.ProcessingStatus
import com.example.data.model.RecurringPattern
import com.example.data.model.ReviewStatus
import com.example.data.remote.OperationType
import com.example.data.remote.handleFirestoreError
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.ServerTimestamp
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Keep
@IgnoreExtraProperties
data class FirestoreObservationDto(
    @DocumentId val id: String = "",
    val userId: String = "",
    val title: String = "",
    val description: String = "",
    val languageCode: String = "EN",
    val category: String = ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION.wireKey,
    val confidencePercent: Long = 0L,
    val evidenceModalities: List<String> = emptyList(),
    val evidenceSummary: String = "",
    val potentialConcern: String = "",
    val limitations: String = "",
    val suggestedNextStep: String = "",
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val siteName: String = "",
    val district: String = "",
    val reviewStatus: String = ReviewStatus.PENDING_HUMAN_REVIEW.name,
    val dataOrigin: String = DataOrigin.LIVE_GEMINI.name,
    val requiresHumanReview: Boolean = true,
    val hasPhoto: Boolean = false,
    val hasAudio: Boolean = false,
    val audioDurationSec: Long? = null,
    val photoThumbnailBase64: String? = null,
    val reviewerNote: String? = null,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class FirestoreEvidenceLogDto(
    @DocumentId val reportId: String = "",
    val userId: String = "",
    val observationId: String = "",
    val modelIdentifier: String = "",
    val requestTimestampIso: String = "",
    val responseTimestampIso: String = "",
    val latencyMs: Long = 0L,
    val processingStatus: String = ProcessingStatus.SUCCESS.name,
    val structuredCategory: String = ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION.wireKey,
    val confidencePercent: Long = 0L,
    val rawJsonResponse: String = "",
    val rationale: String = "",
    val limitations: String = "",
    val hasPhotoPayload: Boolean = false,
    val hasAudioPayload: Boolean = false,
    val errorMessage: String? = null,
    val dataOrigin: String = DataOrigin.LIVE_GEMINI.name,
    @ServerTimestamp val createdAt: Timestamp? = null
)

@Keep
@IgnoreExtraProperties
data class FirestoreMemoryPatternDto(
    @DocumentId val id: String = "",
    val userId: String = "",
    val title: String = "",
    val category: String = ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION.wireKey,
    val region: String = "",
    val radiusKm: Double = 0.0,
    val dateWindow: String = "",
    val patternConfidenceLabel: String = "",
    val summary: String = "",
    val supportingObservationIds: List<String> = emptyList(),
    val dataOrigin: String = DataOrigin.LIVE_GEMINI.name,
    @ServerTimestamp val createdAt: Timestamp? = null,
    @ServerTimestamp val updatedAt: Timestamp? = null
)

class FirestoreObservationRepository(
    private val db: FirebaseFirestore,
    private val auth: FirebaseAuth = Firebase.auth
) {
    constructor(context: Context) : this(
        FirebaseFirestore.getInstance(
            context.applicationContext.getString(R.string.firestore_database_id)
        )
    )

    private fun requireUserId(): String {
        return auth.currentUser?.uid
            ?: throw IllegalStateException("User must be signed in with Google before accessing Firestore.")
    }

    fun observeLiveObservations(userId: String): Flow<List<EnvironmentalObservation>> = flow {
        if (userId.isBlank()) {
            emit(emptyList())
            return@flow
        }
        val path = "users/$userId/observations"
        emitAll(
            db.collection("users").document(userId).collection("observations")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        FirestoreObservationDto::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).map { it.toDomain() }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    fun observeLiveEvidenceLogs(userId: String): Flow<List<GeminiAnalysisRecord>> = flow {
        if (userId.isBlank()) {
            emit(emptyList())
            return@flow
        }
        val path = "users/$userId/evidenceLogs"
        emitAll(
            db.collection("users").document(userId).collection("evidenceLogs")
                .orderBy("createdAt", Query.Direction.DESCENDING)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        FirestoreEvidenceLogDto::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).map { it.toDomain() }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    fun observeLiveMemoryPatterns(userId: String): Flow<List<RecurringPattern>> = flow {
        if (userId.isBlank()) {
            emit(emptyList())
            return@flow
        }
        val path = "users/$userId/memoryPatterns"
        emitAll(
            db.collection("users").document(userId).collection("memoryPatterns")
                .orderBy("updatedAt", Query.Direction.DESCENDING)
                .snapshots()
                .map { snapshot ->
                    snapshot.toObjects(
                        FirestoreMemoryPatternDto::class.java,
                        DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                    ).map { it.toDomain() }
                }
                .catch { error ->
                    val firestoreError = generateSequence(error) { it.cause }
                        .filterIsInstance<FirebaseFirestoreException>()
                        .firstOrNull()
                    if (firestoreError == null && error is CancellationException) throw error
                    val exceptionToLog = firestoreError ?: (error as? Exception)
                    if (exceptionToLog != null && auth.currentUser?.uid == userId) {
                        handleFirestoreError(exceptionToLog, OperationType.LIST, path)
                    }
                    throw error
                }
        )
    }

    fun observeCombinedObservations(userId: String): Flow<List<EnvironmentalObservation>> =
        combine(
            observeLiveObservations(userId),
            SampleObservationRepository.observations
        ) { live, sample ->
            live + sample
        }

    fun observeCombinedPatterns(userId: String): Flow<List<RecurringPattern>> =
        combine(
            observeLiveMemoryPatterns(userId),
            SampleObservationRepository.recurringPatterns
        ) { live, sample ->
            live + sample
        }

    fun observeCombinedEvidence(userId: String): Flow<List<GeminiAnalysisRecord>> =
        combine(
            observeLiveEvidenceLogs(userId),
            SampleObservationRepository.evidenceRecords
        ) { live, sample ->
            live + sample
        }

    suspend fun saveObservationAndEvidence(
        userId: String,
        observation: EnvironmentalObservation,
        evidenceLog: GeminiAnalysisRecord
    ): Result<Unit> {
        var currentPath = "users/$userId/observations/${observation.id}"
        return try {
            val uid = requireUserId()
            check(uid == userId) { "Signed-in user changed; refusing cross-user write." }
            require(observation.id.matches(Regex("^[a-zA-Z0-9_\\-]{1,128}$"))) {
                "Invalid observation ID format."
            }

            val obsRef = db.collection("users").document(uid)
                .collection("observations").document(observation.id)
            currentPath = obsRef.path

            val obsPayload = mapOf(
                "userId" to uid,
                "title" to observation.title.take(180).padMin3(),
                "description" to observation.description.take(2000).padMin3(),
                "languageCode" to observation.languageCode.coerceLanguageCode(),
                "category" to observation.category.wireKey,
                "confidencePercent" to observation.confidencePercent.coerceIn(0, 100),
                "evidenceModalities" to observation.evidenceModalities.map { it.name }.take(6),
                "evidenceSummary" to observation.evidenceSummary.ifBlank { "Community report" }.take(1500),
                "potentialConcern" to observation.potentialConcern.ifBlank { "Requires human review" }.take(1000),
                "limitations" to observation.limitations.ifBlank { "Ground confirmation required" }.take(1500),
                "suggestedNextStep" to observation.suggestedNextStep.ifBlank { "Route to volunteer reviewer" }.take(1000),
                "latitude" to observation.location.latitude.coerceIn(-90.0, 90.0),
                "longitude" to observation.location.longitude.coerceIn(-180.0, 180.0),
                "siteName" to observation.location.siteName.ifBlank { "Sri Lanka Field Site" }.take(150),
                "district" to observation.location.district.ifBlank { "Colombo" }.take(100),
                "reviewStatus" to observation.reviewStatus.name,
                "dataOrigin" to if (observation.dataOrigin == DataOrigin.MANUAL_FALLBACK) "MANUAL_FALLBACK" else "LIVE_GEMINI",
                "requiresHumanReview" to true,
                "hasPhoto" to (observation.photoThumbnailBase64 != null),
                "hasAudio" to (observation.audioDurationSec != null),
                "audioDurationSec" to observation.audioDurationSec?.coerceIn(0, 600),
                "photoThumbnailBase64" to observation.photoThumbnailBase64?.take(340000),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null } as Map<String, Any>

            obsRef.set(obsPayload).await()

            // Save immutable Gemini evidence log
            saveEvidenceLogOnly(uid, evidenceLog)

            // Recompute Environmental Memory patterns from live Firestore observations
            val allLive = db.collection("users").document(uid)
                .collection("observations")
                .get()
                .await()
                .toObjects(
                    FirestoreObservationDto::class.java,
                    DocumentSnapshot.ServerTimestampBehavior.ESTIMATE
                )
                .map { it.toDomain() }

            val detected = EnvironmentalMemoryEngine.detectLivePatterns(allLive)
            upsertMemoryPatterns(uid, detected)

            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, currentPath)
            Result.failure(e)
        }
    }

    suspend fun saveEvidenceLogOnly(
        userId: String,
        evidenceLog: GeminiAnalysisRecord
    ): Result<Unit> {
        val logPath = "users/$userId/evidenceLogs/${evidenceLog.reportId}"
        return try {
            val uid = requireUserId()
            check(uid == userId) { "Signed-in user changed; refusing cross-user write." }
            val logRef = db.collection("users").document(uid)
                .collection("evidenceLogs").document(evidenceLog.reportId)

            val logPayload = mapOf(
                "userId" to uid,
                "observationId" to evidenceLog.observationId.take(128),
                "modelIdentifier" to evidenceLog.modelIdentifier.ifBlank { "gemini-3.8-flash" }.take(100),
                "requestTimestampIso" to evidenceLog.requestTimestampIso.ifBlank { "unknown" }.take(64),
                "responseTimestampIso" to evidenceLog.responseTimestampIso.ifBlank { "unknown" }.take(64),
                "latencyMs" to evidenceLog.latencyMs.coerceIn(0L, 300_000L),
                "processingStatus" to when (evidenceLog.status) {
                    ProcessingStatus.SUCCESS -> "SUCCESS"
                    ProcessingStatus.FAILED -> "FAILED"
                    else -> "INCOMPLETE"
                },
                "structuredCategory" to evidenceLog.structuredCategory.wireKey,
                "confidencePercent" to evidenceLog.confidencePercent.coerceIn(0, 100),
                "rawJsonResponse" to evidenceLog.rawJsonResponse.take(7900),
                "rationale" to evidenceLog.rationale.take(1950),
                "limitations" to evidenceLog.limitations.take(1950),
                "hasPhotoPayload" to evidenceLog.hasPhotoPayload,
                "hasAudioPayload" to evidenceLog.hasAudioPayload,
                "errorMessage" to evidenceLog.errorMessage?.take(950),
                "dataOrigin" to "LIVE_GEMINI",
                "createdAt" to FieldValue.serverTimestamp()
            ).filterValues { it != null } as Map<String, Any>

            logRef.set(logPayload).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.CREATE, logPath)
            Result.failure(e)
        }
    }

    suspend fun updateReviewStatus(
        userId: String,
        observationId: String,
        newStatus: ReviewStatus,
        reviewerNote: String? = null
    ): Result<Unit> {
        if (observationId.startsWith("OBS-SL-")) {
            SampleObservationRepository.updateReviewStatus(observationId, newStatus)
            return Result.success(Unit)
        }
        val docPath = "users/$userId/observations/$observationId"
        return try {
            val uid = requireUserId()
            check(uid == userId) { "Signed-in user changed." }
            require(observationId.isNotBlank()) { "Observation ID must not be blank." }
            val docRef = db.collection("users").document(uid)
                .collection("observations").document(observationId)

            val updates = mutableMapOf<String, Any>(
                "reviewStatus" to newStatus.name,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            if (!reviewerNote.isNullOrBlank()) {
                updates["reviewerNote"] = reviewerNote.take(500)
            }
            docRef.update(updates).await()
            Result.success(Unit)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            handleFirestoreError(e, OperationType.UPDATE, docPath)
            Result.failure(e)
        }
    }

    private suspend fun upsertMemoryPatterns(uid: String, patterns: List<RecurringPattern>) {
        for (pattern in patterns) {
            val patPath = "users/$uid/memoryPatterns/${pattern.id}"
            try {
                val patRef = db.collection("users").document(uid)
                    .collection("memoryPatterns").document(pattern.id)
                val existingDoc = patRef.get().await()
                if (existingDoc.exists()) {
                    patRef.update(
                        mapOf(
                            "title" to pattern.title.take(180),
                            "radiusKm" to pattern.radiusKm.coerceIn(0.0, 500.0),
                            "dateWindow" to pattern.dateWindow.take(100),
                            "patternConfidenceLabel" to pattern.patternConfidenceLabel.take(120),
                            "summary" to pattern.summary.take(1500),
                            "supportingObservationIds" to pattern.supportingObservationIds.take(20),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                } else {
                    patRef.set(
                        mapOf(
                            "userId" to uid,
                            "title" to pattern.title.take(180),
                            "category" to pattern.category.wireKey,
                            "region" to pattern.region.take(150),
                            "radiusKm" to pattern.radiusKm.coerceIn(0.0, 500.0),
                            "dateWindow" to pattern.dateWindow.take(100),
                            "patternConfidenceLabel" to pattern.patternConfidenceLabel.take(120),
                            "summary" to pattern.summary.take(1500),
                            "supportingObservationIds" to pattern.supportingObservationIds.take(20),
                            "dataOrigin" to "LIVE_GEMINI",
                            "createdAt" to FieldValue.serverTimestamp(),
                            "updatedAt" to FieldValue.serverTimestamp()
                        )
                    ).await()
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                handleFirestoreError(e, OperationType.WRITE, patPath)
            }
        }
    }

    private fun String.padMin3(): String {
        val trimmed = trim()
        return if (trimmed.length < 3) trimmed.padEnd(3, '.') else trimmed
    }

    private fun String.coerceLanguageCode(): String =
        if (this in setOf("EN", "SI", "TA", "EN / SI", "EN / TA")) this else "EN"
}

private fun FirestoreObservationDto.toDomain(): EnvironmentalObservation {
    val parsedCategory = ObservationCategory.entries.firstOrNull { it.wireKey == category }
        ?: ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION
    val parsedStatus = ReviewStatus.entries.firstOrNull { it.name == reviewStatus }
        ?: ReviewStatus.PENDING_HUMAN_REVIEW
    val parsedOrigin = DataOrigin.entries.firstOrNull { it.name == dataOrigin }
        ?: DataOrigin.LIVE_GEMINI
    val modalities = evidenceModalities.mapNotNull { raw ->
        EvidenceModality.entries.firstOrNull { it.name == raw }
    }
    val epochMs = createdAt?.toDate()?.time ?: System.currentTimeMillis()
    val ageDays = ((System.currentTimeMillis() - epochMs) / 86_400_000L).toInt().coerceIn(0, 6)
    val dayBucket = (6 - ageDays).coerceIn(0, 6)
    val timeLabel = SimpleDateFormat("MMM d · HH:mm", Locale.US).format(Date(epochMs))

    return EnvironmentalObservation(
        id = id,
        title = title,
        description = description,
        languageCode = languageCode,
        category = parsedCategory,
        confidencePercent = confidencePercent.toInt().coerceIn(0, 100),
        evidenceModalities = modalities,
        evidenceSummary = evidenceSummary,
        potentialConcern = potentialConcern,
        limitations = limitations,
        suggestedNextStep = suggestedNextStep,
        location = GeoCoordinate(
            latitude = latitude,
            longitude = longitude,
            siteName = siteName,
            district = district
        ),
        observedAtLabel = timeLabel,
        dayBucketIndex = dayBucket,
        createdEpochMs = epochMs,
        reviewStatus = parsedStatus,
        dataOrigin = parsedOrigin,
        photoThumbnailBase64 = photoThumbnailBase64,
        audioDurationSec = audioDurationSec?.toInt(),
        reviewerNote = reviewerNote
    )
}

private fun FirestoreEvidenceLogDto.toDomain(): GeminiAnalysisRecord {
    val parsedCategory = ObservationCategory.entries.firstOrNull { it.wireKey == structuredCategory }
        ?: ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION
    val parsedStatus = ProcessingStatus.entries.firstOrNull { it.name == processingStatus }
        ?: ProcessingStatus.INCOMPLETE

    return GeminiAnalysisRecord(
        reportId = reportId,
        observationId = observationId,
        modelIdentifier = modelIdentifier,
        requestTimestampIso = requestTimestampIso,
        responseTimestampIso = responseTimestampIso,
        processedAtLabel = responseTimestampIso.ifBlank { "Live" },
        latencyMs = latencyMs,
        status = parsedStatus,
        structuredCategory = parsedCategory,
        confidencePercent = confidencePercent.toInt().coerceIn(0, 100),
        rawJsonResponse = rawJsonResponse,
        rationale = rationale,
        limitations = limitations,
        hasPhotoPayload = hasPhotoPayload,
        hasAudioPayload = hasAudioPayload,
        errorMessage = errorMessage,
        dataOrigin = DataOrigin.LIVE_GEMINI
    )
}

private fun FirestoreMemoryPatternDto.toDomain(): RecurringPattern {
    val parsedCategory = ObservationCategory.entries.firstOrNull { it.wireKey == category }
        ?: ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION
    return RecurringPattern(
        id = id,
        title = title,
        category = parsedCategory,
        region = region,
        radiusKm = radiusKm,
        dateWindow = dateWindow,
        patternConfidenceLabel = patternConfidenceLabel,
        summary = summary,
        supportingObservationIds = supportingObservationIds,
        dataOrigin = DataOrigin.LIVE_GEMINI
    )
}
