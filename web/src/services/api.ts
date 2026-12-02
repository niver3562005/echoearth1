import { EvidenceLogRecord, ObservationRecord, RecurringPattern, TrilingualBrief } from "../types";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:8000";

export interface AnalyzePayload {
  description: string;
  languageCode: ObservationRecord["languageCode"];
  latitude: number;
  longitude: number;
  siteName: string;
  district: string;
  photo?: File | null;
  audio?: Blob | null;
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

  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    body: form
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.detail?.error || errBody?.detail || `Backend returned HTTP ${res.status}`);
  }

  const data = await res.json();
  const analysis = data.analysis;
  const log = data.evidence_log;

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
    observedAtLabel: "Just now (Live API)",
    createdEpochMs: Date.now(),
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI",
    hasPhoto: Boolean(payload.photo),
    hasAudio: Boolean(payload.audio)
  };

  const evidenceLog: EvidenceLogRecord = {
    reportId: log.report_id,
    observationId: log.observation_id,
    modelIdentifier: log.model_identifier,
    requestTimestampIso: log.request_timestamp_iso,
    responseTimestampIso: log.response_timestamp_iso,
    latencyMs: log.latency_ms,
    status: log.processing_status,
    category: log.structured_category,
    confidencePercent: log.confidence_percent,
    rawJsonResponse: log.raw_json_response,
    rationale: log.rationale,
    limitations: log.limitations,
    hasPhotoPayload: log.has_photo_payload,
    hasAudioPayload: log.has_audio_payload,
    errorMessage: log.error_message || undefined,
    dataOrigin: "LIVE_GEMINI"
  };

  return { observation, evidenceLog };
}

export async function synthesizeBriefViaApi(
  pattern: RecurringPattern,
  supporting: ObservationRecord[]
): Promise<TrilingualBrief> {
  const res = await fetch(`${API_BASE}/api/memory/synthesize`, {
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
