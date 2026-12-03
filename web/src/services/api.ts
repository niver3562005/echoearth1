import {
  ChangeDetectionReport,
  EvidenceLogRecord,
  ObservationCategory,
  ObservationRecord,
  RecurringPattern,
  ReviewCorrectionRecord,
  ReviewStatus,
  TrilingualBrief
} from "../types";
import { computeClientChangeMetrics, retrieveConservationContext } from "../data/intelligence";

const DEFAULT_API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:8000";

let customApiBase = DEFAULT_API_BASE;

export function getApiBaseUrl(): string {
  return customApiBase;
}

export function setApiBaseUrl(url: string): void {
  customApiBase = url.trim().replace(/\/$/, "") || DEFAULT_API_BASE;
}

export interface ApiHealthStatus {
  online: boolean;
  schemaVersion?: string;
  geminiConfigured?: boolean;
  databaseId?: string;
}

export async function checkBackendHealth(): Promise<ApiHealthStatus> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${customApiBase}/api/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { online: false };
    const data = await res.json();
    return {
      online: true,
      schemaVersion: data.schema_version,
      geminiConfigured: Boolean(data.gemini_key_configured),
      databaseId: data.firestore_database_id
    };
  } catch {
    return { online: false };
  }
}

export interface AnalyzePayload {
  description: string;
  languageCode: ObservationRecord["languageCode"];
  latitude: number;
  longitude: number;
  siteName: string;
  district: string;
  photo?: File | null;
  audio?: Blob | null;
  audioDurationSec?: number;
}

export async function analyzeObservationViaApi(payload: AnalyzePayload): Promise<{
  observation: ObservationRecord;
  evidenceLog: EvidenceLogRecord;
}> {
  const form = new FormData();
  form.append("description", payload.description);
  form.append("language_code", payload.languageCode);
  form.append("latitude", String(payload.latitude));
  form.append("longitude", String(payload.longitude));
  form.append("site_name", payload.siteName);
  form.append("district", payload.district);
  if (payload.photo) {
    form.append("photo", payload.photo);
  }
  if (payload.audio) {
    form.append("audio", payload.audio, "field_recording.webm");
  }

  const res = await fetch(`${customApiBase}/api/analyze`, {
    method: "POST",
    body: form
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody?.detail?.error || errBody?.detail || `Backend returned HTTP ${res.status}`
    );
  }

  const data = await res.json();
  const analysis = data.analysis;
  const log = data.evidence_log;
  const ctx = retrieveConservationContext(payload.latitude, payload.longitude);

  const photoPreviewUrl = payload.photo ? URL.createObjectURL(payload.photo) : undefined;
  const audioPreviewUrl = payload.audio ? URL.createObjectURL(payload.audio) : undefined;

  const observation: ObservationRecord = {
    id: data.observation_id,
    title: analysis.title,
    description: payload.description,
    languageCode: payload.languageCode,
    category: analysis.category,
    confidencePercent: analysis.confidence,
    evidenceSummary: `${analysis.summary} ${analysis.evidence_description}`.trim(),
    potentialConcern: analysis.potential_environmental_concern,
    limitations: analysis.limitations,
    suggestedNextStep: analysis.suggested_next_step,
    latitude: payload.latitude,
    longitude: payload.longitude,
    siteName: payload.siteName,
    district: payload.district,
    observedAtLabel: "Just now (Live Gemini)",
    createdEpochMs: Date.now(),
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI",
    hasPhoto: Boolean(payload.photo),
    hasAudio: Boolean(payload.audio),
    audioDurationSec: payload.audioDurationSec,
    photoPreviewUrl,
    audioPreviewUrl,
    intelligence: {
      schemaVersion: analysis.schema_version || "echoearth-v2.0",
      evidenceQualityScore: analysis.evidence_quality_score ?? 70,
      evidenceQualityRating: analysis.evidence_quality_rating ?? "MODERATE",
      multimodalConsistencyStatus: analysis.multimodal_consistency_status ?? "SINGLE_MODALITY",
      multimodalConflicts: analysis.multimodal_conflicts ?? [],
      imageFindings: analysis.image_findings ?? [],
      audioFindings: analysis.audio_findings ?? [],
      textFindings: analysis.text_findings ?? [],
      acousticEnergyBars: analysis.acoustic_energy_bars ?? [],
      hotspotRiskLevel: analysis.hotspot_risk_level ?? "BASELINE",
      nearestReserveName: data.nearest_reserve_name || ctx.zone.name,
      nearestReserveDistanceKm: data.nearest_reserve_distance_km ?? ctx.distanceKm,
      pipelineStagesExecuted: analysis.pipeline_stages_executed ?? []
    }
  };

  const evidenceLog: EvidenceLogRecord = {
    reportId: log.report_id,
    observationId: log.observation_id,
    modelIdentifier: log.model_identifier,
    schemaVersion: log.schema_version || "echoearth-v2.0",
    requestTimestampIso: log.request_timestamp_iso,
    responseTimestampIso: log.response_timestamp_iso,
    latencyMs: log.latency_ms,
    status: log.processing_status,
    category: log.structured_category,
    confidencePercent: log.confidence_percent,
    evidenceQualityScore: log.evidence_quality_score ?? observation.intelligence.evidenceQualityScore,
    multimodalStatus: log.multimodal_status ?? observation.intelligence.multimodalConsistencyStatus,
    rawJsonResponse: log.raw_json_response,
    rationale: log.rationale,
    limitations: log.limitations,
    hasPhotoPayload: log.has_photo_payload,
    hasAudioPayload: log.has_audio_payload,
    validationResult: "PASSED_STAGE4_FUSION_GATE",
    errorMessage: log.error_message || undefined,
    dataOrigin: "LIVE_GEMINI"
  };

  return { observation, evidenceLog };
}

export async function comparePhotosViaApi(params: {
  siteContext: string;
  beforeFile: File;
  afterFile: File;
}): Promise<ChangeDetectionReport> {
  const clientMetrics = await computeClientChangeMetrics(params.beforeFile, params.afterFile);
  const form = new FormData();
  form.append("site_context", params.siteContext);
  form.append("before_photo", params.beforeFile);
  form.append("after_photo", params.afterFile);

  const res = await fetch(`${customApiBase}/api/change-detect`, {
    method: "POST",
    body: form
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.detail || `Change detection endpoint returned HTTP ${res.status}`);
  }

  const data = await res.json();
  return {
    siteContext: data.site_context,
    modelIdentifier: data.model_identifier,
    schemaVersion: data.schema_version,
    vegetationChangeSummary: data.vegetation_change_summary,
    waterOrLandCoverChange: data.water_or_land_cover_change,
    lightingWeatherCameraConfounders: data.lighting_weather_camera_confounders,
    changeSignificance: data.change_significance,
    limitations: data.limitations,
    beforeDimensions: data.before_dimensions || clientMetrics.beforeDimensions,
    afterDimensions: data.after_dimensions || clientMetrics.afterDimensions,
    greenCanopyIndexDelta: clientMetrics.greenCanopyIndexDelta,
    brightnessDelta: clientMetrics.brightnessDelta,
    structuralChangePercent: clientMetrics.structuralChangePercent,
    latencyMs: data.latency_ms,
    isLiveGemini: true,
    requiresHumanReview: true
  };
}

export async function synthesizeBriefViaApi(
  pattern: RecurringPattern,
  supporting: ObservationRecord[]
): Promise<TrilingualBrief> {
  const res = await fetch(`${customApiBase}/api/memory/synthesize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      pattern_id: pattern.id,
      pattern_title: pattern.title,
      region: pattern.region,
      category: pattern.category,
      supporting_summaries: supporting.map((o) => `${o.id}: ${o.evidenceSummary}`)
    })
  });
  if (!res.ok) {
    throw new Error(`Synthesis request failed with HTTP ${res.status}`);
  }
  return res.json();
}

export async function submitReviewCorrectionViaApi(params: {
  observationId: string;
  originalCategory: ObservationCategory;
  correctedCategory: ObservationCategory;
  reviewStatus: ReviewStatus;
  reviewerNote?: string;
  evidenceQualityScore: number;
}): Promise<ReviewCorrectionRecord | null> {
  try {
    const res = await fetch(
      `${customApiBase}/api/observations/${encodeURIComponent(params.observationId)}/correction`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          original_category: params.originalCategory,
          corrected_category: params.correctedCategory,
          review_status: params.reviewStatus,
          reviewer_note: params.reviewerNote || null,
          evidence_quality_score: params.evidenceQualityScore
        })
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return {
      id: data.correction_id,
      observationId: data.observation_id,
      originalCategory: data.original_category,
      correctedCategory: data.corrected_category,
      reviewStatus: data.review_status,
      reviewerNote: params.reviewerNote || "",
      evidenceQualityScore: params.evidenceQualityScore,
      eligibleForActiveLearning: Boolean(data.eligible_for_active_learning),
      modelIdentifier: "gemini-2.5-flash",
      schemaVersion: data.schema_version,
      recordedAtIso: data.recorded_at_iso
    };
  } catch {
    return null;
  }
}
