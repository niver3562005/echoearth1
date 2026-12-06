import tempfile
import unittest
from pathlib import Path

from app.database import (
    get_observation,
    get_sql_summary,
    init_db,
    list_audit_history,
    list_change_detections,
    list_evidence_logs,
    list_observations,
    list_review_corrections,
    record_review_transition,
    save_change_detection,
    save_evidence_log,
    save_observation,
    save_review_correction,
)


class EchoEarthSqlDatabaseTests(unittest.TestCase):
    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = str(Path(self.tmpdir.name) / "test_echoearth.db")
        init_db(self.db_path)

    def tearDown(self):
        self.tmpdir.cleanup()

    def test_observation_and_evidence_log_roundtrip(self):
        obs = {
            "id": "OBS-SQL-101",
            "title": "Machinery sound near Kudawa",
            "description": "Heavy excavator sound near trail.",
            "languageCode": "EN",
            "category": "possible_construction_machinery",
            "confidencePercent": 74,
            "evidenceSummary": "Low-frequency diesel pattern.",
            "potentialConcern": "Buffer disturbance requires verification.",
            "limitations": "Audio only.",
            "suggestedNextStep": "Inspect on trail.",
            "latitude": 6.4052,
            "longitude": 80.4188,
            "siteName": "Sinharaja Kudawa",
            "district": "Ratnapura",
            "observedAtLabel": "Just now",
            "createdEpochMs": 1_796_000_000_000,
            "reviewStatus": "PENDING_HUMAN_REVIEW",
            "dataOrigin": "LIVE_GEMINI",
            "hasPhoto": False,
            "hasAudio": True,
            "intelligence": {
                "schemaVersion": "echoearth-v2.0",
                "evidenceQualityScore": 66,
                "evidenceQualityRating": "MODERATE",
                "multimodalConsistencyStatus": "SINGLE_MODALITY",
                "multimodalConflicts": [],
                "imageFindings": [],
                "audioFindings": ["Diesel harmonics"],
                "textFindings": ["Heavy excavator sound"],
                "acousticEnergyBars": [20, 60, 80],
                "hotspotRiskLevel": "BASELINE",
                "nearestReserveName": "Sinharaja Forest Reserve",
                "nearestReserveDistanceKm": 0.4,
                "pipelineStagesExecuted": ["Stage 1", "Stage 2", "Stage 4"],
            },
        }
        save_observation(obs, db_path=self.db_path)
        save_evidence_log(
            {
                "report_id": "EVD-SQL-101",
                "observation_id": "OBS-SQL-101",
                "model_identifier": "gemini-2.5-flash",
                "schema_version": "echoearth-v2.0",
                "request_timestamp_iso": "2026-12-03T07:00:00Z",
                "response_timestamp_iso": "2026-12-03T07:00:01Z",
                "latency_ms": 1120,
                "processing_status": "SUCCESS",
                "structured_category": "possible_construction_machinery",
                "confidence_percent": 74,
                "evidence_quality_score": 66,
                "multimodal_status": "SINGLE_MODALITY",
                "raw_json_response": "{\"category\":\"possible_construction_machinery\"}",
                "rationale": "Diesel pattern detected.",
                "limitations": "Audio only.",
                "has_photo_payload": False,
                "has_audio_payload": True,
                "data_origin": "LIVE_GEMINI",
            },
            db_path=self.db_path,
        )

        loaded = get_observation("OBS-SQL-101", db_path=self.db_path)
        self.assertIsNotNone(loaded)
        self.assertEqual(loaded["siteName"], "Sinharaja Kudawa")
        self.assertTrue(loaded["storedInSql"])
        self.assertEqual(len(list_observations(db_path=self.db_path)), 1)
        self.assertEqual(len(list_evidence_logs(db_path=self.db_path)), 1)

    def test_human_verified_immutability_and_active_learning_gating(self):
        save_observation(
            {
                "id": "OBS-LOCK-1",
                "title": "Trail observation",
                "description": "Tree trunk cut observed.",
                "languageCode": "EN",
                "category": "possible_vegetation_disturbance",
                "confidencePercent": 68,
                "evidenceSummary": "Cleared scrub.",
                "potentialConcern": "Verify permit status.",
                "limitations": "Single photo.",
                "suggestedNextStep": "Field check.",
                "latitude": 7.4621,
                "longitude": 80.7850,
                "siteName": "Knuckles Edge",
                "district": "Matale",
                "observedAtLabel": "Today",
                "createdEpochMs": 1_796_000_000_000,
                "reviewStatus": "PENDING_HUMAN_REVIEW",
                "dataOrigin": "MANUAL_FALLBACK",
                "intelligence": {},
            },
            db_path=self.db_path,
        )

        audit = record_review_transition(
            observation_id="OBS-LOCK-1",
            new_status="HUMAN_VERIFIED",
            corrected_category="possible_vegetation_disturbance",
            reviewer_note="Confirmed by ranger.",
            db_path=self.db_path,
        )
        self.assertEqual(audit["toStatus"], "HUMAN_VERIFIED")
        self.assertEqual(len(list_audit_history(db_path=self.db_path)), 1)

        with self.assertRaises(ValueError):
            record_review_transition(
                observation_id="OBS-LOCK-1",
                new_status="DISMISSED",
                db_path=self.db_path,
            )

        save_review_correction(
            {
                "correction_id": "CORR-1",
                "observation_id": "OBS-LOCK-1",
                "original_category": "other_environmental_observation",
                "corrected_category": "possible_vegetation_disturbance",
                "review_status": "PENDING_HUMAN_REVIEW",
                "recorded_at_iso": "2026-12-03T07:05:00Z",
            },
            db_path=self.db_path,
        )
        save_review_correction(
            {
                "correction_id": "CORR-2",
                "observation_id": "OBS-LOCK-1",
                "original_category": "other_environmental_observation",
                "corrected_category": "possible_vegetation_disturbance",
                "review_status": "HUMAN_VERIFIED",
                "recorded_at_iso": "2026-12-03T07:06:00Z",
            },
            db_path=self.db_path,
        )
        corrs = list_review_corrections(db_path=self.db_path)
        by_id = {c["id"]: c for c in corrs}
        self.assertFalse(by_id["CORR-1"]["eligibleForActiveLearning"])
        self.assertTrue(by_id["CORR-2"]["eligibleForActiveLearning"])

    def test_change_detection_and_sql_summary_counts(self):
        save_change_detection(
            {
                "site_context": "Sinharaja Trail",
                "model_identifier": "gemini-2.5-flash",
                "schema_version": "echoearth-v2.0",
                "vegetation_change_summary": "Canopy cover thinned along 15m strip.",
                "water_or_land_cover_change": "Exposed soil patches.",
                "lighting_weather_camera_confounders": "Afternoon shadow shift noted.",
                "change_significance": "MODERATE_VISUAL_SHIFT",
                "limitations": "Handheld camera frames.",
                "before_dimensions": "1280x720",
                "after_dimensions": "1280x720",
                "payload_delta_percent": 34,
                "latency_ms": 940,
            },
            db_path=self.db_path,
        )
        self.assertEqual(len(list_change_detections(db_path=self.db_path)), 1)
        summary = get_sql_summary(db_path=self.db_path)
        self.assertTrue(summary["sql_connected"])
        self.assertEqual(summary["counts"]["change_detections"], 1)

    def test_dismissed_transition_and_docker_safe_schema(self):
        schema_text = (Path(__file__).resolve().parent.parent / "app" / "schema.sql").read_text(
            encoding="utf-8"
        )
        self.assertNotIn("journal_mode = WAL", schema_text)
        self.assertIn("busy_timeout", schema_text)

        save_observation(
            {
                "id": "OBS-DISMISS-1",
                "title": "False trigger",
                "description": "Wind noise near road.",
                "languageCode": "EN",
                "category": "unusual_environmental_noise",
                "confidencePercent": 30,
                "evidenceSummary": "Wind only.",
                "potentialConcern": "Unlikely disturbance.",
                "limitations": "Wind distortion.",
                "suggestedNextStep": "Review.",
                "latitude": 6.9271,
                "longitude": 79.8612,
                "siteName": "Colombo Canal",
                "district": "Colombo",
                "observedAtLabel": "Today",
                "createdEpochMs": 1_796_000_000_000,
                "reviewStatus": "PENDING_HUMAN_REVIEW",
                "dataOrigin": "MANUAL_FALLBACK",
                "intelligence": {},
            },
            db_path=self.db_path,
        )
        audit = record_review_transition(
            observation_id="OBS-DISMISS-1",
            new_status="DISMISSED",
            dismiss_reason="Confirmed ambient wind noise.",
            db_path=self.db_path,
        )
        self.assertEqual(audit["toStatus"], "DISMISSED")
        loaded = get_observation("OBS-DISMISS-1", db_path=self.db_path)
        self.assertEqual(loaded["reviewStatus"], "DISMISSED")

    def test_mssql_engine_detection_and_schema_bootstrap(self):
        import os
        from unittest.mock import patch
        from app import database

        with patch.dict(
            os.environ,
            {
                "DB_ENGINE": "",
                "MSSQL_SERVER": "host.docker.internal",
                "MSSQL_PORT": "1433",
                "MSSQL_DATABASE": "EchoEarth",
                "MSSQL_USER": "sa",
                "MSSQL_PASSWORD": "StrongPassword!2022",
                "MSSQL_TRUST_SERVER_CERTIFICATE": "yes",
            },
            clear=False,
        ):
            self.assertEqual(database.resolve_db_engine(), "mssql")
            cfg = database.resolve_mssql_config()
            conn_str = database.build_mssql_connection_string(cfg)
            self.assertIn("Server=host.docker.internal,1433;", conn_str)
            self.assertIn("Database=EchoEarth;", conn_str)
            self.assertIn("TrustServerCertificate=yes;", conn_str)

            executed_sql = []

            class FakeCursor:
                description = [("c",)]

                def execute(self, sql, params=None):
                    executed_sql.append(sql.strip())

                def fetchone(self):
                    return (0,)

                def fetchall(self):
                    return []

            class FakeConn:
                def cursor(self):
                    return FakeCursor()

                def commit(self):
                    pass

                def rollback(self):
                    pass

                def close(self):
                    pass

            class FakeDriver:
                def connect(self, _conn_str, autocommit=False):
                    return FakeConn()

            with patch.object(database, "_import_mssql_driver", return_value=FakeDriver()):
                target = database.init_db()
                self.assertEqual(target, "host.docker.internal:1433/EchoEarth")
                self.assertTrue(any("CREATE DATABASE [EchoEarth]" in s for s in executed_sql))
                self.assertTrue(any("dbo.observations" in s for s in executed_sql))
                self.assertTrue(any("dbo.change_detections" in s for s in executed_sql))
                summary = database.get_sql_summary()
                self.assertEqual(summary["sql_engine"], "mssql-server-2022")

    def test_stage8_review_transitions_and_reviewer_attribution(self):
        save_observation(
            {
                "id": "OBS-ST8-1",
                "title": "Lagoon turbidity observation",
                "description": "Cloudy discharge noted near Bundala channel.",
                "languageCode": "EN",
                "category": "other_environmental_observation",
                "confidencePercent": 58,
                "evidenceSummary": "Text report only.",
                "potentialConcern": "Needs photo follow-up.",
                "limitations": "No visual payload.",
                "suggestedNextStep": "Request photo.",
                "latitude": 6.1972,
                "longitude": 81.2094,
                "siteName": "Bundala Channel",
                "district": "Hambantota",
                "observedAtLabel": "Today",
                "createdEpochMs": 1_796_000_000_000,
                "reviewStatus": "PENDING_HUMAN_REVIEW",
                "dataOrigin": "LIVE_GEMINI",
                "intelligence": {},
            },
            db_path=self.db_path,
        )

        # Rejecting without a reason/note must raise ValueError
        with self.assertRaises(ValueError):
            record_review_transition(
                observation_id="OBS-ST8-1",
                new_status="DISMISSED",
                db_path=self.db_path,
            )

        # Request additional info with reviewer attribution
        aud_req = record_review_transition(
            observation_id="OBS-ST8-1",
            new_status="NEEDS_MORE_EVIDENCE",
            reviewer_note="Please capture clear daylight photo of channel.",
            reviewer_name="Ranger Perera",
            db_path=self.db_path,
        )
        self.assertEqual(aud_req["toStatus"], "NEEDS_MORE_EVIDENCE")
        self.assertIn("[Reviewer: Ranger Perera]", aud_req["note"])

        # Verify observation and confirm terminal state
        aud_ver = record_review_transition(
            observation_id="OBS-ST8-1",
            new_status="HUMAN_VERIFIED",
            corrected_category="wildlife_bird_observation",
            reviewer_note="Confirmed flock disturbance during dawn check.",
            reviewer_name="Ranger Perera",
            db_path=self.db_path,
        )
        self.assertEqual(aud_ver["fromStatus"], "NEEDS_MORE_EVIDENCE")
        self.assertEqual(aud_ver["toStatus"], "HUMAN_VERIFIED")

        loaded = get_observation("OBS-ST8-1", db_path=self.db_path)
        self.assertEqual(loaded["reviewStatus"], "HUMAN_VERIFIED")
        self.assertEqual(loaded["category"], "wildlife_bird_observation")


if __name__ == "__main__":
    unittest.main()
