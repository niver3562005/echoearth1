import {
  AuditHistoryEntry,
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
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "";

let customApiBase = DEFAULT_API_BASE;

export function getApiBaseUrl(): string {
  return customApiBase || (typeof window !== "undefined" ? window.location.origin : "http://localhost:8000");
}

export function setApiBaseUrl(url: string): void {
  const cleaned = url.trim().replace(/\/$/, "");
  if (typeof window !== "undefined" && cleaned === window.location.origin) {
    customApiBase = "";
  } else {
    customApiBase = cleaned;
  }
}

export interface SqlCounts {
  observations: number;
  evidence_logs: number;
  audit_history: number;
  review_corrections: number;
  change_detections: number;
}

export interface ApiHealthStatus {
  online: boolean;
  schemaVersion?: string;
  geminiConfigured?: boolean;
  databaseId?: string;
  sqlConnected?: boolean;
  sqlEngine?: string;
  sqliteVersion?: string;
  dbPath?: string;
  sqlCounts?: SqlCounts;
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
      databaseId: data.firestore_database_id,
      sqlConnected: Boolean(data.sql_connected),
      sqlEngine: data.sql_engine,
      sqliteVersion: data.sqlite_version,
      dbPath: data.db_path,
      sqlCounts: data.counts
    };
  } catch {
    return { online: false };
  }
}

export async function fetchSqlHydrationData(): Promise<{
  observations: ObservationRecord[];
  evidenceLogs: EvidenceLogRecord[];
  auditHistory: AuditHistoryEntry[];
  corrections: ReviewCorrectionRecord[];
} | null> {
  try {
    const [obsRes, evdRes, audRes, corrRes] = await Promise.all([
      fetch(`${customApiBase}/api/observations`),
      fetch(`${customApiBase}/api/evidence-logs`),
      fetch(`${customApiBase}/api/audit-history`),
      fetch(`${customApiBase}/api/review-corrections`)
    ]);
    if (!obsRes.ok || !evdRes.ok || !audRes.ok || !corrRes.ok) return null;
    const [observations, evidenceLogs, auditHistory, corrections] = await Promise.all([
      obsRes.json(),
      evdRes.json(),
      audRes.json(),
      corrRes.json()
    ]);
    return { observations, evidenceLogs, auditHistory, corrections };
  } catch {
    return null;
  }
}

export interface AnalyzePayload {
  description: string;
  languageCode: ObservationRecord["languageCode"];
  selectedCategory?: ObservationCategory;
  latitude: number;
  longitude: number;
  siteName: string;
  district: string;
  photo?: File | null;
  audio?: Blob | null;
  audioDurationSec?: number;
  onUploadProgress?: (percent: number) => void;
}

export async function saveManualFallbackToSql(payload: AnalyzePayload): Promise<ObservationRecord | null> {
  try {
    const res = await fetch(`${customApiBase}/api/observations/manual`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: payload.description,
        language_code: payload.languageCode,
        selected_category: payload.selectedCategory || "other_environmental_observation",
        latitude: payload.latitude,
        longitude: payload.longitude,
        site_name: payload.siteName,
        district: payload.district,
        has_photo: Boolean(payload.photo),
        has_audio: Boolean(payload.audio),
        audio_duration_sec: payload.audioDurationSec || null
      })
    });
    if (!res.ok) return null;
    const obs: ObservationRecord = await res.json();
    if (payload.photo) obs.photoPreviewUrl = URL.createObjectURL(payload.photo);
    if (payload.audio) obs.audioPreviewUrl = URL.createObjectURL(payload.audio);
    return obs;
  } catch {
    return null;
  }
}

export async function analyzeObservationViaApi(payload: AnalyzePayload): Promise<{
  observation: ObservationRecord;
  evidenceLog: EvidenceLogRecord;
  storedInSql: boolean;
  storedInFirestore: boolean;
}> {
  const form = new FormData();
  form.append("description", payload.description);
  form.append("language_code", payload.languageCode);
  if (payload.selectedCategory) {
    form.append("selected_category", payload.selectedCategory);
  }
  form.append("latitude", String(payload.latitude));
  form.append("longitude", String(payload.longitude));
  form.append("site_name", payload.siteName);
  form.append("district", payload.district);
  if (payload.photo) {
    form.append("photo", payload.photo);
  }
  if (payload.audio) {
    const mime = (payload.audio.type || "").toLowerCase();
    const ext = mime.includes("mp4") || mime.includes("m4a")
      ? "m4a"
      : mime.includes("ogg")
        ? "ogg"
        : mime.includes("wav")
          ? "wav"
          : mime.includes("mpeg") || mime.includes("mp3")
            ? "mp3"
            : mime.includes("flac")
              ? "flac"
              : "webm";
    form.append("audio", payload.audio, `field_recording.${ext}`);
  }

  // Use XMLHttpRequest so upload progress % is real and 55s timeout is enforced cleanly
  const data = await new Promise<any>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${customApiBase}/api/analyze`);
    xhr.timeout = 55_000;

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && payload.onUploadProgress) {
        payload.onUploadProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    xhr.upload.onload = () => {
      if (payload.onUploadProgress) payload.onUploadProgress(100);
    };

    xhr.onload = () => {
      let parsed: any = {};
      try {
        parsed = JSON.parse(xhr.responseText || "{}");
      } catch {
        parsed = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(parsed);
        return;
      }
      const msg =
        parsed?.detail?.error ||
        (typeof parsed?.detail === "string" ? parsed.detail : null) ||
        `Backend returned HTTP ${xhr.status}`;
      const err = new Error(msg) as Error & { evidenceLogRaw?: any };
      err.evidenceLogRaw = parsed?.detail?.evidence_log;
      reject(err);
    };
    xhr.onerror = () => reject(new Error("Network connection to FastAPI backend failed."));
    xhr.ontimeout = () => reject(new Error("Gemini analysis timed out after 55 seconds."));
    xhr.send(form);
  });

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
    observedAtLabel: "Just now (Live Gemini · SQL Dev)",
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
    validationResult:
      log.processing_status === "SUCCESS"
        ? "PASSED_STAGE4_FUSION_GATE"
        : log.processing_status === "INCOMPLETE"
          ? "PARTIAL_FALLBACK_VALIDATED"
          : "FAILED_API_OR_VALIDATION",
    errorMessage: log.error_message || undefined,
    dataOrigin: "LIVE_GEMINI"
  };

  return {
    observation,
    evidenceLog,
    storedInSql: Boolean(data.stored_in_sql),
    storedInFirestore: Boolean(data.stored_in_firestore)
  };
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

export async function submitReviewDecisionToSql(params: {
  observationId: string;
  newStatus: ReviewStatus;
  correctedCategory: ObservationCategory;
  reviewerNote?: string;
  dismissReason?: string;
  reviewerId?: string;
  reviewerName?: string;
  isAuthorizedReviewer?: boolean;
  observationSnapshot: ObservationRecord;
}): Promise<AuditHistoryEntry | null> {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (params.isAuthorizedReviewer === false) {
      headers["X-EchoEarth-Role"] = "VISITOR";
    } else if (params.reviewerName || params.reviewerId) {
      headers["X-EchoEarth-Role"] = "AUTHORIZED_REVIEWER";
      headers["X-EchoEarth-Reviewer"] = params.reviewerName || params.reviewerId || "";
    }
    const res = await fetch(
      `${customApiBase}/api/observations/${encodeURIComponent(params.observationId)}/review`,
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({
          new_status: params.newStatus,
          corrected_category: params.correctedCategory,
          reviewer_note: params.reviewerNote || null,
          dismiss_reason: params.dismissReason || null,
          reviewer_id: params.reviewerId || null,
          reviewer_name: params.reviewerName || null,
          observation_snapshot: params.observationSnapshot
        })
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.audit_entry || null;
  } catch {
    return null;
  }
}

export async function submitReviewCorrectionViaApi(params: {
  observationId: string;
  originalCategory: ObservationCategory;
  correctedCategory: ObservationCategory;
  reviewStatus: ReviewStatus;
  reviewerNote?: string;
  reviewerId?: string;
  reviewerName?: string;
  isAuthorizedReviewer?: boolean;
  evidenceQualityScore: number;
}): Promise<ReviewCorrectionRecord | null> {
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (params.isAuthorizedReviewer === false) {
      headers["X-EchoEarth-Role"] = "VISITOR";
    } else if (params.reviewerName || params.reviewerId) {
      headers["X-EchoEarth-Role"] = "AUTHORIZED_REVIEWER";
      headers["X-EchoEarth-Reviewer"] = params.reviewerName || params.reviewerId || "";
    }
    const res = await fetch(
      `${customApiBase}/api/observations/${encodeURIComponent(params.observationId)}/correction`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          original_category: params.originalCategory,
          corrected_category: params.correctedCategory,
          review_status: params.reviewStatus,
          reviewer_note: params.reviewerNote || null,
          reviewer_id: params.reviewerId || null,
          reviewer_name: params.reviewerName || null,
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
