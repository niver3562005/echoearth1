import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  CheckCircle2,
  ClipboardCheck,
  Info,
  LayoutDashboard,
  Map as MapIcon,
  PlusCircle,
  X
} from "lucide-react";
import { AppSidebar, NavRoute } from "./components/AppSidebar";
import { ObservationDetailModal } from "./components/ObservationDetailModal";
import { TopNavigation } from "./components/TopNavigation";
import {
  CONTROLLED_SAMPLE_EVIDENCE,
  CONTROLLED_SAMPLE_OBSERVATIONS
} from "./data/corridors";
import { analyzeCorridorRisk, retrieveConservationContext } from "./data/intelligence";
import { buildEnvironmentalMemoryClusters } from "./data/memoryEngine";
import { resolveReviewerIdentity, validateReviewAction } from "./data/reviewFilter";
import { sanitizeTelemetryText } from "./data/evidenceHelpers";
import {
  SystemActivityInput,
  buildActivityNotifications
} from "./data/insightsEngine";
import {
  UserPreferences,
  loadUserPreferences,
  resetUserPreferences,
  saveUserPreferences
} from "./data/preferences";
import { OverviewPage } from "./pages/OverviewPage";
import type { SubmitAnalyzeResult } from "./pages/SubmitObservationPage";
import { ReportExportFormat } from "./data/hotspotAndTimeline";

const AcousticIntelligencePage = lazy(() =>
  import("./pages/AcousticIntelligencePage").then((m) => ({ default: m.AcousticIntelligencePage }))
);
const ChangeDetectionPage = lazy(() =>
  import("./pages/ChangeDetectionPage").then((m) => ({ default: m.ChangeDetectionPage }))
);
const ComparisonAndReportsPage = lazy(() =>
  import("./pages/ComparisonAndReportsPage").then((m) => ({ default: m.ComparisonAndReportsPage }))
);
const ConservationKnowledgePage = lazy(() =>
  import("./pages/ConservationKnowledgePage").then((m) => ({ default: m.ConservationKnowledgePage }))
);
const EvidenceCentrePage = lazy(() =>
  import("./pages/EvidenceCentrePage").then((m) => ({ default: m.EvidenceCentrePage }))
);
const InsightsPage = lazy(() =>
  import("./pages/InsightsPage").then((m) => ({ default: m.InsightsPage }))
);
const IntelligenceCentrePage = lazy(() =>
  import("./pages/IntelligenceCentrePage").then((m) => ({ default: m.IntelligenceCentrePage }))
);
const MapPage = lazy(() =>
  import("./pages/MapPage").then((m) => ({ default: m.MapPage }))
);
const MemoryPage = lazy(() =>
  import("./pages/MemoryPage").then((m) => ({ default: m.MemoryPage }))
);
const ReviewQueuePage = lazy(() =>
  import("./pages/ReviewQueuePage").then((m) => ({ default: m.ReviewQueuePage }))
);
const SettingsProfilePage = lazy(() =>
  import("./pages/SettingsProfilePage").then((m) => ({ default: m.SettingsProfilePage }))
);
const SubmitObservationPage = lazy(() =>
  import("./pages/SubmitObservationPage").then((m) => ({ default: m.SubmitObservationPage }))
);
import {
  ApiHealthStatus,
  analyzeObservationViaApi,
  checkBackendHealth,
  comparePhotosViaApi,
  fetchSqlHydrationData,
  getApiBaseUrl,
  saveManualFallbackToSql,
  setApiBaseUrl,
  submitReviewCorrectionViaApi,
  submitReviewDecisionToSql,
  synthesizeBriefViaApi
} from "./services/api";
import {
  FirebaseRuntimeStatus,
  getFirebaseRuntimeConfigMeta,
  loadWorkspaceFromFirestore,
  saveEvidenceLogToFirestore,
  saveObservationToFirestore,
  signInWithGoogleFirebase,
  signOutFirebase,
  subscribeToFirebaseAuth,
  syncMemoryPatternsToFirestore,
  updateReviewDecisionInFirestore,
  uploadEvidenceToFirebaseStorage
} from "./services/firebase";
import {
  AuditHistoryEntry,
  EvidenceLogRecord,
  ObservationCategory,
  ObservationRecord,
  ReviewCorrectionRecord,
  ReviewStatus,
  TrilingualBrief
} from "./types";

const VALID_ROUTES: NavRoute[] = [
  "overview",
  "map",
  "submit",
  "change",
  "acoustics",
  "memory",
  "intelligence",
  "conservation",
  "insights",
  "reports",
  "evidence",
  "review",
  "settings"
];

function parseHashRoute(): NavRoute {
  const clean = window.location.hash.replace(/^#\/?/, "").trim().toLowerCase();
  return VALID_ROUTES.includes(clean as NavRoute) ? (clean as NavRoute) : "overview";
}

function mergeObservations(
  primaryRows: ObservationRecord[],
  secondaryRows: ObservationRecord[]
): ObservationRecord[] {
  const byId = new Map<string, ObservationRecord>();
  primaryRows.forEach((o) => byId.set(o.id, o));
  secondaryRows.forEach((s) => {
    if (!byId.has(s.id)) {
      byId.set(s.id, s);
    }
  });
  return Array.from(byId.values()).sort((a, b) => b.createdEpochMs - a.createdEpochMs);
}

function mergeEvidenceLogs(
  primaryRows: EvidenceLogRecord[],
  secondaryRows: EvidenceLogRecord[]
): EvidenceLogRecord[] {
  const byId = new Map<string, EvidenceLogRecord>();
  primaryRows.forEach((l) => byId.set(l.reportId, l));
  secondaryRows.forEach((s) => {
    if (!byId.has(s.reportId)) {
      byId.set(s.reportId, s);
    }
  });
  return Array.from(byId.values());
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  primary.forEach((item) => map.set(item.id, item));
  secondary.forEach((item) => {
    if (!map.has(item.id)) map.set(item.id, item);
  });
  return Array.from(map.values());
}

export default function App() {
  const [route, setRouteState] = useState<NavRoute>(() => parseHashRoute());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [observations, setObservations] = useState<ObservationRecord[]>(
    CONTROLLED_SAMPLE_OBSERVATIONS
  );
  const [evidenceLogs, setEvidenceLogs] = useState<EvidenceLogRecord[]>(
    CONTROLLED_SAMPLE_EVIDENCE
  );
  const [selectedMapObs, setSelectedMapObs] = useState<ObservationRecord | null>(null);
  const [detailObservation, setDetailObservation] = useState<ObservationRecord | null>(null);
  const [reviewFocusId, setReviewFocusId] = useState<string | null>(null);

  const [auditHistory, setAuditHistory] = useState<AuditHistoryEntry[]>([]);
  const [corrections, setCorrections] = useState<ReviewCorrectionRecord[]>([]);
  const [briefByPattern, setBriefByPattern] = useState<Record<string, TrilingualBrief>>({});
  const [synthesizingId, setSynthesizingId] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    loadUserPreferences()
  );
  const [systemEvents, setSystemEvents] = useState<SystemActivityInput[]>([]);
  const [apiHealth, setApiHealth] = useState<ApiHealthStatus>({ online: false });
  const firebaseMeta = useMemo(() => getFirebaseRuntimeConfigMeta(), []);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseRuntimeStatus["user"]>(null);
  const [firebaseBusy, setFirebaseBusy] = useState(false);
  const [localReviewerAuthorized, setLocalReviewerAuthorized] = useState(true);
  const [localReviewerName, setLocalReviewerName] = useState(
    () => loadUserPreferences().reviewerDisplayName
  );

  const [toast, setToast] = useState<{ message: string; tone: "ok" | "warn" } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [docsOpen, setDocsOpen] = useState(false);
  const [apiUrlInput, setApiUrlInput] = useState(getApiBaseUrl());

  const pushSystemEvent = useCallback(
    (title: string, detail: string, tone: "ok" | "warn" | "info" = "info") => {
      const event: SystemActivityInput = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        detail,
        timestampIso: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
        tone
      };
      setSystemEvents((prev) => [event, ...prev].slice(0, 30));
    },
    []
  );

  const reviewerIdentity = useMemo(
    () =>
      resolveReviewerIdentity({
        firebaseConfigured: firebaseMeta.configured,
        firebaseUser,
        localReviewerAuthorized,
        localReviewerName: preferences.reviewerDisplayName || localReviewerName
      }),
    [
      firebaseMeta.configured,
      firebaseUser,
      localReviewerAuthorized,
      preferences.reviewerDisplayName,
      localReviewerName
    ]
  );

  const firebaseStatus: FirebaseRuntimeStatus = useMemo(
    () => ({
      configured: firebaseMeta.configured,
      projectId: firebaseMeta.projectId,
      databaseId: firebaseMeta.databaseId,
      storageBucket: firebaseMeta.storageBucket,
      emulatorHost: firebaseMeta.emulatorHost,
      user: firebaseUser
    }),
    [firebaseMeta, firebaseUser]
  );

  const showToast = useCallback((message: string, tone: "ok" | "warn" = "ok") => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4400);
  }, []);

  const handleUpdatePreferences = useCallback(
    (next: UserPreferences) => {
      const saved = saveUserPreferences(next);
      setPreferences(saved);
      setLocalReviewerName(saved.reviewerDisplayName);
    },
    []
  );

  const handleResetPreferences = useCallback(() => {
    const reset = resetUserPreferences();
    setPreferences(reset);
    setLocalReviewerName(reset.reviewerDisplayName);
    pushSystemEvent("Preferences Reset", "Restored default EchoEarth language, notification, and fallback coordinates.", "info");
    showToast("Preferences restored to defaults.", "ok");
  }, [pushSystemEvent, showToast]);

  const refreshBackendAndSql = useCallback(async () => {
    const health = await checkBackendHealth();
    setApiHealth(health);
    if (health.online) {
      pushSystemEvent(
        health.geminiConfigured ? "FastAPI + Gemini Online" : "FastAPI Online (Key Unset)",
        `Backend connected (${health.sqlEngine || "sqlite3"}: ${health.sqlCounts?.observations ?? 0} SQL row(s)).`,
        health.geminiConfigured ? "ok" : "warn"
      );
      const hydrated = await fetchSqlHydrationData();
      if (hydrated) {
        setObservations((prev) =>
          mergeObservations(
            prev.filter((o) => o.storedInFirestore),
            mergeObservations(hydrated.observations, CONTROLLED_SAMPLE_OBSERVATIONS)
          )
        );
        setEvidenceLogs((prev) =>
          mergeEvidenceLogs(
            prev.filter((l) => l.validationResult === "PERSISTED_IN_FIRESTORE"),
            mergeEvidenceLogs(hydrated.evidenceLogs, CONTROLLED_SAMPLE_EVIDENCE)
          )
        );
        setAuditHistory((prev) => mergeById(prev, hydrated.auditHistory));
        setCorrections((prev) => mergeById(prev, hydrated.corrections));
      }
    } else {
      pushSystemEvent(
        "Standalone Fallback Active",
        "FastAPI backend unreachable on configured port; running with local/Firestore state.",
        "info"
      );
    }
    return health;
  }, [pushSystemEvent]);

  useEffect(() => {
    refreshBackendAndSql();
  }, [refreshBackendAndSql]);

  // Stage 4: Subscribe to Firebase Auth & hydrate persisted Firestore observations across refresh
  useEffect(() => {
    const unsubscribe = subscribeToFirebaseAuth(async (user) => {
      setFirebaseUser(user);
      if (!user) return;
      try {
        const fsData = await loadWorkspaceFromFirestore(user.uid);
        setObservations((prev) => mergeObservations(fsData.observations, prev));
        setEvidenceLogs((prev) => mergeEvidenceLogs(fsData.evidenceLogs, prev));
        setAuditHistory((prev) => mergeById(fsData.auditHistory, prev));
        setCorrections((prev) => mergeById(fsData.corrections, prev));
        if (fsData.observations.length > 0) {
          pushSystemEvent(
            "Cloud Firestore Restored",
            `Loaded ${fsData.observations.length} observation(s) and ${fsData.evidenceLogs.length} evidence log(s) for ${user.email || user.uid}.`,
            "ok"
          );
          showToast(
            `Restored ${fsData.observations.length} persisted observation(s) from Cloud Firestore`,
            "ok"
          );
        }
      } catch (err) {
        showToast(
          err instanceof Error
            ? `Firestore load warning: ${err.message}`
            : "Failed to load saved reports from Firestore.",
          "warn"
        );
      }
    });
    return () => unsubscribe();
  }, [pushSystemEvent, showToast]);

  const handleFirebaseSignIn = async () => {
    setFirebaseBusy(true);
    try {
      const user = await signInWithGoogleFirebase();
      if (user) {
        showToast(`Signed in to Firebase as ${user.displayName || user.email}`, "ok");
      }
    } catch (err) {
      showToast(
        err instanceof Error ? `Google Sign-In failed: ${err.message}` : "Google Sign-In failed.",
        "warn"
      );
    } finally {
      setFirebaseBusy(false);
    }
  };

  const handleFirebaseSignOut = async () => {
    setFirebaseBusy(true);
    try {
      await signOutFirebase();
      showToast("Signed out of Firebase cloud sync.", "warn");
    } finally {
      setFirebaseBusy(false);
    }
  };

  const navigate = (nextRoute: NavRoute) => {
    setRouteState(nextRoute);
    const targetHash = `#/${nextRoute}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = "#/overview";
    }
    const onHashChange = () => {
      setRouteState(parseHashRoute());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Stage 6: Live dynamic clustering across saved observations (no hardcoded connections)
  const patterns = useMemo(
    () =>
      buildEnvironmentalMemoryClusters(observations, {
        maxRadiusKm: 10,
        maxWindowDays: 30,
        includeControlledSamples: true
      }),
    [observations]
  );

  const recurringIds = useMemo(
    () => new Set(patterns.flatMap((p) => p.supportingObservationIds)),
    [patterns]
  );

  const hotspots = useMemo(() => analyzeCorridorRisk(observations), [observations]);

  const searchedObservations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return observations;
    return observations.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.title.toLowerCase().includes(q) ||
        o.description.toLowerCase().includes(q) ||
        o.siteName.toLowerCase().includes(q) ||
        o.district.toLowerCase().includes(q) ||
        o.intelligence.nearestReserveName.toLowerCase().includes(q)
    );
  }, [observations, searchQuery]);

  const pendingObservations = useMemo(
    () =>
      observations.filter(
        (o) =>
          o.reviewStatus === "PENDING_HUMAN_REVIEW" ||
          o.reviewStatus === "IN_REVIEW" ||
          o.reviewStatus === "NEEDS_MORE_EVIDENCE"
      ),
    [observations]
  );

  const activityFeed = useMemo(
    () =>
      buildActivityNotifications({
        observations,
        evidenceLogs,
        auditHistory,
        systemEvents,
        preferences
      }),
    [observations, evidenceLogs, auditHistory, systemEvents, preferences]
  );

  // Stage 3 + Stage 4: Gemini Analysis + Firebase Storage Upload + Cloud Firestore Persistence
  const handleAnalyzeSubmit = async (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    selectedCategory: ObservationCategory;
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
    onUploadProgress: (pct: number) => void;
  }): Promise<SubmitAnalyzeResult> => {
    try {
      const result = await analyzeObservationViaApi(payload);
      let finalObs = result.observation;
      let storedInFirestore = result.storedInFirestore;

      if (firebaseUser) {
        try {
          const uploaded = await uploadEvidenceToFirebaseStorage({
            uid: firebaseUser.uid,
            observationId: finalObs.id,
            photo: payload.photo,
            audio: payload.audio
          });
          finalObs = {
            ...finalObs,
            photoStorageUrl: uploaded.photoStorageUrl,
            photoStoragePath: uploaded.photoStoragePath,
            audioStorageUrl: uploaded.audioStorageUrl,
            audioStoragePath: uploaded.audioStoragePath,
            photoPreviewUrl: uploaded.photoStorageUrl || finalObs.photoPreviewUrl,
            audioPreviewUrl: uploaded.audioStorageUrl || finalObs.audioPreviewUrl,
            storedInFirestore: true
          };
          await saveObservationToFirestore({
            uid: firebaseUser.uid,
            observation: finalObs,
            evidenceLog: result.evidenceLog
          });
          storedInFirestore = true;

          const updatedClusters = buildEnvironmentalMemoryClusters([finalObs, ...observations], {
            maxRadiusKm: 10,
            maxWindowDays: 30,
            includeControlledSamples: false
          });
          await syncMemoryPatternsToFirestore(firebaseUser.uid, updatedClusters);
        } catch (fsErr) {
          showToast(
            fsErr instanceof Error
              ? `Saved to SQL, but Firestore/Storage sync failed: ${fsErr.message}`
              : "Firestore sync failed.",
            "warn"
          );
        }
      }

      setObservations((prev) => [finalObs, ...prev]);
      setEvidenceLogs((prev) => [result.evidenceLog, ...prev]);
      checkBackendHealth().then(setApiHealth);
      showToast(
        storedInFirestore
          ? `Live Gemini report ${finalObs.id} persisted to Cloud Firestore + Storage`
          : `Live Gemini analysis saved to SQL as ${finalObs.id}`,
        "ok"
      );
      return {
        observation: finalObs,
        reportId: result.evidenceLog.reportId,
        storedInSql: result.storedInSql,
        storedInFirestore
      };
    } catch (err: any) {
      const rawLog = err?.evidenceLogRaw;
      if (rawLog && rawLog.report_id) {
        const failedLog: EvidenceLogRecord = {
          reportId: rawLog.report_id,
          observationId: rawLog.observation_id,
          modelIdentifier: rawLog.model_identifier,
          schemaVersion: rawLog.schema_version || "echoearth-v2.0",
          requestTimestampIso: rawLog.request_timestamp_iso,
          responseTimestampIso: rawLog.response_timestamp_iso,
          latencyMs: rawLog.latency_ms,
          status: rawLog.processing_status || "FAILED",
          category: rawLog.structured_category || "other_environmental_observation",
          confidencePercent: 0,
          evidenceQualityScore: rawLog.evidence_quality_score ?? 0,
          multimodalStatus: rawLog.multimodal_status || "SINGLE_MODALITY",
          rawJsonResponse: sanitizeTelemetryText(rawLog.raw_json_response || ""),
          rationale: rawLog.rationale || "Analysis failed.",
          limitations: rawLog.limitations || "Gemini error occurred.",
          hasPhotoPayload: Boolean(rawLog.has_photo_payload),
          hasAudioPayload: Boolean(rawLog.has_audio_payload),
          validationResult: "FAILED_API_OR_VALIDATION",
          errorMessage: sanitizeTelemetryText(
            rawLog.error_message || (err instanceof Error ? err.message : "Analysis failed")
          ),
          dataOrigin: "LIVE_GEMINI"
        };
        setEvidenceLogs((prev) => [failedLog, ...prev]);
        if (firebaseUser) {
          saveEvidenceLogToFirestore(firebaseUser.uid, failedLog).catch(() => {});
        }
      }
      throw err;
    }
  };

  // Manual Fallback (Firestore + Storage if signed in, else SQL Dev DB or browser session)
  const handleSaveManualFallback = async (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    selectedCategory: ObservationCategory;
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
  }): Promise<ObservationRecord> => {
    const sqlSaved = await saveManualFallbackToSql(payload);
    const ctx = retrieveConservationContext(payload.latitude, payload.longitude);

    let record: ObservationRecord =
      sqlSaved || {
        id: `OBS-MAN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        title: payload.description.slice(0, 64) || "Manual fallback field report",
        description: payload.description,
        languageCode: payload.languageCode,
        category: payload.selectedCategory,
        confidencePercent: 0,
        evidenceSummary:
          "Saved without AI inference; human reviewer inspection required.",
        potentialConcern: "Unclassified — awaiting human reviewer inspection.",
        limitations: "No AI classification applied.",
        suggestedNextStep: "Inspect original photo, audio, and GPS coordinates directly.",
        latitude: payload.latitude,
        longitude: payload.longitude,
        siteName: payload.siteName,
        district: payload.district,
        observedAtLabel: firebaseUser ? "Just now (Firestore)" : "Just now (Browser Dev Fallback)",
        createdEpochMs: Date.now(),
        reviewStatus: "PENDING_HUMAN_REVIEW",
        dataOrigin: "MANUAL_FALLBACK",
        hasPhoto: Boolean(payload.photo),
        hasAudio: Boolean(payload.audio),
        audioDurationSec: payload.audioDurationSec || undefined,
        photoPreviewUrl: payload.photo ? URL.createObjectURL(payload.photo) : undefined,
        audioPreviewUrl: payload.audio ? URL.createObjectURL(payload.audio) : undefined,
        intelligence: {
          schemaVersion: "echoearth-v2.0",
          evidenceQualityScore: 30,
          evidenceQualityRating: "LOW",
          multimodalConsistencyStatus: "SINGLE_MODALITY",
          multimodalConflicts: [],
          imageFindings: [],
          audioFindings: [],
          textFindings: [payload.description],
          acousticEnergyBars: [],
          hotspotRiskLevel: "BASELINE",
          nearestReserveName: ctx.zone.name,
          nearestReserveDistanceKm: ctx.distanceKm,
          pipelineStagesExecuted: ["Manual Draft Saved"]
        }
      };

    if (firebaseUser) {
      try {
        const uploaded = await uploadEvidenceToFirebaseStorage({
          uid: firebaseUser.uid,
          observationId: record.id,
          photo: payload.photo,
          audio: payload.audio
        });
        record = {
          ...record,
          photoStorageUrl: uploaded.photoStorageUrl,
          photoStoragePath: uploaded.photoStoragePath,
          audioStorageUrl: uploaded.audioStorageUrl,
          audioStoragePath: uploaded.audioStoragePath,
          photoPreviewUrl: uploaded.photoStorageUrl || record.photoPreviewUrl,
          audioPreviewUrl: uploaded.audioStorageUrl || record.audioPreviewUrl,
          storedInFirestore: true
        };
        await saveObservationToFirestore({
          uid: firebaseUser.uid,
          observation: record
        });
        showToast(`Saved ${record.id} to Cloud Firestore + Storage`, "ok");
      } catch (err) {
        showToast(
          err instanceof Error ? `Firestore save warning: ${err.message}` : "Firestore save failed.",
          "warn"
        );
      }
    } else if (sqlSaved) {
      showToast(`Saved ${record.id} to SQL Development DB`, "ok");
    } else {
      showToast(`Saved ${record.id} in local browser session`, "warn");
    }

    setObservations((prev) => [record, ...prev]);
    checkBackendHealth().then(setApiHealth);
    return record;
  };

  const handleConfirmReviewStatus = async (params: {
    observationId: string;
    newStatus: ReviewStatus;
    correctedCategory: ObservationCategory;
    note: string;
    dismissReason?: string;
  }) => {
    const target = observations.find((o) => o.id === params.observationId);
    if (!target) return;

    const validation = validateReviewAction({
      observation: target,
      newStatus: params.newStatus,
      note: params.note,
      dismissReason: params.dismissReason,
      reviewer: reviewerIdentity
    });
    if (!validation.ok) {
      showToast(validation.error, "warn");
      return;
    }

    const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const reviewerLabel = reviewerIdentity.reviewerEmail
      ? `${reviewerIdentity.reviewerName} (${reviewerIdentity.reviewerEmail})`
      : reviewerIdentity.reviewerName;

    const backendAudit = await submitReviewDecisionToSql({
      observationId: params.observationId,
      newStatus: params.newStatus,
      correctedCategory: params.correctedCategory,
      reviewerNote: params.note,
      dismissReason: params.dismissReason,
      reviewerId: reviewerIdentity.reviewerId,
      reviewerName: reviewerLabel,
      isAuthorizedReviewer: reviewerIdentity.authorized,
      observationSnapshot: target
    });

    const baseAuditNote =
      params.dismissReason || params.note || "Reviewer decision recorded";
    const attributedNote = `[Reviewer: ${reviewerLabel}] ${baseAuditNote}`.slice(0, 500);

    const historyItem: AuditHistoryEntry = backendAudit || {
      id: `AUD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      observationId: params.observationId,
      action:
        params.newStatus === "HUMAN_VERIFIED"
          ? "HUMAN_VERIFIED"
          : params.newStatus === "DISMISSED"
            ? "DISMISSED"
            : params.newStatus === "IN_REVIEW"
              ? "IN_REVIEW"
              : "EVIDENCE_REQUESTED",
      fromStatus: target.reviewStatus,
      toStatus: params.newStatus,
      note: attributedNote,
      reviewerName: reviewerLabel,
      timestampIso: nowIso
    };

    const backendCorrection = await submitReviewCorrectionViaApi({
      observationId: params.observationId,
      originalCategory: target.category,
      correctedCategory: params.correctedCategory,
      reviewStatus: params.newStatus,
      reviewerNote: params.dismissReason || params.note,
      reviewerId: reviewerIdentity.reviewerId,
      reviewerName: reviewerLabel,
      isAuthorizedReviewer: reviewerIdentity.authorized,
      evidenceQualityScore: target.intelligence.evidenceQualityScore
    });

    const correctionRecord: ReviewCorrectionRecord = backendCorrection || {
      id: `CORR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      observationId: params.observationId,
      originalCategory: target.category,
      correctedCategory: params.correctedCategory,
      reviewStatus: params.newStatus,
      reviewerNote: attributedNote,
      evidenceQualityScore: target.intelligence.evidenceQualityScore,
      eligibleForActiveLearning: params.newStatus === "HUMAN_VERIFIED",
      modelIdentifier: "local-review-ledger",
      schemaVersion: "echoearth-v2.0",
      recordedAtIso: nowIso
    };

    let syncedToFirestore = false;
    if (firebaseUser && !params.observationId.startsWith("OBS-SL-")) {
      try {
        await updateReviewDecisionInFirestore({
          uid: firebaseUser.uid,
          observationId: params.observationId,
          originalCategory: target.category,
          correctedCategory: params.correctedCategory,
          fromStatus: target.reviewStatus,
          newStatus: params.newStatus,
          reviewerNote: params.note,
          dismissReason: params.dismissReason,
          evidenceQualityScore: target.intelligence.evidenceQualityScore,
          auditEntry: historyItem,
          correctionRecord
        });
        syncedToFirestore = true;
      } catch (err) {
        showToast(
          err instanceof Error ? `Firestore review sync failed: ${err.message}` : "Firestore error",
          "warn"
        );
      }
    }

    setObservations((prev) =>
      prev.map((o) =>
        o.id === params.observationId
          ? {
              ...o,
              category: params.correctedCategory,
              reviewStatus: params.newStatus,
              reviewerNote: params.note || o.reviewerNote,
              dismissReason: params.dismissReason || o.dismissReason,
              reviewedBy: reviewerLabel,
              reviewedAtIso: nowIso
            }
          : o
      )
    );
    setAuditHistory((prev) => [historyItem, ...prev]);
    setCorrections((prev) => [correctionRecord, ...prev]);
    checkBackendHealth().then(setApiHealth);

    showToast(
      `Updated ${params.observationId} -> ${params.newStatus}${
        syncedToFirestore ? " (Firestore)" : backendAudit ? " (SQL)" : ""
      }`,
      params.newStatus === "HUMAN_VERIFIED" ? "ok" : "warn"
    );
  };

  const handleSynthesizeBrief = async (patternId: string) => {
    const pat = patterns.find((p) => p.id === patternId);
    if (!pat) return;
    setSynthesizingId(patternId);
    try {
      const supporting = observations.filter((o) => pat.supportingObservationIds.includes(o.id));
      const brief = await synthesizeBriefViaApi(pat, supporting);
      setBriefByPattern((prev) => ({ ...prev, [patternId]: brief }));
      showToast(`Live Gemini trilingual brief synthesized for ${patternId}`, "ok");
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Brief synthesis failed (${err.message}). Configure GEMINI_API_KEY in FastAPI backend.`
          : "Brief synthesis failed.",
        "warn"
      );
    } finally {
      setSynthesizingId(null);
    }
  };

  const openObservationInQueue = (obs: ObservationRecord) => {
    setDetailObservation(null);
    setReviewFocusId(obs.id);
    navigate("review");
  };

  const openObservationOnMap = (obs: ObservationRecord) => {
    setDetailObservation(null);
    setSelectedMapObs(obs);
    navigate("map");
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-transparent text-[#F1F5F9]">
      <AppSidebar
        activeRoute={route}
        onSelectRoute={navigate}
        pendingReviewCount={pendingObservations.length}
        apiHealth={apiHealth}
        firebaseStatus={firebaseStatus}
        firebaseBusy={firebaseBusy}
        onFirebaseSignIn={handleFirebaseSignIn}
        onFirebaseSignOut={handleFirebaseSignOut}
        onOpenDocs={() => setDocsOpen(true)}
        onOpenSettings={() => navigate("settings")}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-[250px]">
        <TopNavigation
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          pendingObservations={pendingObservations}
          activityFeed={activityFeed}
          observations={observations}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onNavigate={navigate}
          onInspectObservation={(obs) => setDetailObservation(obs)}
        />

        <main className="mx-auto w-full max-w-[1680px] px-5 pb-24 pt-7 sm:px-8 lg:px-10 xl:px-12 lg:pb-12">
          <Suspense
            fallback={
              <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-8 text-center text-sm text-[#94A3B8]">
                Loading EchoEarth view…
              </div>
            }
          >
          {route === "overview" && (
            <OverviewPage
              observations={searchedObservations}
              patterns={patterns}
              hotspots={hotspots}
              firebaseStatus={firebaseStatus}
              onNavigate={navigate}
              onSelectObservation={openObservationOnMap}
              onOpenDetails={(obs) => setDetailObservation(obs)}
              onOpenInReview={openObservationInQueue}
            />
          )}

          {route === "map" && (
            <MapPage
              observations={searchedObservations}
              recurringIds={recurringIds}
              selectedObservation={selectedMapObs}
              onSelectObservation={setSelectedMapObs}
              onOpenObservationDetails={(obs) => setDetailObservation(obs)}
              onOpenInReviewQueue={openObservationInQueue}
            />
          )}

          {route === "submit" && (
            <SubmitObservationPage
              apiHealth={apiHealth}
              firebaseStatus={firebaseStatus}
              onFirebaseSignIn={handleFirebaseSignIn}
              onSubmitAnalyze={handleAnalyzeSubmit}
              onSaveManualFallback={handleSaveManualFallback}
              defaultLanguage={preferences.preferredLanguage}
              defaultLocation={{
                latitude: preferences.defaultLatitude,
                longitude: preferences.defaultLongitude,
                siteName: preferences.defaultSiteName,
                district: preferences.defaultDistrict
              }}
              onOpenDetails={(obs) => setDetailObservation(obs)}
              onInspectObservation={openObservationInQueue}
            />
          )}

          {route === "change" && (
            <ChangeDetectionPage onComparePhotos={comparePhotosViaApi} />
          )}

          {route === "acoustics" && (
            <AcousticIntelligencePage
              observations={searchedObservations}
              onInspectObservation={(obs) => setDetailObservation(obs)}
            />
          )}

          {route === "memory" && (
            <MemoryPage
              observations={searchedObservations}
              hotspots={hotspots}
              briefByPattern={briefByPattern}
              synthesizingId={synthesizingId}
              onSynthesizeBrief={handleSynthesizeBrief}
              onInspectObservation={(obs) => setDetailObservation(obs)}
            />
          )}

          {route === "intelligence" && (
            <IntelligenceCentrePage
              observations={searchedObservations}
              onComparePhotos={comparePhotosViaApi}
            />
          )}

          {route === "conservation" && <ConservationKnowledgePage />}

          {route === "insights" && (
            <InsightsPage
              observations={searchedObservations}
              activityFeed={activityFeed}
              defaultIncludeSamples={preferences.includeSamplesInAnalytics}
              onInspectObservation={(obs) => setDetailObservation(obs)}
              onNavigate={navigate}
            />
          )}

          {route === "reports" && (
            <ComparisonAndReportsPage
              observations={searchedObservations}
              defaultIncludeSamples={preferences.includeSamplesInAnalytics}
              onInspectObservation={(obs) => setDetailObservation(obs)}
              onReportDownloaded={(filename: string, format: ReportExportFormat, includedCount: number) => {
                pushSystemEvent(
                  "Environmental Report Exported",
                  `Generated ${filename} (${format.toUpperCase()}) summarizing ${includedCount} observation(s).`,
                  "ok"
                );
                showToast(`Downloaded ${filename} (${includedCount} observation(s))`, "ok");
              }}
            />
          )}

          {route === "evidence" && (
            <EvidenceCentrePage
              evidenceLogs={evidenceLogs}
              observations={observations}
              onOpenObservationDetails={(obs) => setDetailObservation(obs)}
              onOpenInReviewQueue={openObservationInQueue}
            />
          )}

          {route === "review" && (
            <ReviewQueuePage
              observations={searchedObservations}
              initialSelectedId={reviewFocusId}
              auditHistory={auditHistory}
              corrections={corrections}
              reviewer={reviewerIdentity}
              firebaseConfigured={firebaseMeta.configured}
              onFirebaseSignIn={handleFirebaseSignIn}
              localReviewerName={localReviewerName}
              onAuthorizeLocalReviewer={(name) => {
                setLocalReviewerName(name);
                setLocalReviewerAuthorized(true);
                handleUpdatePreferences({ ...preferences, reviewerDisplayName: name });
                pushSystemEvent("Reviewer Authorized", `Authorized local reviewer session: ${name}.`, "ok");
                showToast(`Authorized reviewer session active: ${name}`, "ok");
              }}
              onRevokeLocalReviewer={() => {
                setLocalReviewerAuthorized(false);
                pushSystemEvent("Reviewer Locked", "Switched reviewer console to Read-Only Visitor mode.", "warn");
                showToast("Switched to Read-Only Visitor mode.", "warn");
              }}
              onConfirmStatus={handleConfirmReviewStatus}
            />
          )}

          {route === "settings" && (
            <SettingsProfilePage
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              onResetPreferences={handleResetPreferences}
              firebaseStatus={firebaseStatus}
              firebaseBusy={firebaseBusy}
              onFirebaseSignIn={handleFirebaseSignIn}
              onFirebaseSignOut={handleFirebaseSignOut}
              reviewer={reviewerIdentity}
              onAuthorizeLocalReviewer={(name) => {
                setLocalReviewerName(name);
                setLocalReviewerAuthorized(true);
                handleUpdatePreferences({ ...preferences, reviewerDisplayName: name });
                pushSystemEvent("Reviewer Authorized", `Authorized local reviewer session: ${name}.`, "ok");
                showToast(`Authorized reviewer session active: ${name}`, "ok");
              }}
              onRevokeLocalReviewer={() => {
                setLocalReviewerAuthorized(false);
                pushSystemEvent("Reviewer Locked", "Switched reviewer console to Read-Only Visitor mode.", "warn");
                showToast("Switched to Read-Only Visitor mode.", "warn");
              }}
              apiHealth={apiHealth}
              apiBaseUrl={apiUrlInput}
              onSaveAndTestBackend={async (nextUrl) => {
                setApiUrlInput(nextUrl);
                setApiBaseUrl(nextUrl);
                const health = await refreshBackendAndSql();
                showToast(
                  health.online
                    ? `Connected to EchoEarth API (${health.geminiConfigured ? "Gemini Live" : "Key Unset"})`
                    : "Backend unreachable; running in standalone fallback mode.",
                  health.online ? "ok" : "warn"
                );
              }}
            />
          )}
          </Suspense>
        </main>
      </div>

      {/* Full Observation Details Modal */}
      {detailObservation && (
        <ObservationDetailModal
          observation={detailObservation}
          evidenceLogs={evidenceLogs}
          auditHistory={auditHistory}
          onClose={() => setDetailObservation(null)}
          onOpenOnMap={openObservationOnMap}
          onOpenInReviewQueue={openObservationInQueue}
        />
      )}

      {/* Mobile Bottom Quick-Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#1E344B] bg-[#0B1522]/95 px-1 py-1.5 backdrop-blur-md lg:hidden"
      >
        {(
          [
            { key: "overview", label: "Overview", icon: LayoutDashboard },
            { key: "map", label: "Map", icon: MapIcon },
            { key: "submit", label: "Submit", icon: PlusCircle },
            { key: "acoustics", label: "Acoustics", icon: AudioLines },
            { key: "review", label: "Review", icon: ClipboardCheck }
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = route === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => navigate(key)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition ${
                active ? "text-cyan-300" : "text-[#94A3B8]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              {key === "review" && pendingObservations.length > 0 && (
                <span className="absolute right-3 top-0.5 rounded-full bg-amber-400 px-1 font-mono text-[9px] font-bold text-[#041017]">
                  {pendingObservations.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-2.5 rounded-xl border border-cyan-400/40 bg-[#101E2E] px-4 py-3 text-xs shadow-2xl lg:bottom-5 lg:right-5">
          {toast.tone === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <Info className="h-4 w-4 text-amber-400" />
          )}
          <span className="text-[#F1F5F9]">{toast.message}</span>
        </div>
      )}

      {/* Documentation & Firebase Config Modal */}
      {docsOpen && (
        <ModalShell
          title="EchoEarth Documentation · Firebase & Secure Gemini Setup"
          onClose={() => setDocsOpen(false)}
        >
          <div className="space-y-3 text-xs leading-relaxed text-[#94A3B8]">
            <p className="text-[#F1F5F9]">
              <strong>1. Secure Gemini Key (Server-Side Only):</strong> Set{" "}
              <code>GEMINI_API_KEY</code> in <code>backend/.env</code> (never in <code>web/</code>{" "}
              or <code>VITE_</code> variables).
            </p>
            <p className="text-[#F1F5F9]">
              <strong>2. Firebase Firestore &amp; Storage (Web Env Vars):</strong> In{" "}
              <code>web/.env</code>, configure your Firebase Web App credentials from Firebase
              Console (Project <code>{firebaseMeta.projectId}</code>, Database{" "}
              <code>{firebaseMeta.databaseId}</code>):
            </p>
            <pre className="overflow-x-auto rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono text-[10px] text-cyan-200">
{`VITE_FIREBASE_API_KEY=<Web App apiKey>
VITE_FIREBASE_AUTH_DOMAIN=${firebaseMeta.projectId}.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=${firebaseMeta.projectId}
VITE_FIREBASE_STORAGE_BUCKET=${firebaseMeta.storageBucket}
VITE_FIREBASE_MESSAGING_SENDER_ID=<messagingSenderId>
VITE_FIREBASE_APP_ID=<Web App appId>
VITE_FIREBASE_FIRESTORE_DATABASE_ID=${firebaseMeta.databaseId}`}
            </pre>
            <p>
              <strong>3. Authentication &amp; Security Rules:</strong> Enable Google Sign-In in
              Firebase Authentication and Firebase Storage in Firebase Console. All Firestore reads
              and Storage uploads are scoped strictly per signed-in user (<code>users/&#123;uid&#125;/...</code>).
            </p>
          </div>
        </ModalShell>
      )}

    </div>
  );
}

const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
    <div className="w-full max-w-lg space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-6 shadow-2xl">
      <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
        <h3 className="font-display text-base font-semibold text-[#F1F5F9]">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-[#94A3B8] hover:bg-[#16293E] hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);
