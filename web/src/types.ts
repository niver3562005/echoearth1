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
  | "NEEDS_MORE_EVIDENCE"
  | "DISMISSED";

export type DataOrigin = "LIVE_GEMINI" | "CONTROLLED_SAMPLE" | "MANUAL_FALLBACK";

export type EvidenceQualityRating = "HIGH" | "MODERATE" | "LOW" | "INSUFFICIENT";

export type MultimodalConsistencyStatus =
  | "SUPPORTED"
  | "PARTIALLY_SUPPORTED"
  | "CONTRADICTORY"
  | "SINGLE_MODALITY";

export type HotspotRiskLevel = "BASELINE" | "ELEVATED" | "HIGH_REVIEW_PRIORITY";

export interface IntelligenceBreakdown {
  schemaVersion: string;
  evidenceQualityScore: number;
  evidenceQualityRating: EvidenceQualityRating;
  multimodalConsistencyStatus: MultimodalConsistencyStatus;
  multimodalConflicts: string[];
  imageFindings: string[];
  audioFindings: string[];
  textFindings: string[];
  acousticEnergyBars: number[];
  hotspotRiskLevel: HotspotRiskLevel;
  nearestReserveName: string;
  nearestReserveDistanceKm: number;
  pipelineStagesExecuted: string[];
}

export interface ObservationRecord {
  id: string;
  title: string;
  description: string;
  languageCode: "EN" | "SI" | "TA";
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
  audioDurationSec?: number;
  photoPreviewUrl?: string;
  audioPreviewUrl?: string;
  photoStorageUrl?: string;
  photoStoragePath?: string;
  audioStorageUrl?: string;
  audioStoragePath?: string;
  storedInFirestore?: boolean;
  storedInSql?: boolean;
  reviewerNote?: string;
  dismissReason?: string;
  reviewedBy?: string;
  reviewedAtIso?: string;
  intelligence: IntelligenceBreakdown;
}

export interface EvidenceLogRecord {
  reportId: string;
  observationId: string;
  modelIdentifier: string;
  schemaVersion: string;
  requestTimestampIso: string;
  responseTimestampIso: string;
  latencyMs: number;
  status: "SUCCESS" | "FAILED" | "INCOMPLETE" | "CONTROLLED_BASELINE" | "SKIPPED_TEST";
  category: ObservationCategory;
  confidencePercent: number;
  evidenceQualityScore: number;
  multimodalStatus: MultimodalConsistencyStatus;
  rawJsonResponse: string;
  rationale: string;
  limitations: string;
  hasPhotoPayload: boolean;
  hasAudioPayload: boolean;
  validationResult: string;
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
  reviewStatus: ReviewStatus;
  dataOrigin: DataOrigin;
  sharedCategories?: ObservationCategory[];
  associationReasons?: string[];
  sharedKeywords?: string[];
  spanDays?: number;
  earliestIso?: string;
  latestIso?: string;
  pairwiseLinks?: MemoryAssociationLink[];
  timeline?: MemoryTimelineEvent[];
}

export interface MemoryAssociationLink {
  sourceId: string;
  targetId: string;
  distanceKm: number;
  timeDeltaHours: number;
  sharedCategory: boolean;
  sharedKeywords: string[];
  reasonSummary: string;
}

export interface MemoryTimelineEvent {
  observationId: string;
  title: string;
  siteName: string;
  district: string;
  latitude: number;
  longitude: number;
  category: ObservationCategory;
  reviewStatus: ReviewStatus;
  dataOrigin: DataOrigin;
  createdEpochMs: number;
  timestampIso: string;
  evidenceSnippet: string;
}

export interface HotspotRiskIndicator {
  corridorName: string;
  designation: string;
  riskLevel: HotspotRiskLevel;
  recent7dCount: number;
  previous7dCount: number;
  frequencyDeltaLabel: string;
  supportingObservationIds: string[];
  rationale: string;
  advisoryDisclaimer: string;
}

export interface ChangeDetectionReport {
  siteContext: string;
  modelIdentifier: string;
  schemaVersion: string;
  vegetationChangeSummary: string;
  waterOrLandCoverChange: string;
  lightingWeatherCameraConfounders: string;
  changeSignificance: string;
  limitations: string;
  beforeDimensions: string;
  afterDimensions: string;
  greenCanopyIndexDelta: number;
  brightnessDelta: number;
  structuralChangePercent: number;
  latencyMs: number;
  isLiveGemini: boolean;
  requiresHumanReview: boolean;
}

export interface ReviewCorrectionRecord {
  id: string;
  observationId: string;
  originalCategory: ObservationCategory;
  correctedCategory: ObservationCategory;
  reviewStatus: ReviewStatus;
  reviewerNote: string;
  evidenceQualityScore: number;
  eligibleForActiveLearning: boolean;
  modelIdentifier: string;
  schemaVersion: string;
  recordedAtIso: string;
}

export interface AuditHistoryEntry {
  id: string;
  observationId: string;
  action: string;
  fromStatus: ReviewStatus;
  toStatus: ReviewStatus;
  note: string;
  reviewerName?: string | null;
  timestampIso: string;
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
  { label: string; shortLabel: string; color: string }
> = {
  possible_construction_machinery: {
    label: "Possible Construction / Machinery",
    shortLabel: "Machinery",
    color: "#F59E0B"
  },
  possible_vegetation_disturbance: {
    label: "Possible Vegetation Disturbance",
    shortLabel: "Vegetation",
    color: "#FB7185"
  },
  wildlife_bird_observation: {
    label: "Wildlife & Bird Observation",
    shortLabel: "Wildlife",
    color: "#10B981"
  },
  unusual_environmental_noise: {
    label: "Unusual Environmental Noise",
    shortLabel: "Acoustics",
    color: "#A855F7"
  },
  other_environmental_observation: {
    label: "Other Environmental Observation",
    shortLabel: "Other",
    color: "#38BDF8"
  }
};
