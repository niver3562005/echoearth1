# EchoEarth — 3-Minute Demo Script (`DEMO_SCRIPT.md`)

**Target Track:** Track 2 — Sustainability *(with secondary Track 3 tie-in: Sinhala & Tamil environmental reporting)*  
**Golden Path:** Keep the recording focused on **one cohesive end-to-end journey** rather than touring all 13 pages in detail.

---

## Pre-Recording Checklist (Do This Before Pressing Record)

1. Set a real `GEMINI_API_KEY` in `backend/.env` (never in `web/`).
2. Start EchoEarth locally via either Docker or Python:
   - Docker: `GEMINI_API_KEY="YOUR_KEY" docker compose up --build` → `http://127.0.0.1:8000`
   - Local Python/Node: `GEMINI_API_KEY="YOUR_KEY" python3 start_web.py` → `http://127.0.0.1:8000`
3. Verify `System & AI Status` in the bottom-left sidebar reads **`FastAPI + Gemini Live`** (green dot).
4. Keep a Sri Lanka field photo + short `.wav`/`.mp3` audio clip ready on desktop for **Step 2**.
5. Do **not** append `?devStates=1` so the developer UI-state switcher stays hidden during recording.

---

## Timed 3-Minute Run-of-Show

### `0:00 – 0:25` · Problem & Overview (`#/overview`)
- **Action:** Show **Overview Dashboard** (KPI cards, 7-day trend, Sri Lanka map preview).
- **Narration:**
  > "Around sensitive Sri Lankan ecosystems like Sinharaja, Muthurajawela, and Knuckles, community observations arrive as scattered photos, voice notes, and text in Sinhala, Tamil, and English. EchoEarth turns messy field signals into structured conservation evidence—without letting AI replace human judgment."

### `0:25 – 1:15` · Multimodal Submission & Live Gemini (`#/submit`)
- **Action:**
  1. Attach a site photo (show instant Stage 1 brightness/resolution quality check) and optional `.wav` audio.
  2. Enter a Sinhala (`සිංහල`), Tamil (`தமிழ்`), or English description (or click a preset) and pin **Sinharaja Kudawa Trail**.
  3. Click **Analyse with Google Gemini & Save**.
- **Narration:**
  > "Your key stays strictly on the FastAPI backend. Gemini (`gemini-2.5-flash`) extracts structured findings per modality, checks Sri Lankan reserve proximity, and runs our Stage 4 conflict guardrail—capping confidence if claims contradict the attached media. Every submission starts as `PENDING_HUMAN_REVIEW`."

### `1:15 – 1:50` · Spatial Map, Memory & Hotspots (`#/map` → `#/memory`)
- **Action:** Click **Open on Map** to show the newly pinned marker with reserve buffer rings, then switch to **Environmental Memory** (`#/memory`).
- **Narration:**
  > "New observations appear immediately on our OpenStreetMap explorer alongside clearly badged controlled baselines. In **Environmental Memory**, EchoEarth links nearby submissions by GPS distance, time window, and Unicode Sinhala/Tamil/English keywords—highlighting high-frequency hotspots strictly for review triage, never accusing illegal activity."

### `1:50 – 2:25` · Human Review Gate & AI Evidence Proof (`#/review` → `#/evidence`)
- **Action:**
  1. Open **Human Review Centre** (`#/review`), inspect AI Suggestion vs Original Media side-by-side, and click **Verify Observation** (moving it to `HUMAN_VERIFIED`).
  2. Open **AI Evidence Centre** (`#/evidence`) and click the new **`Verified Real Gemini`** log row to show the model identifier (`gemini-2.5-flash`), UTC timestamps, latency (ms), schema validation badge, and redacted JSON.
- **Narration:**
  > "Human verification gates every record before it can be trusted or used for active learning. And in the **AI Evidence Centre**, judges can inspect the exact model ID, millisecond latency, and validated JSON proving a live Gemini call ran—with zero fabricated logs."

### `2:25 – 3:00` · Insights, Comparison & Multi-Platform Wrap (`#/insights` → `#/reports`)
- **Action:** Briefly flash **Insights & Activity** (`#/insights` weekly/monthly timeline) and **Compare & Reports** (`#/reports`), plus mention the Android Jetpack Compose (`Firebase.ai`) companion app.
- **Narration:**
  > "Stewards can track weekly/monthly trends, compare two reports side-by-side, export Markdown/JSON/CSV summaries, or capture directly from our Android Jetpack Compose app. EchoEarth: listen to the environment, verify what matters."

---

## Judge Q&A Prep (Quick Answers)

- **Why keep Gemini on the server for Web and Firebase AI Logic on Android?**
  - Web browsers cannot hide API keys; FastAPI holds `GEMINI_API_KEY` server-side (`backend/app/gemini_service.py`). Native Android uses Firebase AI Logic (`Firebase.ai`) protected by **Firebase App Check** (`DebugAppCheckProviderFactory` / `RecaptchaAppCheckProviderFactory`) so no raw Gemini key is shipped in the APK.
- **How do you prevent AI hallucinations or false accusations?**
  - Stage 2 enforces strict JSON schemas + non-accusatory system prompts; Stage 4 caps confidence on low-quality or contradictory media; `requires_human_review` is locked `true`; `HUMAN_VERIFIED` records become immutable in Firestore/SQL.
- **What happens if unsupported browser audio (`audio/webm`) is recorded?**
  - Instead of guessing audio content, EchoEarth logs an honest limitation (`unsupported_audio_inline_format`) and keeps manual playback + waveform telemetry available for the human reviewer.
