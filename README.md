# EchoEarth (`echoearth-v2.0`)

> **"Listen to the Environment. Understand Its Changes. Protect What Matters."**

**EchoEarth** is a cross-platform, AI-powered Environmental Intelligence Platform for Sri Lanka. Community members, conservationists, and field reviewers can submit environmental observations using **photographs**, **audio recordings**, **multilingual notes (English, Sinhala, Tamil)**, and **GPS or manual map coordinates**. Google Gemini produces structured, non-accusatory analyses that are logged transparently in the **AI Evidence Centre**, clustered by the **Environmental Memory Engine**, visualized on an interactive **Leaflet + OpenStreetMap map** and **Environmental Insights** dashboard, and gated behind mandatory **Human Review**.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [13 Web Console Pages & Standout Features](#13-web-console-pages--standout-features)
- [AI Categories & Responsible AI Guardrails](#ai-categories--responsible-ai-guardrails)
- [Installation & Running Locally](#installation--running-locally)
- [Environment Variable Templates (Zero Secrets)](#environment-variable-templates-zero-secrets)
- [Firebase Setup Guide](#firebase-setup-guide)
- [Google Gemini API Setup Guide](#google-gemini-api-setup-guide)
- [Deployment Instructions](#deployment-instructions)
- [Feature Visuals & Verification Notes](#feature-visuals--verification-notes)
- [QA Test Suite & Remaining Limitations](#qa-test-suite--remaining-limitations)
- [3-Minute Hackathon Demonstration Plan](#3-minute-hackathon-demonstration-plan)

---

## Architecture Overview

EchoEarth spans three coordinated layers sharing the `echoearth-v2.0` contract:

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ 1. PRESENTATION TIER                                                      │
│  • Web PWA (web/): React + TypeScript + Vite + Tailwind + Leaflet/OSM     │
│  • Android App (app/): Kotlin + Jetpack Compose M3 + Camera/Audio/GPS     │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
┌───────────────────────────────────────┐ ┌─────────────────────────────────┐
│ 2. INTELLIGENCE & API TIER (backend/) │ │ 3. CLOUD SYNC & RULES TIER      │
│  • Python FastAPI REST Service        │ │  • Firebase Auth (Google)       │
│  • Server-side Google Gemini SDK      │ │  • Cloud Firestore (User-scoped │
│    (GEMINI_API_KEY never in browser)  │ │    users/{uid}/observations,    │
│  • Stage 1: Photo/Audio/GPS checks    │ │    evidenceLogs, memoryPatterns,│
│  • Stage 2: Structured JSON Schema    │ │    reviewCorrections)           │
│  • Stage 3: 8 SL Reserves + Memory    │ │  • Firebase Storage (media)     │
│  • Stage 4: Fusion & Conflict Gating  │ │  • Deployed firestore.rules     │
│  • SQL Engine: MSSQL 2022 or SQLite3  │ │                                 │
└───────────────────────────────────────┘ └─────────────────────────────────┘
```

### Mandatory Responsible AI Invariants
1. **Suggestions, Not Confirmed Facts:** `requires_human_review` is hard-enforced to `true`. AI outputs never replace human verification.
2. **No Accusatory Claims:** Never accuses illegal logging, poaching, or intentional wrongdoing from AI evidence alone.
3. **Separate AI vs. Human Decisions:** `confidencePercent` & AI `category` remain isolated from `reviewStatus` (`PENDING_HUMAN_REVIEW`, `IN_REVIEW`, `NEEDS_MORE_EVIDENCE`, `HUMAN_VERIFIED`, `DISMISSED`).
4. **Honest Audio & Visual Limits:** Unsupported audio formats (e.g., browser `audio/webm`) honestly defer to manual reviewer playback and waveform telemetry instead of fabricating AI audio claims.
5. **Sample vs. Real Data Isolation:** Controlled baseline fixtures (`OBS-SL-*`) are strictly isolated and explicitly labelled across the Map, Environmental Memory, Evidence Centre, Review Centre, and Environmental Insights charts.

---

## 13 Web Console Pages & Standout Features

1. **Overview Dashboard** (`#/overview`) — KPI cards, 7-day telemetry chart, category donut, interactive Sri Lanka map preview, recent submissions, and quick submit launchpad.
2. **Environmental Map** (`#/map`) — Interactive Leaflet + OpenStreetMap map with category icons, zoom-adaptive clustering, reserve buffer rings, date/status/category/origin filters, search by ID or location, and popup links to observation details & review queue.
3. **Submit Observation** (`#/submit`) — 3-step workflow with drag-and-drop photo quality pre-check, live Web Audio recorder + uploader, language-aware English/Sinhala/Tamil analysis, GPS capture + click-to-pin map, upload progress bar, server-side Gemini analysis, and Manual Fallback option.
4. **Change Detection** (`#/change`) — Compares baseline and follow-up site photographs using Excess-Green (`ExG`) canopy index, luma shift, structural grid diff, and live Gemini comparison (when FastAPI backend is online), explicitly isolating lighting/weather/camera confounders.
5. **Acoustic Intelligence** (`#/acoustics`) — Interactive multi-band spectrogram intensity matrix and extracted sound-event timestamp segments.
6. **Environmental Memory** (`#/memory`) — Spatial-temporal pattern engine dynamically clustering nearby observations (with **Unicode EN/SI/TA** keyword overlap), **Environmental Hotspot Intelligence** identifying any unusually frequent area across Sri Lanka with observation counts and time periods (non-accusatory triage), corridor indicators, and EN/SI/TA community brief synthesis.
7. **Intelligence Centre** (`#/intelligence`) — Interactive 6-node architecture explorer inspecting Multimodal Fusion conflicts and module diagnostics.
8. **Conservation Knowledge** (`#/conservation`) — Curated 8-reserve Sri Lanka Conservation Registry with real-time Haversine reserve proximity lookup.
9. **Insights & Activity** (`#/insights`) — Real-time data visualizations plus an interactive **Environmental Timeline (Weekly & Monthly Area Evolution)**, paired with a live **Activity & Notifications Feed**, date/category/real-vs-sample filters, and explicit sample-data disclaimers.
10. **Compare & Reports** (`#/reports`) — Side-by-side **Evidence Comparison** between any two observation reports (descriptions, dates, GPS separation, shared/unique Unicode terms, categories, review status) and an **Environmental Report Generator** exporting `.md`, `.json`, and `.csv` summaries.
11. **AI Evidence Centre** (`#/evidence`) — Audit ledger separating `LIVE_GEMINI` calls from `CONTROLLED_SAMPLE` fixtures, showing model identifier, request/response timestamps, latency, redacted raw JSON, validation status, and `Verified Real Gemini` gating.
12. **Human Review Centre** (`#/review`) — Role-gated governance workbench (`Pending`, `Verified`, `Rejected`, `All`) with evidence preview, AI preview, Verify / Reject (reason required) / Request Info (note required) / Comment actions, and immutable audit history.
13. **Profile & Settings** (`#/settings`) — Google account / local reviewer profile, EN/SI/TA language preferences (with honest translation coverage disclosure), activity notification toggles, browser GPS permission tester + default pin config, privacy controls, and FastAPI backend connection tester.

---

## AI Categories & Responsible AI Guardrails

| Wire Key | Display Label |
| --- | --- |
| `possible_construction_machinery` | Possible Construction / Machinery |
| `possible_vegetation_disturbance` | Possible Vegetation Disturbance |
| `wildlife_bird_observation` | Wildlife & Bird Observation |
| `unusual_environmental_noise` | Unusual Environmental Noise |
| `other_environmental_observation` | Other Environmental Observation |

---

## Installation & Running Locally

### Prerequisites
- **Node.js 20+** and **npm** (for Web UI & Firebase emulator tests)
- **Python 3.11+** (or **Docker Desktop** for containerized FastAPI + SQL Server 2022)
- *(Optional)* Android Studio / JDK 17 + Android SDK (for native mobile build)

### Option A: Docker Compose (FastAPI + Web Bundle + Optional SQL Server 2022)
From the repository root (where `docker-compose.yml` is located):
```bash
# With built-in SQLite + server-side Gemini:
GEMINI_API_KEY="YOUR_GEMINI_API_KEY" docker compose up --build

# Connected to your local sqlserver2022 container on port 1433:
MSSQL_PASSWORD="YOUR_SQL_SA_PASSWORD" GEMINI_API_KEY="YOUR_GEMINI_API_KEY" docker compose up --build
```
Open **`http://127.0.0.1:8000`** in Chrome Desktop (`ECHOEARTH_PORT=8080` overrides port 8000 if occupied).

### Option B: Separate Hot-Reload Web Dev Server + Local FastAPI Backend
1. Install web dependencies & build:
   ```bash
   npm --prefix web ci
   npm --prefix web run build
   ```
2. Start Python FastAPI backend on port `8000`:
   ```bash
   python3 -m venv backend/.venv
   source backend/.venv/bin/activate
   pip install -r backend/requirements.txt
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY" uvicorn app.main:app --app-dir backend --reload --port 8000
   ```
3. Start Vite dev server on port `5173`:
   ```bash
   npm --prefix web run dev
   ```

### Option C: Native Android App (`app/`)
```bash
gradle assembleDebug
gradle :app:testDebugUnitTest
```

---

## Environment Variable Templates (Zero Secrets)

> **Security Rule:** Never commit real `.env` files or place `GEMINI_API_KEY` inside `web/` (`VITE_*`) variables. Gemini requests execute strictly server-side in `backend/` (or via Firebase AI Logic App Check on Android).

### `backend/.env.example`
```env
GEMINI_API_KEY=
# Leave DB_ENGINE blank to auto-use SQL Server 2022 when MSSQL_PASSWORD is set, or SQLite otherwise
DB_ENGINE=
MSSQL_SERVER=127.0.0.1
MSSQL_PORT=1433
MSSQL_DATABASE=EchoEarth
MSSQL_USER=sa
MSSQL_PASSWORD=
MSSQL_TRUST_SERVER_CERTIFICATE=yes
ECHOEARTH_DB_PATH=echoearth.db
FIREBASE_PROJECT_ID=
FIRESTORE_DATABASE_ID=ai-studio-android-echoeart-060b93a5-8768-4567-b163-b52de5c2e230
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000,http://localhost:3000
```

### `web/.env.example`
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=gen-lang-client-0917671935
VITE_FIREBASE_STORAGE_BUCKET=gen-lang-client-0917671935.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=373747179340
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_FIRESTORE_DATABASE_ID=ai-studio-android-echoeart-060b93a5-8768-4567-b163-b52de5c2e230
# Optional for local Firestore Emulator testing (e.g. 127.0.0.1:8085):
VITE_FIREBASE_EMULATOR_HOST=
```

---

## Firebase Setup Guide

1. **Firestore Rules (`firestore.rules`):** Already provisioned and deployed to Firebase project `gen-lang-client-0917671935` (`ai-studio-android-echoeart-060b93a5-8768-4567-b163-b52de5c2e230`). Zero-trust rules scope all data under `/users/{userId}/...`, prevent tampering on `evidenceLogs`, `auditHistory`, and `reviewCorrections`, and enforce a terminal lock once an observation reaches `HUMAN_VERIFIED`.
2. **Firebase Console Actions Required for Live Web Users:**
   - Open Firebase Console -> **Project Settings** -> Register/Copy **Web App** config into `web/.env` (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_APP_ID`).
   - Open **Authentication -> Sign-in method** and enable **Google**.
   - Open **Storage** and ensure `storage.rules` is active for `/users/{userId}/evidence/...`.
3. **Local Security Rule Testing (No Cloud Project Required):**
   ```bash
   firebase emulators:exec --only firestore --project demo-no-project \
     "FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 NODE_PATH=\$(npm root -g):./web/node_modules node --test firestore.test.js web/tests/stage4_firebase_roundtrip.test.mjs"
   ```

---

## Google Gemini API Setup Guide

1. Generate an API key in **Google AI Studio**.
2. Set `GEMINI_API_KEY` in **`backend/.env`** (or export it before starting `docker compose up --build`).
3. Verify server configuration in EchoEarth **Profile & Settings** (`#/settings`) or `GET /api/health` (`"geminiConfigured": true`).
4. Every live request executed via `/api/analyze` records exact model ID (`gemini-2.5-flash`), request/response UTC timestamps, millisecond latency, schema validation result, and redacted JSON output into **AI Evidence Centre** (`#/evidence`) and Firestore `evidenceLogs`.

---

## Deployment & Install Instructions

1. **Containerized Production Server (Google Cloud Run / Docker / VPS):**
   - The root `Dockerfile` builds `web/dist/` and bundles it with the Python FastAPI backend, binding `${PORT:-8000}` automatically for Google Cloud Run.
   - Deploy from the repo root:
     ```bash
     gcloud run deploy echoearth --source . --region asia-southeast1 --allow-unauthenticated --set-env-vars GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
     ```
2. **Firebase Hosting + Rules (`firebase deploy`):**
   - Build `web/` (`npm --prefix web run build`) and deploy Hosting + Firestore + Storage rules:
     ```bash
     firebase deploy --project gen-lang-client-0917671935
     ```
3. **Installable Web PWA (Desktop & Mobile Chrome/Edge):**
   - Open your hosted HTTPS or `http://127.0.0.1:8000` URL and click **Install App** in the top bar (registered via `manifest.webmanifest` and `sw.js`).
4. **Installable Native Android APK / Play Store AAB:**
   - Use **AI Studio → Export / Generate APK or AAB**, or run `gradle assembleDebug` (outputs `.build-outputs/app-debug.apk` / `app/build/outputs/apk/debug/app-debug.apk`) or `gradle bundleRelease` with your upload keystore.

---

## Feature Visuals & Verification Notes

Because this build container runs headless without a Chromium/Playwright browser binary installed, synthetic or fabricated screenshots are **not** included. To capture live desktop (`1440×900`) and mobile (`375×812`) screenshots locally:
1. Run `npm --prefix web run preview -- --port 4173` (or `docker compose up`).
2. Open Chrome DevTools across:
   - `#/overview` (KPIs + 7-day trend + Sri Lanka map preview)
   - `#/map` (Leaflet/OSM markers, clusters, and reserve buffers)
   - `#/submit` (Photo/audio capture, EN/SI/TA input, and live Gemini analysis)
   - `#/memory` (Dynamic spatial-temporal clusters & trilingual synthesis)
   - `#/insights` (6 data-driven analytics charts & live Activity Feed)
   - `#/evidence` (Verified Real Gemini inspection modal & redacted raw JSON)
   - `#/review` (Human Review Centre with Pending/Verified/Rejected queues & audit trail)
   - `#/settings` (Profile, EN/SI/TA preferences, notifications, GPS permission tester)

---

## QA Test Suite & Remaining Limitations

Full per-test results across all 14 verification domains are documented in [`TEST_REPORT.md`](./TEST_REPORT.md).

**Latest Verified Runs:**
- `npm --prefix web run build` (`tsc && vite build`) + `vite preview`: **Passed (HTTP 200)**
- Firestore Emulator + Web Stage 4–10 & Standout QA (`23` tests): **23/23 Passed**
- Backend Python Suite (`22` tests): **21 Passed, 1 Skipped** (`test_live_gemini_integration` skipped cleanly when `GEMINI_API_KEY` is unset)
- Android Gradle (`compile_applet`): **Build Succeeded**

---

## 3-Minute Hackathon Demonstration Plan

- **0:00 – 0:30 | Problem & Sri Lanka Context (`#/overview` & `#/map`):** Introduce EchoEarth—bridging community field reporting near sensitive ecosystems (Sinharaja, Muthurajawela, Knuckles, Bundala) across English, Sinhala, and Tamil while preventing AI overclaim. Point out the explicit separation of Controlled Sample baselines vs. Real Saved Submissions on the Leaflet/OpenStreetMap explorer.
- **0:30 – 1:20 | Multimodal Capture & Honest Gemini Analysis (`#/submit`):** Upload a field photo + audio clip (or select a Sinhala/Tamil/English preset), pin coordinates near Sinharaja, and submit to `/api/analyze`. Show real-time upload progress, Stage 1 photo quality score, structured Gemini output, mandatory `PENDING_HUMAN_REVIEW` status, and automatic persistence to Firestore + SQL.
- **1:20 – 2:00 | Environmental Memory & Trilingual Synthesis (`#/memory` & `#/insights`):** Open **Environmental Memory** to show dynamic Haversine + time-window clustering linking the new report with nearby observations, and trigger a trilingual **EN / SI / TA** community brief. Switch to **Insights & Activity** to show charts and notifications updating live when the new record arrives.
- **2:00 – 2:35 | Proof of Real AI & Human Governance (`#/evidence` & `#/review`):** Open **AI Evidence Centre** to prove a real Gemini call ran (model ID, latency ms, timestamps, schema validation, redacted JSON). Move to **Human Review Centre**, unlock reviewer session, inspect AI Suggestion vs. Human Decision side-by-side, and mark `HUMAN_VERIFIED`—locking the record immutably.
- **2:35 – 3:00 | Multilingual Preferences, Privacy & Cross-Platform Reach (`#/settings` & Android):** Show **Profile & Settings** (Sinhala/Tamil defaults, GPS fallback, notification controls, zero-trust per-user rules) and conclude with EchoEarth running cross-platform across Web PWA, Docker/FastAPI + SQL Server 2022, and Native Android Jetpack Compose.
