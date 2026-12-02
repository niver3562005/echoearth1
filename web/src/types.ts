export type ObservationCategory =
  | "possible_construction_machinery"
  | "possible_vegetation_disturbance"
  | "wildlife_bird_observation"
  | "unusual_environmental_noise"
  | "other_environmental_observation";

export type ReviewStatus =
  | "PENDING_HUMAN_REVIEW"
  | "IN_REVIEW"
  | "HUMAN_VERIFIED"
  | "NEEDS_MORE_EVIDENCE";

export type DataOrigin = "LIVE_GEMINI" | "CONTROLLED_SAMPLE" | "MANUAL_FALLBACK";

export interface ObservationRecord {
  id: string;
  title: string;
  description: string;
  languageCode: "EN" | "SI" | "TA" | "EN / SI" | "EN / TA";
  category: ObservationCategory;
  confidencePercent: number;
  evidenceSummary: string;
  potentialConcern: string;
  limitations: string;
  suggestedNextStep: string;
  latitude: number;
  longitude: number;
  siteName: string;
  district: string;
  observedAtLabel: string;
  createdEpochMs: number;
  reviewStatus: ReviewStatus;
  dataOrigin: DataOrigin;
  hasPhoto: boolean;
  hasAudio: boolean;
  reviewerNote?: string;
}

export interface EvidenceLogRecord {
  reportId: string;
  observationId: string;
  modelIdentifier: string;
  requestTimestampIso: string;
  responseTimestampIso: string;
  latencyMs: number;
  status: "SUCCESS" | "FAILED" | "INCOMPLETE" | "CONTROLLED_BASELINE";
  category: ObservationCategory;
  confidencePercent: number;
  rawJsonResponse: string;
  rationale: string;
  limitations: string;
  hasPhotoPayload: boolean;
  hasAudioPayload: boolean;
  errorMessage?: string;
  dataOrigin: DataOrigin;
}

export interface RecurringPattern {
  id: string;
  title: string;
  category: ObservationCategory;
  region: string;
  radiusKm: number;
  dateWindow: string;
  confidenceLabel: string;
  summary: string;
  supportingObservationIds: string[];
  dataOrigin: DataOrigin;
}

export interface TrilingualBrief {
  pattern_id: string;
  model_identifier: string;
  corridor_assessment: string;
  measurable_conservation_outcome: string;
  advisory_en: string;
  advisory_si: string;
  advisory_ta: string;
  uncertainty_note: string;
}

export const CATEGORY_META: Record<
  ObservationCategory,
  { label: string; color: string }
> = {
  possible_construction_machinery: {
    label: "Possible Construction / Machinery",
    color: "#F59E0B"
  },
  possible_vegetation_disturbance: {
    label: "Possible Vegetation Disturbance",
    color: "#F87171"
  },
  wildlife_bird_observation: {
    label: "Wildlife & Bird Observation",
    color: "#22C55E"
  },
  unusual_environmental_noise: {
    label: "Unusual Environmental Noise",
    color: "#2DD4BF"
  },
  other_environmental_observation: {
    label: "Other Environmental Observation",
    color: "#38BDF8"
  }
};
