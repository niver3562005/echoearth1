import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  Info,
  LayoutDashboard,
  Map as MapIcon,
  PlusCircle,
  X
} from "lucide-react";
import { AppSidebar, NavRoute } from "./components/AppSidebar";
import { EnvironmentalMap } from "./components/EnvironmentalMap";
import { PageHeader } from "./components/PageHeader";
import { TopNavigation } from "./components/TopNavigation";
import {
  CONTROLLED_SAMPLE_EVIDENCE,
  CONTROLLED_SAMPLE_OBSERVATIONS,
  CONTROLLED_SAMPLE_PATTERNS,
  detectLivePatterns
} from "./data/corridors";
import { analyzeCorridorRisk, retrieveConservationContext } from "./data/intelligence";
import { EvidenceCentrePage } from "./pages/EvidenceCentrePage";
import { IntelligenceCentrePage } from "./pages/IntelligenceCentrePage";
import { MemoryPage } from "./pages/MemoryPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ReviewQueuePage } from "./pages/ReviewQueuePage";
import { SubmitObservationPage } from "./pages/SubmitObservationPage";
import {
  ApiHealthStatus,
  analyzeObservationViaApi,
  checkBackendHealth,
  comparePhotosViaApi,
  getApiBaseUrl,
  setApiBaseUrl,
  submitReviewCorrectionViaApi,
  synthesizeBriefViaApi
} from "./services/api";
import {
  AuditHistoryEntry,
  EvidenceLogRecord,
  ObservationCategory,
  ObservationRecord,
  ReviewCorrectionRecord,
  ReviewStatus,
  TrilingualBrief
} from "./types";

export default function App() {
  const [route, setRoute] = useState<NavRoute>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [observations, setObservations] = useState<ObservationRecord[]>(
    CONTROLLED_SAMPLE_OBSERVATIONS
  );
  const [evidenceLogs, setEvidenceLogs] = useState<EvidenceLogRecord[]>(
    CONTROLLED_SAMPLE_EVIDENCE
  );
  const [selectedMapObs, setSelectedMapObs] = useState<ObservationRecord | null>(null);
  const [reviewFocusId, setReviewFocusId] = useState<string | null>(null);

  const [auditHistory, setAuditHistory] = useState<AuditHistoryEntry[]>([]);
  const [corrections, setCorrections] = useState<ReviewCorrectionRecord[]>([]);
  const [briefByPattern, setBriefByPattern] = useState<Record<string, TrilingualBrief>>({});
  const [synthesizingId, setSynthesizingId] = useState<string | null>(null);

  const [apiHealth, setApiHealth] = useState<ApiHealthStatus>({ online: false });
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "warn" } | null>(null);
  const [docsOpen, setDocsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiUrlInput, setApiUrlInput] = useState(getApiBaseUrl());

  useEffect(() => {
    checkBackendHealth().then(setApiHealth);
  }, []);

  const showToast = (message: string, tone: "ok" | "warn" = "ok") => {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 4200);
  };

  const patterns = useMemo(() => {
    const live = detectLivePatterns(observations);
    return [...live, ...CONTROLLED_SAMPLE_PATTERNS];
  }, [observations]);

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

  const handleAnalyzeSubmit = async (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
  }): Promise<ObservationRecord> => {
    const { observation, evidenceLog } = await analyzeObservationViaApi(payload);
    setObservations((prev) => [observation, ...prev]);
    setEvidenceLogs((prev) => [evidenceLog, ...prev]);
    showToast(`Live Gemini analysis logged as ${observation.id}`, "ok");
    return observation;
  };

  const handleSaveManualFallback = (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
  }) => {
    const id = `OBS-MAN-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const ctx = retrieveConservationContext(payload.latitude, payload.longitude);
    const manual: ObservationRecord = {
      id,
      title: payload.description.slice(0, 64) || "Manual fallback field report",
      description: payload.description,
      languageCode: payload.languageCode,
      category: "other_environmental_observation",
      confidencePercent: 0,
      evidenceSummary: "Saved manually without AI backend classification.",
      potentialConcern: "Unclassified — awaiting human reviewer inspection.",
      limitations: "No AI classification applied; saved via manual fallback.",
      suggestedNextStep: "Inspect original photo, audio, and GPS coordinates directly.",
      latitude: payload.latitude,
      longitude: payload.longitude,
      siteName: payload.siteName,
      district: payload.district,
      observedAtLabel: "Just now (Manual Fallback)",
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
        evidenceQualityScore: 25,
        evidenceQualityRating: "INSUFFICIENT",
        multimodalConsistencyStatus: "SINGLE_MODALITY",
        multimodalConflicts: [],
        imageFindings: [],
        audioFindings: [],
        textFindings: [payload.description],
        acousticEnergyBars: [],
        hotspotRiskLevel: "BASELINE",
        nearestReserveName: ctx.zone.name,
        nearestReserveDistanceKm: ctx.distanceKm,
        pipelineStagesExecuted: ["Manual Fallback (No Gemini call executed)"]
      }
    };
    setObservations((prev) => [manual, ...prev]);
    setReviewFocusId(manual.id);
    setRoute("review");
    showToast(`Saved ${id} as Manual Fallback in Review Queue`, "warn");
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

    const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const historyItem: AuditHistoryEntry = {
      id: `AUD-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      observationId: params.observationId,
      action:
        params.newStatus === "HUMAN_VERIFIED"
          ? "HUMAN_VERIFIED"
          : params.newStatus === "DISMISSED"
            ? "DISMISSED"
            : "EVIDENCE_REQUESTED",
      fromStatus: target.reviewStatus,
      toStatus: params.newStatus,
      note: params.dismissReason || params.note || "Reviewer decision recorded",
      timestampIso: nowIso
    };

    const backendCorrection = await submitReviewCorrectionViaApi({
      observationId: params.observationId,
      originalCategory: target.category,
      correctedCategory: params.correctedCategory,
      reviewStatus: params.newStatus,
      reviewerNote: params.dismissReason || params.note,
      evidenceQualityScore: target.intelligence.evidenceQualityScore
    });

    const correctionRecord: ReviewCorrectionRecord = backendCorrection || {
      id: `CORR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      observationId: params.observationId,
      originalCategory: target.category,
      correctedCategory: params.correctedCategory,
      reviewStatus: params.newStatus,
      reviewerNote: params.dismissReason || params.note,
      evidenceQualityScore: target.intelligence.evidenceQualityScore,
      eligibleForActiveLearning: params.newStatus === "HUMAN_VERIFIED",
      modelIdentifier: "local-review-ledger",
      schemaVersion: "echoearth-v2.0",
      recordedAtIso: nowIso
    };

    setObservations((prev) =>
      prev.map((o) =>
        o.id === params.observationId
          ? {
              ...o,
              category: params.correctedCategory,
              reviewStatus: params.newStatus,
              reviewerNote: params.note || o.reviewerNote,
              dismissReason: params.dismissReason || o.dismissReason
            }
          : o
      )
    );
    setAuditHistory((prev) => [historyItem, ...prev]);
    setCorrections((prev) => [correctionRecord, ...prev]);

    showToast(
      `Updated ${params.observationId} -> ${params.newStatus}`,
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
      showToast(`Trilingual brief synthesized for ${patternId}`, "ok");
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Brief synthesis failed (${err.message}). Start FastAPI backend with GEMINI_API_KEY.`
          : "Brief synthesis failed.",
        "warn"
      );
    } finally {
      setSynthesizingId(null);
    }
  };

  const openObservationInQueue = (obs: ObservationRecord) => {
    setReviewFocusId(obs.id);
    setRoute("review");
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#101B19] text-[#F0F4EF]">
      <AppSidebar
        activeRoute={route}
        onSelectRoute={setRoute}
        pendingReviewCount={pendingObservations.length}
        apiHealth={apiHealth}
        onOpenDocs={() => setDocsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-[250px]">
        <TopNavigation
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          pendingObservations={pendingObservations}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onNavigate={setRoute}
          onInspectObservation={openObservationInQueue}
        />

        <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pb-8">
          {route === "overview" && (
            <OverviewPage
              observations={searchedObservations}
              patterns={patterns}
              hotspots={hotspots}
              onNavigate={setRoute}
              onSelectObservation={(obs) => {
                setSelectedMapObs(obs);
                setRoute("map");
              }}
            />
          )}

          {route === "map" && (
            <div className="space-y-6">
              <PageHeader
                eyebrow="GEOSPATIAL MONITORING"
                title="Environmental Map"
                description="Interactive Leaflet + OpenStreetMap spatial explorer with category filters, marker clustering, activity density layer, and Sri Lankan protected reserve buffers."
              />
              <EnvironmentalMap
                observations={searchedObservations}
                recurringIds={recurringIds}
                selectedObservation={selectedMapObs}
                onSelectObservation={setSelectedMapObs}
                onOpenInReviewQueue={openObservationInQueue}
              />
            </div>
          )}

          {route === "submit" && (
            <SubmitObservationPage
              onSubmitAnalyze={handleAnalyzeSubmit}
              onSaveManualFallback={handleSaveManualFallback}
              onInspectObservation={openObservationInQueue}
            />
          )}

          {route === "memory" && (
            <MemoryPage
              observations={searchedObservations}
              patterns={patterns}
              hotspots={hotspots}
              briefByPattern={briefByPattern}
              synthesizingId={synthesizingId}
              onSynthesizeBrief={handleSynthesizeBrief}
              onInspectObservation={openObservationInQueue}
            />
          )}

          {route === "intelligence" && (
            <IntelligenceCentrePage
              observations={searchedObservations}
              onComparePhotos={comparePhotosViaApi}
            />
          )}

          {route === "evidence" && <EvidenceCentrePage evidenceLogs={evidenceLogs} />}

          {route === "review" && (
            <ReviewQueuePage
              observations={searchedObservations}
              initialSelectedId={reviewFocusId}
              auditHistory={auditHistory}
              corrections={corrections}
              onConfirmStatus={handleConfirmReviewStatus}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Quick-Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#31433B] bg-[#172522]/95 px-1 py-1.5 backdrop-blur-md lg:hidden"
      >
        {(
          [
            { key: "overview", label: "Overview", icon: LayoutDashboard },
            { key: "map", label: "Map", icon: MapIcon },
            { key: "submit", label: "Submit", icon: PlusCircle },
            { key: "memory", label: "Memory", icon: GitBranch },
            { key: "review", label: "Review", icon: ClipboardCheck }
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = route === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setRoute(key)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition ${
                active ? "text-[#A6D6B5]" : "text-[#A0B1A7]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              {key === "review" && pendingObservations.length > 0 && (
                <span className="absolute right-3 top-0.5 rounded-full bg-[#D9A65A] px-1 font-mono text-[9px] font-bold text-[#101B19]">
                  {pendingObservations.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-2.5 rounded-lg border border-[#31433B] bg-[#1D2C28] px-4 py-3 text-xs shadow-2xl lg:bottom-5 lg:right-5">
          {toast.tone === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-[#A6D6B5]" />
          ) : (
            <Info className="h-4 w-4 text-[#D9A65A]" />
          )}
          <span className="text-[#F0F4EF]">{toast.message}</span>
        </div>
      )}

      {/* Documentation Modal */}
      {docsOpen && (
        <ModalShell title="EchoEarth Documentation & Responsible AI Protocol" onClose={() => setDocsOpen(false)}>
          <div className="space-y-3 text-xs leading-relaxed text-[#A0B1A7]">
            <p className="text-[#F0F4EF]">
              <strong>Tagline:</strong> Listen to the Environment. Understand Its Changes. Protect
              What Matters.
            </p>
            <p>
              <strong>Pipeline Stages (echoearth-v2.0):</strong> Stage 1 deterministic photo/audio
              checks -&gt; Stage 2 Gemini structured JSON extraction -&gt; Stage 3A Sri Lanka
              conservation buffer lookup & 3B 5 km / 14-day spatial-temporal clustering -&gt; Stage
              4 Evidence Fusion & Guardrails -&gt; Stage 5 Mandatory Human Verification Gate.
            </p>
            <p>
              <strong>Supported Languages:</strong> English (EN), Sinhala (SI), and Tamil (TA).
            </p>
            <p className="text-[#D9A65A]">
              AI assessments never declare illegal activity or confirm unverified wildlife species.
              Controlled baseline records are explicitly labelled and separated from live API telemetry.
            </p>
          </div>
        </ModalShell>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <ModalShell title="System & Backend Connection Settings" onClose={() => setSettingsOpen(false)}>
          <div className="space-y-4 text-xs">
            <label className="block space-y-1.5 text-[#A0B1A7]">
              <span>FastAPI Backend Base URL</span>
              <input
                value={apiUrlInput}
                onChange={(e) => setApiUrlInput(e.target.value)}
                className="w-full rounded-md border border-[#31433B] bg-[#101B19] px-3 py-2 font-mono text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
              />
            </label>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  setApiBaseUrl(apiUrlInput);
                  const health = await checkBackendHealth();
                  setApiHealth(health);
                  setSettingsOpen(false);
                  showToast(
                    health.online
                      ? `Connected to EchoEarth API (${health.schemaVersion || "v2.0"})`
                      : "Backend unreachable; running in standalone inspection mode.",
                    health.online ? "ok" : "warn"
                  );
                }}
                className="rounded-md bg-[#78A88A] px-4 py-2 font-semibold text-[#101B19] hover:bg-[#A6D6B5]"
              >
                Save & Test Connection
              </button>
            </div>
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
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
    <div className="w-full max-w-lg rounded-lg border border-[#31433B] bg-[#1D2C28] p-5 shadow-2xl space-y-4">
      <div className="flex items-center justify-between border-b border-[#31433B] pb-3">
        <h3 className="font-display text-base font-semibold text-[#F0F4EF]">{title}</h3>
        <button
          onClick={onClose}
          className="rounded p-1 text-[#A0B1A7] hover:bg-[#253630] hover:text-[#F0F4EF]"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);
