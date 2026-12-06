import importlib.util
import os
import unittest


def _has_google_genai() -> bool:
    try:
        return importlib.util.find_spec("google.genai") is not None
    except ModuleNotFoundError:
        return False


class LiveGeminiIntegrationTests(unittest.TestCase):
    @unittest.skipUnless(
        bool(os.getenv("GEMINI_API_KEY", "").strip()) and _has_google_genai(),
        "LIVE_GEMINI_TEST_SKIPPED: Requires GEMINI_API_KEY and google-genai SDK (Docker/venv) to execute real Gemini API test.",
    )
    def test_real_gemini_structured_text_analysis(self):
        from app.gemini_service import analyze_observation_with_gemini

        cleaned, raw_json, model_id = analyze_observation_with_gemini(
            description="Observed muddy surface runoff along canal culvert near Muthurajawela after rain.",
            language_code="EN",
            latitude=7.0684,
            longitude=79.8542,
            site_name="Muthurajawela",
            district="Gampaha",
            selected_category="other_environmental_observation",
            image_bytes=None,
            image_mime_type=None,
            audio_bytes=None,
            audio_mime_type=None,
        )
        self.assertTrue(model_id.startswith("gemini"))
        self.assertTrue(cleaned["requires_human_review"])
        self.assertIn(
            cleaned["category"],
            {
                "possible_construction_machinery",
                "possible_vegetation_disturbance",
                "wildlife_bird_observation",
                "unusual_environmental_noise",
                "other_environmental_observation",
            },
        )
        self.assertGreater(len(raw_json), 10)


if __name__ == "__main__":
    unittest.main()
