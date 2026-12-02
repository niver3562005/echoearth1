from __future__ import annotations

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class ObservationCategory(str, Enum):
    POSSIBLE_CONSTRUCTION_MACHINERY = "possible_construction_machinery"
    POSSIBLE_VEGETATION_DISTURBANCE = "possible_vegetation_disturbance"
    WILDLIFE_BIRD_OBSERVATION = "wildlife_bird_observation"
    UNUSUAL_ENVIRONMENTAL_NOISE = "unusual_environmental_noise"
    OTHER_ENVIRONMENTAL_OBSERVATION = "other_environmental_observation"


class ReviewStatus(str, Enum):
    PENDING_HUMAN_REVIEW = "PENDING_HUMAN_REVIEW"
    IN_REVIEW = "IN_REVIEW"
    HUMAN_VERIFIED = "HUMAN_VERIFIED"
    NEEDS_MORE_EVIDENCE = "NEEDS_MORE_EVIDENCE"


class ProcessingStatus(str, Enum):
    SUCCESS = "SUCCESS"
    FAILED = "FAILED"
    INCOMPLETE = "INCOMPLETE"


class GeoCoordinate(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    site_name: str = Field(default="Sri Lanka Field Site", min_length=2, max_length=150)
    district: str = Field(default="Colombo", min_length=2, max_length=100)


class StructuredAnalysisResponse(BaseModel):
    title: str
    category: ObservationCategory
    summary: str
    evidence_description: str
    potential_environmental_concern: str
    confidence: int = Field(..., ge=0, le=100)
    limitations: str
    requires_human_review: bool = True
    suggested_next_step: str


class EvidenceLogRecord(BaseModel):
    report_id: str
    observation_id: str
    model_identifier: str
    request_timestamp_iso: str
    response_timestamp_iso: str
    latency_ms: int
    processing_status: ProcessingStatus
    structured_category: ObservationCategory
    confidence_percent: int
    raw_json_response: str
    rationale: str
    limitations: str
    has_photo_payload: bool
    has_audio_payload: bool
    error_message: Optional[str] = None
    data_origin: str = "LIVE_GEMINI"


class AnalyzeObservationResult(BaseModel):
    observation_id: str
    analysis: StructuredAnalysisResponse
    evidence_log: EvidenceLogRecord
    nearest_reserve_name: str
    nearest_reserve_distance_km: float
    stored_in_firestore: bool = False


class ObservationSummaryInput(BaseModel):
    id: str
    title: str
    category: ObservationCategory
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    site_name: str
    district: str
    created_epoch_ms: int


class MemoryPatternRecord(BaseModel):
    id: str
    title: str
    category: ObservationCategory
    region: str
    radius_km: float
    date_window: str
    pattern_confidence_label: str
    summary: str
    supporting_observation_ids: List[str]
    data_origin: str = "LIVE_GEMINI"


class TrilingualBriefRequest(BaseModel):
    pattern_id: str
    pattern_title: str
    region: str
    category: ObservationCategory
    supporting_summaries: List[str] = Field(default_factory=list)


class TrilingualBriefResponse(BaseModel):
    pattern_id: str
    model_identifier: str
    corridor_assessment: str
    measurable_conservation_outcome: str
    advisory_en: str
    advisory_si: str
    advisory_ta: str
    uncertainty_note: str
    requires_human_review: bool = True


class ReviewUpdateRequest(BaseModel):
    new_status: ReviewStatus
    reviewer_note: Optional[str] = Field(default=None, max_length=500)
