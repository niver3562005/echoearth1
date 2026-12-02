# EchoEarth — Technical & Sustainability Project Report

**Project Name:** EchoEarth  
**Domain:** Environmental Intelligence & Community Conservation Monitoring (Sri Lanka)  
**Target Platforms:** Android (Phones, Foldables, Tablets, ChromeOS), Universal Web & PWA (Windows, macOS, Linux, iOS, iPadOS), and Cross-OS REST Backend (Python FastAPI + Docker)  
**Date:** December 2, 2026  

---

## 1. Executive Summary

**EchoEarth** is a cross-platform environmental intelligence suite designed to help Sri Lankan communities, citizen stewards, and conservation volunteers document, analyze, and correlate field observations across mobile, desktop, and web environments. Field submissions—photographs, environmental audio clips, GPS coordinates, and descriptions in **Sinhala, Tamil, English, Singlish, or Tanglish**—are analyzed by Google Gemini into structured, non-accusatory environmental reports under a shared schema and Responsible AI guardrail layer.

Rather than treating submissions as isolated tickets, EchoEarth introduces an **Environmental Memory Engine** that correlates observations across space (`<= 5.0 km`) and time (`<= 14 days`) to surface recurring corridor patterns and generate shareable trilingual (English, Sinhala, Tamil) conservation advisories—while requiring human review before any report is marked verified.

---

## 2. Problem Statement & Sri Lanka Context

Conservation ecosystems across Sri Lanka—from the Sinharaja rainforest and Knuckles cloud forest to Muthurajawela coastal peatlands and Bundala Ramsar lagoons—face recurring pressures including unmonitored machinery noise, edge vegetation clearing, watershed turbidity, and human-wildlife corridor conflicts.

Key challenges addressed by EchoEarth:
1. **Fragmented Citizen Reporting:** Ad-hoc photos or messages lack structured categorization, geospatial context, and consistent triage metadata.
2. **Linguistic Diversity:** Field observers communicate in Sinhala, Tamil, English, and romanized Singlish/Tanglish.
3. **Loss of Historical Context:** Isolated reports rarely highlight repeated disturbances occurring across consecutive days within the same 5 km buffer corridor.
4. **AI Accountability Risk:** Naive AI classifiers risk making false accusations (e.g., claiming "illegal logging") or fabricating wildlife species identifications without human oversight.

---

## 3. System Architecture & Data Flow

EchoEarth shares a unified domain model, Sri Lanka Conservation Registry, and Responsible AI contract across three runtime clients:

```text
[Client Surfaces]
  ├── Native Android App (app/) ── Phones, Foldables, Tablets, ChromeOS (Compose M3 + Firebase AI Logic)
  └── Universal Web PWA (web/)  ── Windows, macOS, Linux, iOS, Browser (React + Tailwind + Leaflet/OSM)
          │                                       │
          ▼                                       ▼
[Firebase AI Logic (Android)]        [FastAPI REST Backend (backend/)]
  ├── gemini-3.8-flash                 ├── google-genai (gemini-2.5-flash)
  └── Direct Schema.obj + App Check    └── /api/analyze, /api/memory/detect, /api/memory/synthesize
          │                                       │
          └───────────────┬───────────────────────┘
                          ▼
[Unified Firestore & Security Layer]
  ├── /users/{uid}/observations/{observationId}
  ├── /users/{uid}/evidenceLogs/{reportId}        (Immutable audit log)
  └── /users/{uid}/memoryPatterns/{patternId}     (Spatial-temporal clusters)
```

---

## 4. AI Engineering & Responsible AI Design

### 4.1 Multimodal Observation Analysis (`GeminiEnvironmentalAnalyzer`)
- **Model & Schema Enforcement:** Invokes `gemini-3.8-flash` via `Firebase.ai.generativeModel(...)` with `responseMimeType = "application/json"` and `Schema.obj(...)` constraining `category` to five standardized non-accusatory wire keys:
  - `possible_construction_machinery`
  - `possible_vegetation_disturbance`
  - `wildlife_bird_observation`
  - `unusual_environmental_noise`
  - `other_environmental_observation`
- **Fault Tolerance & Timeout Handling:** Wrapped in a 60-second `withTimeout` guard. Empty payloads, malformed JSON, network failures, and timeouts are caught, mapped to `ProcessingStatus.FAILED` or `INCOMPLETE`, persisted authentically in `evidenceLogs`, and paired with a **Manual Fallback** save option so field data is never lost.

### 4.2 Trilingual Cross-Report Synthesis (`GeminiMemorySynthesizer`)
- When multiple reports form a recurring cluster, reviewers can generate an on-demand synthesis via Gemini producing:
  - `corridor_assessment` (contextual spatial summary)
  - `measurable_conservation_outcome` (actionable resilience/water/habitat protection goal)
  - `advisory_en`, `advisory_si`, `advisory_ta` (shareable community notices in English, Sinhala, and Tamil)
  - `uncertainty_note` (explicit ambiguity & verification disclaimer)

### 4.3 Responsible AI Guardrails
- **Human-in-the-Loop Invariant:** `parseStructuredJson()` hard-enforces `requiresHumanReview = true` regardless of model output.
- **Immutability After Verification:** In `firestore.rules`, once an observation transitions to `HUMAN_VERIFIED`, subsequent client updates are rejected (`existing().reviewStatus != 'HUMAN_VERIFIED'`), preventing post-hoc tampering.
- **Evidence Honesty:** The Evidence & Verification Centre separates `LIVE GEMINI` records from `CONTROLLED SAMPLE` baselines and drives its 8-point Pipeline & Guardrail Matrix solely from real Firestore state.

---

## 5. Sustainability Impact & Geospatial Design

### 5.1 Sri Lanka Conservation Registry (`SriLankaConservationRegistry`)
Every observation is evaluated against 8 Sri Lankan conservation corridors using exact Haversine distance calculations:
- Sinharaja Forest Reserve (`6.4052, 80.4188`)
- Muthurajawela Sanctuary (`7.0684, 79.8542`)
- Knuckles Conservation Forest (`7.4621, 80.7850`)
- Bundala National Park (`6.1972, 81.2094`)
- Horton Plains National Park (`6.8096, 80.8024`)
- Udawalawe Elephant Corridor (`6.4389, 80.8886`)
- Wilpattu Forest Complex (`8.4567, 80.0253`)
- Colombo Urban Canal Basin (`6.9271, 79.8612`)

### 5.2 Measurable Track Metrics
`DashboardViewModel` computes live telemetry off the main thread (`Dispatchers.Default`):
- **Reserve Buffer Reports (`<= 10 km`):** Counts observations occurring within 10 km of protected reserve boundaries.
- **Human Verification Rate (`%`):** Visualized in a semi-circular arc gauge comparing verified records against total reports.
- **Multimodal Proof Coverage (`%`):** Measures submissions backed by Photo or Audio alongside GPS coordinates.
- **Active Protected Corridors:** Counts conservation zones with active observations within 25 km, surfaced in the Protected Corridor Watchlist with circular verification progress rings.

### 5.3 Environmental Memory Engine (`EnvironmentalMemoryEngine`)
- Groups live observations within a **5.0 km Haversine radius**, **14-day window**, and compatible categories.
- Never merges or fabricates patterns for a single isolated report, and never asserts that nearby events share an identical cause without human review.

---

## 6. Security, Privacy & Performance Engineering

### 6.1 Authentication & Zero-Trust Rules
- **Google Sign-In Gate:** `AuthHelper` integrates Jetpack `CredentialManager` (`GetSignInWithGoogleOption` and auto-sign-in via `GetGoogleIdOption`) before any live Firestore reads or writes occur.
- **App Check Protection:** `AppCheckHelper` configures `DebugAppCheckProviderFactory` (debug) and `RecaptchaAppCheckProviderFactory` (release) in `MainActivity.onCreate()` prior to Compose UI or Firebase calls.
- **Zero-Trust Rules (`firestore.rules`):** Global deny-all default, strict per-UID ownership (`isOwner(userId)`), strict field allowlists, coordinate/string bounds checks, and append-only `evidenceLogs`.

### 6.2 Main-Thread Responsiveness & Asset Optimization
During device runtime verification, synchronous decoding of multi-megapixel JPEG drawables on the main thread caused `SurfaceSyncGroup` 1000ms frame-sync timeouts during `MainActivity` startup. The following optimizations resolved the bottleneck:
- Downscaled bundled JPEG drawables from **3.5 MB total to 348 KB** (`~10x` reduction).
- Replaced synchronous `painterResource` JPEG decodes across `AuthScreen`, `EchoEarthAppShell`, `DashboardScreen`, and `ObservationCard` with asynchronous **Coil `AsyncImage`**.
- Offloaded Base64 thumbnail decoding (`produceState` + `Dispatchers.Default`) and `DashboardViewModel` Haversine/filtering pipelines (`flowOn(Dispatchers.Default)`).
- Switched App Check debug-secret persistence from blocking `.commit()` to asynchronous `.apply()`.

---

## 7. Verification & Automated Test Report

All Android unit/Robolectric tests (`gradle :app:testDebugUnitTest`), Android compilation (`compile_applet`), and Python backend tests (`unittest`) were executed after the final cross-platform updates.

### Test Execution Summary
- **Total Automated Tests Executed:** 22 (**16 Android + 6 Backend**)  
- **Passed:** 22  
- **Failed:** 0  
- **Errors:** 0  
- **Skipped:** 0  
- **Android Build Verification (`compile_applet`):** Passed  
- **Web PWA Build Verification (`tsc && vite build`):** Passed

### Detailed Test Breakdown
1. **Android `EchoEarthCoreTests` (10 Passed / 0 Failed / 0 Skipped)**
   - `gemini structured json enforces human review even if model returns false`
   - `gemini structured json falls back cleanly on unknown category`
   - `malformed gemini json throws JSONException so caller logs FAILED status`
   - `memory engine clusters nearby observations within 5km and 14 days`
   - `memory engine ignores observations older than 14 day window`
   - `memory engine does not fabricate recurring pattern for a single isolated report`
   - `conservation registry finds nearest protected reserve accurately`
   - `conservation brief includes map coordinates and responsible AI disclaimer`
   - `missing location permission fallback infers Sri Lanka district or safe zone`
   - `memory synthesizer parses trilingual EN SI TA advisory JSON cleanly`
2. **Android `ExampleRobolectricTest` (5 Passed / 0 Failed / 0 Skipped)**
   - `read EchoEarth app name from context`
   - `observation card displays origin badge and triggers click`
   - `observation detail sheet enforces human review action callback`
   - `verified firestore observation locks review workflow controls`
   - `auth screen displays Google Sign-In button`
3. **Android `ExampleUnitTest` (1 Passed / 0 Failed / 0 Skipped)**
   - `addition_isCorrect`
4. **Python Backend `test_conservation_and_ai.py` (6 Passed / 0 Failed / 0 Skipped)**
   - `test_haversine_zero_for_same_point`
   - `test_malformed_json_raises_error`
   - `test_memory_engine_clusters_nearby_within_5km_and_14_days`
   - `test_memory_engine_does_not_fabricate_single_report_pattern`
   - `test_nearest_reserve_sinharaja`
   - `test_sanitize_enforces_human_review_and_unknown_category_fallback`

---

## 8. Limitations & Future Roadmap

- **Audio Payload Storage:** Audio clips are sent directly to Gemini for multimodal inference and duration telemetry is logged in Firestore; raw audio files are currently kept ephemeral on-device rather than persisted to cloud object storage to protect observer privacy.
- **Offline Queueing:** While manual fallback saves observations when Gemini is unavailable, adding a WorkManager-backed offline sync queue for deep-forest zero-signal zones is planned for the next release.
- **Regional Agency Escalation:** Future versions can integrate opt-in export webhooks for Sri Lankan forestry and wildlife district responders once verified by human moderators.
