import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Cpu,
  FileCheck2,
  GitBranch,
  Globe,
  Layers,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Trees
} from "lucide-react";
import { NavRoute } from "../components/AppSidebar";
import { ActivityTrendChart, CategoryDistributionDonut } from "../components/DashboardCharts";
import { EchoMap } from "../components/EchoMap";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { ObservationCard } from "../components/ObservationCard";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import {
  CategoryPill,
  ConsistencyBadge,
  HotspotBadge,
  OriginBadge,
  QualityBadge
} from "../components/StatusIndicator";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import { FirebaseRuntimeStatus } from "../services/firebase";
import { HotspotRiskIndicator, ObservationRecord, RecurringPattern } from "../types";

interface OverviewPageProps {
  observations: ObservationRecord[];
  patterns: RecurringPattern[];
  hotspots: HotspotRiskIndicator[];
  firebaseStatus: FirebaseRuntimeStatus;
  onNavigate: (route: NavRoute) => void;
  onSelectObservation: (obs: ObservationRecord) => void;
  onOpenDetails: (obs: ObservationRecord) => void;
  onOpenInReview: (obs: ObservationRecord) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  observations,
  patterns,
  hotspots,
  firebaseStatus,
  onNavigate,
  onSelectObservation,
  onOpenDetails,
  onOpenInReview
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [previewReserve, setPreviewReserve] = useState<string | null>(null);
  const [previewSelectedObs, setPreviewSelectedObs] = useState<ObservationRecord | null>(
    observations[0] ?? null
  );

  const pendingCount = observations.filter(
    (o) =>
      o.reviewStatus === "PENDING_HUMAN_REVIEW" ||
      o.reviewStatus === "IN_REVIEW" ||
      o.reviewStatus === "NEEDS_MORE_EVIDENCE"
  ).length;
  const verifiedCount = observations.filter((o) => o.reviewStatus === "HUMAN_VERIFIED").length;
  const liveCount = observations.filter((o) => o.dataOrigin === "LIVE_GEMINI").length;
  const sampleCount = observations.filter((o) => o.dataOrigin === "CONTROLLED_SAMPLE").length;
  const protectedNearbyCount = new Set(
    observations
      .filter((o) => o.intelligence.nearestReserveDistanceKm <= 10)
      .map((o) => o.intelligence.nearestReserveName)
  ).size;
  const verifiedPercent =
    observations.length > 0 ? Math.round((verifiedCount / observations.length) * 100) : 0;

  const recurringIds = useMemo(
    () => new Set(patterns.flatMap((p) => p.supportingObservationIds)),
    [patterns]
  );

  const activePreviewObs =
    observations.find((o) => o.id === previewSelectedObs?.id) || observations[0] || null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ENVIRONMENTAL INTELLIGENCE PLATFORM · SRI LANKA"
        title="Overview Dashboard"
        description="Command view combining Sri Lanka environmental observations, interactive spatial telemetry, AI multimodal analyses, corridor memory clusters, and rapid field capture."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <PageStateSwitcher mode={viewMode} onChange={setViewMode} />
            <button
              type="button"
              onClick={() => onNavigate("map")}
              className="flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-[#101E2E] px-4 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/15"
            >
              <MapPin className="h-4 w-4 text-cyan-400" />
              Full Map
            </button>
            <button
              type="button"
              onClick={() => onNavigate("submit")}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 px-4 py-2 text-xs font-bold text-[#041017] shadow-md transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              Quick Submit
            </button>
          </div>
        }
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={MapPin}
        emptyTitle="No overview telemetry in current filter"
        emptyDescription="Clear the top search query or restore the controlled Sri Lanka sample dataset."
      >
        <div className="space-y-8">
          {/* Quick Submission Action Launchpad + Sample Mode Provenance */}
          <div className="grid gap-4 rounded-xl border border-cyan-400/30 bg-gradient-to-r from-[#0C1D2E] via-[#101E2E] to-[#0D232A] p-5 shadow-md lg:grid-cols-12 lg:items-center">
            <div className="flex items-start gap-3.5 lg:col-span-7">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-white">
                    EchoEarth Sri Lanka Telemetry ·{" "}
                    {firebaseStatus.user
                      ? "Cloud Firestore + Storage Active"
                      : "Controlled Samples + Local/SQL"}
                  </p>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                      firebaseStatus.user
                        ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                        : "border-amber-400/40 bg-amber-500/10 text-amber-300"
                    }`}
                  >
                    {firebaseStatus.user ? "CLOUD SYNCED" : "MIXED / SAMPLE BASELINE"}
                  </span>
                </div>
                <p className="leading-relaxed text-[#94A3B8]">
                  Supports English, Sinhala (සිංහල), and Tamil (தமிழ்) across OpenStreetMap GIS,
                  Gemini multimodal evidence analysis, Environmental Memory, and Firebase Firestore.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E344B] pt-3 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
              <div className="flex items-center gap-4">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Verified</span>
                  <p className="font-display text-lg font-bold text-emerald-300">
                    {verifiedPercent}%
                  </p>
                </div>
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Languages</span>
                  <p className="flex items-center gap-1 font-mono text-xs font-semibold text-cyan-300">
                    <Globe className="h-3.5 w-3.5 text-sky-400" />
                    EN · SI · TA
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("submit")}
                className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-xs font-bold text-[#041017] shadow transition hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Log New Field Signal
              </button>
            </div>
          </div>

          {/* 1. Environmental Observation Statistics (KPI Row) */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total Observations"
              value={observations.length}
              detail={`${sampleCount} controlled sample · ${liveCount} live`}
              icon={FileCheck2}
              tone="forest"
            />
            <MetricCard
              label="Pending Human Reviews"
              value={pendingCount}
              detail="Awaiting community ranger or reviewer sign-off"
              icon={Clock}
              tone="amber"
            />
            <MetricCard
              label="Detected Memory Patterns"
              value={patterns.length}
              detail="5 km radius · 14-day temporal clustering"
              icon={GitBranch}
              tone="mint"
            />
            <MetricCard
              label="Protected Areas Nearby"
              value={protectedNearbyCount}
              detail="Sri Lankan reserves within 10 km buffer zone"
              icon={Trees}
              tone="neutral"
            />
          </div>

          {/* 2. Environmental Activity Trends & Category Distribution */}
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <ActivityTrendChart observations={observations} />
            </div>
            <div className="xl:col-span-5">
              <CategoryDistributionDonut observations={observations} />
            </div>
          </div>

          {/* 3. Interactive Map Preview + Corridor Quick Focus */}
          <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                  Spatial Telemetry Preview · OpenStreetMap + 5 km Buffers
                </span>
                <h2 className="mt-0.5 font-display text-lg font-semibold text-white">
                  Interactive Sri Lanka Observation Map
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewReserve(null)}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
                    previewReserve === null
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                      : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  All Sri Lanka
                </button>
                {SRI_LANKA_PROTECTED_ZONES.slice(0, 4).map((z) => (
                  <button
                    key={z.name}
                    type="button"
                    onClick={() => setPreviewReserve(z.name)}
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] transition ${
                      previewReserve === z.name
                        ? "border-emerald-400 bg-emerald-500/15 text-emerald-200"
                        : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {z.name.split(" ")[0]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onNavigate("map")}
                  className="flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-[#0B1522] px-3 py-1 font-mono text-[11px] text-cyan-300 hover:bg-cyan-500/15"
                >
                  Full Map <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            </div>

            <div className="grid gap-5 xl:grid-cols-12">
              <div className="xl:col-span-8">
                <EchoMap
                  observations={observations}
                  recurringIds={recurringIds}
                  onSelectObservation={(obs) => setPreviewSelectedObs(obs)}
                  focusZoneName={previewReserve}
                />
              </div>
              <div className="flex flex-col justify-between rounded-xl border border-[#1E344B] bg-[#0B1522] p-5 xl:col-span-4">
                {activePreviewObs ? (
                  <div className="space-y-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-cyan-300">
                        {activePreviewObs.id}
                      </span>
                      <OriginBadge origin={activePreviewObs.dataOrigin} />
                    </div>
                    <h3 className="font-display text-base font-semibold text-white">
                      {activePreviewObs.title}
                    </h3>
                    <CategoryPill category={activePreviewObs.category} compact />
                    <p className="leading-relaxed text-[#94A3B8]">
                      {activePreviewObs.evidenceSummary}
                    </p>
                    <div className="space-y-1 rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono text-[11px]">
                      <p className="text-emerald-300">
                        Reserve: {activePreviewObs.intelligence.nearestReserveName}
                      </p>
                      <p className="text-[#94A3B8]">
                        Distance: ~{activePreviewObs.intelligence.nearestReserveDistanceKm} km ·{" "}
                        {activePreviewObs.siteName}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#94A3B8]">Select a map marker to inspect telemetry.</p>
                )}

                {activePreviewObs && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#1E344B] pt-3">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(activePreviewObs)}
                      className="flex-1 rounded-lg border border-cyan-400/40 bg-[#101E2E] px-3 py-2 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/15"
                    >
                      Full Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectObservation(activePreviewObs)}
                      className="flex-1 rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 font-mono text-[11px] font-semibold text-white hover:border-cyan-400/50"
                    >
                      Map View
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenInReview(activePreviewObs)}
                      className="flex-1 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-3 py-2 font-mono text-[11px] font-bold text-[#041017] hover:brightness-110"
                    >
                      Review
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4. Recent Submissions + Recent AI Analyses + Corridor Risk Highlights */}
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Recent Submissions */}
            <div className="space-y-4 xl:col-span-7">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#F1F5F9]">
                    Recent Submissions
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Controlled baseline &amp; field observations across Sri Lanka.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("review")}
                  className="flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-[#101E2E] px-3 py-1.5 font-mono text-[11px] text-cyan-300 hover:bg-cyan-500/15"
                >
                  Open Review Queue <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {observations.length === 0 ? (
                <EmptyState
                  icon={MapPin}
                  title="No observations match your current search"
                  description="Clear the search filter or submit a new environmental observation."
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {observations.slice(0, 4).map((obs) => (
                    <ObservationCard
                      key={obs.id}
                      observation={obs}
                      onSelect={onOpenDetails}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Recent AI Analyses & Corridor Risk Highlights */}
            <aside className="space-y-5 xl:col-span-5">
              <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
                  <div>
                    <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-violet-400">
                      <Cpu className="h-3.5 w-3.5" />
                      Recent AI Analyses (Sample Outputs)
                    </span>
                    <h2 className="mt-0.5 font-display text-base font-semibold text-white">
                      Multimodal Fusion Telemetry
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate("intelligence")}
                    className="font-mono text-[11px] text-cyan-300 hover:underline"
                  >
                    Pipeline →
                  </button>
                </div>

                <div className="space-y-3">
                  {observations.slice(0, 3).map((obs) => (
                    <button
                      key={obs.id}
                      type="button"
                      onClick={() => onOpenInReview(obs)}
                      className="block w-full rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 text-left transition hover:border-violet-400/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-violet-300">
                          {obs.id} · {obs.confidencePercent}% conf
                        </span>
                        <QualityBadge
                          rating={obs.intelligence.evidenceQualityRating}
                          score={obs.intelligence.evidenceQualityScore}
                        />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs text-[#F1F5F9]">
                        {obs.evidenceSummary}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <ConsistencyBadge status={obs.intelligence.multimodalConsistencyStatus} />
                        <span className="flex items-center gap-1 font-mono text-[10px] text-[#94A3B8]">
                          <Layers className="h-3 w-3 text-cyan-400" />
                          {obs.intelligence.pipelineStagesExecuted.length} stages
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-[#F1F5F9]">
                    Corridor Risk Highlights
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate("memory")}
                    className="font-mono text-[11px] text-cyan-300 hover:underline"
                  >
                    Memory Clusters →
                  </button>
                </div>

                {hotspots.slice(0, 2).map((h) => (
                  <div
                    key={h.corridorName}
                    className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#F1F5F9]">
                        {h.corridorName}
                      </span>
                      <HotspotBadge level={h.riskLevel} />
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#94A3B8]">{h.rationale}</p>
                  </div>
                ))}

                {patterns.slice(0, 1).map((pat) => (
                  <div
                    key={pat.id}
                    className="rounded-lg border border-cyan-400/35 bg-gradient-to-br from-cyan-500/10 to-[#0B1522] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                      Emerging Cluster · {pat.id}
                    </div>
                    <p className="text-xs font-semibold text-[#F1F5F9]">{pat.title}</p>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </PageStateBoundary>
    </div>
  );
};
