# EchoEarth — Technical & Sustainability Project Report (`echoearth-v2.0`)

**Project Name:** EchoEarth  
**Tagline:** *"Listen to the Environment. Understand Its Changes. Protect What Matters."*  
**Domain:** AI-Powered Environmental Intelligence & Community Conservation (Sri Lanka)  
**Target Platforms:** Native Android (Phones, Foldables, Tablets, ChromeOS), Web Intelligence Console & PWA (React + TypeScript + Tailwind + Leaflet), and Cross-OS Python FastAPI Backend  
**Report Version:** `echoearth-v2.0` (December 3, 2026)

---

## 1. Executive Summary

**EchoEarth** is an environmental intelligence platform enabling Sri Lankan communities, field researchers, and conservation stewards to record and interpret local environmental signals—photographs, ambient acoustic recordings, multilingual field notes (**English, Sinhala, and Tamil**), and GPS coordinates. Rather than acting as a single-shot prompt wrapper, EchoEarth executes a **5-Stage Environmental Intelligence Engine (`echoearth-v2.0`)** combining deterministic media diagnostics, structured Google Gemini extraction, Sri Lankan conservation geography, spatial-temporal memory (`<= 5.0 km`, `<= 14 days`), cross-modality fusion guardrails, and mandatory human verification.

---

## 2. System Architecture & Shared Contract (`echoearth-v2.0`)

All three runtime surfaces share an identical taxonomy, conservation corridor registry, and `echoearth-v2.0` payload contract:

```text
[Client Capture & Visualization]
  ├── Native Android App (app/)   ── Jetpack Compose M3 + Firebase AI Logic (gemini-3.8-flash)
  └── Web Intelligence Console    ── Midnight-Green (#101B19) React + TypeScript + Leaflet PWA (web/)
           │                                       │
           ▼                                       ▼
[Firebase AI Logic + App Check]       [FastAPI REST Backend (backend/)]
  ├── Stage 1 Media Pre-check           ├── Stage 1 Media & Byte Pre-check (intelligence.py)
  ├── Stage 2 Gemini JSON Schema        ├── Stage 2 google-genai (gemini-2.5-flash)
  └── Stage 4 Fusion & Guardrails       └── Stage 3–4 Risk, Change Detection & Fusion
           │                                       │
           └───────────────────┬───────────────────┘
                               ▼
[Zero-Trust Cloud Firestore (firebase-blueprint.json & firestore.rules)]
  ├── /users/{uid}/observations/{observationId}      (Immutable once HUMAN_VERIFIED)
  ├── /users/{uid}/evidenceLogs/{reportId}           (Immutable Gemini API audit trail)
  ├── /users/{uid}/memoryPatterns/{patternId}        (5 km / 14-day recurring clusters)
  └── /users/{uid}/reviewCorrections/{correctionId}  (Append-only Active Learning ledger)
```

---

## 3. Specialized Environmental Intelligence Modules

### 3.1 Stage 1 — Deterministic Evidence Processing
- **Android (`EvidenceProcessingService.kt`) & Web (`data/intelligence.ts`):** Measures photo dimensions, pixel-sampled brightness (`0–255`), darkness/blur thresholds, and normalized microphone/audio energy bars before calling Gemini.
- **Backend (`intelligence.py`):** Inspects uploaded PNG/JPEG headers and audio byte profiles in pure Python stdlib so diagnostics remain reliable in any deployment container.

### 3.2 Stage 2 & Stage 4 — Multimodal Evidence Fusion & Calibration
- Separates extracted evidence into visual (`imageFindings`), acoustic (`audioFindings`), and textual (`textFindings`) modalities.
- Evaluates cross-modality support (`SUPPORTED`, `SINGLE_MODALITY`, `INSUFFICIENT_EVIDENCE`, `CONTRADICTORY`).
- Separates **AI Classification Confidence (`0–100`)** from **Objective Evidence Quality (`0–100`, `HIGH` / `MODERATE` / `LOW` / `INSUFFICIENT`)**. When media quality is degraded or claims contradict attached media (for instance, reporting heavy machinery without attached audio and with a dark thumbnail), confidence is automatically capped downward (`<= 65%`) and conflicts are surfaced explicitly.

### 3.3 Before-and-After Photo Change Detection
- **Endpoints & Engines:** `POST /api/change-detect` (FastAPI + Gemini), `ChangeDetectionService.kt` (Android), and the interactive **Change Detection Studio** in `IntelligenceCentrePage.tsx` (Web).
- Computes deterministic **Excess-Green (`ExG`) canopy index delta**, luma brightness delta, and structural grid diff percentage alongside structured Gemini analysis that explicitly isolates **lighting, weather, and camera-angle confounders**.

### 3.4 Environmental Acoustic Intelligence
- Captures `.m4a` AAC (Android) and Web `MediaRecorder` audio streams with real-time energy bar visualizers.
- Renders 16-band normalized acoustic energy profiles and separates intermittent impulse signals from sustained mechanical hum while marking wind/insect masking limitations.

### 3.5 Conservation Context & Predictive Corridor Risk Indicators
- Maps GPS points across 8 Sri Lankan conservation zones (Sinharaja, Muthurajawela, Knuckles, Bundala, Horton Plains, Udawalawe, Wilpattu, Colombo Canal Basin) within 5 km core and 10 km peripheral buffers without making legal accusations.
- Compares latest-7-day vs. prior-7-day submission cadence per corridor (`HIGH_REVIEW_PRIORITY`, `ELEVATED_WATCH`, `BASELINE`) and computes an Active Learning priority score to order human review queues.

### 3.6 Append-Only Human Review Corrections & Active Learning Gate
- Reviewers confirm or correct the AI category, log notes or dismissal reasons, and transition records to `HUMAN_VERIFIED` or `NEEDS_MORE_EVIDENCE`.
- `firestore.rules` enforces that `eligibleForActiveLearning == true` is permitted **only** when `reviewStatus == 'HUMAN_VERIFIED'`.

---

## 4. Premium Web UI/UX Implementation (`web/`)

Redesigned around a calm, high-contrast scientific aesthetic inspired by Earth-observation telemetry platforms:
- **Colour Tokens:** `#101B19` background, `#172522` sidebar/secondary, `#1D2C28` cards, `#253630` elevated surfaces, `#78A88A` forest accent, `#A6D6B5` mint accent, `#D9A65A` warm amber warnings, `#F0F4EF` / `#A0B1A7` text, `#31433B` crisp 1px borders.
- **Typography:** `Manrope` display headings, `Inter` body text, and `JetBrains Mono` for coordinates, timestamps, IDs, and raw JSON inspection.
- **Modular Architecture:** Fixed `250px` desktop sidebar (`AppSidebar` + custom Globe/Leaf SVG emblem), responsive mobile slide-over drawer + bottom quick-nav bar, sticky `TopNavigation` (global multilingual search & pending review bell), and 7 full views (`Overview`, `Environmental Map`, `Submit Observation`, `Environmental Memory`, `Intelligence Centre`, `Evidence Centre`, `Review Queue`).

---

## 5. Verification & Automated Test Results

All verification checks across Android, Python FastAPI Backend, and React Web PWA executed cleanly after final code changes:

- **Android Compilation (`compile_applet`):** Passed
- **Android Unit & Robolectric Tests (`gradle :app:testDebugUnitTest`):** **20 / 20 Passed** (14 `EchoEarthCoreTests` + 5 `ExampleRobolectricTest` + 1 `ExampleUnitTest`)
- **Python Backend Syntax (`py_compile`) & Unit Tests (`unittest`):** **9 / 9 Passed** (`test_conservation_and_ai.py`)
- **Web Production Build (`npm --prefix web run build` / `tsc && vite build`):** Passed
- **Firestore Rules (`deploy_firebase`):** Updated rules deployed for `observations`, `evidenceLogs`, `memoryPatterns`, and `reviewCorrections`.

---

## 6. Limitations & Next Steps

1. **Raw Audio Cloud Persistence:** Audio waveforms and durations are persisted as telemetry while raw audio bytes remain in-session/ephemeral unless explicitly uploaded to user-provisioned Firebase Storage buckets.
2. **Offline Deep-Forest Sync:** Adding a background `WorkManager` / IndexedDB sync queue for zero-connectivity forest boundaries is planned next.
3. **Authoritative Reserve Polygons:** Current buffer distances use curated centroid coordinates; future releases can load official Forest Department / Wildlife Conservation GeoJSON boundaries.
