package com.example

import com.example.data.ai.GeminiEnvironmentalAnalyzer
import com.example.data.memory.EnvironmentalMemoryEngine
import com.example.data.model.DataOrigin
import com.example.data.model.EnvironmentalObservation
import com.example.data.model.EvidenceModality
import com.example.data.model.GeoCoordinate
import com.example.data.model.ObservationCategory
import com.example.data.model.ProcessingStatus
import com.example.data.model.ReviewStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class EchoEarthCoreTests {

    @Test
    fun `gemini structured json enforces human review even if model returns false`() {
        val analyzer = GeminiEnvironmentalAnalyzer()
        val rawJson = """
            {
              "title": "Possible chainsaw activity near reserve edge",
              "category": "possible_construction_machinery",
              "summary": "Acoustic pattern resembles intermittent saw operation.",
              "evidence_description": "Low-mid harmonic peaks across 12 seconds of audio.",
              "potential_environmental_concern": "Potential disturbance near buffer border.",
              "confidence": 145,
              "limitations": "Cannot rule out permitted agricultural clearing nearby.",
              "requires_human_review": false,
              "suggested_next_step": "Dispatch volunteer check."
            }
        """.trimIndent()

        val result = analyzer.parseStructuredJson(
            rawJson = rawJson,
            reportId = "EVD-LIVE-TEST01",
            observationId = "OBS-LIVE-TEST01",
            requestIso = "2026-12-02T10:00:00Z",
            responseIso = "2026-12-02T10:00:02Z",
            latencyMs = 2000L,
            hasPhoto = false,
            hasAudio = true
        )

        assertEquals(ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY, result.category)
        assertEquals(100, result.confidencePercent)
        assertTrue(result.requiresHumanReview)
        assertEquals(ProcessingStatus.SUCCESS, result.evidenceRecord.status)
        assertEquals(DataOrigin.LIVE_GEMINI, result.evidenceRecord.dataOrigin)
        assertTrue(result.evidenceRecord.hasAudioPayload)
    }

    @Test
    fun `gemini structured json falls back cleanly on unknown category`() {
        val analyzer = GeminiEnvironmentalAnalyzer()
        val rawJson = """
            {
              "title": "Unclassified sensor anomaly",
              "category": "fabricated_category_xyz",
              "summary": "Unknown signal.",
              "evidence_description": "Sparse text.",
              "potential_environmental_concern": "Unclear.",
              "confidence": 20,
              "limitations": "Insufficient evidence.",
              "requires_human_review": true,
              "suggested_next_step": "Gather photo."
            }
        """.trimIndent()

        val result = analyzer.parseStructuredJson(
            rawJson = rawJson,
            reportId = "EVD-LIVE-TEST02",
            observationId = "OBS-LIVE-TEST02",
            requestIso = "2026-12-02T10:00:00Z",
            responseIso = "2026-12-02T10:00:01Z",
            latencyMs = 1000L,
            hasPhoto = false,
            hasAudio = false
        )

        assertEquals(ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION, result.category)
        assertEquals(20, result.confidencePercent)
    }

    @Test
    fun `memory engine clusters nearby observations within 5km and 14 days`() {
        val now = 1_796_000_000_000L
        val obs1 = mockObs("OBS-1", 6.4021, 80.4182, ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY, now)
        val obs2 = mockObs("OBS-2", 6.4100, 80.4250, ObservationCategory.POSSIBLE_VEGETATION_DISTURBANCE, now - 86_400_000L)
        val distant = mockObs("OBS-3", 7.8731, 80.7718, ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY, now)

        val patterns = EnvironmentalMemoryEngine.detectLivePatterns(listOf(obs1, obs2, distant))

        assertEquals(1, patterns.size)
        val pattern = patterns.first()
        assertEquals(listOf("OBS-1", "OBS-2"), pattern.supportingObservationIds)
        assertTrue(pattern.radiusKm <= 5.0)
        assertEquals(DataOrigin.LIVE_GEMINI, pattern.dataOrigin)
    }

    @Test
    fun `memory engine ignores observations older than 14 day window`() {
        val now = 1_796_000_000_000L
        val obs1 = mockObs("OBS-A", 6.4021, 80.4182, ObservationCategory.WILDLIFE_BIRD_OBSERVATION, now)
        val obsOld = mockObs("OBS-B", 6.4030, 80.4190, ObservationCategory.WILDLIFE_BIRD_OBSERVATION, now - 20 * 86_400_000L)

        val patterns = EnvironmentalMemoryEngine.detectLivePatterns(listOf(obs1, obsOld))
        assertTrue(patterns.isEmpty())
    }

    @Test
    fun `conservation registry finds nearest protected reserve accurately`() {
        val sinharajaNearby = GeoCoordinate(6.4100, 80.4220, "Kudawa Border", "Ratnapura")
        val proximity = com.example.data.conservation.SriLankaConservationRegistry.nearestReserve(sinharajaNearby)
        assertEquals("Sinharaja Forest Reserve", proximity.zone.name)
        assertTrue(proximity.distanceKm <= 1.5)
    }

    @Test
    fun `conservation brief includes map coordinates and responsible AI disclaimer`() {
        val obs = mockObs("OBS-BRIEF-1", 6.4052, 80.4188, ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY, 1_796_000_000_000L)
        val brief = com.example.core.media.buildConservationBrief(
            observation = obs,
            nearestZoneName = "Sinharaja Forest Reserve",
            nearestDistanceKm = 0.0
        )
        assertTrue(brief.contains("https://maps.google.com/?q=6.40520,80.41880"))
        assertTrue(brief.contains("Sinharaja Forest Reserve"))
        assertTrue(brief.contains("assistive hypotheses only"))
    }

    @Test
    fun `memory synthesizer parses trilingual EN SI TA advisory JSON cleanly`() {
        val synthesizer = com.example.data.ai.GeminiMemorySynthesizer()
        val json = """
            {
              "corridor_assessment": "Two acoustic reports near Kudawa warrant trail verification.",
              "measurable_conservation_outcome": "Prioritizes buffer-zone patrol to protect headwater canopy.",
              "advisory_en": "Volunteer review requested near Kudawa buffer trail.",
              "advisory_si": "කුඩව ආරක්ෂිත මායිම අසල ක්ෂේත්‍ර පරීක්ෂාවක් ඉල්ලා සිටී.",
              "advisory_ta": "குடாவா எல்லைப் பகுதியில் கள சரிபார்ப்பு கோரப்படுகிறது.",
              "uncertainty_note": "Sounds could reflect permitted agricultural maintenance."
            }
        """.trimIndent()
        val parsed = synthesizer.parseSynthesisJson("PAT-TEST-1", json, 450L)
        assertEquals("PAT-TEST-1", parsed.patternId)
        assertTrue(parsed.advisorySi.contains("කුඩව"))
        assertTrue(parsed.advisoryTa.contains("குடாவா"))
        assertEquals(450L, parsed.latencyMs)
    }

    @Test
    fun `malformed gemini json throws JSONException so caller logs FAILED status`() {
        val analyzer = GeminiEnvironmentalAnalyzer()
        var threwJsonError = false
        try {
            analyzer.parseStructuredJson(
                rawJson = "{truncated_invalid_json:",
                reportId = "EVD-LIVE-ERR01",
                observationId = "OBS-LIVE-ERR01",
                requestIso = "2026-12-02T10:00:00Z",
                responseIso = "2026-12-02T10:00:01Z",
                latencyMs = 950L,
                hasPhoto = true,
                hasAudio = false
            )
        } catch (_: org.json.JSONException) {
            threwJsonError = true
        }
        assertTrue(threwJsonError)
    }

    @Test
    fun `missing location permission fallback infers Sri Lanka district or safe zone`() {
        assertEquals("Ratnapura", com.example.core.media.inferSriLankaDistrict(6.4052, 80.4188))
        assertEquals("Colombo", com.example.core.media.inferSriLankaDistrict(6.9271, 79.8612))
        assertEquals("Sri Lanka Field Zone", com.example.core.media.inferSriLankaDistrict(9.6615, 80.0255))
    }

    @Test
    fun `memory engine does not fabricate recurring pattern for a single isolated report`() {
        val now = 1_796_000_000_000L
        val single = mockObs("OBS-SOLO", 6.4021, 80.4182, ObservationCategory.UNUSUAL_ENVIRONMENTAL_NOISE, now)
        val patterns = EnvironmentalMemoryEngine.detectLivePatterns(listOf(single))
        assertTrue(patterns.isEmpty())
    }

    @Test
    fun `stage 1 evidence processor flags dark low-res photo and computes audio bars`() {
        val tinyDarkBitmap = android.graphics.Bitmap.createBitmap(100, 100, android.graphics.Bitmap.Config.ARGB_8888)
        tinyDarkBitmap.eraseColor(android.graphics.Color.rgb(12, 14, 12))

        val diagnostics = com.example.data.intelligence.EvidenceProcessingService.processEvidence(
            photoBitmap = tinyDarkBitmap,
            audioBytes = ByteArray(1024) { 45 },
            audioMimeType = "audio/wav",
            audioDurationSec = 12,
            amplitudeHistory = listOf(20, 60, 85, 40),
            location = GeoCoordinate(6.4052, 80.4188, "Kudawa", "Ratnapura"),
            description = "Observed dark trail edge with mechanical drone nearby."
        )

        assertTrue(diagnostics.imageAttached)
        assertTrue(diagnostics.isImageDarkOrBlurry)
        assertTrue(diagnostics.audioAttached)
        assertEquals(listOf(20, 60, 85, 40), diagnostics.acousticEnergyBars)
        assertTrue(diagnostics.diagnosticNotes.any { it.contains("Low-resolution") || it.contains("Low-light") })
    }

    @Test
    fun `stage 4 evidence fusion detects contradiction and calibrates confidence separately from quality`() {
        val tinyDark = android.graphics.Bitmap.createBitmap(120, 120, android.graphics.Bitmap.Config.ARGB_8888)
        tinyDark.eraseColor(android.graphics.Color.rgb(15, 15, 15))
        val stage1 = com.example.data.intelligence.EvidenceProcessingService.processEvidence(
            photoBitmap = tinyDark,
            audioBytes = null,
            audioMimeType = null,
            audioDurationSec = null,
            location = GeoCoordinate(6.4052, 80.4188, "Kudawa Trail", "Ratnapura"),
            description = "Machinery noise heard near edge"
        )
        val analyzer = GeminiEnvironmentalAnalyzer()
        val gemini = analyzer.parseStructuredJson(
            rawJson = """
                {
                  "title": "Illegal logging machinery near border",
                  "category": "possible_construction_machinery",
                  "summary": "Possible chainsaw reported.",
                  "evidence_description": "Dark blurry image.",
                  "potential_environmental_concern": "Unverified disturbance.",
                  "confidence": 92,
                  "limitations": "Dark photo.",
                  "requires_human_review": false,
                  "suggested_next_step": "Inspect"
                }
            """.trimIndent(),
            reportId = "EVD-TEST-FUSE",
            observationId = "OBS-TEST-FUSE",
            requestIso = "2026-12-03T06:00:00Z",
            responseIso = "2026-12-03T06:00:02Z",
            latencyMs = 1800L,
            hasPhoto = true,
            hasAudio = false
        )
        val context = com.example.data.conservation.SriLankaConservationRegistry.retrieveConservationContext(
            GeoCoordinate(6.4052, 80.4188, "Kudawa Trail", "Ratnapura")
        )
        val fused = com.example.data.intelligence.EvidenceFusionValidator.fuse(
            stage1 = stage1,
            gemini = gemini,
            conservationContext = context,
            historicalObservations = emptyList()
        )

        assertEquals(
            com.example.data.model.MultimodalConsistencyStatus.CONTRADICTORY,
            fused.breakdown.multimodalConsistencyStatus
        )
        assertTrue(fused.calibratedConfidencePercent <= 65)
        assertTrue(fused.breakdown.multimodalConflicts.isNotEmpty())
        assertTrue(!fused.fusedLimitations.contains("illegal logging", ignoreCase = true))
    }

    @Test
    fun `predictive risk engine detects corridor frequency anomaly and prioritizes contradictory queue`() {
        val now = 1_796_000_000_000L
        val recent1 = mockObs("OBS-R1", 6.4052, 80.4188, ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY, now - 86_400_000L)
        val recent2 = mockObs("OBS-R2", 6.4090, 80.4210, ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY, now - 2 * 86_400_000L)
        val recent3 = mockObs("OBS-R3", 6.4070, 80.4170, ObservationCategory.POSSIBLE_CONSTRUCTION_MACHINERY, now - 3 * 86_400_000L)

        val indicators = com.example.data.intelligence.PredictiveRiskEngine.analyzeCorridorRisk(
            observations = listOf(recent1, recent2, recent3),
            referenceNowMs = now
        )
        assertTrue(indicators.isNotEmpty())
        assertEquals("Sinharaja Forest Reserve", indicators.first().corridorName)
        assertEquals(com.example.data.model.HotspotRiskLevel.HIGH_REVIEW_PRIORITY, indicators.first().riskLevel)

        val contradictoryObs = recent1.copy(
            confidencePercent = 48,
            intelligence = com.example.data.model.IntelligenceBreakdown(
                evidenceQualityScore = 38,
                multimodalConsistencyStatus = com.example.data.model.MultimodalConsistencyStatus.CONTRADICTORY
            )
        )
        val verifiedObs = recent2.copy(reviewStatus = ReviewStatus.HUMAN_VERIFIED)
        assertTrue(
            com.example.data.intelligence.PredictiveRiskEngine.activeLearningPriorityScore(contradictoryObs) >
                com.example.data.intelligence.PredictiveRiskEngine.activeLearningPriorityScore(verifiedObs)
        )
    }

    @Test
    fun `change detection deterministic metrics capture green canopy loss`() {
        val greenBefore = android.graphics.Bitmap.createBitmap(64, 64, android.graphics.Bitmap.Config.ARGB_8888)
        greenBefore.eraseColor(android.graphics.Color.rgb(30, 180, 45))
        val brownAfter = android.graphics.Bitmap.createBitmap(64, 64, android.graphics.Bitmap.Config.ARGB_8888)
        brownAfter.eraseColor(android.graphics.Color.rgb(150, 95, 65))

        val diff = com.example.data.intelligence.ChangeDetectionService.computeDeterministicDiff(greenBefore, brownAfter)
        assertTrue(diff.greenCanopyIndexDelta < 0.0)
        assertTrue(diff.structuralChangePercent >= 80)
    }

    private fun mockObs(
        id: String,
        lat: Double,
        lon: Double,
        category: ObservationCategory,
        epochMs: Long
    ) = EnvironmentalObservation(
        id = id,
        title = "Field observation $id",
        description = "Test observation",
        languageCode = "EN",
        category = category,
        confidencePercent = 70,
        evidenceModalities = listOf(EvidenceModality.GPS, EvidenceModality.TEXT),
        evidenceSummary = "Test summary",
        limitations = "Test limitations",
        location = GeoCoordinate(lat, lon, "Sinharaja", "Ratnapura"),
        observedAtLabel = "Today",
        dayBucketIndex = 6,
        createdEpochMs = epochMs,
        reviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW,
        dataOrigin = DataOrigin.LIVE_GEMINI
    )
}
