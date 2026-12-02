from __future__ import annotations

import json
import math
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


ALLOWED_CATEGORIES = {
    "possible_construction_machinery",
    "possible_vegetation_disturbance",
    "wildlife_bird_observation",
    "unusual_environmental_noise",
    "other_environmental_observation",
}


@dataclass(frozen=True)
class ProtectedZone:
    name: str
    designation: str
    latitude: float
    longitude: float
    site_name: str
    district: str


PROTECTED_ZONES: List[ProtectedZone] = [
    ProtectedZone("Sinharaja Forest Reserve", "UNESCO World Heritage Rainforest", 6.4052, 80.4188, "Sinharaja Kudawa", "Ratnapura"),
    ProtectedZone("Muthurajawela Sanctuary", "Coastal Peatland & Mangrove Corridor", 7.0684, 79.8542, "Muthurajawela", "Gampaha"),
    ProtectedZone("Knuckles Conservation Forest", "UNESCO Cloud Forest Biosphere", 7.4621, 80.7850, "Knuckles Ridge", "Matale"),
    ProtectedZone("Bundala National Park", "Ramsar Coastal Lagoon Wetland", 6.1972, 81.2094, "Bundala", "Hambantota"),
    ProtectedZone("Horton Plains National Park", "Montane Watershed Catchment", 6.8096, 80.8024, "Horton Plains", "Nuwara Eliya"),
    ProtectedZone("Udawalawe Elephant Corridor", "Dry-Zone Savanna & Reservoir Basin", 6.4389, 80.8886, "Udawalawe", "Monaragala / Ratnapura"),
    ProtectedZone("Wilpattu Forest Complex", "Villus Wetland & Dry Evergreen Forest", 8.4567, 80.0253, "Wilpattu", "Anuradhapura / Puttalam"),
    ProtectedZone("Colombo Urban Canal Basin", "Metropolitan Flood-Mitigation Wetland", 6.9271, 79.8612, "Colombo Wetlands", "Colombo"),
]


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2.0) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * (math.sin(d_lon / 2.0) ** 2)
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return r * c


def nearest_reserve(latitude: float, longitude: float) -> Tuple[ProtectedZone, float]:
    best = PROTECTED_ZONES[0]
    best_dist = float("inf")
    for zone in PROTECTED_ZONES:
        dist = haversine_km(latitude, longitude, zone.latitude, zone.longitude)
        if dist < best_dist:
            best_dist = dist
            best = zone
    return best, round(best_dist, 1)


def sanitize_gemini_json(raw_json: str) -> Dict[str, object]:
    """Parses raw Gemini JSON and enforces Responsible AI invariants."""
    payload = json.loads(raw_json)
    if not isinstance(payload, dict):
        raise ValueError("Gemini output must be a JSON object.")

    raw_cat = str(payload.get("category", "other_environmental_observation")).strip()
    category = raw_cat if raw_cat in ALLOWED_CATEGORIES else "other_environmental_observation"

    try:
        confidence = int(payload.get("confidence", 50))
    except (TypeError, ValueError):
        confidence = 50
    confidence = max(0, min(100, confidence))

    return {
        "title": str(payload.get("title") or "Environmental field observation")[:180],
        "category": category,
        "summary": str(payload.get("summary") or "Structured environmental observation generated.")[:1500],
        "evidence_description": str(payload.get("evidence_description") or "See attached community evidence.")[:1500],
        "potential_environmental_concern": str(
            payload.get("potential_environmental_concern")
            or "Requires human verification to assess environmental relevance."
        )[:1000],
        "confidence": confidence,
        "limitations": str(
            payload.get("limitations") or "AI output is assistive only; ground verification required."
        )[:1500],
        # Responsible AI invariant: never skip human verification
        "requires_human_review": True,
        "suggested_next_step": str(
            payload.get("suggested_next_step")
            or "Route to local volunteer reviewer for ground confirmation."
        )[:1000],
    }


def _are_categories_related(cat_a: str, cat_b: str) -> bool:
    if cat_a == cat_b:
        return True
    human_activity_pair = {
        "possible_construction_machinery",
        "possible_vegetation_disturbance",
        "unusual_environmental_noise",
    }
    return cat_a in human_activity_pair and cat_b in human_activity_pair


def detect_recurring_patterns(
    observations: List[Dict[str, object]],
    max_radius_km: float = 5.0,
    max_days: int = 14,
) -> List[Dict[str, object]]:
    """Pure spatial-temporal Environmental Memory clustering matching Android/Kotlin rules."""
    if len(observations) < 2:
        return []

    visited = set()
    patterns: List[Dict[str, object]] = []
    window_ms = max_days * 86_400_000

    for idx, seed in enumerate(observations):
        seed_id = str(seed["id"])
        if seed_id in visited:
            continue

        cluster = [seed]
        for jdx, candidate in enumerate(observations):
            if idx == jdx:
                continue
            cand_id = str(candidate["id"])
            if cand_id in visited:
                continue
            dist = haversine_km(
                float(seed["latitude"]),
                float(seed["longitude"]),
                float(candidate["latitude"]),
                float(candidate["longitude"]),
            )
            delta_ms = abs(int(seed["created_epoch_ms"]) - int(candidate["created_epoch_ms"]))
            if (
                dist <= max_radius_km
                and delta_ms <= window_ms
                and _are_categories_related(str(seed["category"]), str(candidate["category"]))
            ):
                cluster.append(candidate)

        if len(cluster) >= 2:
            for item in cluster:
                visited.add(str(item["id"]))
            max_pair_dist = 0.0
            for item in cluster[1:]:
                d = haversine_km(
                    float(seed["latitude"]),
                    float(seed["longitude"]),
                    float(item["latitude"]),
                    float(item["longitude"]),
                )
                max_pair_dist = max(max_pair_dist, d)
            radius = max(0.2, round(max_pair_dist, 1))
            ids = [str(item["id"]) for item in cluster]
            patterns.append(
                {
                    "id": f"PAT-LIVE-{abs(hash(tuple(sorted(ids)))) % 100000:05d}",
                    "title": f"Recurring signals near {seed.get('site_name', 'Sri Lanka Corridor')}",
                    "category": str(seed["category"]),
                    "region": f"{seed.get('site_name', 'Field Site')}, {seed.get('district', 'Sri Lanka')}",
                    "radius_km": radius,
                    "date_window": f"Within {max_days}-day window",
                    "pattern_confidence_label": (
                        "Moderate spatial-temporal link · Requires human verification"
                        if len(cluster) < 3
                        else "High spatial-temporal link · Requires human verification"
                    ),
                    "summary": (
                        f"{len(cluster)} related observations recorded within {radius} km. "
                        "AI-assisted spatial-temporal suggestion only; human confirmation required."
                    ),
                    "supporting_observation_ids": ids,
                    "data_origin": "LIVE_GEMINI",
                }
            )
    return patterns
