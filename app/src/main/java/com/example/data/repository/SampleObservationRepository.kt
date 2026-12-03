package com.example.data.repository

import com.example.R
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceModality
import com.example.data.model.EvidenceQualityRating
import com.example.data.model.GeminiAnalysisRecord
import com.example.data.model.GeoCoordinate
import com.example.data.model.HotspotRiskLevel
import com.example.data.model.IntelligenceBreakdown
import com.example.data.model.MultimodalConsistencyStatus
import com.example.data.model.ObservationCategory
import com.example.data.model.ProcessingStatus
import com.example.data.model.RecurringPattern
import com.example.data.model.ReviewStatus
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/**
 * Provides clearly labelled controlled sample environmental observations across Sri Lanka.
 * Every item carries [DataOrigin.CONTROLLED_SAMPLE] and adheres to Responsible AI rules:
 * no confirmed illegal activity claims, no unverified species certainty, and explicit limitations.
 */
object SampleObservationRepository : ObservationRepository {

    private val _observations = MutableStateFlow(initialSampleObservations())
    override val observations: Flow<List<EnvironmentalObservation>> = _observations.asStateFlow()

    private val _recurringPatterns = MutableStateFlow(initialSamplePatterns())
    override val recurringPatterns: Flow<List<RecurringPattern>> = _recurringPatterns.asStateFlow()

    private val _evidenceRecords = MutableStateFlow(initialSampleEvidenceRecords())
    override val evidenceRecords: Flow<List<GeminiAnalysisRecord>> = _evidenceRecords.asStateFlow()

    override suspend fun updateReviewStatus(observationId: String, newStatus: ReviewStatus) {
        _observations.update { currentList ->
            currentList.map { item ->
                if (item.id == observationId) item.copy(reviewStatus = newStatus) else item
            }
        }
    }

    private fun initialSampleObservations(): List<EnvironmentalObservation> = listOf(
        EnvironmentalObservation(
            id = "OBS-SL-0101",
            title = "Low-frequency diesel & saw acoustic signature near trail edge",
            description = "Community observer recorded rhythmic low-frequency engine noise echoing from the eastern buffer trail at dawn, accompanied by a visible soil clearing.",
            languageCode = "EN",
            category = ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY,
            confidencePercent = 78,
            evidenceModalities = listOf(EvidenceModality.PHOTO, EvidenceModality.AUDIO, EvidenceModality.GPS),
            evidenceSummary = "18s audio clip indicates intermittent 90–140 Hz mechanical harmonics; photo shows disturbed topsoil along buffer path.",
            limitations = "Audio distance estimated; source could be permitted agricultural equipment or road maintenance rather than unauthorized clearing. Requires ranger verification.",
            location = GeoCoordinate(
                latitude = 6.4052,
                longitude = 80.4188,
                siteName = "Sinharaja Buffer — Kudawa East",
                district = "Ratnapura"
            ),
            observedAtLabel = "Today · 06:42 LKT",
            dayBucketIndex = 6,
            reviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW,
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE,
            samplePhotoRes = R.drawable.img_sample_sinharaja,
            audioDurationSec = 18,
            intelligence = IntelligenceBreakdown(
                schemaVersion = "echoearth-v2.0",
                evidenceQualityScore = 82,
                evidenceQualityRating = EvidenceQualityRating.HIGH,
                multimodalConsistencyStatus = MultimodalConsistencyStatus.SUPPORTED,
                imageFindings = listOf("Disturbed soil strip visible along shaded forest edge", "Natural fern canopy intact outside 4m clearing"),
                audioFindings = listOf("Periodic 90–140 Hz engine-like harmonic pulses across 18s clip"),
                textFindings = listOf("Observer notes dawn machinery noise near eastern buffer trail"),
                acousticEnergyBars = listOf(22, 35, 68, 74, 81, 63, 45, 72, 86, 79, 54, 41, 69, 77, 58, 36),
                hotspotRiskLevel = HotspotRiskLevel.HIGH_REVIEW_PRIORITY,
                nearestReserveName = "Sinharaja Forest Reserve",
                nearestReserveDistanceKm = 0.0
            )
        ),
        EnvironmentalObservation(
            id = "OBS-SL-0102",
            title = "Dawn wading bird flock & coastal mangrove vocalizations",
            description = "Multiple medium-sized white and grey wading birds observed foraging along calm mangrove roots with distinct morning calls.",
            languageCode = "EN",
            category = ObservationCategory.WILDLIFE_BIRD_OBSERVATION,
            confidencePercent = 84,
            evidenceModalities = listOf(EvidenceModality.PHOTO, EvidenceModality.AUDIO, EvidenceModality.GPS),
            evidenceSummary = "Visual silhouettes show long-necked wading birds in shallow estuarine water; 24s audio captures multi-bird calls.",
            limitations = "Backlit dawn silhouette prevents reliable species-level identification (e.g., Great vs. Intermediate Egret); genus/species left unconfirmed.",
            location = GeoCoordinate(
                latitude = 7.0684,
                longitude = 79.8542,
                siteName = "Muthurajawela Mangrove Lagoon",
                district = "Gampaha"
            ),
            observedAtLabel = "Today · 06:15 LKT",
            dayBucketIndex = 6,
            reviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW,
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE,
            samplePhotoRes = R.drawable.img_sample_wetland_birds,
            audioDurationSec = 24,
            intelligence = IntelligenceBreakdown(
                schemaVersion = "echoearth-v2.0",
                evidenceQualityScore = 76,
                evidenceQualityRating = EvidenceQualityRating.MODERATE,
                multimodalConsistencyStatus = MultimodalConsistencyStatus.SUPPORTED,
                imageFindings = listOf("At least 3 white wading bird silhouettes in shallow brackish water"),
                audioFindings = listOf("Dawn avian chorus bursts without mechanical low-frequency hum"),
                textFindings = listOf("Mangrove root foraging logged at dawn"),
                acousticEnergyBars = listOf(18, 28, 44, 31, 62, 55, 29, 48, 71, 37, 25, 52, 40, 22, 19, 14),
                hotspotRiskLevel = HotspotRiskLevel.ELEVATED,
                nearestReserveName = "Muthurajawela Sanctuary",
                nearestReserveDistanceKm = 0.0
            )
        ),
        EnvironmentalObservation(
            id = "OBS-SL-0103",
            title = "Canopy gap & freshly cut understory ferns along ridge",
            description = "වන මායිම අසල අලුතින් කපා දැමූ පඳුරු සහ පස් කැපීමක් නිරීක්ෂණය විය. Noticeable break in secondary understory cover.",
            languageCode = "SI",
            category = ObservationCategory.POSSIBLE_VEGETATION_DISTURBANCE,
            confidencePercent = 72,
            evidenceModalities = listOf(EvidenceModality.PHOTO, EvidenceModality.TEXT, EvidenceModality.GPS),
            evidenceSummary = "Observer report in Sinhala notes fresh cut marks on understory shrubs along a 15-meter perimeter strip.",
            limitations = "No historical baseline photo from the exact GPS point is attached; natural windfall or routine boundary clearing cannot be ruled out.",
            location = GeoCoordinate(
                latitude = 7.4621,
                longitude = 80.7850,
                siteName = "Knuckles Conservation Perimeter",
                district = "Matale"
            ),
            observedAtLabel = "Yesterday · 16:20 LKT",
            dayBucketIndex = 5,
            reviewStatus = ReviewStatus.IN_REVIEW,
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE,
            samplePhotoRes = R.drawable.img_sample_sinharaja,
            intelligence = IntelligenceBreakdown(
                schemaVersion = "echoearth-v2.0",
                evidenceQualityScore = 64,
                evidenceQualityRating = EvidenceQualityRating.MODERATE,
                multimodalConsistencyStatus = MultimodalConsistencyStatus.PARTIALLY_SUPPORTED,
                imageFindings = listOf("Visible understory shrub gap adjacent to ridge boundary marker"),
                audioFindings = listOf("No audio clip attached"),
                textFindings = listOf("Sinhala field description confirms cut ferns and exposed soil"),
                hotspotRiskLevel = HotspotRiskLevel.BASELINE,
                nearestReserveName = "Knuckles Conservation Forest",
                nearestReserveDistanceKm = 0.0
            )
        ),
        EnvironmentalObservation(
            id = "OBS-SL-0104",
            title = "Unusual nocturnal metallic percussion near tank bund",
            description = "கடற்கரை சதுப்பு நிலத்திற்கு அருகில் இரவு நேரத்தில் தொடர்ச்சியான உலோக சத்தம் கேட்டது. Persistent clanging heard between 21:00 and 22:00.",
            languageCode = "TA",
            category = ObservationCategory.UNUSUAL_ENVIRONMENTAL_NOISE,
            confidencePercent = 61,
            evidenceModalities = listOf(EvidenceModality.AUDIO, EvidenceModality.TEXT, EvidenceModality.GPS),
            evidenceSummary = "32s audio sample shows irregular impulse peaks every 3–5 seconds amid frog and insect chorus.",
            limitations = "High ambient cricket noise masks lower frequencies; wind interference limits directional attribution.",
            location = GeoCoordinate(
                latitude = 6.1972,
                longitude = 81.2094,
                siteName = "Bundala Lagoon Buffer",
                district = "Hambantota"
            ),
            observedAtLabel = "2 days ago · 21:38 LKT",
            dayBucketIndex = 4,
            reviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW,
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE,
            audioDurationSec = 32,
            intelligence = IntelligenceBreakdown(
                schemaVersion = "echoearth-v2.0",
                evidenceQualityScore = 51,
                evidenceQualityRating = EvidenceQualityRating.LOW,
                multimodalConsistencyStatus = MultimodalConsistencyStatus.CONTRADICTORY,
                multimodalConflicts = listOf("Ambient night insect noise partially masks metallic impulse peaks; no visual confirmation available."),
                imageFindings = listOf("No photograph attached (nocturnal conditions)"),
                audioFindings = listOf("Intermittent impulse spikes detected amid strong 3–5 kHz insect background"),
                textFindings = listOf("Tamil report indicates repeated metallic clanging near coastal lagoon"),
                acousticEnergyBars = listOf(30, 88, 25, 29, 92, 34, 28, 31, 85, 27, 33, 90, 26, 24, 79, 32),
                hotspotRiskLevel = HotspotRiskLevel.BASELINE,
                nearestReserveName = "Bundala National Park",
                nearestReserveDistanceKm = 0.0
            )
        ),
        EnvironmentalObservation(
            id = "OBS-SL-0105",
            title = "Second acoustic machinery report within 1.4 km of Kudawa",
            description = "Intermittent hydraulic and tracked vehicle sound reported along western approach road before sunrise.",
            languageCode = "EN",
            category = ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY,
            confidencePercent = 75,
            evidenceModalities = listOf(EvidenceModality.AUDIO, EvidenceModality.GPS),
            evidenceSummary = "14s audio snippet shares spectral envelope similarity (85–130 Hz) with OBS-SL-0101.",
            limitations = "Recorded from inside a shelter, muffling higher frequencies; vehicle could be on a public access road.",
            location = GeoCoordinate(
                latitude = 6.4128,
                longitude = 80.4109,
                siteName = "Sinharaja Buffer — Kudawa West",
                district = "Ratnapura"
            ),
            observedAtLabel = "3 days ago · 05:50 LKT",
            dayBucketIndex = 3,
            reviewStatus = ReviewStatus.HUMAN_VERIFIED,
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE,
            audioDurationSec = 14,
            intelligence = IntelligenceBreakdown(
                schemaVersion = "echoearth-v2.0",
                evidenceQualityScore = 69,
                evidenceQualityRating = EvidenceQualityRating.MODERATE,
                multimodalConsistencyStatus = MultimodalConsistencyStatus.SUPPORTED,
                audioFindings = listOf("Sustained 85–130 Hz diesel harmonic band across 14s clip"),
                textFindings = listOf("Reported near Kudawa western access approach"),
                acousticEnergyBars = listOf(45, 58, 64, 62, 69, 71, 66, 63, 74, 70, 61, 59, 65, 68, 57, 52),
                hotspotRiskLevel = HotspotRiskLevel.HIGH_REVIEW_PRIORITY,
                nearestReserveName = "Sinharaja Forest Reserve",
                nearestReserveDistanceKm = 1.2
            )
        ),
        EnvironmentalObservation(
            id = "OBS-SL-0106",
            title = "Elevated sediment turbidity in seasonal stream outflow",
            description = "Stream water turned ochre-brown despite no local rainfall in the preceding 24 hours.",
            languageCode = "EN",
            category = ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION,
            confidencePercent = 54,
            evidenceModalities = listOf(EvidenceModality.TEXT, EvidenceModality.GPS),
            evidenceSummary = "Text field log notes sudden color shift and fine silt deposition at stream confluence.",
            limitations = "No water quality sensor data or photograph attached; upstream bank collapse or natural runoff cannot be excluded.",
            location = GeoCoordinate(
                latitude = 6.8096,
                longitude = 80.8024,
                siteName = "Horton Plains Catchment Edge",
                district = "Nuwara Eliya"
            ),
            observedAtLabel = "4 days ago · 11:10 LKT",
            dayBucketIndex = 2,
            reviewStatus = ReviewStatus.NEEDS_MORE_EVIDENCE,
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE,
            intelligence = IntelligenceBreakdown(
                schemaVersion = "echoearth-v2.0",
                evidenceQualityScore = 36,
                evidenceQualityRating = EvidenceQualityRating.LOW,
                multimodalConsistencyStatus = MultimodalConsistencyStatus.SINGLE_MODALITY,
                textFindings = listOf("Observer reports dry-weather stream turbidity shift"),
                hotspotRiskLevel = HotspotRiskLevel.BASELINE,
                nearestReserveName = "Horton Plains National Park",
                nearestReserveDistanceKm = 0.0
            )
        ),
        EnvironmentalObservation(
            id = "OBS-SL-0107",
            title = "Shoreline reedbed compression near drainage canal",
            description = "Compressed reed vegetation and temporary tire impressions noted beside western marsh channel.",
            languageCode = "EN",
            category = ObservationCategory.POSSIBLE_VEGETATION_DISTURBANCE,
            confidencePercent = 81,
            evidenceModalities = listOf(EvidenceModality.PHOTO, EvidenceModality.GPS),
            evidenceSummary = "Visual indicators of flattened reeds across a 12-meter margin adjacent to wetland channel.",
            limitations = "Requires human check against municipal canal maintenance schedules before drawing conclusions.",
            location = GeoCoordinate(
                latitude = 7.0741,
                longitude = 79.8601,
                siteName = "Muthurajawela West Channel",
                district = "Gampaha"
            ),
            observedAtLabel = "5 days ago · 15:05 LKT",
            dayBucketIndex = 1,
            reviewStatus = ReviewStatus.HUMAN_VERIFIED,
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE,
            samplePhotoRes = R.drawable.img_sample_wetland_birds,
            intelligence = IntelligenceBreakdown(
                schemaVersion = "echoearth-v2.0",
                evidenceQualityScore = 79,
                evidenceQualityRating = EvidenceQualityRating.HIGH,
                multimodalConsistencyStatus = MultimodalConsistencyStatus.SUPPORTED,
                imageFindings = listOf("Flattened shoreline reed corridor along canal embankment"),
                textFindings = listOf("Consistent with recent wheeled vehicle transit beside drainage margin"),
                hotspotRiskLevel = HotspotRiskLevel.ELEVATED,
                nearestReserveName = "Muthurajawela Sanctuary",
                nearestReserveDistanceKm = 0.9
            )
        )
    )

    private fun initialSamplePatterns(): List<RecurringPattern> = listOf(
        RecurringPattern(
            id = "PAT-SL-01",
            title = "Sinharaja Kudawa Dawn Acoustic Cluster",
            category = ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY,
            region = "Sinharaja Buffer Zone · Ratnapura",
            radiusKm = 1.4,
            dateWindow = "Last 4 days (05:45–07:00 LKT)",
            patternConfidenceLabel = "Moderate Spatial-Temporal Match",
            summary = "Two controlled sample reports within 1.4 km share early-morning low-frequency engine acoustics. Human ranger review is required to confirm whether activity is permitted.",
            supportingObservationIds = listOf("OBS-SL-0101", "OBS-SL-0105"),
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE
        ),
        RecurringPattern(
            id = "PAT-SL-02",
            title = "Muthurajawela Wetland Edge Activity",
            category = ObservationCategory.POSSIBLE_VEGETATION_DISTURBANCE,
            region = "Muthurajawela · Gampaha",
            radiusKm = 1.8,
            dateWindow = "Last 6 days",
            patternConfidenceLabel = "Co-located Wetland Sightings",
            summary = "Sample observations show shoreline vegetation compression and active wading bird foraging within the same 1.8 km coastal marsh corridor.",
            supportingObservationIds = listOf("OBS-SL-0102", "OBS-SL-0107"),
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE
        )
    )

    private fun initialSampleEvidenceRecords(): List<GeminiAnalysisRecord> = listOf(
        GeminiAnalysisRecord(
            reportId = "EVD-SAMPLE-001",
            observationId = "OBS-SL-0101",
            modelIdentifier = "baseline-sample-schema-v1 (not live API)",
            processedAtLabel = "Controlled Sample Baseline",
            status = ProcessingStatus.CONTROLLED_BASELINE,
            structuredCategory = ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY,
            confidencePercent = 78,
            rationale = "Sample baseline demonstrating structured JSON output with probabilistic machinery hypothesis.",
            limitations = "Controlled sample record for UI architecture verification; no live Gemini API call executed.",
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE
        ),
        GeminiAnalysisRecord(
            reportId = "EVD-SAMPLE-002",
            observationId = "OBS-SL-0102",
            modelIdentifier = "baseline-sample-schema-v1 (not live API)",
            processedAtLabel = "Controlled Sample Baseline",
            status = ProcessingStatus.CONTROLLED_BASELINE,
            structuredCategory = ObservationCategory.WILDLIFE_BIRD_OBSERVATION,
            confidencePercent = 84,
            rationale = "Sample baseline demonstrating cautious wildlife classification without unverified species claims.",
            limitations = "Controlled sample record for UI architecture verification; no live Gemini API call executed.",
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE
        ),
        GeminiAnalysisRecord(
            reportId = "EVD-SAMPLE-003",
            observationId = "OBS-SL-0103",
            modelIdentifier = "baseline-sample-schema-v1 (not live API)",
            processedAtLabel = "Controlled Sample Baseline",
            status = ProcessingStatus.CONTROLLED_BASELINE,
            structuredCategory = ObservationCategory.POSSIBLE_VEGETATION_DISTURBANCE,
            confidencePercent = 72,
            rationale = "Sample baseline demonstrating Sinhala (SI) input handling and human-review gating.",
            limitations = "Controlled sample record for UI architecture verification; no live Gemini API call executed.",
            dataOrigin = DataOrigin.CONTROLLED_SAMPLE
        )
    )
}
