import json
import unittest

from app.conservation import (
    detect_recurring_patterns,
    haversine_km,
    nearest_reserve,
    retrieve_conservation_context,
    sanitize_gemini_json,
)
from app.intelligence import (
    active_learning_priority_score,
    analyze_corridor_risk,
    build_review_correction_payload,
    compute_image_pair_precheck,
    fuse_and_validate_evidence,
    process_evidence_stage1,
)


class EchoEarthBackendTests(unittest.TestCase):
    def test_sanitize_enforces_human_review_and_unknown_category_fallback(self):
        raw = json.dumps(
            {
                "title": "Unusual turbine noise with illegal logging claim",
                "category": "invented_category",
                "summary": "Mechanical noise heard near buffer.",
                "evidence_description": "Low-frequency hum.",
                "potential_environmental_concern": "Requires verification.",
                "confidence": 140,
                "limitations": "Audio only.",
                "requires_human_review": False,
                "suggested_next_step": "Inspect on ground.",
            }
        )
        cleaned = sanitize_gemini_json(raw)
        self.assertEqual(cleaned["category"], "other_environmental_observation")
        self.assertEqual(cleaned["confidence"], 100)
        self.assertTrue(cleaned["requires_human_review"])
        self.assertNotIn("illegal logging", str(cleaned["title"]).lower())

    def test_malformed_json_raises_error(self):
        with self.assertRaises(json.JSONDecodeError):
            sanitize_gemini_json("{broken_json:")

    def test_nearest_reserve_and_conservation_context(self):
        zone, dist = nearest_reserve(6.4100, 80.4220)
        self.assertEqual(zone.name, "Sinharaja Forest Reserve")
        self.assertLessEqual(dist, 1.5)
        ctx = retrieve_conservation_context(6.4100, 80.4220)
        self.assertEqual(ctx["buffer_status"], "WITHIN_CORE_BUFFER")
        self.assertIn("does not indicate", str(ctx["advisory_disclaimer"]))

    def test_memory_engine_clusters_nearby_within_5km_and_14_days(self):
        now = 1_796_000_000_000
        obs = [
            {
                "id": "OBS-1",
                "site_name": "Kudawa",
                "district": "Ratnapura",
                "category": "possible_construction_machinery",
                "latitude": 6.4021,
                "longitude": 80.4182,
                "created_epoch_ms": now,
            },
            {
                "id": "OBS-2",
                "site_name": "Kudawa Trail",
                "district": "Ratnapura",
                "category": "possible_vegetation_disturbance",
                "latitude": 6.4100,
                "longitude": 80.4250,
                "created_epoch_ms": now - 86_400_000,
            },
            {
                "id": "OBS-FAR",
                "site_name": "Dambulla",
                "district": "Matale",
                "category": "possible_construction_machinery",
                "latitude": 7.8731,
                "longitude": 80.7718,
                "created_epoch_ms": now,
            },
        ]
        patterns = detect_recurring_patterns(obs)
        self.assertEqual(len(patterns), 1)
        self.assertEqual(patterns[0]["supporting_observation_ids"], ["OBS-1", "OBS-2"])
        self.assertLessEqual(patterns[0]["radius_km"], 5.0)

    def test_memory_engine_does_not_fabricate_single_report_pattern(self):
        obs = [
            {
                "id": "OBS-SOLO",
                "site_name": "Bundala",
                "district": "Hambantota",
                "category": "wildlife_bird_observation",
                "latitude": 6.1972,
                "longitude": 81.2094,
                "created_epoch_ms": 1_796_000_000_000,
            }
        ]
        self.assertEqual(detect_recurring_patterns(obs), [])

    def test_haversine_zero_for_same_point(self):
        self.assertAlmostEqual(haversine_km(6.4052, 80.4188, 6.4052, 80.4188), 0.0, places=5)

    def test_stage1_and_stage4_fusion_detects_missing_audio_contradiction(self):
        tiny_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x64\x00\x00\x00\x64" + b"\x00" * 40
        stage1 = process_evidence_stage1(
            latitude=6.4052,
            longitude=80.4188,
            description="Engine noise reported along eastern trail",
            image_bytes=tiny_png,
            image_mime_type="image/png",
            audio_bytes=None,
            audio_mime_type=None,
        )
        self.assertTrue(stage1.image_low_quality)
        self.assertEqual((stage1.image_width, stage1.image_height), (100, 100))

        cleaned = sanitize_gemini_json(
            json.dumps(
                {
                    "title": "Machinery sound near edge",
                    "category": "possible_construction_machinery",
                    "summary": "Possible engine noise.",
                    "evidence_description": "Low-res frame.",
                    "potential_environmental_concern": "Needs review.",
                    "confidence": 91,
                    "evidence_quality_score": 45,
                    "evidence_quality_rating": "LOW",
                    "multimodal_consistency_status": "SUPPORTED",
                    "limitations": "Small thumbnail.",
                    "suggested_next_step": "Check trail.",
                }
            )
        )
        fused = fuse_and_validate_evidence(
            stage1=stage1,
            cleaned_gemini=cleaned,
            conservation_context=retrieve_conservation_context(6.4052, 80.4188),
            model_identifier="gemini-2.5-flash",
        )
        self.assertEqual(fused["multimodal_consistency_status"], "CONTRADICTORY")
        self.assertLessEqual(fused["confidence"], 65)
        self.assertTrue(any("without attached audio" in c for c in fused["multimodal_conflicts"]))

    def test_corridor_risk_and_active_learning_gating(self):
        now = 1_796_000_000_000
        summaries = [
            {
                "id": "O1",
                "category": "possible_construction_machinery",
                "latitude": 6.4052,
                "longitude": 80.4188,
                "created_epoch_ms": now - 86_400_000,
                "confidence_percent": 52,
                "evidence_quality_score": 44,
                "review_status": "PENDING_HUMAN_REVIEW",
            },
            {
                "id": "O2",
                "category": "possible_construction_machinery",
                "latitude": 6.4080,
                "longitude": 80.4200,
                "created_epoch_ms": now - 2 * 86_400_000,
                "confidence_percent": 78,
                "evidence_quality_score": 74,
                "review_status": "PENDING_HUMAN_REVIEW",
            },
            {
                "id": "O3",
                "category": "possible_construction_machinery",
                "latitude": 6.4090,
                "longitude": 80.4210,
                "created_epoch_ms": now - 3 * 86_400_000,
                "confidence_percent": 80,
                "evidence_quality_score": 80,
                "review_status": "HUMAN_VERIFIED",
            },
        ]
        risks = analyze_corridor_risk(summaries, reference_now_ms=now)
        self.assertTrue(len(risks) >= 1)
        self.assertEqual(risks[0]["risk_level"], "HIGH_REVIEW_PRIORITY")
        self.assertGreater(active_learning_priority_score(summaries[0]), active_learning_priority_score(summaries[2]))

        pending_corr = build_review_correction_payload(
            "O1",
            "possible_construction_machinery",
            "unusual_environmental_noise",
            "PENDING_HUMAN_REVIEW",
        )
        self.assertFalse(pending_corr["eligible_for_active_learning"])

        verified_corr = build_review_correction_payload(
            "O1",
            "possible_construction_machinery",
            "unusual_environmental_noise",
            "HUMAN_VERIFIED",
        )
        self.assertTrue(verified_corr["eligible_for_active_learning"])

    def test_image_pair_precheck_computes_dimensions_and_delta(self):
        before = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x03\x20\x00\x00\x02\x58" + b"\x10" * 200
        after = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x03\x20\x00\x00\x02\x58" + b"\xc0" * 200
        b_dim, a_dim, delta = compute_image_pair_precheck(before, after)
        self.assertEqual(b_dim, "800x600")
        self.assertEqual(a_dim, "800x600")
        self.assertGreater(delta, 50)


if __name__ == "__main__":
    unittest.main()
