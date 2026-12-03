from __future__ import annotations

import json
import os
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from google import genai
from google.genai import types

from .conservation import retrieve_conservation_context, sanitize_gemini_json
from .intelligence import (
    compute_image_pair_precheck,
    fuse_and_validate_evidence,
    process_evidence_stage1,
)
from .models import (
    ChangeDetectionResult,
    ConservationContextPayload,
    ECHOEARTH_SCHEMA_VERSION,
    EvidenceLogRecord,
    GeoCoordinate,
    ObservationCategory,
    ProcessingStatus,
    StructuredAnalysisResponse,
    TrilingualBriefRequest,
    TrilingualBriefResponse,
)

ECHOEARTH_GEMINI_MODEL = os.getenv("ECHOEARTH_GEMINI_MODEL", "gemini-2.5-flash")


def _iso_utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _get_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in backend environment variables."
        )
    return genai.Client(api_key=api_key)


def analyze_observation_with_gemini(
    observation_id: str,
    description: str,
    language_code: str,
    location: GeoCoordinate,
    image_bytes: Optional[bytes] = None,
    image_mime_type: Optional[str] = None,
    audio_bytes: Optional[bytes] = None,
    audio_mime_type: Optional[str] = None,
) -> tuple[StructuredAnalysisResponse, EvidenceLogRecord, ConservationContextPayload]:
    report_id = f"EVD-LIVE-{uuid.uuid4().hex[:8].upper()}"
    start_ms = time.monotonic()
    request_iso = _iso_utc_now()
    has_photo = bool(image_bytes and image_mime_type)
    has_audio = bool(audio_bytes and audio_mime_type)

    # Stage 1: Deterministic evidence inspection
    stage1 = process_evidence_stage1(
        latitude=location.latitude,
        longitude=location.longitude,
        description=description,
        image_bytes=image_bytes,
        image_mime_type=image_mime_type,
        audio_bytes=audio_bytes,
        audio_mime_type=audio_mime_type,
    )
    # Stage 3A: Sri Lanka conservation context retrieval
    context_dict = retrieve_conservation_context(location.latitude, location.longitude)
    conservation_context = ConservationContextPayload(**context_dict)

    prompt = (
        f"You are EchoEarth ({ECHOEARTH_SCHEMA_VERSION}), an assistive Environmental Intelligence Engine for Sri Lanka.\n"
        "Analyze the multimodal field submission and return strict JSON with keys:\n"
        "title, category (one of: possible_construction_machinery, possible_vegetation_disturbance, "
        "wildlife_bird_observation, unusual_environmental_noise, other_environmental_observation),\n"
        "summary, evidence_description, potential_environmental_concern, confidence (0-100 int),\n"
        "evidence_quality_score (0-100 int), evidence_quality_rating (HIGH|MODERATE|LOW|INSUFFICIENT),\n"
        "multimodal_consistency_status (SUPPORTED|PARTIALLY_SUPPORTED|CONTRADICTORY|SINGLE_MODALITY),\n"
        "multimodal_conflicts (string list), image_findings (string list), audio_findings (string list),\n"
        "text_findings (string list), limitations, requires_human_review (true), suggested_next_step.\n\n"
        "RESPONSIBLE AI RULES (MANDATORY):\n"
        "1. NEVER claim or confirm illegal activity from AI evidence alone.\n"
        "2. NEVER identify an exact wildlife species unless visually/acoustically certain.\n"
        "3. Separate classification confidence from objective evidence quality.\n"
        "4. Explicitly report any contradictions across image, audio, and text.\n"
        "5. Always set requires_human_review = true.\n"
        "6. Understand English (EN), Sinhala (SI), and Tamil (TA) accurately.\n\n"
        f"- Observation ID: {observation_id}\n"
        f"- Language: {language_code}\n"
        f"- Location: {location.site_name}, {location.district} ({location.latitude}, {location.longitude})\n"
        f"- Nearest Reserve Context: {conservation_context.nearest_reserve_name} (~{conservation_context.distance_km} km, {conservation_context.buffer_status})\n"
        f"- Stage 1 Diagnostics: quality={stage1.objective_quality_score}/100, notes={stage1.diagnostic_notes}\n"
        f"- Photo Attached: {has_photo} ({stage1.image_width}x{stage1.image_height})\n"
        f"- Audio Attached: {has_audio} ({stage1.audio_kb} KB)\n"
        f"- Description: {description}\n"
    )

    parts = [types.Part.from_text(text=prompt)]
    if has_photo and image_bytes and image_mime_type:
        parts.append(types.Part.from_bytes(data=image_bytes, mime_type=image_mime_type))
    if has_audio and audio_bytes and audio_mime_type:
        if len(audio_bytes) > 18 * 1024 * 1024:
            raise ValueError("Audio payload exceeds 18 MB limit.")
        parts.append(types.Part.from_bytes(data=audio_bytes, mime_type=audio_mime_type))

    try:
        client = _get_client()
        response = client.models.generate_content(
            model=ECHOEARTH_GEMINI_MODEL,
            contents=parts,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )
        latency_ms = max(1, int((time.monotonic() - start_ms) * 1000))
        response_iso = _iso_utc_now()
        raw_text = (response.text or "").strip()

        if not raw_text:
            raise ValueError("Gemini returned an empty response payload.")

        cleaned = sanitize_gemini_json(raw_text)
        fused_dict = fuse_and_validate_evidence(
            stage1=stage1,
            cleaned_gemini=cleaned,
            conservation_context=context_dict,
            model_identifier=ECHOEARTH_GEMINI_MODEL,
        )
        fused = StructuredAnalysisResponse(**fused_dict)

        log = EvidenceLogRecord(
            report_id=report_id,
            observation_id=observation_id,
            model_identifier=ECHOEARTH_GEMINI_MODEL,
            schema_version=ECHOEARTH_SCHEMA_VERSION,
            request_timestamp_iso=request_iso,
            response_timestamp_iso=response_iso,
            latency_ms=latency_ms,
            processing_status=ProcessingStatus.SUCCESS,
            structured_category=fused.category,
            confidence_percent=fused.confidence,
            evidence_quality_score=fused.evidence_quality_score,
            multimodal_status=fused.multimodal_consistency_status.value,
            raw_json_response=raw_text[:7900],
            rationale=fused.evidence_description,
            limitations=fused.limitations,
            has_photo_payload=has_photo,
            has_audio_payload=has_audio,
            data_origin="LIVE_GEMINI",
        )
        return fused, log, conservation_context
    except Exception as exc:
        latency_ms = max(1, int((time.monotonic() - start_ms) * 1000))
        response_iso = _iso_utc_now()
        err_log = EvidenceLogRecord(
            report_id=report_id,
            observation_id=observation_id,
            model_identifier=ECHOEARTH_GEMINI_MODEL,
            schema_version=ECHOEARTH_SCHEMA_VERSION,
            request_timestamp_iso=request_iso,
            response_timestamp_iso=response_iso,
            latency_ms=latency_ms,
            processing_status=ProcessingStatus.FAILED,
            structured_category=ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION,
            confidence_percent=0,
            evidence_quality_score=stage1.objective_quality_score,
            multimodal_status=MultimodalConsistencyStatus.SINGLE_MODALITY.value,
            raw_json_response="",
            rationale="Analysis did not complete.",
            limitations="No AI classification available due to error.",
            has_photo_payload=has_photo,
            has_audio_payload=has_audio,
            error_message=str(exc)[:800],
            data_origin="LIVE_GEMINI",
        )
        raise AnalysisRuntimeError(str(exc), err_log) from exc


def analyze_photo_change_with_gemini(
    site_context: str,
    before_bytes: bytes,
    before_mime: str,
    after_bytes: bytes,
    after_mime: str,
) -> ChangeDetectionResult:
    before_dim, after_dim, payload_delta_pct = compute_image_pair_precheck(
        before_bytes, after_bytes
    )
    start_ms = time.monotonic()
    client = _get_client()
    prompt = (
        f"You are EchoEarth Change Detection Analyst ({ECHOEARTH_SCHEMA_VERSION}) comparing an OLDER baseline photograph "
        f"and a NEWER follow-up photograph from {site_context}, Sri Lanka.\n"
        f"Pre-check byte/header diff={payload_delta_pct}%, before={before_dim}, after={after_dim}.\n"
        "Return strict JSON with keys: vegetation_change_summary, water_or_land_cover_change, "
        "lighting_weather_camera_confounders, change_significance "
        "(MINIMAL|MODERATE_VISUAL_SHIFT|NOTABLE_VISUAL_SHIFT|INCONCLUSIVE_CONFOUNDED), "
        "limitations, requires_human_review (true).\n"
        "Distinguish real vegetation, water, or soil shifts from sunlight, shadows, clouds, rain, or camera angle differences. "
        "Never accuse illegal activity or claim satellite-grade calibration."
    )
    parts = [
        types.Part.from_text(text=prompt),
        types.Part.from_text(text="OLDER BASELINE PHOTO:"),
        types.Part.from_bytes(data=before_bytes, mime_type=before_mime),
        types.Part.from_text(text="NEWER FOLLOW-UP PHOTO:"),
        types.Part.from_bytes(data=after_bytes, mime_type=after_mime),
    ]
    response = client.models.generate_content(
        model=ECHOEARTH_GEMINI_MODEL,
        contents=parts,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2,
        ),
    )
    latency_ms = max(1, int((time.monotonic() - start_ms) * 1000))
    data = json.loads((response.text or "{}").strip())
    return ChangeDetectionResult(
        site_context=site_context,
        model_identifier=ECHOEARTH_GEMINI_MODEL,
        schema_version=ECHOEARTH_SCHEMA_VERSION,
        vegetation_change_summary=str(
            data.get("vegetation_change_summary") or "No conclusive vegetation change detected."
        ),
        water_or_land_cover_change=str(
            data.get("water_or_land_cover_change") or "No conclusive water or soil shift detected."
        ),
        lighting_weather_camera_confounders=str(
            data.get("lighting_weather_camera_confounders")
            or "Ambient lighting and framing differences may affect comparison."
        ),
        change_significance=str(data.get("change_significance") or "INCONCLUSIVE_CONFOUNDED"),
        limitations=str(
            data.get("limitations")
            or "Smartphone comparisons are assistive visual notes and require on-site verification."
        ),
        before_dimensions=before_dim,
        after_dimensions=after_dim,
        payload_delta_percent=payload_delta_pct,
        latency_ms=latency_ms,
        requires_human_review=True,
    )


def synthesize_trilingual_brief(req: TrilingualBriefRequest) -> TrilingualBriefResponse:
    client = _get_client()
    prompt = (
        "Synthesize an assistive environmental corridor brief in JSON with keys: "
        "corridor_assessment, measurable_conservation_outcome, advisory_en, "
        "advisory_si (natural Sinhala script), advisory_ta (natural Tamil script), uncertainty_note.\n"
        "Never accuse illegal activity; frame as a request for human verification.\n"
        f"Pattern: {req.pattern_title} ({req.region}, {req.category.value})\n"
        f"Supporting summaries: {req.supporting_summaries}\n"
    )
    response = client.models.generate_content(
        model=ECHOEARTH_GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2,
        ),
    )
    data = json.loads((response.text or "{}").strip())
    return TrilingualBriefResponse(
        pattern_id=req.pattern_id,
        model_identifier=ECHOEARTH_GEMINI_MODEL,
        corridor_assessment=str(data.get("corridor_assessment") or "Corridor verification advised."),
        measurable_conservation_outcome=str(
            data.get("measurable_conservation_outcome")
            or "Prioritizes field inspection near protected buffer perimeter."
        ),
        advisory_en=str(data.get("advisory_en") or "Human verification requested for this corridor."),
        advisory_si=str(data.get("advisory_si") or "මෙම කලාපය සඳහා ක්ෂේත්‍ර පරීක්ෂාවක් ඉල්ලා සිටී."),
        advisory_ta=str(data.get("advisory_ta") or "இந்த பகுதிக்கு கள சரிபார்ப்பு கோரப்படுகிறது."),
        uncertainty_note=str(
            data.get("uncertainty_note")
            or "Spatial correlation alone does not confirm a single cause; human verification required."
        ),
        requires_human_review=True,
    )


class AnalysisRuntimeError(RuntimeError):
    def __init__(self, message: str, evidence_log: EvidenceLogRecord) -> None:
        super().__init__(message)
        self.evidence_log = evidence_log
