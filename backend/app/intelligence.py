from __future__ import annotations

import struct
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from .conservation import (
    PROTECTED_ZONES,
    haversine_km,
    sanitize_non_accusatory,
)

ECHOEARTH_SCHEMA_VERSION = "echoearth-v2.0"


@dataclass
class Stage1Diagnostics:
    image_attached: bool
    image_width: int
    image_height: int
    image_low_quality: bool
    audio_attached: bool
    audio_kb: int
    valid_gps: bool
    objective_quality_score: int
    objective_quality_rating: str
    diagnostic_notes: List[str]
    acoustic_energy_bars: List[int]


def _inspect_image_dimensions(image_bytes: Optional[bytes]) -> Tuple[int, int]:
    """Pure-Python PNG/JPEG header parser to verify resolution without external binaries."""
    if not image_bytes or len(image_bytes) < 24:
        return 0, 0

    if image_bytes[:8] == b"\x89PNG\r\n\x1a\n" and image_bytes[12:16] == b"IHDR":
        w, h = struct.unpack(">II", image_bytes[16:24])
        return int(w), int(h)

    if image_bytes[:2] == b"\xff\xd8":
        idx = 2
        n = len(image_bytes)
        while idx + 9 < n:
            if image_bytes[idx] != 0xFF:
                idx += 1
                continue
            marker = image_bytes[idx + 1]
            if marker in (0xC0, 0xC1, 0xC2):
                h, w = struct.unpack(">HH", image_bytes[idx + 5 : idx + 9])
                return int(w), int(h)
            if idx + 4 >= n:
                break
            seg_len = struct.unpack(">H", image_bytes[idx + 2 : idx + 4])[0]
            if seg_len < 2:
                break
            idx += 2 + seg_len
    return 0, 0


def _derive_acoustic_bars(audio_bytes: Optional[bytes], buckets: int = 16) -> List[int]:
    if not audio_bytes:
        return []
    step = max(1, len(audio_bytes) // buckets)
    bars: List[int] = []
    for idx in range(buckets):
        chunk = audio_bytes[idx * step : min(len(audio_bytes), (idx + 1) * step)]
        if not chunk:
            bars.append(15)
            continue
        avg_dev = sum(abs(b - 128) for b in chunk) / len(chunk)
        val = int(min(96, max(12, (avg_dev / 128.0) * 85.0 + 14.0)))
        bars.append(val)
    return bars


def process_evidence_stage1(
    latitude: float,
    longitude: float,
    description: str,
    image_bytes: Optional[bytes] = None,
    image_mime_type: Optional[str] = None,
    audio_bytes: Optional[bytes] = None,
    audio_mime_type: Optional[str] = None,
) -> Stage1Diagnostics:
    notes: List[str] = []
    score = 35  # baseline GPS + text

    valid_gps = (
        -90.0 <= latitude <= 90.0
        and -180.0 <= longitude <= 180.0
        and not (latitude == 0.0 and longitude == 0.0)
    )
    if valid_gps:
        score += 10
    else:
        notes.append("Coordinates missing or invalid; manual location fallback used.")

    if len(description.strip()) >= 20:
        score += 10
    else:
        notes.append("Short text description limits contextual detail.")

    img_ok = bool(image_bytes and image_mime_type)
    w, h = _inspect_image_dimensions(image_bytes) if img_ok else (0, 0)
    low_q = False

    if img_ok and image_bytes is not None:
        if len(image_bytes) < 6_000 or (w > 0 and (w < 320 or h < 240)):
            low_q = True
            notes.append(
                f"Low-resolution or heavily compressed photo ({w}x{h}, {len(image_bytes) // 1024} KB); fine visual detail may be indistinct."
            )
            score += 8
        else:
            score += 22
    else:
        notes.append("No photograph attached; visual confirmation unavailable.")

    aud_ok = bool(audio_bytes and audio_mime_type)
    aud_kb = (len(audio_bytes) // 1024) if audio_bytes else 0
    bars = _derive_acoustic_bars(audio_bytes) if aud_ok else []

    if aud_ok:
        if aud_kb < 4:
            notes.append("Very short audio payload (<4 KB); may miss intermittent acoustic events.")
            score += 10
        else:
            score += 20
    else:
        notes.append("No field audio recording attached.")

    clamped = max(10, min(98, score))
    if clamped >= 78 and not low_q:
        rating = "HIGH"
    elif clamped >= 52:
        rating = "MODERATE"
    elif clamped >= 30:
        rating = "LOW"
    else:
        rating = "INSUFFICIENT"

    return Stage1Diagnostics(
        image_attached=img_ok,
        image_width=w,
        image_height=h,
        image_low_quality=low_q,
        audio_attached=aud_ok,
        audio_kb=aud_kb,
        valid_gps=valid_gps,
        objective_quality_score=clamped,
        objective_quality_rating=rating,
        diagnostic_notes=notes,
        acoustic_energy_bars=bars,
    )


def analyze_corridor_risk(
    observations: List[Dict[str, object]],
    reference_now_ms: Optional[int] = None,
) -> List[Dict[str, object]]:
    if not observations:
        return []

    now_ms = reference_now_ms or max(int(obs["created_epoch_ms"]) for obs in observations)  # type: ignore[arg-type]
    seven_days = 7 * 86_400_000
    fourteen_days = 14 * 86_400_000
    indicators: List[Dict[str, object]] = []

    for zone in PROTECTED_ZONES:
        corridor_obs = [
            obs
            for obs in observations
            if haversine_km(
                float(obs["latitude"]),  # type: ignore[arg-type]
                float(obs["longitude"]),  # type: ignore[arg-type]
                zone.latitude,
                zone.longitude,
            )
            <= 15.0
        ]
        if not corridor_obs:
            continue

        recent_7d = [
            obs
            for obs in corridor_obs
            if 0 <= (now_ms - int(obs["created_epoch_ms"])) <= seven_days  # type: ignore[arg-type]
        ]
        prior_7d = [
            obs
            for obs in corridor_obs
            if seven_days < (now_ms - int(obs["created_epoch_ms"])) <= fourteen_days  # type: ignore[arg-type]
        ]

        recent_cnt = len(recent_7d)
        prior_cnt = len(prior_7d)
        delta = recent_cnt - prior_cnt

        cat_counts: Dict[str, int] = {}
        for obs in corridor_obs:
            cat = str(obs["category"])
            cat_counts[cat] = cat_counts.get(cat, 0) + 1
        has_recurring_cat = any(c >= 2 for c in cat_counts.values())

        if (recent_cnt >= 3 or (recent_cnt >= 2 and delta > 0)) and has_recurring_cat:
            risk_level = "HIGH_REVIEW_PRIORITY"
        elif recent_cnt >= 2 or has_recurring_cat:
            risk_level = "ELEVATED"
        else:
            risk_level = "BASELINE"

        if delta > 0:
            delta_label = f"+{delta} vs prior 7d"
        elif delta < 0:
            delta_label = f"{delta} vs prior 7d"
        else:
            delta_label = "Steady vs prior 7d"

        indicators.append(
            {
                "corridor_name": zone.name,
                "designation": zone.designation,
                "risk_level": risk_level,
                "recent_7d_count": recent_cnt,
                "previous_7d_count": prior_cnt,
                "frequency_delta_label": delta_label,
                "supporting_observation_ids": [str(obs["id"]) for obs in corridor_obs],
                "rationale": (
                    f"{len(corridor_obs)} observation(s) logged within 15 km of {zone.name}; "
                    f"{recent_cnt} in the latest 7-day window ({delta_label})."
                ),
                "advisory_disclaimer": (
                    "Risk indicator for review prioritization only — not a prediction or confirmation of environmental harm."
                ),
            }
        )

    order_map = {"HIGH_REVIEW_PRIORITY": 3, "ELEVATED": 2, "BASELINE": 1}
    indicators.sort(
        key=lambda i: (order_map[str(i["risk_level"])], int(i["recent_7d_count"])),  # type: ignore[arg-type]
        reverse=True,
    )
    return indicators


def active_learning_priority_score(obs: Dict[str, object]) -> int:
    if str(obs.get("review_status", "")) == "HUMAN_VERIFIED":
        return 0
    confidence = int(obs.get("confidence_percent", 70))  # type: ignore[arg-type]
    eq_score = int(obs.get("evidence_quality_score", 70))  # type: ignore[arg-type]
    score = 100 - confidence
    if eq_score < 55:
        score += 20
    if str(obs.get("review_status", "")) == "NEEDS_MORE_EVIDENCE":
        score += 15
    return max(0, min(100, score))


def fuse_and_validate_evidence(
    stage1: Stage1Diagnostics,
    cleaned_gemini: Dict[str, object],
    conservation_context: Dict[str, object],
    model_identifier: str,
) -> Dict[str, object]:
    conflicts = list(cleaned_gemini.get("multimodal_conflicts") or [])
    category = str(cleaned_gemini["category"])
    raw_confidence = int(cleaned_gemini["confidence"])  # type: ignore[arg-type]

    claims_sound = category in (
        "unusual_environmental_noise",
        "possible_construction_machinery",
    )
    if claims_sound and not stage1.audio_attached and stage1.image_attached:
        conflicts.append("Sound-related category inferred without attached audio recording.")
    if stage1.image_low_quality and raw_confidence > 75:
        conflicts.append("High classification confidence paired with low-resolution/compressed photo.")

    combined_quality = int((stage1.objective_quality_score + int(cleaned_gemini["evidence_quality_score"])) / 2)  # type: ignore[arg-type]
    if stage1.image_low_quality:
        combined_quality = min(combined_quality, 64)
    combined_quality = max(5, min(98, combined_quality))

    if combined_quality >= 78 and not stage1.image_low_quality:
        quality_rating = "HIGH"
    elif combined_quality >= 52:
        quality_rating = "MODERATE"
    elif combined_quality >= 30:
        quality_rating = "LOW"
    else:
        quality_rating = "INSUFFICIENT"

    modality_count = sum([1 if stage1.image_attached else 0, 1 if stage1.audio_attached else 0, 1])
    raw_consistency = str(cleaned_gemini["multimodal_consistency_status"])
    if conflicts:
        consistency = "CONTRADICTORY"
    elif modality_count <= 1:
        consistency = "SINGLE_MODALITY"
    elif raw_consistency == "SUPPORTED":
        consistency = "SUPPORTED"
    else:
        consistency = "PARTIALLY_SUPPORTED"

    calibrated_conf = raw_confidence
    if consistency == "CONTRADICTORY":
        calibrated_conf = min(calibrated_conf, 65)
    if quality_rating in ("LOW", "INSUFFICIENT"):
        calibrated_conf = min(calibrated_conf, 58)

    limitation_parts: List[str] = [str(cleaned_gemini["limitations"])]
    limitation_parts.extend(stage1.diagnostic_notes)
    if conflicts:
        limitation_parts.append(f"Modality conflicts: {'; '.join(conflicts)}")
    limitation_parts.append(str(conservation_context["advisory_disclaimer"]))
    dedup_limitations = " ".join(dict.fromkeys(limitation_parts))[:1450]

    next_step = (
        "Request clearer daytime photograph / additional audio sample and complete human review."
        if quality_rating in ("LOW", "INSUFFICIENT") or stage1.image_low_quality
        else str(cleaned_gemini["suggested_next_step"])
    )

    stages_executed = [
        f"Stage 1: Image ({stage1.image_width}x{stage1.image_height}) & Audio ({stage1.audio_kb} KB)",
        f"Stage 2: {model_identifier} Multimodal Extraction",
        f"Stage 3A: Conservation Context ({conservation_context['nearest_reserve_name']})",
        "Stage 4: Evidence Fusion & Responsible AI Gate",
    ]

    return {
        "schema_version": ECHOEARTH_SCHEMA_VERSION,
        "title": str(cleaned_gemini["title"]),
        "category": category,
        "summary": str(cleaned_gemini["summary"]),
        "evidence_description": str(cleaned_gemini["evidence_description"]),
        "potential_environmental_concern": str(cleaned_gemini["potential_environmental_concern"]),
        "confidence": max(0, min(100, calibrated_conf)),
        "evidence_quality_score": combined_quality,
        "evidence_quality_rating": quality_rating,
        "multimodal_consistency_status": consistency,
        "multimodal_conflicts": list(dict.fromkeys(conflicts)),
        "image_findings": list(cleaned_gemini.get("image_findings") or []),
        "audio_findings": list(cleaned_gemini.get("audio_findings") or []),
        "text_findings": list(cleaned_gemini.get("text_findings") or []),
        "acoustic_energy_bars": stage1.acoustic_energy_bars,
        "hotspot_risk_level": "BASELINE",
        "pipeline_stages_executed": stages_executed,
        "limitations": sanitize_non_accusatory(dedup_limitations),
        "requires_human_review": True,
        "suggested_next_step": sanitize_non_accusatory(next_step),
    }


def compute_image_pair_precheck(
    before_bytes: bytes,
    after_bytes: bytes,
) -> Tuple[str, str, int]:
    bw, bh = _inspect_image_dimensions(before_bytes)
    aw, ah = _inspect_image_dimensions(after_bytes)
    before_dim = f"{bw}x{bh}" if bw and bh else f"{len(before_bytes) // 1024} KB"
    after_dim = f"{aw}x{ah}" if aw and ah else f"{len(after_bytes) // 1024} KB"

    sample_len = min(len(before_bytes), len(after_bytes), 4096)
    if sample_len == 0:
        delta_pct = 0
    else:
        diff_count = sum(1 for i in range(sample_len) if abs(before_bytes[i] - after_bytes[i]) > 24)
        delta_pct = min(100, max(0, int((diff_count / sample_len) * 100)))
    return before_dim, after_dim, delta_pct


def build_review_correction_payload(
    observation_id: str,
    original_category: str,
    corrected_category: str,
    review_status: str,
) -> Dict[str, object]:
    eligible = review_status == "HUMAN_VERIFIED"
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return {
        "correction_id": f"CORR-{uuid.uuid4().hex[:8].upper()}",
        "observation_id": observation_id,
        "original_category": original_category,
        "corrected_category": corrected_category,
        "review_status": review_status,
        "eligible_for_active_learning": eligible,
        "schema_version": ECHOEARTH_SCHEMA_VERSION,
        "recorded_at_iso": now_iso,
    }
