# EchoEarth

> **"Listen to the environment. Understand its changes. Protect what matters."**

**EchoEarth** is an AI-powered environmental intelligence Android platform built for Sri Lanka. It enables communities, citizen monitors, and conservation volunteers to submit field observations using photographs, live or uploaded audio recordings, multilingual text (English, Sinhala, Tamil, Singlish, and Tanglish), and GPS coordinates. Google Gemini multimodal AI analyzes submitted evidence into structured environmental reports while strictly enforcing Responsible AI guardrails and mandatory human verification.

---

## Table of Contents

- [Core Capabilities](#core-capabilities)
- [AI Categories & Responsible AI Guardrails](#ai-categories--responsible-ai-guardrails)
- [Architecture & Project Structure](#architecture--project-structure)
- [Firestore Data Model & Security Rules](#firestore-data-model--security-rules)
- [Technology Stack](#technology-stack)
- [Sri Lanka Protected Corridors](#sri-lanka-protected-corridors)
- [Setup & Running Locally](#setup--running-locally)
- [Automated Test Suite](#automated-test-suite)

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

EchoEarth follows **MVVM + Clean Repository Architecture** with Jetpack Compose UI, Kotlin Coroutines/Flow state management, and Firebase backend services.

```text
.
├── app/src/main/
│   ├── AndroidManifest.xml                  # Least-privilege permissions & MainActivity config
│   ├── res/
│   │   ├── drawable/                        # Optimized canopy banner, logo & sample photos
│   │   ├── font/                            # Space Grotesk, Plus Jakarta Sans, JetBrains Mono
│   │   ├── mipmap-*/                        # Custom adaptive EchoEarth launcher icons
│   │   └── values/                          # Strings, colors, Theme.EchoEarth & Firebase config
│   └── java/com/example/
│       ├── MainActivity.kt                  # App Check init, edge-to-edge & Google auth gate
│       ├── core/
│       │   ├── auth/AuthHelper.kt           # CredentialManager Google Sign-In & authStateFlow
│       │   ├── firebase/AppCheckHelper.kt   # Debug / reCAPTCHA App Check initialization
│       │   └── media/MediaAndLocationHelper.kt # Photo scaling, Base64, M4A recorder & GPS
│       ├── data/
│       │   ├── ai/
│       │   │   ├── GeminiEnvironmentalAnalyzer.kt # Multimodal Gemini schema & error logging
│       │   │   ├── GeminiMemorySynthesizer.kt     # Trilingual (EN/SI/TA) pattern synthesizer
│       │   │   └── EnvironmentalIntelligenceService.kt
│       │   ├── conservation/SriLankaConservationRegistry.kt # 8 protected zones + Haversine lookup
│       │   ├── memory/EnvironmentalMemoryEngine.kt # <=5km, <=14-day spatial-temporal clustering
│       │   ├── model/                       # Domain models, categories, evidence & pattern types
│       │   ├── remote/FirestoreErrorHandler.kt
│       │   └── repository/
│       │       ├── FirestoreObservationRepository.kt # Live user-scoped Firestore streams & writes
│       │       ├── SampleObservationRepository.kt    # Controlled baseline samples
│       │       └── ObservationRepository.kt
│       └── ui/
│           ├── components/                  # Telemetry charts, arc gauges, cards & detail sheets
│           ├── navigation/                  # Adaptive NavigationBar / NavigationRail shell
│           ├── screens/
│           │   ├── auth/AuthScreen.kt
│           │   ├── dashboard/               # DashboardScreen & DashboardViewModel
│           │   ├── submit/                  # SubmitObservationScreen & SubmitObservationViewModel
│           │   ├── map/LiveMapScreen.kt
│           │   ├── memory/EnvironmentalMemoryScreen.kt
│           │   └── evidence/EvidenceCentreScreen.kt
│           └── theme/                       # Obsidian/Emerald/Teal ColorScheme, Typography, Shapes
├── app/src/test/java/com/example/
│   ├── EchoEarthCoreTests.kt                # AI JSON, Memory Engine, Reserve & error-handling tests
│   ├── ExampleRobolectricTest.kt            # Compose UI & human-review workflow tests
│   └── ExampleUnitTest.kt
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

- **Language & UI:** Kotlin, Jetpack Compose, Material Design 3, Navigation Compose
- **Architecture & Async:** MVVM, `ViewModel`, `StateFlow`, Kotlin Coroutines & Flow
- **AI Engine:** Firebase AI Logic (`com.google.firebase:firebase-ai`, Gemini `gemini-3.8-flash` with JSON Schema enforcement)
- **Backend & Security:** Cloud Firestore, Firebase Authentication (Google Sign-In via Jetpack `CredentialManager`), Firebase App Check (`DebugAppCheckProviderFactory` / `RecaptchaAppCheckProviderFactory`)
- **Media, Imaging & Location:** Coil (`coil-compose`) async image loading, Android Photo Picker, `MediaRecorder` / `MediaPlayer`, Google Play Services Location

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

### Prerequisites
- Android Studio (with Android SDK `compileSdk 36`, `minSdk 24`, JDK 11+)
- A configured Firebase project with **Authentication (Google provider)**, **Cloud Firestore**, **Firebase App Check**, and **Firebase AI Logic** enabled.

### Configuration Steps
1. Place your Android Firebase configuration file at `app/google-services.json`.
2. Verify `app/src/main/res/values/firebase_applet_config.xml` references your Firestore database ID (and `recaptcha_site_key` for release builds).
3. Deploy Firestore security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
4. Build and run unit/Robolectric tests:
   ```bash
   gradle assembleDebug
   gradle :app:testDebugUnitTest
   ```
   *(Or `./gradlew assembleDebug testDebugUnitTest` in standard local Android Studio environments.)*

---

## Automated Test Suite

| Test Suite | Scope | Status |
| --- | --- | --- |
| `EchoEarthCoreTests` (10 tests) | Gemini JSON schema validation, unknown-category & malformed-JSON handling, mandatory human-review enforcement, 5 km / 14-day Memory Engine clustering & single-report guard, Conservation Registry distance lookup, Conservation Brief export, GPS district fallback, Trilingual EN/SI/TA synthesis parsing | **10/10 Passed** |
| `ExampleRobolectricTest` (5 tests) | App context verification, `ObservationCard` origin badge & click interaction, `ObservationDetailSheet` human-review callback, immutable verification lock state, `AuthScreen` Google Sign-In affordance | **5/5 Passed** |
| `ExampleUnitTest` (1 test) | Baseline JVM unit assertion | **1/1 Passed** |
