from __future__ import annotations

import os
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .conservation import PROTECTED_ZONES, detect_recurring_patterns, retrieve_conservation_context
from .database import (
    get_sql_summary,
    init_db,
    list_audit_history,
    list_change_detections,
    list_evidence_logs,
    list_observations,
    list_review_corrections,
    record_review_transition,
    save_change_detection,
    save_evidence_log,
    save_observation,
    save_review_correction,
)
from .gemini_service import (
    AnalysisRuntimeError,
    analyze_observation_with_gemini,
    analyze_photo_change_with_gemini,
    redact_secrets,
    synthesize_trilingual_brief,
)
from .intelligence import (
    analyze_corridor_risk,
    build_review_correction_payload,
)
from .models import (
    AnalyzeObservationResult,
    ChangeDetectionResult,
    ECHOEARTH_SCHEMA_VERSION,
    GeoCoordinate,
    HotspotRiskIndicator,
    ManualObservationCreateRequest,
    MemoryPatternRecord,
    ObservationSummaryInput,
    ReviewCorrectionRequest,
    ReviewCorrectionResponse,
    ReviewUpdateRequest,
    TrilingualBriefRequest,
    TrilingualBriefResponse,
)

_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
_WEB_DIST_DIR = _PROJECT_ROOT / "web" / "dist"


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="EchoEarth Environmental Intelligence API",
    version="2.0.0",
    description="Cross-platform FastAPI + SQL service for EchoEarth Web, Desktop, and GIS integrations.",
    lifespan=lifespan,
)

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000,http://localhost:3000",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> dict:
    sql_info = get_sql_summary()
    return {
        "status": "ok",
        "service": "echoearth-api",
        "schema_version": ECHOEARTH_SCHEMA_VERSION,
        "gemini_key_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "firebase_configured": False,
        "firestore_database_id": os.getenv(
            "FIRESTORE_DATABASE_ID",
            "ai-studio-android-echoeart-060b93a5-8768-4567-b163-b52de5c2e230",
        ),
        **sql_info,
    }


@app.get("/api/sql/summary")
def sql_summary() -> dict:
    return get_sql_summary()


@app.get("/api/observations")
def get_sql_observations() -> list:
    return list_observations()


@app.post("/api/observations/manual")
def create_manual_observation(req: ManualObservationCreateRequest) -> dict:
    obs_id = f"OBS-MAN-{uuid.uuid4().hex[:6].upper()}"
    lang = req.language_code.strip().upper()
    if lang not in {"EN", "SI", "TA"}:
        lang = "EN"
    ctx = retrieve_conservation_context(req.latitude, req.longitude)
    now_ms = int(time.time() * 1000)

    record = {
        "id": obs_id,
        "title": req.description.strip()[:64] or "Manual fallback field report",
        "description": req.description.strip(),
        "languageCode": lang,
        "category": (
            req.selected_category.value
            if req.selected_category
            else "other_environmental_observation"
        ),
        "confidencePercent": 0,
        "evidenceSummary": "Saved directly to SQL development database via Manual Fallback (no AI inference; Firebase not connected).",
        "potentialConcern": "Unclassified — awaiting human reviewer inspection.",
        "limitations": "No AI classification applied; saved via manual SQL development fallback.",
        "suggestedNextStep": "Inspect original photo, audio, and GPS coordinates directly.",
        "latitude": req.latitude,
        "longitude": req.longitude,
        "siteName": req.site_name,
        "district": req.district,
        "observedAtLabel": "Saved in SQL (Manual Fallback)",
        "createdEpochMs": now_ms,
        "reviewStatus": "PENDING_HUMAN_REVIEW",
        "dataOrigin": "MANUAL_FALLBACK",
        "hasPhoto": req.has_photo,
        "hasAudio": req.has_audio,
        "audioDurationSec": req.audio_duration_sec,
        "intelligence": {
            "schemaVersion": ECHOEARTH_SCHEMA_VERSION,
            "evidenceQualityScore": 25,
            "evidenceQualityRating": "INSUFFICIENT",
            "multimodalConsistencyStatus": "SINGLE_MODALITY",
            "multimodalConflicts": [],
            "imageFindings": [],
            "audioFindings": [],
            "textFindings": [req.description.strip()],
            "acousticEnergyBars": [],
            "hotspotRiskLevel": "BASELINE",
            "nearestReserveName": ctx["nearest_reserve_name"],
            "nearestReserveDistanceKm": ctx["distance_km"],
            "pipelineStagesExecuted": ["Manual Fallback (Persisted to SQL)"],
        },
        "storedInSql": True,
    }
    save_observation(record)
    return record


@app.get("/api/evidence-logs")
def get_sql_evidence_logs() -> list:
    return list_evidence_logs()


@app.get("/api/audit-history")
def get_sql_audit_history() -> list:
    return list_audit_history()


@app.get("/api/review-corrections")
def get_sql_review_corrections() -> list:
    return list_review_corrections()


@app.get("/api/change-detections")
def get_sql_change_detections() -> list:
    return list_change_detections()


@app.get("/api/corridors")
def list_protected_corridors() -> list:
    return [
        {
            "name": z.name,
            "designation": z.designation,
            "latitude": z.latitude,
            "longitude": z.longitude,
            "site_name": z.site_name,
            "district": z.district,
            "core_buffer_km": z.core_buffer_km,
            "peripheral_buffer_km": z.peripheral_buffer_km,
            "habitat_summary": z.habitat_summary,
            "ecological_sensitivities": list(z.ecological_sensitivities),
            "reporting_guidance": z.reporting_guidance,
        }
        for z in PROTECTED_ZONES
    ]


@app.post("/api/analyze", response_model=AnalyzeObservationResult)
async def analyze_observation(
    description: str = Form(...),
    language_code: str = Form("EN"),
    selected_category: Optional[str] = Form(None),
    latitude: float = Form(...),
    longitude: float = Form(...),
    site_name: str = Form("Sri Lanka Field Site"),
    district: str = Form("Colombo"),
    photo: Optional[UploadFile] = File(None),
    audio: Optional[UploadFile] = File(None),
) -> AnalyzeObservationResult:
    if len(description.strip()) < 3 and photo is None and audio is None:
        raise HTTPException(
            status_code=400,
            detail="Provide at least a 3-character field description, a photo, or an audio clip.",
        )

    obs_id = f"OBS-API-{uuid.uuid4().hex[:8].upper()}"
    coord = GeoCoordinate(
        latitude=latitude,
        longitude=longitude,
        site_name=site_name,
        district=district,
    )
    img_bytes = await photo.read() if photo is not None else None
    img_mime = photo.content_type if photo is not None else None
    aud_bytes = await audio.read() if audio is not None else None
    aud_mime = audio.content_type if audio is not None else None

    normalized_lang = language_code.strip().upper()
    if normalized_lang not in {"EN", "SI", "TA"}:
        normalized_lang = "EN"

    try:
        structured, evidence_log, conservation_context = analyze_observation_with_gemini(
            observation_id=obs_id,
            description=description,
            language_code=normalized_lang,
            location=coord,
            selected_category=selected_category,
            image_bytes=img_bytes,
            image_mime_type=img_mime,
            audio_bytes=aud_bytes,
            audio_mime_type=aud_mime,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except AnalysisRuntimeError as exc:
        save_evidence_log(exc.evidence_log.model_dump(mode="json"))
        raise HTTPException(
            status_code=502,
            detail={
                "error": str(exc),
                "evidence_log": exc.evidence_log.model_dump(),
            },
        ) from exc

    now_ms = int(time.time() * 1000)
    save_observation(
        {
            "id": obs_id,
            "title": structured.title,
            "description": description,
            "languageCode": normalized_lang,
            "category": structured.category.value,
            "confidencePercent": structured.confidence,
            "evidenceSummary": f"{structured.summary} {structured.evidence_description}".strip(),
            "potentialConcern": structured.potential_environmental_concern,
            "limitations": structured.limitations,
            "suggestedNextStep": structured.suggested_next_step,
            "latitude": latitude,
            "longitude": longitude,
            "siteName": site_name,
            "district": district,
            "observedAtLabel": "Just now (Live Gemini · SQL)",
            "createdEpochMs": now_ms,
            "reviewStatus": "PENDING_HUMAN_REVIEW",
            "dataOrigin": "LIVE_GEMINI",
            "hasPhoto": bool(photo),
            "hasAudio": bool(audio),
            "intelligence": {
                "schemaVersion": structured.schema_version,
                "evidenceQualityScore": structured.evidence_quality_score,
                "evidenceQualityRating": structured.evidence_quality_rating.value,
                "multimodalConsistencyStatus": structured.multimodal_consistency_status.value,
                "multimodalConflicts": structured.multimodal_conflicts,
                "imageFindings": structured.image_findings,
                "audioFindings": structured.audio_findings,
                "textFindings": structured.text_findings,
                "acousticEnergyBars": structured.acoustic_energy_bars,
                "hotspotRiskLevel": structured.hotspot_risk_level.value,
                "nearestReserveName": conservation_context.nearest_reserve_name,
                "nearestReserveDistanceKm": conservation_context.distance_km,
                "pipelineStagesExecuted": structured.pipeline_stages_executed,
            },
        }
    )
    save_evidence_log(evidence_log.model_dump(mode="json"))

    return AnalyzeObservationResult(
        observation_id=obs_id,
        analysis=structured,
        evidence_log=evidence_log,
        conservation_context=conservation_context,
        nearest_reserve_name=conservation_context.nearest_reserve_name,
        nearest_reserve_distance_km=conservation_context.distance_km,
        stored_in_firestore=False,
        stored_in_sql=True,
    )


@app.post("/api/change-detect", response_model=ChangeDetectionResult)
async def detect_environmental_change(
    site_context: str = Form("Sri Lanka Field Site"),
    before_photo: UploadFile = File(...),
    after_photo: UploadFile = File(...),
) -> ChangeDetectionResult:
    before_bytes = await before_photo.read()
    after_bytes = await after_photo.read()
    if not before_bytes or not after_bytes:
        raise HTTPException(status_code=400, detail="Both before and after photographs are required.")
    try:
        result = analyze_photo_change_with_gemini(
            site_context=site_context,
            before_bytes=before_bytes,
            before_mime=before_photo.content_type or "image/jpeg",
            after_bytes=after_bytes,
            after_mime=after_photo.content_type or "image/jpeg",
        )
        save_change_detection(result.model_dump(mode="json"))
        return result
    except Exception as exc:
        raise HTTPException(status_code=502, detail=redact_secrets(str(exc))) from exc


@app.post("/api/memory/detect", response_model=List[MemoryPatternRecord])
def detect_memory_patterns(observations: List[ObservationSummaryInput]) -> List[MemoryPatternRecord]:
    raw_list = [
        {
            "id": obs.id,
            "title": obs.title,
            "category": obs.category.value,
            "latitude": obs.latitude,
            "longitude": obs.longitude,
            "site_name": obs.site_name,
            "district": obs.district,
            "created_epoch_ms": obs.created_epoch_ms,
        }
        for obs in observations
    ]
    detected = detect_recurring_patterns(raw_list)
    return [MemoryPatternRecord(**item) for item in detected]


@app.post("/api/risk/hotspots", response_model=List[HotspotRiskIndicator])
def compute_hotspot_risks(observations: List[ObservationSummaryInput]) -> List[HotspotRiskIndicator]:
    raw_list = [
        {
            "id": obs.id,
            "category": obs.category.value,
            "latitude": obs.latitude,
            "longitude": obs.longitude,
            "created_epoch_ms": obs.created_epoch_ms,
        }
        for obs in observations
    ]
    return [HotspotRiskIndicator(**item) for item in analyze_corridor_risk(raw_list)]


@app.post("/api/memory/synthesize", response_model=TrilingualBriefResponse)
def synthesize_memory_pattern(req: TrilingualBriefRequest) -> TrilingualBriefResponse:
    try:
        return synthesize_trilingual_brief(req)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=redact_secrets(str(exc))) from exc


def _enforce_reviewer_access(
    x_echoearth_reviewer: Optional[str],
    x_echoearth_role: Optional[str],
    body_reviewer_id: Optional[str],
    body_reviewer_name: Optional[str],
) -> Optional[str]:
    role = (x_echoearth_role or "").strip().upper()
    if role in {"VISITOR", "UNAUTHORIZED", "READ_ONLY"}:
        raise HTTPException(
            status_code=403,
            detail="Unauthorized: Read-only visitors cannot perform verification, rejection, or evidence request actions.",
        )
    actor = (body_reviewer_name or x_echoearth_reviewer or body_reviewer_id or "").strip()
    if os.getenv("ECHOEARTH_REQUIRE_REVIEWER_HEADER", "").strip().lower() == "true" and not actor:
        raise HTTPException(
            status_code=403,
            detail="Unauthorized: Missing authorized reviewer identity.",
        )
    return actor or None


@app.patch("/api/observations/{observation_id}/review")
def validate_review_transition(
    observation_id: str,
    body: ReviewUpdateRequest,
    x_echoearth_reviewer: Optional[str] = Header(default=None, alias="X-EchoEarth-Reviewer"),
    x_echoearth_role: Optional[str] = Header(default=None, alias="X-EchoEarth-Role"),
) -> dict:
    reviewer_actor = _enforce_reviewer_access(
        x_echoearth_reviewer=x_echoearth_reviewer,
        x_echoearth_role=x_echoearth_role,
        body_reviewer_id=body.reviewer_id,
        body_reviewer_name=body.reviewer_name,
    )
    try:
        audit = record_review_transition(
            observation_id=observation_id,
            new_status=body.new_status.value,
            corrected_category=body.corrected_category.value if body.corrected_category else None,
            reviewer_note=body.reviewer_note,
            dismiss_reason=body.dismiss_reason,
            snapshot=body.observation_snapshot,
            reviewer_name=reviewer_actor,
            reviewer_id=body.reviewer_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    return {
        "observation_id": observation_id,
        "new_status": body.new_status.value,
        "reviewer_note": body.reviewer_note,
        "reviewer_name": reviewer_actor,
        "human_review_recorded": True,
        "stored_in_sql": True,
        "audit_entry": audit,
    }


@app.post("/api/observations/{observation_id}/correction", response_model=ReviewCorrectionResponse)
def record_review_correction(
    observation_id: str,
    body: ReviewCorrectionRequest,
    x_echoearth_reviewer: Optional[str] = Header(default=None, alias="X-EchoEarth-Reviewer"),
    x_echoearth_role: Optional[str] = Header(default=None, alias="X-EchoEarth-Role"),
) -> ReviewCorrectionResponse:
    reviewer_actor = _enforce_reviewer_access(
        x_echoearth_reviewer=x_echoearth_reviewer,
        x_echoearth_role=x_echoearth_role,
        body_reviewer_id=body.reviewer_id,
        body_reviewer_name=body.reviewer_name,
    )
    note_with_actor = body.reviewer_note
    if reviewer_actor and note_with_actor:
        note_with_actor = f"[Reviewer: {reviewer_actor}] {note_with_actor}"[:500]
    elif reviewer_actor:
        note_with_actor = f"[Reviewer: {reviewer_actor}]"[:500]

    payload = build_review_correction_payload(
        observation_id=observation_id,
        original_category=body.original_category.value,
        corrected_category=body.corrected_category.value,
        review_status=body.review_status.value,
    )
    save_review_correction(
        {
            **payload,
            "reviewer_note": note_with_actor,
            "evidence_quality_score": body.evidence_quality_score,
            "model_identifier": body.model_identifier,
        }
    )
    return ReviewCorrectionResponse(**payload)


# Serve built Web Intelligence Console directly when web/dist exists
if _WEB_DIST_DIR.exists():
    assets_dir = _WEB_DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    def serve_web_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        candidate = _WEB_DIST_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(_WEB_DIST_DIR / "index.html"))
else:
    @app.get("/")
    def api_root_status() -> dict:
        return {
            "service": "echoearth-api",
            "status": "ok",
            "web_bundle_found": False,
            "hint": "Run 'npm --prefix web run build' or 'docker compose up --build' (uses backend/echoearth.dockerfile) to serve the Web Console.",
            "health_endpoint": "/api/health",
            "docs_endpoint": "/docs",
        }
