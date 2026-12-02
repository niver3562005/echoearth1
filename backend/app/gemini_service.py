from __future__ import annotations

import json
import os
import time
import uuid
from datetime import datetime, timezone
from typing import Optional

from google import genai
from google.genai import types

from .conservation import sanitize_gemini_json
from .models import (
    EvidenceLogRecord,
    GeoCoordinate,
    ObservationCategory,
    ProcessingStatus,
    StructuredAnalysisResponse,
    TrilingualBriefRequest,
    TrilingualBriefResponse,
)

ECHOEARTH_GEMINI_MODEL = "gemini-2.5-flash"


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
) -> tuple[StructuredAnalysisResponse, EvidenceLogRecord]:
    report_id = f"EVD-LIVE-{uuid.uuid4().hex[:8].upper()}"
    start_ms = time.monotonic()
    request_iso = _iso_utc_now()
    has_photo = bool(image_bytes and image_mime_type)
    has_audio = bool(audio_bytes and audio_mime_type)

    prompt = (
        "You are EchoEarth, an assistive environmental intelligence analyzer for Sri Lanka.\n"
        "Analyze the community field submission and return strict JSON.\n\n"
        "RESPONSIBLE AI RULES (MANDATORY):\n"
        "1. NEVER claim or confirm illegal activity from AI evidence alone.\n"
        "2. NEVER identify an exact wildlife species unless visually/acoustically certain.\n"
        "3. State explicit limitations and plausible benign explanations.\n"
        "4. Always set requires_human_review = true.\n"
        "5. Understand Sinhala (SI), Tamil (TA), English (EN), Singlish, and Tanglish accurately.\n\n"
        f"- Observation ID: {observation_id}\n"
        f"- Language: {language_code}\n"
        f"- Location: {location.site_name}, {location.district} ({location.latitude}, {location.longitude})\n"
        f"- Photo Attached: {has_photo}\n"
        f"- Audio Attached: {has_audio}\n"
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
        structured = StructuredAnalysisResponse(**cleaned)
        log = EvidenceLogRecord(
            report_id=report_id,
            observation_id=observation_id,
            model_identifier=ECHOEARTH_GEMINI_MODEL,
            request_timestamp_iso=request_iso,
            response_timestamp_iso=response_iso,
            latency_ms=latency_ms,
            processing_status=ProcessingStatus.SUCCESS,
            structured_category=structured.category,
            confidence_percent=structured.confidence,
            raw_json_response=raw_text[:7900],
            rationale=structured.evidence_description,
            limitations=structured.limitations,
            has_photo_payload=has_photo,
            has_audio_payload=has_audio,
            data_origin="LIVE_GEMINI",
        )
        return structured, log
    except Exception as exc:
        latency_ms = max(1, int((time.monotonic() - start_ms) * 1000))
        response_iso = _iso_utc_now()
        err_log = EvidenceLogRecord(
            report_id=report_id,
            observation_id=observation_id,
            model_identifier=ECHOEARTH_GEMINI_MODEL,
            request_timestamp_iso=request_iso,
            response_timestamp_iso=response_iso,
            latency_ms=latency_ms,
            processing_status=ProcessingStatus.FAILED,
            structured_category=ObservationCategory.OTHER_ENVIRONMENTAL_OBSERVATION,
            confidence_percent=0,
            raw_json_response="",
            rationale="Analysis did not complete.",
            limitations="No AI classification available due to error.",
            has_photo_payload=has_photo,
            has_audio_payload=has_audio,
            error_message=str(exc)[:800],
            data_origin="LIVE_GEMINI",
        )
        raise AnalysisRuntimeError(str(exc), err_log) from exc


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
