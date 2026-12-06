import importlib.util
import json
import os
import sys
import tempfile
import types as pytypes
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

# Provide lightweight test-only stubs when running unit tests in minimal Python without pip deps
try:
    _HAS_GENAI = importlib.util.find_spec("google") is not None and importlib.util.find_spec("google.genai") is not None
except ModuleNotFoundError:
    _HAS_GENAI = False

if not _HAS_GENAI:
    google_mod = pytypes.ModuleType("google")
    genai_mod = pytypes.ModuleType("google.genai")
    types_mod = pytypes.ModuleType("google.genai.types")

    class _Part:
        def __init__(self, text=None, inline_data=None):
            self.text = text
            self.inline_data = inline_data

        @classmethod
        def from_text(cls, text):
            return cls(text=text)

        @classmethod
        def from_bytes(cls, data, mime_type):
            return cls(inline_data=SimpleNamespace(data=data, mime_type=mime_type))

    class _GenerateContentConfig:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

    class _HttpOptions:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

    types_mod.Part = _Part
    types_mod.GenerateContentConfig = _GenerateContentConfig
    types_mod.HttpOptions = _HttpOptions
    genai_mod.types = types_mod
    genai_mod.Client = object
    google_mod.genai = genai_mod
    sys.modules.setdefault("google", google_mod)
    sys.modules.setdefault("google.genai", genai_mod)
    sys.modules.setdefault("google.genai.types", types_mod)

if importlib.util.find_spec("pydantic") is None:
    import enum as _enum
    import typing as _typing

    pydantic_mod = pytypes.ModuleType("pydantic")

    class _FieldInfo:
        def __init__(self, default=..., default_factory=None):
            self.default = default
            self.default_factory = default_factory

    def _Field(default=..., default_factory=None, **kwargs):
        return _FieldInfo(default=default, default_factory=default_factory)

    def _coerce(annotation, value):
        if value is None or annotation is None:
            return value
        origin = _typing.get_origin(annotation)
        if origin is _typing.Union:
            args = [a for a in _typing.get_args(annotation) if a is not type(None)]
            if len(args) == 1:
                return _coerce(args[0], value)
        if isinstance(annotation, type) and issubclass(annotation, _enum.Enum) and not isinstance(value, annotation):
            return annotation(value)
        return value

    class _BaseModel:
        def __init__(self, **data):
            hints = _typing.get_type_hints(type(self))
            for name, ann in hints.items():
                cls_val = getattr(type(self), name, ...)
                if name in data:
                    val = _coerce(ann, data[name])
                elif isinstance(cls_val, _FieldInfo):
                    if cls_val.default_factory is not None:
                        val = cls_val.default_factory()
                    elif cls_val.default is not ...:
                        val = _coerce(ann, cls_val.default)
                    else:
                        raise ValueError(f"Missing required field: {name}")
                elif cls_val is not ...:
                    val = _coerce(ann, cls_val)
                else:
                    raise ValueError(f"Missing required field: {name}")
                setattr(self, name, val)

        def model_dump(self, mode=None):
            out = {}
            for k, v in self.__dict__.items():
                if isinstance(v, _enum.Enum):
                    out[k] = v.value
                elif isinstance(v, _BaseModel):
                    out[k] = v.model_dump(mode=mode)
                elif isinstance(v, list):
                    out[k] = [i.value if isinstance(i, _enum.Enum) else i for i in v]
                else:
                    out[k] = v
            return out

    pydantic_mod.BaseModel = _BaseModel
    pydantic_mod.Field = _Field
    sys.modules.setdefault("pydantic", pydantic_mod)

from app.gemini_service import analyze_observation_with_gemini
from app.models import GeoCoordinate

HAS_FASTAPI = importlib.util.find_spec("fastapi") is not None


class EchoEarthStage3GeminiMultimodalTests(unittest.TestCase):
    def setUp(self):
        self.coord = GeoCoordinate(
            latitude=6.4052,
            longitude=80.4188,
            site_name="Kudawa Bridge",
            district="Ratnapura",
        )

    def test_text_only_analysis_validates_all_required_fields(self):
        captured_parts = []

        class FakeModels:
            def generate_content(self, model, contents, config):
                captured_parts.extend(contents)
                return SimpleNamespace(
                    text=json.dumps(
                        {
                            "title": "Reported mechanical hum near trail",
                            "category": "unusual_environmental_noise",
                            "summary": "Text describes intermittent mechanical humming near Kudawa trail.",
                            "evidence_description": "Written observation in English; no photo or audio attached.",
                            "potential_environmental_concern": "Requires on-site verification near Sinharaja perimeter.",
                            "confidence": 62,
                            "evidence_quality_score": 48,
                            "evidence_quality_rating": "LOW",
                            "multimodal_consistency_status": "SINGLE_MODALITY",
                            "text_findings": ["Intermittent diesel hum reported"],
                            "limitations": "Text-only submission cannot verify acoustic frequency.",
                            "requires_human_review": True,
                            "suggested_next_step": "Follow up with audio clip or ranger check.",
                        }
                    )
                )

        with patch("app.gemini_service._get_client", return_value=SimpleNamespace(models=FakeModels())):
            structured, log, ctx = analyze_observation_with_gemini(
                observation_id="OBS-TEXT-1",
                description="Heard steady diesel generator hum east of Kudawa bridge.",
                language_code="EN",
                location=self.coord,
                selected_category="unusual_environmental_noise",
            )

        self.assertEqual(len(captured_parts), 1)
        self.assertEqual(structured.category.value, "unusual_environmental_noise")
        self.assertTrue(structured.requires_human_review)
        self.assertEqual(log.processing_status.value, "SUCCESS")
        self.assertEqual(ctx.nearest_reserve_name, "Sinharaja Forest Reserve")

    def test_image_and_text_analysis(self):
        captured_mimes = []

        class FakeModels:
            def generate_content(self, model, contents, config):
                for part in contents:
                    inline = getattr(part, "inline_data", None)
                    if inline is not None:
                        captured_mimes.append(inline.mime_type)
                return SimpleNamespace(
                    text=json.dumps(
                        {
                            "title": "Exposed soil along Knuckles edge",
                            "category": "possible_vegetation_disturbance",
                            "summary": "Photograph shows cleared reddish soil beside montane shrub line.",
                            "evidence_description": "Daylight photograph matches written Sinhala report.",
                            "potential_environmental_concern": "Slope erosion risk requires boundary review.",
                            "confidence": 78,
                            "evidence_quality_score": 82,
                            "evidence_quality_rating": "HIGH",
                            "multimodal_consistency_status": "SUPPORTED",
                            "image_findings": ["Visible exposed soil patch along path"],
                            "text_findings": ["Sinhala note describes trailside clearing"],
                            "limitations": "Ground photo cannot establish land parcel permits.",
                            "requires_human_review": True,
                            "suggested_next_step": "Verify permit boundary with Forest Department.",
                        }
                    )
                )

        png_bytes = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x03\x20\x00\x00\x02\x58"
            + b"\x00" * 7000
        )
        with patch("app.gemini_service._get_client", return_value=SimpleNamespace(models=FakeModels())):
            structured, log, _ = analyze_observation_with_gemini(
                observation_id="OBS-IMG-1",
                description="වන මායිමේ පස් හෙළි කිරීමක් දක්නට ලැබුණි.",
                language_code="SI",
                location=self.coord,
                selected_category="possible_vegetation_disturbance",
                image_bytes=png_bytes,
                image_mime_type="image/png",
            )

        self.assertEqual(captured_mimes, ["image/png"])
        self.assertTrue(log.has_photo_payload)
        self.assertEqual(structured.multimodal_consistency_status.value, "SUPPORTED")

    def test_supported_wav_audio_sent_inline(self):
        captured_mimes = []

        class FakeModels:
            def generate_content(self, model, contents, config):
                for part in contents:
                    inline = getattr(part, "inline_data", None)
                    if inline is not None:
                        captured_mimes.append(inline.mime_type)
                return SimpleNamespace(
                    text=json.dumps(
                        {
                            "title": "Low-RPM harmonic sound in WAV capture",
                            "category": "possible_construction_machinery",
                            "summary": "WAV recording captures steady 100 Hz diesel-like pulse.",
                            "evidence_description": "Clear WAV sample aligns with field note.",
                            "potential_environmental_concern": "Verify permitted maintenance.",
                            "confidence": 75,
                            "evidence_quality_score": 72,
                            "evidence_quality_rating": "MODERATE",
                            "multimodal_consistency_status": "SUPPORTED",
                            "audio_findings": ["Sustained low-frequency mechanical hum"],
                            "limitations": "Audio alone cannot confirm exact vehicle distance.",
                            "requires_human_review": True,
                            "suggested_next_step": "Dispatch ranger inspection.",
                        }
                    )
                )

        wav_bytes = b"RIFF\x24\x10\x00\x00WAVEfmt " + b"\x80\x90\x70\x60" * 1500
        with patch("app.gemini_service._get_client", return_value=SimpleNamespace(models=FakeModels())):
            structured, log, _ = analyze_observation_with_gemini(
                observation_id="OBS-AUD-WAV",
                description="Continuous engine sound heard near reserve edge.",
                language_code="EN",
                location=self.coord,
                audio_bytes=wav_bytes,
                audio_mime_type="audio/wav",
            )

        self.assertEqual(captured_mimes, ["audio/wav"])
        self.assertEqual(log.processing_status.value, "SUCCESS")
        self.assertEqual(len(structured.acoustic_energy_bars), 16)

    def test_unsupported_audio_container_triggers_honest_fallback(self):
        captured_mimes = []

        class FakeModels:
            def generate_content(self, model, contents, config):
                for part in contents:
                    inline = getattr(part, "inline_data", None)
                    if inline is not None:
                        captured_mimes.append(inline.mime_type)
                return SimpleNamespace(
                    text=json.dumps(
                        {
                            "title": "Field audio note submitted",
                            "category": "unusual_environmental_noise",
                            "summary": "Analyzed written notes only; audio format fallback active.",
                            "evidence_description": "Text analyzed; unsupported audio format deferred.",
                            "potential_environmental_concern": "Requires human audio playback.",
                            "confidence": 72,
                            "evidence_quality_score": 60,
                            "evidence_quality_rating": "MODERATE",
                            "multimodal_consistency_status": "SINGLE_MODALITY",
                            "limitations": "Audio format requires manual playback.",
                            "requires_human_review": True,
                            "suggested_next_step": "Play original audio in Review Queue.",
                        }
                    )
                )

        webm_bytes = b"\x1a\x45\xdf\xa3" + b"\x44" * 5000
        with patch("app.gemini_service._get_client", return_value=SimpleNamespace(models=FakeModels())):
            structured, log, _ = analyze_observation_with_gemini(
                observation_id="OBS-AUD-WEBM",
                description="Unusual metallic knocking noise near wetland bund.",
                language_code="EN",
                location=self.coord,
                audio_bytes=webm_bytes,
                audio_mime_type="audio/webm;codecs=opus",
            )

        self.assertEqual(captured_mimes, [])  # audio/webm was NOT sent to Gemini
        self.assertEqual(log.processing_status.value, "INCOMPLETE")
        self.assertLessEqual(structured.confidence, 60)
        self.assertIn("not supported for native Gemini", structured.limitations)
        self.assertTrue(any("not ingested by Gemini" in f for f in structured.audio_findings))

    def test_runtime_audio_rejection_retries_text_only_honestly(self):
        call_count = {"n": 0}

        class RetryModels:
            def generate_content(self, model, contents, config):
                call_count["n"] += 1
                if call_count["n"] == 1:
                    raise RuntimeError("400 INVALID_ARGUMENT: unsupported audio codec")
                return SimpleNamespace(
                    text=json.dumps(
                        {
                            "title": "Text analysis after audio fallback",
                            "category": "unusual_environmental_noise",
                            "summary": "Written description analyzed after audio codec rejection.",
                            "evidence_description": "Text analyzed only.",
                            "potential_environmental_concern": "Manual playback needed.",
                            "confidence": 68,
                            "evidence_quality_score": 55,
                            "evidence_quality_rating": "MODERATE",
                            "multimodal_consistency_status": "SINGLE_MODALITY",
                            "limitations": "Audio could not be decoded.",
                            "requires_human_review": True,
                            "suggested_next_step": "Inspect original clip.",
                        }
                    )
                )

        ogg_bytes = b"OggS" + b"\x55" * 4500
        with patch("app.gemini_service._get_client", return_value=SimpleNamespace(models=RetryModels())):
            structured, log, _ = analyze_observation_with_gemini(
                observation_id="OBS-AUD-RETRY",
                description="Strange bird call in nocturnal scrub.",
                language_code="EN",
                location=self.coord,
                audio_bytes=ogg_bytes,
                audio_mime_type="audio/ogg",
            )

        self.assertEqual(call_count["n"], 2)
        self.assertEqual(log.processing_status.value, "INCOMPLETE")
        self.assertIn("Gemini rejected native audio part", structured.limitations)

    def test_image_validation_and_secret_redaction_on_api_error(self):
        with self.assertRaises(ValueError):
            analyze_observation_with_gemini(
                observation_id="OBS-BAD-IMG",
                description="Invalid SVG file test.",
                language_code="EN",
                location=self.coord,
                image_bytes=b"<svg></svg>",
                image_mime_type="image/svg+xml",
            )

        class FailingModels:
            def generate_content(self, model, contents, config):
                raise RuntimeError("Timeout with AIzaSySecretExample1234567890abcdefg")

        with patch("app.gemini_service._get_client", return_value=SimpleNamespace(models=FailingModels())):
            with self.assertRaises(Exception) as ctx:
                analyze_observation_with_gemini(
                    observation_id="OBS-ERR-1",
                    description="Timeout test case.",
                    language_code="EN",
                    location=self.coord,
                )
        self.assertNotIn("AIzaSySecretExample", str(ctx.exception))
        self.assertIn("[REDACTED_KEY]", str(ctx.exception))
        self.assertEqual(ctx.exception.evidence_log.processing_status.value, "FAILED")


if HAS_FASTAPI:
    from fastapi.testclient import TestClient
    from app import database
    from app.main import app

    class EchoEarthFastApiIntegrationTests(unittest.TestCase):
        def setUp(self):
            self.tmpdir = tempfile.TemporaryDirectory()
            self.db_path = str(Path(self.tmpdir.name) / "test_fastapi.db")
            database.init_db(self.db_path)
            os.environ["ECHOEARTH_DB_PATH"] = self.db_path
            os.environ["DB_ENGINE"] = "sqlite"
            self.client = TestClient(app)

        def tearDown(self):
            os.environ.pop("ECHOEARTH_DB_PATH", None)
            os.environ.pop("DB_ENGINE", None)
            self.tmpdir.cleanup()

        def test_manual_fallback_persists_selected_category_to_sql(self):
            res = self.client.post(
                "/api/observations/manual",
                json={
                    "description": "Manual wildlife sighting along Bundala lagoon edge.",
                    "language_code": "EN",
                    "selected_category": "wildlife_bird_observation",
                    "latitude": 6.1972,
                    "longitude": 81.2094,
                    "site_name": "Bundala Lagoon",
                    "district": "Hambantota",
                    "has_photo": False,
                    "has_audio": False,
                },
            )
            self.assertEqual(res.status_code, 200)
            saved = res.json()
            self.assertEqual(saved["category"], "wildlife_bird_observation")
            self.assertTrue(saved["storedInSql"])

        def test_review_access_control_and_status_transitions(self):
            # Create observation first
            create_res = self.client.post(
                "/api/observations/manual",
                json={
                    "description": "Chain-saw sound reported near Sinharaja edge.",
                    "language_code": "EN",
                    "selected_category": "possible_vegetation_disturbance",
                    "latitude": 6.4052,
                    "longitude": 80.4188,
                    "site_name": "Kudawa Edge",
                    "district": "Ratnapura",
                },
            )
            obs_id = create_res.json()["id"]

            # Visitor / unauthorized role must be rejected with HTTP 403
            denied = self.client.patch(
                f"/api/observations/{obs_id}/review",
                headers={"X-EchoEarth-Role": "VISITOR"},
                json={"new_status": "HUMAN_VERIFIED", "reviewer_note": "Attempt bypass"},
            )
            self.assertEqual(denied.status_code, 403)

            # Authorized reviewer succeeds and persists attribution
            ok_res = self.client.patch(
                f"/api/observations/{obs_id}/review",
                headers={
                    "X-EchoEarth-Role": "AUTHORIZED_REVIEWER",
                    "X-EchoEarth-Reviewer": "Dr. Fernando",
                },
                json={
                    "new_status": "HUMAN_VERIFIED",
                    "corrected_category": "possible_construction_machinery",
                    "reviewer_note": "Confirmed culvert tractor maintenance.",
                },
            )
            self.assertEqual(ok_res.status_code, 200)
            body = ok_res.json()
            self.assertEqual(body["new_status"], "HUMAN_VERIFIED")
            self.assertIn("[Reviewer: Dr. Fernando]", body["audit_entry"]["note"])


if __name__ == "__main__":
    unittest.main()
