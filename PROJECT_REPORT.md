# EchoEarth — Technical & Sustainability Project Report (`echoearth-v2.0`)

**Project Name:** EchoEarth  
**Tagline:** *"Listen to the Environment. Understand Its Changes. Protect What Matters."*  
**Domain:** AI-Powered Environmental Intelligence & Community Conservation (Sri Lanka)  
**Target Platforms:** Native Android (Phones, Foldables, Tablets, ChromeOS), Web Intelligence Console & PWA (React + TypeScript + Tailwind + Leaflet), and Cross-OS Python FastAPI Backend  
**Report Version:** `echoearth-v2.0` (December 7, 2026)

---

## 1. Executive Summary

**EchoEarth** is an environmental intelligence platform enabling Sri Lankan communities, field researchers, and conservation stewards to record and interpret local environmental signals—photographs, ambient acoustic recordings, multilingual field notes (**English, Sinhala, and Tamil**), and GPS coordinates. Rather than acting as a single-shot prompt wrapper, EchoEarth executes a **5-Stage Environmental Intelligence Engine (`echoearth-v2.0`)** combining deterministic media diagnostics, structured Google Gemini extraction, Sri Lankan conservation geography, spatial-temporal memory (`<= 5.0 km`, `<= 14 days`), cross-modality fusion guardrails, and mandatory human verification.

---

## 2. System Architecture & Shared Contract (`echoearth-v2.0`)

All three runtime surfaces share an identical taxonomy, conservation corridor registry, and `echoearth-v2.0` payload contract:

```text
[Client Capture & Visualization]
  ├── Native Android App (app/)   ── Jetpack Compose M3 + Firebase AI Logic (gemini-2.5-flash)
  └── Web Intelligence Console    ── Obsidian-Navy (#060D16) React + TypeScript + Leaflet PWA (web/)
           │                                       │
           ▼                                       ▼
[Firebase AI Logic + App Check]       [FastAPI REST Backend (backend/)]
  ├── Stage 1 Media Pre-check           ├── Stage 1 Media & Byte Pre-check (intelligence.py)
  ├── Stage 2 Gemini JSON Schema        ├── Stage 2 google-genai (gemini-2.5-flash)
  └── Stage 4 Fusion & Guardrails       └── Stage 3–4 Risk, Change Detection & Fusion
           │                                       │
           └───────────────────┬───────────────────┘
                               ▼
[Zero-Trust Cloud Firestore (firebase-blueprint.json & firestore.rules — Emulator-Verified)]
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

Redesigned around a high-contrast Earth-observation telemetry interface:
- **Colour Tokens:** `#060D16` / `#0B1522` deep obsidian-navy backdrop, `#101E2E` cards, `#1E344B` crisp borders, `#34D399` emerald & `#22D3EE` cyan intelligence accents, warm amber alerts (`#FBBF24`), and `#F1F5F9` / `#94A3B8` typography.
- **Typography:** `Manrope` display headings, `Inter` body text, and `JetBrains Mono` for coordinates, timestamps, IDs, and raw JSON inspection.
- **Modular Architecture:** Fixed `250px` desktop sidebar (`AppSidebar`), responsive mobile slide-over drawer + bottom quick-nav bar, sticky `TopNavigation` (global multilingual EN/SI/TA search & pending review bell), and **13 full routes**: `Overview`, `Environmental Map`, `Submit Observation`, `Change Detection`, `Acoustic Intelligence`, `Environmental Memory`, `Intelligence Centre`, `Conservation Knowledge`, `Insights & Activity`, `Compare & Reports`, `AI Evidence Centre`, `Human Review Centre`, and `Profile & Settings`.

---

## 5. Development Stage Progress & Standout Enhancements

| Stage | Scope | Status |
| --- | --- | --- |
| **Master Instructions** | Architecture, Responsible AI invariants, zero client secrets, sample vs real isolation | **Implemented** |
| **Stage 1** | Core UI, design system, responsive shell, navigation & route states | **Implemented & Built** |
| **Stage 2** | Multimodal observation upload (photo, audio, EN/SI/TA notes, GPS/manual location) | **Implemented & Unit-Tested** |
| **Stage 3** | Server-side Google Gemini integration (`/api/analyze`, `/api/change-detect`, `/api/synthesize-brief`) | **Implemented (Live API pending user `GEMINI_API_KEY`)** |
| **Stage 4** | Firebase Auth + Cloud Firestore + Firebase Storage + `firestore.rules` | **Emulator-Verified (`23/23`); live rules deploy pending** |
| **Stage 5** | Interactive Leaflet + OpenStreetMap map with clustering & spatial/status filters | **Implemented & Tested** |
| **Stage 6** | Environmental Memory Engine (dynamic spatial/temporal/Unicode keyword clustering) | **Implemented & Tested** |
| **Stage 7** | AI Evidence Centre (provenance separation, model ID, latency, redacted JSON, Verified badge gating) | **Implemented & Tested** |
| **Stage 8** | Human Review Centre (role gating, Verify / Reject / Request Info, immutable audit log) | **Implemented & Tested** |
| **Stage 9** | Environmental Insights & Activity Notifications (6 live charts + notification feed) | **Implemented & Tested** |
| **Stage 10** | Profile, Settings, EN/SI/TA preferences, GPS tester & final QA audit | **Implemented & Tested** |
| **Stage 11** | Automated QA suite, `TEST_REPORT.md`, `README.md` & deployment artifacts | **Local QA Passing; Live Gemini & Screenshots Pending** |

### Standout Enhancements Implemented
1. **Environmental Hotspot Intelligence (`MemoryPage.tsx` + `hotspotAndTimeline.ts`):** Dynamically clusters *any* Sri Lankan geographic area showing elevated submission frequency with exact observation counts, real vs. sample split, date window, weekly rate, and a strict non-accusatory review-priority disclaimer.
2. **Environmental Timeline (`InsightsPage.tsx` + `hotspotAndTimeline.ts`):** Interactive area filter and **Weekly / Monthly** granularity switcher tracking category shifts, real vs. sample volumes, and verification progress over time.
3. **Multilingual Environmental Reporting (`gemini_service.py` + `memoryEngine.ts` + `SubmitObservationPage.tsx`):** Language-aware Sinhala (`සිංහල`), Tamil (`தமிழ்`), and English (`EN`) Gemini prompts preserving local terminology plus Unicode letter tokenization (`[\p{L}\p{M}]`) across Memory clustering and comparison.
4. **Evidence Comparison (`ComparisonAndReportsPage.tsx`):** Side-by-side comparison of any two observation reports across descriptions, shared/unique Unicode keywords, dates, GPS separation (km), categories, and review statuses.
5. **Environmental Report Generator (`ComparisonAndReportsPage.tsx`):** Downloads clean **Markdown (`.md`)**, **JSON (`.json`)**, and **CSV (`.csv`)** summaries filtered by date range, selected records, and Controlled Sample inclusion with embedded Responsible AI disclosures.

---

## 6. Remaining Limitations

1. **Runtime Environment Dependencies:** Full live end-to-end execution of Gemini multimodal calls requires supplying `GEMINI_API_KEY` inside `backend/.env` (or Docker Compose), and Firebase Web Auth/Storage requires populating `web/.env` with your Firebase Web App config.
2. **Authoritative Reserve Polygons:** Current buffer distances use curated centroid coordinates; future releases can load official Forest Department / Wildlife Conservation GeoJSON boundaries.

