from __future__ import annotations

import json
import os
import re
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
    MultimodalConsistencyStatus,
    ObservationCategory,
    ProcessingStatus,
    StructuredAnalysisResponse,
    TrilingualBriefRequest,
    TrilingualBriefResponse,
)

ECHOEARTH_GEMINI_MODEL = os.getenv("ECHOEARTH_GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_TIMEOUT_MS = int(os.getenv("GEMINI_TIMEOUT_MS", "45000"))

GEMINI_SUPPORTED_IMAGE_MIMES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
# Documented native audio formats supported by Gemini generate_content inline audio parts
GEMINI_SUPPORTED_AUDIO_MIMES = {
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/mp3",
    "audio/mpeg",
    "audio/aiff",
    "audio/aac",
    "audio/ogg",
    "audio/flac",
}
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_AUDIO_BYTES = 18 * 1024 * 1024


def normalize_mime_type(raw_mime: Optional[str]) -> str:
    if not raw_mime:
        return ""
    return raw_mime.split(";")[0].strip().lower()


def redact_secrets(message: str) -> str:
    """Ensure API keys or bearer tokens are never leaked in error strings or SQL logs."""
    redacted = re.sub(r"AIza[0-9A-Za-z_\-]{20,}", "[REDACTED_KEY]", message)
    redacted = re.sub(r"(?i)(api[_-]?key|token|secret)\s*[:=]\s*\S+", r"\1=[REDACTED]", redacted)
    return redacted


def _iso_utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _strip_json_fences(raw_text: str) -> str:
    text = raw_text.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def _get_client() -> genai.Client:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in backend environment variables."
        )
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=GEMINI_TIMEOUT_MS),
    )


def analyze_observation_with_gemini(
    observation_id: str,
    description: str,
    language_code: str,
    location: GeoCoordinate,
    selected_category: Optional[str] = None,
    image_bytes: Optional[bytes] = None,
    image_mime_type: Optional[str] = None,
    audio_bytes: Optional[bytes] = None,
    audio_mime_type: Optional[str] = None,
) -> tuple[StructuredAnalysisResponse, EvidenceLogRecord, ConservationContextPayload]:
    report_id = f"EVD-LIVE-{uuid.uuid4().hex[:8].upper()}"
    start_ms = time.monotonic()
    request_iso = _iso_utc_now()

    norm_img_mime = normalize_mime_type(image_mime_type)
    norm_aud_mime = normalize_mime_type(audio_mime_type)

    has_photo = bool(image_bytes and norm_img_mime)
    has_audio = bool(audio_bytes and norm_aud_mime)

    if has_photo and image_bytes is not None:
        if len(image_bytes) > MAX_IMAGE_BYTES:
            raise ValueError("Photograph payload exceeds 10 MB limit.")
        if norm_img_mime not in GEMINI_SUPPORTED_IMAGE_MIMES:
            raise ValueError(
                f"Unsupported photograph format '{norm_img_mime}'. Allowed formats: JPEG, PNG, WebP."
            )

    if has_audio and audio_bytes is not None and len(audio_bytes) > MAX_AUDIO_BYTES:
        raise ValueError("Audio payload exceeds 18 MB limit.")

    audio_sent_to_gemini = has_audio and norm_aud_mime in GEMINI_SUPPORTED_AUDIO_MIMES
    audio_fallback_reason: Optional[str] = None
    if has_audio and not audio_sent_to_gemini:
        audio_fallback_reason = (
            f"Audio format '{norm_aud_mime or 'unknown'}' is not supported for native Gemini inline audio ingestion "
            "(supported: WAV, MP3, OGG, FLAC, AAC, AIFF). Stage 1 local energy bars were computed; manual human audio playback is required."
        )

    # Stage 1: Deterministic evidence inspection
    stage1 = process_evidence_stage1(
        latitude=location.latitude,
        longitude=location.longitude,
        description=description,
        image_bytes=image_bytes,
        image_mime_type=norm_img_mime or None,
        audio_bytes=audio_bytes,
        audio_mime_type=norm_aud_mime or None,
    )
    # Stage 3A: Sri Lanka conservation context retrieval
    context_dict = retrieve_conservation_context(location.latitude, location.longitude)
    conservation_context = ConservationContextPayload(**context_dict)

    audio_prompt_note = (
        f"true ({stage1.audio_kb} KB, mime={norm_aud_mime}, attached for native audio analysis)"
        if audio_sent_to_gemini
        else (
            f"attached locally ({stage1.audio_kb} KB, mime={norm_aud_mime}) BUT format unsupported for Gemini audio ingestion — DO NOT invent or claim audio findings beyond uncertainty"
            if has_audio
            else "false"
        )
    )

    prompt = (
        f"You are EchoEarth ({ECHOEARTH_SCHEMA_VERSION}), an assistive Environmental Intelligence Engine for Sri Lanka.\n"
        "Analyze ONLY the supported submitted evidence and return strict JSON with keys:\n"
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
        "3. Separate classification confidence from objective evidence quality and distinguish evidence from assumptions.\n"
        "4. Explicitly report any contradictions across image, audio, and text.\n"
        "5. Never fabricate visual or audio observations if a modality was not attached or could not be processed.\n"
        "6. Always set requires_human_review = true.\n"
        "7. Multilingual Language-Aware Analysis (EN / SI / TA): Accurately interpret English (EN), Sinhala (SI), and Tamil (TA) field notes. "
        "Return JSON summary/evidence_description in clear English for cross-agency review, while preserving important original Sinhala or Tamil terms in text_findings (e.g. 'ගස් කැපීම (tree cutting)'). "
        "If the submitted text language differs from the declared language_code or contains unclear colloquial phrasing, note it honestly in limitations.\n\n"
        f"- Observation ID: {observation_id}\n"
        f"- Reporter Suggested Category: {selected_category or 'unspecified'}\n"
        f"- Declared Input Language: {language_code}\n"
        f"- Location: {location.site_name}, {location.district} ({location.latitude}, {location.longitude})\n"
        f"- Nearest Reserve Context: {conservation_context.nearest_reserve_name} (~{conservation_context.distance_km} km, {conservation_context.buffer_status})\n"
        f"- Stage 1 Diagnostics: quality={stage1.objective_quality_score}/100, notes={stage1.diagnostic_notes}\n"
        f"- Photo Attached: {has_photo} ({stage1.image_width}x{stage1.image_height})\n"
        f"- Audio Status: {audio_prompt_note}\n"
        f"- Description: {description}\n"
    )

    base_parts = [types.Part.from_text(text=prompt)]
    if has_photo and image_bytes and norm_img_mime:
        base_parts.append(types.Part.from_bytes(data=image_bytes, mime_type=norm_img_mime))

    parts = list(base_parts)
    if audio_sent_to_gemini and audio_bytes and norm_aud_mime:
        parts.append(types.Part.from_bytes(data=audio_bytes, mime_type=norm_aud_mime))

    captured_raw_text = ""
    try:
        client = _get_client()
        try:
            response = client.models.generate_content(
                model=ECHOEARTH_GEMINI_MODEL,
                contents=parts,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    temperature=0.2,
                ),
            )
        except Exception as first_exc:
            # Honest runtime fallback if Gemini rejects an uploaded audio container/codec
            if audio_sent_to_gemini and any(
                k in str(first_exc).lower()
                for k in ("audio", "mime", "invalid_argument", "unsupported", "codec")
            ):
                audio_sent_to_gemini = False
                audio_fallback_reason = (
                    f"Gemini rejected native audio part ({norm_aud_mime}); retried text/photo analysis with manual audio review fallback."
                )
                fallback_prompt = (
                    prompt
                    + "\nUPDATE: Audio payload could not be decoded by the Gemini audio endpoint. "
                    "Analyze only the text/photo evidence and list audio analysis as pending human playback."
                )
                retry_parts = [types.Part.from_text(text=fallback_prompt)] + base_parts[1:]
                response = client.models.generate_content(
                    model=ECHOEARTH_GEMINI_MODEL,
                    contents=retry_parts,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.2,
                    ),
                )
            else:
                raise

        latency_ms = max(1, int((time.monotonic() - start_ms) * 1000))
        response_iso = _iso_utc_now()
        raw_text = (response.text or "").strip()
        captured_raw_text = redact_secrets(raw_text)[:7900]

        if not raw_text:
            raise ValueError("Gemini returned an empty response payload.")

        cleaned = sanitize_gemini_json(_strip_json_fences(raw_text))
        fused_dict = fuse_and_validate_evidence(
            stage1=stage1,
            cleaned_gemini=cleaned,
            conservation_context=context_dict,
            model_identifier=ECHOEARTH_GEMINI_MODEL,
        )

        if audio_fallback_reason:
            fused_dict["limitations"] = (
                f"{fused_dict['limitations']} {audio_fallback_reason}"
            )[:1450]
            fused_dict["audio_findings"] = [
                f"Audio not ingested by Gemini ({norm_aud_mime}); local 16-band waveform computed for human playback."
            ]
            if not has_photo:
                fused_dict["multimodal_consistency_status"] = "SINGLE_MODALITY"
                fused_dict["confidence"] = min(int(fused_dict["confidence"]), 60)

        fused = StructuredAnalysisResponse(**fused_dict)

        log = EvidenceLogRecord(
            report_id=report_id,
            observation_id=observation_id,
            model_identifier=ECHOEARTH_GEMINI_MODEL,
            schema_version=ECHOEARTH_SCHEMA_VERSION,
            request_timestamp_iso=request_iso,
            response_timestamp_iso=response_iso,
            latency_ms=latency_ms,
            processing_status=(
                ProcessingStatus.INCOMPLETE if audio_fallback_reason else ProcessingStatus.SUCCESS
            ),
            structured_category=fused.category,
            confidence_percent=fused.confidence,
            evidence_quality_score=fused.evidence_quality_score,
            multimodal_status=fused.multimodal_consistency_status.value,
            raw_json_response=captured_raw_text,
            rationale=fused.evidence_description,
            limitations=fused.limitations,
            has_photo_payload=has_photo,
            has_audio_payload=has_audio,
            error_message=redact_secrets(audio_fallback_reason) if audio_fallback_reason else None,
            data_origin="LIVE_GEMINI",
        )
        return fused, log, conservation_context
    except Exception as exc:
        latency_ms = max(1, int((time.monotonic() - start_ms) * 1000))
        response_iso = _iso_utc_now()
        safe_err = redact_secrets(str(exc))[:800]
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
            raw_json_response=captured_raw_text,
            rationale="Analysis did not complete.",
            limitations="No AI classification available due to error.",
            has_photo_payload=has_photo,
            has_audio_payload=has_audio,
            error_message=safe_err,
            data_origin="LIVE_GEMINI",
        )
        raise AnalysisRuntimeError(safe_err, err_log) from exc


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
        types.Part.from_bytes(data=before_bytes, mime_type=normalize_mime_type(before_mime) or "image/jpeg"),
        types.Part.from_text(text="NEWER FOLLOW-UP PHOTO:"),
        types.Part.from_bytes(data=after_bytes, mime_type=normalize_mime_type(after_mime) or "image/jpeg"),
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
    data = json.loads(_strip_json_fences(response.text or "{}"))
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
    data = json.loads(_strip_json_fences(response.text or "{}"))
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
