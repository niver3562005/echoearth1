# EchoEarth

> **"Listen to the environment. Understand its changes. Protect what matters."**

**EchoEarth** is a cross-platform, AI-powered environmental intelligence suite built for Sri Lanka. It runs natively on **Android** (phones, foldables, tablets, and ChromeOS), across **Windows, macOS, Linux, iOS, and iPadOS** via a **React + TypeScript + Leaflet Progressive Web App (PWA)**, and on any server or external GIS integration via a **Python FastAPI + Docker REST API**. Communities and conservation volunteers can submit field observations using photographs, audio recordings, multilingual text (English, Sinhala, Tamil, Singlish, and Tanglish), and GPS coordinates—analyzed by Google Gemini into structured reports under strict Responsible AI guardrails and mandatory human verification.

---

## Table of Contents

- [Cross-Platform Software Targets](#cross-platform-software-targets)
- [Core Capabilities](#core-capabilities)
- [AI Categories & Responsible AI Guardrails](#ai-categories--responsible-ai-guardrails)
- [Architecture & Project Structure](#architecture--project-structure)
- [Firestore Data Model & Security Rules](#firestore-data-model--security-rules)
- [Technology Stack](#technology-stack)
- [Sri Lanka Protected Corridors](#sri-lanka-protected-corridors)
- [Setup & Running Locally](#setup--running-locally)
- [Automated Test Suite](#automated-test-suite)

---

## Cross-Platform Software Targets

| Target | Directory | Supported Platforms | Key Highlights |
| --- | --- | --- | --- |
| **Native Mobile & Large-Screen App** | `app/` | Android phones, foldables, tablets, ChromeOS | Jetpack Compose M3, Firebase AI Logic, Google Sign-In (`CredentialManager`), Fused GPS, M4A audio recorder, adaptive `NavigationRail` / `NavigationBar`, `resizeableActivity` support |
| **Universal Web Client & PWA** | `web/` | Windows, macOS, Linux, iOS, iPadOS, Android browsers | React + TypeScript + Vite + Tailwind CSS + Leaflet/OpenStreetMap dark map, browser GPS fallback, `MediaRecorder` audio capture, installable `manifest.webmanifest` |
| **Cross-OS Backend REST API** | `backend/` | Linux, macOS, Windows, Docker, Cloud Run / Fly.io | FastAPI + Pydantic v2 + official `google-genai` (`gemini-2.5-flash`) REST endpoints (`/api/analyze`, `/api/memory/detect`, `/api/memory/synthesize`, `/api/corridors`) |

---

## Core Capabilities

### 1. Sustainability Dashboard & Protected Corridor Watchlist
- **Live Telemetry KPIs:** Tracks total observations, category distributions, pending human reviews, and detected recurring patterns.
- **Measurable Conservation Impact Panel:** Calculates observations within a **10 km buffer** of Sri Lankan protected reserves, **Human Verification Rate (%)** via a semi-circular arc gauge, **Multimodal Proof Coverage (%)** (photo/audio + GPS), and active conservation corridors.
- **7-Day Activity Cadence Chart:** Dual-glow telemetry spline chart displaying daily submission trends across monitored corridors.
- **Protected Corridor Watchlist:** Interactive horizontal cards with circular verification progress rings for filtering observations by nearby protected zone.
- **Field Responder Actions:** Export and share formatted Conservation Briefs (`ACTION_SEND`), open report coordinates directly in Maps (`geo:` intent), and log human reviewer field notes before verifying or requesting additional evidence.

### 2. Multimodal Observation Submission
- **Photo Evidence:** Zero-permission photo selection via Android Photo Picker (`PickVisualMedia`), downscaled and encoded cleanly for multimodal Gemini analysis and thumbnail storage.
- **Live Audio Recording & File Upload:** Capture ambient sound (`.m4a` AAC) with a real-time **24-bar hardware microphone waveform visualizer** or upload existing audio files (up to 18 MB).
- **Multilingual & Code-Mixed Support:** Supports **English (EN)**, **Sinhala (SI)**, **Tamil (TA)**, **Singlish**, and **Tanglish** field descriptions, plus 5 quick Sri Lanka corridor field scenarios for end-to-end validation.
- **GPS Location & Manual Fallback:** Captures device GPS via Google Play Services Fused Location Provider with graceful manual Sri Lanka corridor selection when GPS or permissions are unavailable.
- **Resilient Manual Fallback:** If Gemini analysis fails or times out, users can still preserve their field evidence as a `MANUAL_FALLBACK` record pending human review.

### 3. Gemini Multimodal Intelligence & Trilingual Synthesis
- **Structured JSON Classification:** Uses Firebase AI Logic (`Firebase.ai.generativeModel("gemini-3.8-flash")`) with strict `Schema.obj` output returning:
  - `title`, `category`, `summary`, `evidence_description`
  - `potential_environmental_concern`, `confidence` (`0–100`)
  - `limitations`, `requires_human_review`, `suggested_next_step`
- **Cross-Report Pattern Briefs:** Generates structured corridor assessments, measurable conservation outcomes, uncertainty notes, and shareable **English, Sinhala, and Tamil** community advisories for detected recurring patterns.

### 4. Interactive Sri Lanka Intelligence Map
- **Clustered Geospatial Canvas:** Pinch-to-zoom and pan across Sri Lanka (`5.85°N–9.90°N`, `79.45°E–81.95°E`) with category-colored pins and automatic screen-space clustering.
- **Protected Reserve Rings & Corridor Focus:** Displays dashed sanctuary rings for Sri Lanka's conservation zones with one-tap focus chips (`All Island`, `Sinharaja`, `Knuckles`, `Muthurajawela`, `Bundala`, `Horton Plains`).
- **Pattern & Date Filtering:** Filter by observation category or date window (`All Dates`, `Today`, `Last 7 Days`), inspect concentric teal recurring-pattern halos, and overlay live device GPS coordinates.

### 5. Environmental Memory Engine
- **Spatial-Temporal Correlation:** Automatically compares live Firestore observations by Haversine distance (`<= 5.0 km`), category alignment, and time window (`<= 14 days`) to surface recurring hotspot patterns linked back to every supporting report.
- **Non-Accusatory Framing:** Clearly labels detected patterns as AI-assisted spatial-temporal hypotheses requiring human verification.

### 6. Evidence & Verification Centre
- **Strict Live vs. Sample Separation:** Visually distinguishes `LIVE GEMINI` records from `CONTROLLED SAMPLE` baselines and never fabricates API results.
- **Audit Trail & 5-Stage Replay:** Displays model identifier, request/response ISO timestamps, latency (ms), payload modalities, raw JSON responses, an 8-point live pipeline verification matrix, and an interactive **5-Stage Evidence Journey** dialog.

---

## AI Categories & Responsible AI Guardrails

### Observation Categories
| Wire Key | Display Label |
| --- | --- |
| `possible_construction_machinery` | Possible Construction / Machinery |
| `possible_vegetation_disturbance` | Possible Vegetation Disturbance |
| `wildlife_bird_observation` | Wildlife & Bird Observation |
| `unusual_environmental_noise` | Unusual Environmental Noise |
| `other_environmental_observation` | Other Environmental Observation |

### Mandatory Responsible AI Invariants
1. **No AI Accusations:** Never declares illegal activity (such as illegal logging or poaching) from AI analysis alone.
2. **Species Humility:** Never asserts an exact wildlife species unless visual or acoustic evidence clearly supports it; states uncertainty otherwise.
3. **Mandatory Human Review:** `requiresHumanReview` is enforced to `true` in code regardless of model output. Once marked `HUMAN_VERIFIED`, live Firestore records become immutable to preserve audit integrity.
4. **Transparent Limitations:** Every report and memory pattern explicitly surfaces confidence scores, evidence limitations, and plausible benign explanations.
5. **Zero Fabricated Telemetry:** Live Gemini failures and incomplete responses are authentically recorded in `evidenceLogs` (`FAILED` / `INCOMPLETE`).

---

## Architecture & Project Structure

EchoEarth combines a native **Android MVVM + Clean Repository** app, a **FastAPI REST backend**, and a **React + Vite + Leaflet Web PWA** sharing a unified Firestore schema, Sri Lanka Conservation Registry, and Responsible AI contract.

```text
.
├── app/src/main/                            # Native Android (Phones, Foldables, Tablets, ChromeOS)
│   ├── AndroidManifest.xml                  # Least-privilege permissions & optional GPS/mic features
│   ├── res/                                 # Drawables, bundled fonts, adaptive icons, strings
│   └── java/com/example/
│       ├── MainActivity.kt                  # App Check init, edge-to-edge & Google auth gate
│       ├── core/                            # CredentialManager Auth, App Check, Media & GPS helpers
│       ├── data/                            # Gemini analyzer, trilingual synthesizer, Registry, Memory Engine
│       └── ui/                              # Adaptive Compose M3 screens, telemetry charts & sheets
├── app/src/test/java/com/example/           # 16 JVM + Robolectric unit & Compose UI tests
├── backend/                                 # Cross-OS Python FastAPI + Gemini REST Service
│   ├── app/
│   │   ├── main.py                          # /api/health, /api/corridors, /api/analyze, /api/memory/*
│   │   ├── models.py                        # Pydantic v2 schemas aligned with firebase-blueprint.json
│   │   ├── conservation.py                  # 8 protected zones, Haversine, JSON sanitizer & clustering
│   │   └── gemini_service.py                # google-genai multimodal analysis & EN/SI/TA brief synthesis
│   ├── tests/test_conservation_and_ai.py    # 6 backend unit tests (unittest / pytest compatible)
│   ├── Dockerfile                           # Portable container deployment
│   └── requirements.txt & .env.example
├── web/                                     # Universal React + TypeScript + Leaflet Web PWA
│   ├── public/                              # manifest.webmanifest & echoearth-icon.svg
│   ├── src/
│   │   ├── App.tsx                          # Dashboard, Submit, Live Map, Memory, Evidence & Review
│   │   ├── components/EchoMap.tsx           # Leaflet + OpenStreetMap reserve rings & recurring halos
│   │   ├── data/corridors.ts                # Conservation corridors & controlled baseline samples
│   │   └── services/api.ts                  # Typed FastAPI client for live analysis & brief synthesis
│   ├── package.json, tailwind.config.js, vite.config.ts & .env.example
├── firebase-blueprint.json                  # Canonical Firestore entity & path schema
├── firestore.rules                          # Zero-trust per-user Firestore security rules
├── firestore.test.js                        # Security rule validation tests
├── build.gradle.kts & app/build.gradle.kts  # Gradle Kotlin DSL configuration
└── gradle/libs.versions.toml                # Centralized version catalog
```

---

## Firestore Data Model & Security Rules

All live user-generated data is stored in a named Cloud Firestore database under user-scoped subcollections:

- `/users/{userId}/observations/{observationId}` — Structured environmental observations, coordinates, Responsible AI metadata, optional compressed thumbnail (`<= 340 KB`), optional audio duration, and `reviewStatus` (`PENDING_HUMAN_REVIEW`, `IN_REVIEW`, `HUMAN_VERIFIED`, `NEEDS_MORE_EVIDENCE`).
- `/users/{userId}/evidenceLogs/{reportId}` — Immutable Gemini API audit trail (`modelIdentifier`, `requestTimestampIso`, `responseTimestampIso`, `latencyMs`, `processingStatus`, `rawJsonResponse`, `rationale`, `limitations`, `errorMessage`).
- `/users/{userId}/memoryPatterns/{patternId}` — Spatial-temporal recurring pattern records with supporting observation IDs.

**Security Enforcement (`firestore.rules`):**
- Global default-deny rule on all unmatched paths.
- Authenticated Google Sign-In ownership check (`request.auth != null && request.auth.uid == userId`).
- Strict field allowlists, type/length/coordinate bounds validation, and server timestamp checks.
- Immutable `evidenceLogs` (`update` and `delete` forbidden) and immutable verified observations (`existing().reviewStatus != 'HUMAN_VERIFIED'`).

---

## Technology Stack

- **Android App (`app/`):** Kotlin, Jetpack Compose, Material Design 3, Navigation Compose, Firebase AI Logic (`firebase-ai`), Cloud Firestore, Firebase Auth (`CredentialManager`), Firebase App Check, Coil, Play Services Location
- **Web & Desktop PWA (`web/`):** React 18, TypeScript, Vite, Tailwind CSS, Leaflet + OpenStreetMap, Web `MediaRecorder` & Geolocation APIs, Web App Manifest
- **Backend REST API (`backend/`):** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, official Google GenAI SDK (`google-genai`, `gemini-2.5-flash`), Docker
- **Shared Persistence & Security:** Cloud Firestore named database (`ai-studio-android-echoeart-060b93a5-8768-4567-b163-b52de5c2e230`), zero-trust `firestore.rules`, `firebase-blueprint.json`

---

## Sri Lanka Protected Corridors

`SriLankaConservationRegistry` maps incoming field coordinates against 8 key Sri Lankan ecological zones to compute reserve proximity and buffer-zone impact metrics:
1. Sinharaja Forest Reserve *(Ratnapura)*
2. Muthurajawela Sanctuary *(Gampaha)*
3. Knuckles Conservation Forest *(Matale)*
4. Bundala National Park *(Hambantota)*
5. Horton Plains National Park *(Nuwara Eliya)*
6. Udawalawe Elephant Corridor *(Monaragala / Ratnapura)*
7. Wilpattu Forest Complex *(Anuradhapura / Puttalam)*
8. Colombo Urban Canal Basin *(Colombo)*

---

## Setup & Running Locally

### A. Native Android App (`app/`)
- **Prerequisites:** Android Studio (Android SDK `compileSdk 36`, `minSdk 24`, JDK 11+) and a configured Firebase project (Google Auth, Firestore, App Check, Firebase AI Logic).
1. Place `app/google-services.json` and confirm `app/src/main/res/values/firebase_applet_config.xml`.
2. Deploy rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. Build and test:
   ```bash
   gradle assembleDebug
   gradle :app:testDebugUnitTest
   ```

### B. Cross-OS FastAPI Backend (`backend/`)
- **Prerequisites:** Python 3.11+ (or Docker) and a `GEMINI_API_KEY` stored in environment variables.
```bash
cd backend
cp .env.example .env   # Add GEMINI_API_KEY
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Or run via Docker:
```bash
docker build -t echoearth-api ./backend
docker run -p 8000:8000 --env-file backend/.env echoearth-api
```
Run backend unit tests from repository root:
```bash
PYTHONPATH=backend python3 -m unittest discover -s backend/tests -v
```

### C. Universal Web & PWA Client (`web/`)
- **Prerequisites:** Node.js 18+ and npm.
```bash
cd web
cp .env.example .env   # Point VITE_API_BASE_URL to your FastAPI server (default http://localhost:8000)
npm install
npm run dev
```

---

## Automated Test Suite

| Test Suite | Scope | Status |
| --- | --- | --- |
| Android `EchoEarthCoreTests` (10 tests) | Gemini JSON schema validation, unknown-category & malformed-JSON handling, mandatory human-review enforcement, 5 km / 14-day Memory Engine clustering & single-report guard, Conservation Registry distance lookup, Conservation Brief export, GPS district fallback, Trilingual EN/SI/TA synthesis parsing | **10/10 Passed** |
| Android `ExampleRobolectricTest` (5 tests) | App context verification, `ObservationCard` origin badge & click interaction, `ObservationDetailSheet` human-review callback, immutable verification lock state, `AuthScreen` Google Sign-In affordance | **5/5 Passed** |
| Android `ExampleUnitTest` (1 test) | Baseline JVM unit assertion | **1/1 Passed** |
| Backend `test_conservation_and_ai.py` (6 tests) | `sanitize_gemini_json` human-review enforcement & fallback category, malformed JSON error handling, Haversine & `nearest_reserve`, 5 km / 14-day Memory Engine clustering, single-report non-fabrication | **6/6 Passed** |
| Web PWA (`tsc && vite build`) | Strict TypeScript type-check & production Vite bundle (`web/`) | **Passed** |
