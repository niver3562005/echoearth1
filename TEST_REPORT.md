# EchoEarth (`echoearth-v2.0`) — Final QA Test Report

**Audit Date:** 2026-12-07  
**Scope:** Web Console (`web/`), Python FastAPI Backend (`backend/`), Cloud Firestore Security Rules (`firestore.rules`), and Native Android App (`app/`).  
**Integrity Rule:** Automated mock/unit/emulator tests are strictly separated from live external Gemini API and live browser OAuth checks. Tests requiring unprovisioned runtime secrets (`GEMINI_API_KEY`) or absent container runtimes (headless Chromium) are explicitly marked **SKIPPED**—never reported as passed.

---

## 1. Execution Summary

| Suite | Command Executed | Passed | Failed | Skipped | Notes |
| --- | --- | --- | --- | --- | --- |
| **Web TypeScript + Vite Production Build & Preview** | `npm --prefix web run build` (`tsc && vite build`) + `vite preview` | **1** | 0 | 0 | Built `web/dist/` cleanly with 0 TypeScript errors; preview served HTTP 200 |
| **Firestore Rules + Stage 4–10 & Standout Web QA Suite** | `firebase emulators:exec --only firestore --project demo-no-project "..."` | **23** | 0 | 0 | Runs `firestore.test.js` + `stage4` + `stage5_6` + `stage7_8` + `stage9_10_qa` + `standout_features` (Hotspot Intelligence, Weekly/Monthly Timeline, Multilingual SI/TA Unicode, 2-Report Comparison, `.md/.json/.csv` Export) |
| **Backend Python Unit & Mocked Integration Suite** | `python3 -m py_compile backend/app/*.py && PYTHONPATH=backend python3 -m unittest discover -s backend/tests -t backend/tests -v` | **21** | 0 | **1** | Covers AI JSON sanitization, Stage 1–4 fusion, SQLite/MSSQL SQL, multimodal mock validation; `test_live_gemini_integration` skipped cleanly (no `GEMINI_API_KEY` / `google-genai` on host) |
| **Android Build Verification** | `compile_applet` (`assembleDebug`) | **1** | 0 | 0 | Compiles Kotlin/Compose sources & Android resources |
| **Headless Browser / E2E UI DOM Suite** | Container check (`which chromium google-chrome playwright`) | 0 | 0 | **1** | No Chromium/Playwright binary installed in execution container; responsive layout & route audits verified statically + via CSS container guards |

---

## 2. 14-Category QA Matrix (Passed / Skipped / Honest Separation)

| # | Area Under Test | Verification Method | Result | Real vs. Mock Separation |
| --- | --- | --- | --- | --- |
| 1 | **Environmental Report Submission** | Multi-step validation, `SubmitObservationPage` & `backend/tests/test_multimodal_endpoints.py` | **PASSED** (Unit/Mock) | Backend validation & SQL persistence tested via unit suite; live Gemini API dispatch skipped when `GEMINI_API_KEY` unset |
| 2 | **Image Upload** | `EvidenceUploader` MIME/size checks (`<= 10 MB`), PNG/JPEG dimension & brightness check (`test_multimodal_endpoints.py`) | **PASSED** (Unit/Mock) | Real header parsing & ExG delta tested; Firebase Storage upload requires live signed-in browser session |
| 3 | **Audio Upload / Supported Audio Analysis** | `AudioRecorder` MIME check, `test_supported_wav_audio_sent_inline`, `test_unsupported_audio_container_triggers_honest_fallback`, `test_runtime_audio_rejection_retries_text_only_honestly` | **PASSED** (Mocked `google-genai`) | Verifies WAV/MP3/OGG/FLAC inline path & WebM/M4A honest fallback without fabricating AI audio claims |
| 4 | **Text Submission (EN / SI / TA)** | `test_text_only_analysis_validates_all_required_fields`, `stage9_stage10_qa.test.mjs` (`LANGUAGE_SUPPORT_MATRIX`) | **PASSED** | Supports English, Sinhala (`සිංහල`), and Tamil (`தமிழ்`) UTF-8 input; static UI chrome remains English honestly |
| 5 | **GPS Permission & Manual Location** | `LocationPicker` & `SettingsProfilePage` (`navigator.permissions` + `getCurrentPosition` fallback), `sanitizePreferences` | **PASSED** (Logic/Fallback) | Live browser GPS dialog requires interactive desktop/mobile browser |
| 6 | **Gemini API Success & Failure** | `test_image_validation_and_secret_redaction_on_api_error`, `isVerifiedRealGeminiLog`, `test_live_gemini_integration.py` | **2 PASSED (Mock) / 1 SKIPPED (Live)** | Real Gemini API call explicitly **SKIPPED** without `GEMINI_API_KEY`; failed/incomplete logging & secret redaction **PASSED** |
| 7 | **JSON Schema Validation** | `test_sanitize_enforces_human_review_and_unknown_category_fallback`, `test_malformed_json_raises_error` | **PASSED** | Enforces valid enum categories, clamped confidence, non-accusatory wording, and `requires_human_review = True` |
| 8 | **Firebase Persistence & Rules** | `firestore.test.js` + `web/tests/stage4_firebase_roundtrip.test.mjs` against Firebase Firestore Emulator | **PASSED** | Emulator verified create/read/update, `@DocumentId` exclusion, immutable `evidenceLogs`/`auditHistory`/`reviewCorrections`, terminal `HUMAN_VERIFIED` lock |
| 9 | **Map Marker Creation & Clustering** | `web/tests/stage5_stage6.test.mjs` (`filterMapObservations`, `clusterMapObservations`) | **PASSED** | Verified real vs sample origin distinction, zoom-adaptive clustering, date/category/status/ID filters |
| 10 | **Environmental Memory Matching** | `test_memory_engine_clusters_nearby_within_5km_and_14_days`, `stage5_stage6.test.mjs` | **PASSED** | Verified Haversine radius, time window, Unicode EN/SI/TA keyword overlap, and single-report non-fabrication guard |
| 11 | **Human Review Status Changes** | `test_stage8_review_transitions_and_reviewer_attribution`, `stage7_stage8.test.mjs` | **PASSED** | Verified Pending -> Verified / Rejected (reason required) / Needs Info (note required) & immutable lock |
| 12 | **Search & Filters (Evidence / Review / Insights / Map)** | `stage5_stage6.test.mjs`, `stage7_stage8.test.mjs`, `stage9_stage10_qa.test.mjs` | **PASSED** | Verified dynamic filtering across Map, Evidence Centre, Review Centre, Environmental Insights, and Activity Feed |
| 13 | **Authentication & Access Control** | `firestore.test.js`, `resolveReviewerIdentity`, `validateReviewAction`, backend `_enforce_reviewer_access` | **PASSED** (Rules/Unit) | Live Google OAuth popup requires interactive Firebase Console client; emulator & backend role headers verified |
| 14 | **Mobile Responsiveness (`375px` & Tablet)** | `stage9_stage10_qa.test.mjs` static overflow guard + responsive grid/drawer audit across all 13 routes | **PARTIAL (Static Verified / Visual E2E Skipped)** | `overflow-x-hidden`, responsive Tailwind breakpoints, mobile drawer & 5-tab quick bar verified in code; live visual pixel capture skipped (no Chromium in container) |

---

## 3. Remaining Known Limitations

1. **Host Environment Dependencies:** `fastapi`, `google-genai`, `pyodbc`, and Chromium/Playwright are not pre-installed on the bare build container OS. Run Docker Compose (`docker compose up --build`) for full FastAPI + `google-genai` + SQL Server 2022 runtime execution, and test interactive UI flows in Chrome Desktop or an Android device.
2. **Firebase Web Credentials & Rules Deployment:** `firestore.rules` and `storage.rules` are authored and verified locally (`23/23` emulator tests). Deploy rules to your target Firebase project (`firebase deploy --only firestore:rules,storage`), register a Web App in Firebase Console, enable Google Sign-In, and copy keys into `web/.env` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_AUTH_DOMAIN`).
3. **Live Gemini API Key Requirement:** Real multimodal analysis and trilingual brief synthesis require setting `GEMINI_API_KEY` server-side in `backend/.env` (or Docker environment). When unset, the web app honestly falls back to manual observation saving and deterministic ExG visual metrics rather than fabricating AI outputs.
4. **Sinhala / Tamil Static Chrome:** Field observations, search queries, and AI-synthesized community memory briefs support English, Sinhala (`සිංහල`), and Tamil (`தமிழ்`) end-to-end, whereas static navigation labels and system headings remain in English so unverified UI translations are never misrepresented.
5. **Client-Side Visual / Acoustic Constraints:** Single-microphone field audio and smartphone before/after photographs are not calibrated acoustic meters or orthorectified satellite surveys; human reviewer inspection remains mandatory on all records.
