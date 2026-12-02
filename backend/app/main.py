from __future__ import annotations

import os
import uuid
from typing import List, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .conservation import PROTECTED_ZONES, detect_recurring_patterns, nearest_reserve
from .gemini_service import (
    AnalysisRuntimeError,
    analyze_observation_with_gemini,
    synthesize_trilingual_brief,
)
from .models import (
    AnalyzeObservationResult,
    GeoCoordinate,
    MemoryPatternRecord,
    ObservationSummaryInput,
    ReviewUpdateRequest,
    TrilingualBriefRequest,
    TrilingualBriefResponse,
)

app = FastAPI(
    title="EchoEarth Environmental Intelligence API",
    version="1.0.0",
    description="Cross-platform FastAPI service for EchoEarth Web, Desktop, and GIS integrations.",
)

cors_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")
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
    return {
        "status": "ok",
        "service": "echoearth-api",
        "gemini_key_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "firestore_database_id": os.getenv(
            "FIRESTORE_DATABASE_ID",
            "ai-studio-android-echoeart-060b93a5-8768-4567-b163-b52de5c2e230",
        ),
    }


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
        }
        for z in PROTECTED_ZONES
    ]


@app.post("/api/analyze", response_model=AnalyzeObservationResult)
async def analyze_observation(
    description: str = Form(...),
    language_code: str = Form("EN"),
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

    zone, dist_km = nearest_reserve(latitude, longitude)

    normalized_lang = language_code.strip().upper()
    if normalized_lang not in {"EN", "SI", "TA"}:
        normalized_lang = "EN"

    try:
        structured, evidence_log = analyze_observation_with_gemini(
            observation_id=obs_id,
            description=description,
            language_code=normalized_lang,
            location=coord,
            image_bytes=img_bytes,
            image_mime_type=img_mime,
            audio_bytes=aud_bytes,
            audio_mime_type=aud_mime,
        )
    except AnalysisRuntimeError as exc:
        raise HTTPException(
            status_code=502,
            detail={
                "error": str(exc),
                "evidence_log": exc.evidence_log.model_dump(),
            },
        ) from exc

    return AnalyzeObservationResult(
        observation_id=obs_id,
        analysis=structured,
        evidence_log=evidence_log,
        nearest_reserve_name=zone.name,
        nearest_reserve_distance_km=dist_km,
        stored_in_firestore=False,
    )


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


@app.post("/api/memory/synthesize", response_model=TrilingualBriefResponse)
def synthesize_memory_pattern(req: TrilingualBriefRequest) -> TrilingualBriefResponse:
    try:
        return synthesize_trilingual_brief(req)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.patch("/api/observations/{observation_id}/review")
def validate_review_transition(observation_id: str, body: ReviewUpdateRequest) -> dict:
    return {
        "observation_id": observation_id,
        "new_status": body.new_status.value,
        "reviewer_note": body.reviewer_note,
        "human_review_recorded": True,
    }
