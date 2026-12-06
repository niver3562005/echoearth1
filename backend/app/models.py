from __future__ import annotations

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


ECHOEARTH_SCHEMA_VERSION = "echoearth-v2.0"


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
    DISMISSED = "DISMISSED"


class ProcessingStatus(str, Enum):
    SUCCESS = "SUCCESS"
    FAILED = "FAILED"
    INCOMPLETE = "INCOMPLETE"


class EvidenceQualityRating(str, Enum):
    HIGH = "HIGH"
    MODERATE = "MODERATE"
    LOW = "LOW"
    INSUFFICIENT = "INSUFFICIENT"


class MultimodalConsistencyStatus(str, Enum):
    SUPPORTED = "SUPPORTED"
    PARTIALLY_SUPPORTED = "PARTIALLY_SUPPORTED"
    CONTRADICTORY = "CONTRADICTORY"
    SINGLE_MODALITY = "SINGLE_MODALITY"


class HotspotRiskLevel(str, Enum):
    BASELINE = "BASELINE"
    ELEVATED = "ELEVATED"
    HIGH_REVIEW_PRIORITY = "HIGH_REVIEW_PRIORITY"


class GeoCoordinate(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    site_name: str = Field(default="Sri Lanka Field Site", min_length=2, max_length=150)
    district: str = Field(default="Colombo", min_length=2, max_length=100)


class ConservationContextPayload(BaseModel):
    nearest_reserve_name: str
    designation: str
    distance_km: float
    buffer_status: str
    habitat_summary: str
    ecological_sensitivities: List[str] = Field(default_factory=list)
    reporting_guidance: str
    advisory_disclaimer: str


class StructuredAnalysisResponse(BaseModel):
    schema_version: str = ECHOEARTH_SCHEMA_VERSION
    title: str
    category: ObservationCategory
    summary: str
    evidence_description: str
    potential_environmental_concern: str
    confidence: int = Field(..., ge=0, le=100)
    evidence_quality_score: int = Field(default=70, ge=0, le=100)
    evidence_quality_rating: EvidenceQualityRating = EvidenceQualityRating.MODERATE
    multimodal_consistency_status: MultimodalConsistencyStatus = (
        MultimodalConsistencyStatus.SINGLE_MODALITY
    )
    multimodal_conflicts: List[str] = Field(default_factory=list)
    image_findings: List[str] = Field(default_factory=list)
    audio_findings: List[str] = Field(default_factory=list)
    text_findings: List[str] = Field(default_factory=list)
    acoustic_energy_bars: List[int] = Field(default_factory=list)
    hotspot_risk_level: HotspotRiskLevel = HotspotRiskLevel.BASELINE
    pipeline_stages_executed: List[str] = Field(default_factory=list)
    limitations: str
    requires_human_review: bool = True
    suggested_next_step: str


class EvidenceLogRecord(BaseModel):
    report_id: str
    observation_id: str
    model_identifier: str
    schema_version: str = ECHOEARTH_SCHEMA_VERSION
    request_timestamp_iso: str
    response_timestamp_iso: str
    latency_ms: int
    processing_status: ProcessingStatus
    structured_category: ObservationCategory
    confidence_percent: int
    evidence_quality_score: int = 0
    multimodal_status: str = "SINGLE_MODALITY"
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
    conservation_context: ConservationContextPayload
    nearest_reserve_name: str
    nearest_reserve_distance_km: float
    stored_in_firestore: bool = False
    stored_in_sql: bool = True


class ManualObservationCreateRequest(BaseModel):
    description: str = Field(..., min_length=1, max_length=2000)
    language_code: str = Field(default="EN")
    selected_category: Optional[ObservationCategory] = None
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    site_name: str = Field(default="Sri Lanka Field Site", max_length=150)
    district: str = Field(default="Colombo", max_length=100)
    has_photo: bool = False
    has_audio: bool = False
    audio_duration_sec: Optional[int] = None


class ObservationSummaryInput(BaseModel):
    id: str
    title: str
    category: ObservationCategory
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    site_name: str
    district: str
    created_epoch_ms: int
    confidence_percent: int = Field(default=70, ge=0, le=100)
    evidence_quality_score: int = Field(default=70, ge=0, le=100)
    review_status: ReviewStatus = ReviewStatus.PENDING_HUMAN_REVIEW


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


class HotspotRiskIndicator(BaseModel):
    corridor_name: str
    designation: str
    risk_level: HotspotRiskLevel
    recent_7d_count: int
    previous_7d_count: int
    frequency_delta_label: str
    supporting_observation_ids: List[str]
    rationale: str
    advisory_disclaimer: str = (
        "Risk indicator for review prioritization only — not a prediction or confirmation of environmental harm."
    )


class ChangeDetectionResult(BaseModel):
    site_context: str
    model_identifier: str
    schema_version: str = ECHOEARTH_SCHEMA_VERSION
    vegetation_change_summary: str
    water_or_land_cover_change: str
    lighting_weather_camera_confounders: str
    change_significance: str
    limitations: str
    before_dimensions: str
    after_dimensions: str
    payload_delta_percent: int
    latency_ms: int
    requires_human_review: bool = True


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
    corrected_category: Optional[ObservationCategory] = None
    reviewer_note: Optional[str] = Field(default=None, max_length=500)
    dismiss_reason: Optional[str] = Field(default=None, max_length=500)
    reviewer_id: Optional[str] = Field(default=None, max_length=128)
    reviewer_name: Optional[str] = Field(default=None, max_length=120)
    observation_snapshot: Optional[dict] = None


class ReviewCorrectionRequest(BaseModel):
    original_category: ObservationCategory
    corrected_category: ObservationCategory
    review_status: ReviewStatus
    reviewer_note: Optional[str] = Field(default=None, max_length=500)
    reviewer_id: Optional[str] = Field(default=None, max_length=128)
    reviewer_name: Optional[str] = Field(default=None, max_length=120)
    evidence_quality_score: int = Field(default=70, ge=0, le=100)
    model_identifier: str = Field(default="gemini-2.5-flash", max_length=100)


class ReviewCorrectionResponse(BaseModel):
    correction_id: str
    observation_id: str
    original_category: ObservationCategory
    corrected_category: ObservationCategory
    review_status: ReviewStatus
    eligible_for_active_learning: bool
    schema_version: str = ECHOEARTH_SCHEMA_VERSION
    recorded_at_iso: str
