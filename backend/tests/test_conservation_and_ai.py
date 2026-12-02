import json
import unittest

from app.conservation import (
    detect_recurring_patterns,
    haversine_km,
    nearest_reserve,
    sanitize_gemini_json,
)


class EchoEarthBackendTests(unittest.TestCase):
    def test_sanitize_enforces_human_review_and_unknown_category_fallback(self):
        raw = json.dumps(
            {
                "title": "Unusual turbine noise",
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

    def test_malformed_json_raises_error(self):
        with self.assertRaises(json.JSONDecodeError):
            sanitize_gemini_json("{broken_json:")

    def test_nearest_reserve_sinharaja(self):
        zone, dist = nearest_reserve(6.4100, 80.4220)
        self.assertEqual(zone.name, "Sinharaja Forest Reserve")
        self.assertLessEqual(dist, 1.5)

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


if __name__ == "__main__":
    unittest.main()
