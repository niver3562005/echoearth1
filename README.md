# EchoEarth (`echoearth-v2.0`)

> **"Listen to the Environment. Understand Its Changes. Protect What Matters."**

**EchoEarth** is a cross-platform, AI-powered Environmental Intelligence Platform built for Sri Lanka. It runs natively on **Android** (phones, foldables, tablets, and ChromeOS), across **Windows, macOS, Linux, iOS, and iPadOS** via a **React + TypeScript + Tailwind + Leaflet Progressive Web App (PWA)**, and on any server or GIS workflow via a **Python FastAPI + Docker REST API**. Communities, researchers, and field reviewers can submit environmental observations using photographs, audio recordings, multilingual text (**English, Sinhala, and Tamil**), and GPS coordinates—processed through a multi-stage Environmental Intelligence Pipeline under strict Responsible AI guardrails and mandatory human verification.

---

## Table of Contents

- [Cross-Platform Software Targets](#cross-platform-software-targets)
- [EchoEarth Environmental Intelligence Engine (`echoearth-v2.0`)](#echoearth-environmental-intelligence-engine-echoearth-v20)
- [Web UI/UX Architecture (`web/`)](#web-uiux-architecture-web)
- [AI Categories & Responsible AI Guardrails](#ai-categories--responsible-ai-guardrails)
- [Project Structure](#project-structure)
- [Firestore Data Model & Security Rules](#firestore-data-model--security-rules)
- [Sri Lanka Conservation Registry](#sri-lanka-conservation-registry)
- [Setup & Running Locally](#setup--running-locally)
- [Automated Test Suite](#automated-test-suite)

---

## Cross-Platform Software Targets

| Target | Directory | Supported Platforms | Key Highlights |
| --- | --- | --- | --- |
| **Native Mobile & Large-Screen App** | `app/` | Android phones, foldables, tablets, ChromeOS | Jetpack Compose M3, Firebase AI Logic (`gemini-3.8-flash`), Google Sign-In (`CredentialManager`), Fused GPS, M4A audio recorder, Stage 1–5 Intelligence Engine, adaptive `NavigationRail` / `NavigationBar` |
| **Web Intelligence Console & PWA** | `web/` | Windows, macOS, Linux, iOS, iPadOS, Android browsers | Midnight-Green (`#101B19`) dark-first UI, `Inter` / `Manrope` / `JetBrains Mono` typography, interactive Leaflet + OpenStreetMap spatial map with clustering & heatmap layers, interactive Before/After Change Detection Studio, Web Audio live meter |
| **Cross-OS Backend REST API** | `backend/` | Linux, macOS, Windows, Docker, Cloud Run / Fly.io | FastAPI + Pydantic v2 + `google-genai` (`gemini-2.5-flash`) + zero-dependency Stage 1–4 intelligence core (`/api/health`, `/api/corridors`, `/api/analyze`, `/api/change-detect`, `/api/memory/detect`, `/api/risk/hotspots`, `/api/memory/synthesize`, `/api/observations/{id}/review`, `/api/observations/{id}/correction`) |

---

## EchoEarth Environmental Intelligence Engine (`echoearth-v2.0`)

Instead of sending raw inputs to a single uncalibrated prompt, EchoEarth executes a structured 5-stage pipeline across Android, Web, and FastAPI:

```text
INPUT EVIDENCE: Photo + Audio + Multilingual Text (EN/SI/TA) + GPS + Timestamp
   │
   ▼
Stage 1 — Deterministic Evidence Processing
   • Photo width/height, lighting (mean brightness 0–255), blur/dark flags
   • Audio attachment validation & normalized 16-band energy envelope bars
   • GPS validation & district fallback
   │
   ▼
Stage 2 — Multimodal Environmental Analysis (Gemini JSON Schema)
   • Structured findings separated by modality (image_findings, audio_findings, text_findings)
   • Standard 5-category non-accusatory taxonomy
   │
   ├──▶ Stage 3A — Sri Lanka Conservation Context Engine
   │      • 8 protected ecological corridors with core (5 km) & peripheral (10 km) buffer lookup
   │      • Contextual guidance without accusing protected-area violations
   │
   └──▶ Stage 3B — Spatial-Temporal Memory & Predictive Risk Indicators
          • 5.0 km Haversine / 14-day sliding window pattern clustering
          • Latest-7d vs prior-7d corridor cadence anomaly (`HIGH_REVIEW_PRIORITY`, `ELEVATED_WATCH`, `BASELINE`)
          • Priority scoring for human review queues (`CONTRADICTORY`, low quality/confidence)
   │
   ▼
Stage 4 — Multimodal Evidence Fusion & Calibration
   • Checks cross-modality consistency (`SUPPORTED`, `SINGLE_MODALITY`, `INSUFFICIENT_EVIDENCE`, `CONTRADICTORY`)
   • Separates AI confidence (0–100) from objective Evidence Quality Score (0–100, `HIGH`/`MODERATE`/`LOW`/`INSUFFICIENT`)
   • Caps confidence automatically when media contradicts claims or is dark/blurry
   │
   ▼
Stage 5 — Mandatory Human Review & Active Learning Gate
   • Append-only `/reviewCorrections` ledger tracks reviewer category corrections
   • `eligibleForActiveLearning` is strictly gated on `reviewStatus == HUMAN_VERIFIED`
```

Additional specialized module:
- **Before-and-After Photo Change Detection (`/api/change-detect` & client ExG engine):** Compares older baseline and newer follow-up photographs using Excess-Green (`ExG`) canopy index delta, luma shift, grid structural diff (%), and Gemini visual comparison—explicitly isolating lighting, weather, and camera-angle confounders.

---

## Web UI/UX Architecture (`web/`)

Designed with a deep midnight-green scientific interface (`#101B19` primary, `#172522` secondary, `#1D2C28` cards, `#253630` elevated surfaces, `#78A88A` forest accent, `#A6D6B5` soft mint, `#D9A65A` warm amber, `#F0F4EF` primary text, `#A0B1A7` secondary text, `#31433B` borders) and `Manrope` / `Inter` / `JetBrains Mono` typography:

- **7 Dedicated Pages:**
  1. `Overview` — KPI metrics, 7-day interactive SVG telemetry trend, category distribution donut, recent observations, and corridor highlights.
  2. `Environmental Map` — Interactive Leaflet + OpenStreetMap spatial view with site/district/reserve search, category/status/date filters, reserve boundary rings, marker clustering, activity density heatmap, and slide-over detail drawer.
  3. `Submit Observation` — Photo quality pre-checker, live Web Audio recorder + uploader, English/Sinhala/Tamil selector, click-to-pin GPS picker, staged pipeline progress loader, and Manual Fallback option.
  4. `Environmental Memory` — 5 km / 14-day spatial-temporal clusters, predictive corridor risk indicators, known-coordinate cluster probe, and on-demand EN/SI/TA community brief synthesis.
  5. `Intelligence Centre` — 6-node pipeline visualizer, Multimodal Evidence Fusion inspector, interactive Before/After Photo Change Detection Studio, Conservation Registry browser, and Acoustic Energy Envelope viewer.
  6. `Evidence Centre` — Transparent audit log separating `LIVE_GEMINI` calls from `CONTROLLED_SAMPLE` fixtures, showing latencies, raw JSON payloads, and validation gate results.
  7. `Review Queue` — Priority-sorted human verification workbench with before/after category audit trail and `HUMAN_VERIFIED` Active Learning eligibility indicator.
- **16+ Modular Components:** `AppSidebar` (with custom Globe+Leaf SVG brand mark), `TopNavigation`, `PageHeader`, `MetricCard`, `ObservationCard`, `StatusIndicator`, `DashboardCharts`, `EvidenceUploader`, `AudioRecorder`, `LocationPicker`, `EnvironmentalMap`, `PatternCard`, `IntelligenceModuleCard`, `EvidenceViewer`, `ReviewPanel`, `EmptyState`, and `LoadingState` (plus responsive mobile drawer and bottom quick-navigation bar).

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
1. **No AI Accusations:** Never declares illegal activity (e.g., illegal logging or poaching) from AI analysis alone.
2. **Species Humility:** Never asserts an exact wildlife species with certainty without corroborating visual/acoustic evidence.
3. **Mandatory Human Review:** `requires_human_review` is hard-enforced to `true` across Android, Backend, and Web. Once marked `HUMAN_VERIFIED`, Firestore live observations become immutable.
4. **Confidence vs. Evidence Quality:** Objective media quality (`evidenceQualityScore`) is tracked independently from model classification confidence (`confidencePercent`), and contradictions automatically calibrate confidence downward.
5. **Zero Fabricated Telemetry:** `LIVE_GEMINI` is strictly separated from `CONTROLLED_SAMPLE` baselines; offline states and API failures are surfaced authentically.
6. **EN / SI / TA Only:** Supports **English**, **Sinhala**, and **Tamil** strictly (no Tanglish).

---

## Project Structure

```text
.
├── app/src/main/java/com/example/
│   ├── MainActivity.kt                      # Edge-to-edge shell, App Check, Google CredentialManager
│   ├── core/                                # Auth, media/GPS helpers, conservation brief formatter
│   ├── data/
│   │   ├── ai/                              # GeminiEnvironmentalAnalyzer & GeminiMemorySynthesizer
│   │   ├── conservation/                    # SriLankaConservationRegistry (8 reserves)
│   │   ├── intelligence/                    # Stage 1–4 engine + ChangeDetectionService
│   │   ├── memory/                          # EnvironmentalMemoryEngine (5 km / 14-day clustering)
│   │   ├── model/                           # echoearth-v2.0 domain & breakdown models
│   │   └── repository/                      # Firestore repository + controlled baseline fixtures
│   └── ui/                                  # Jetpack Compose M3 adaptive screens & components
├── app/src/test/java/com/example/           # 20 JVM + Robolectric unit & Compose tests
├── backend/
│   ├── app/
│   │   ├── main.py                          # FastAPI REST endpoints (/api/analyze, /api/change-detect, /api/risk/*, ...)
│   │   ├── models.py                        # Pydantic v2 echoearth-v2.0 contracts
│   │   ├── conservation.py                  # Registry, Haversine, JSON sanitizer & pattern clustering
│   │   ├── intelligence.py                  # Pure-Python Stage 1–4 fusion, risk & Active Learning engine
│   │   └── gemini_service.py                # google-genai multimodal analysis, change detection & EN/SI/TA briefs
│   ├── tests/test_conservation_and_ai.py    # 9 backend unit tests
│   └── Dockerfile, requirements.txt, .env.example
├── web/
│   ├── public/                              # echoearth-icon.svg & manifest.webmanifest
│   ├── src/
│   │   ├── components/                      # 17 UI/UX components (AppSidebar, EnvironmentalMap, ReviewPanel, ...)
│   │   ├── pages/                           # Overview, Submit, Memory, Intelligence, Evidence, Review
│   │   ├── data/                            # corridors.ts, intelligence.ts (client ExG diff & heuristics)
│   │   ├── services/api.ts                  # Typed FastAPI client
│   │   └── types.ts & App.tsx
│   └── index.html, tailwind.config.js, package.json, .env.example
├── firebase-blueprint.json                  # Canonical Firestore entity & subcollection schema
├── firestore.rules                          # Zero-trust rules (observations, evidenceLogs, reviewCorrections)
└── firestore.test.js                        # Security rule validation tests
```

---

## Firestore Data Model & Security Rules

All live user-generated data lives in the named Cloud Firestore database under user-scoped paths:
- `/users/{userId}/observations/{observationId}` — Structured observations with `echoearth-v2.0` `evidenceQualityScore`, `multimodalConsistencyStatus`, `hotspotRiskLevel`, `nearestReserveName`, optional thumbnail (`<= 340 KB`), and `reviewStatus`.
- `/users/{userId}/evidenceLogs/{reportId}` — Immutable Gemini API audit log (`modelIdentifier`, timestamps, `latencyMs`, `processingStatus`, `rawJsonResponse`).
- `/users/{userId}/memoryPatterns/{patternId}` — Spatial-temporal recurring cluster records.
- `/users/{userId}/reviewCorrections/{correctionId}` — Append-only human review and category-correction ledger; `firestore.rules` enforces `eligibleForActiveLearning == (reviewStatus == 'HUMAN_VERIFIED')`.

---

## Sri Lanka Conservation Registry

`SriLankaConservationRegistry` resolves Haversine reserve proximity across 8 curated corridors:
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
```bash
gradle assembleDebug
gradle :app:testDebugUnitTest
```

### B. Cross-OS FastAPI Backend (`backend/`)
```bash
cd backend
cp .env.example .env   # Set GEMINI_API_KEY
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Run backend tests from repository root:
```bash
PYTHONPATH=backend python3 -m unittest discover -s backend/tests -v
```

### C. Web Intelligence Console & PWA (`web/`)
```bash
cd web
cp .env.example .env   # Set VITE_API_BASE_URL (default http://localhost:8000)
npm install
npm run dev
```
Production build verification:
```bash
npm --prefix web run build
```

---

## Automated Test Suite

| Test Suite | Scope | Status |
| --- | --- | --- |
| Android `EchoEarthCoreTests` (14 tests) | Gemini JSON schema validation, unknown-category & malformed-JSON handling, mandatory human review, 5 km / 14-day clustering, single-report guard, Conservation Registry, Stage 1 brightness/audio bars, Stage 4 contradiction & confidence calibration, corridor cadence anomaly, ExG photo diff | **14/14 Passed** |
| Android `ExampleRobolectricTest` (5 tests) | App context verification, `ObservationCard` origin badge & click, `ObservationDetailSheet` human review callback, verified lock state, `AuthScreen` Google Sign-In | **5/5 Passed** |
| Android `ExampleUnitTest` (1 test) | Baseline JVM assertion | **1/1 Passed** |
| Backend `test_conservation_and_ai.py` (9 tests) | Sanitization & human-review enforcement, malformed JSON handling, conservation buffer context, 5 km / 14-day clustering, Stage 1+4 contradiction gating, corridor anomaly & Active Learning gating, before/after image pair precheck | **9/9 Passed** |
| Web Frontend (`tsc && vite build`) | Strict TypeScript compilation & Vite production bundle (`web/`) | **Passed** |
