import React, { useMemo, useState } from "react";
import { Compass, FlaskConical, GitBranch, MapPin, Radar, ShieldAlert } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { MemoryClusterView } from "../components/MemoryClusterView";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { HotspotBadge } from "../components/StatusIndicator";
import { haversineKm } from "../data/corridors";
import { detectEnvironmentalHotspots } from "../data/hotspotAndTimeline";
import { isSampleRecord } from "../data/mapFilter";
import { buildEnvironmentalMemoryClusters } from "../data/memoryEngine";
import {
  HotspotRiskIndicator,
  ObservationRecord,
  TrilingualBrief
} from "../types";

interface MemoryPageProps {
  observations: ObservationRecord[];
  hotspots: HotspotRiskIndicator[];
  briefByPattern: Record<string, TrilingualBrief>;
  synthesizingId: string | null;
  onSynthesizeBrief: (patternId: string) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

export const MemoryPage: React.FC<MemoryPageProps> = ({
  observations,
  hotspots,
  briefByPattern,
  synthesizingId,
  onSynthesizeBrief,
  onInspectObservation
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const realObservationCount = useMemo(
    () => observations.filter((o) => !isSampleRecord(o)).length,
    [observations]
  );

  // Default to real records when 2+ real submissions exist; otherwise allow immediate testing via controlled samples
  const [includeControlledSamples, setIncludeControlledSamples] = useState<boolean>(
    () => realObservationCount < 2
  );
  const [radiusKm, setRadiusKm] = useState<number>(5.0);
  const [windowDays, setWindowDays] = useState<number>(14);
  const [probeLat, setProbeLat] = useState(6.4075);
  const [probeLon, setProbeLon] = useState(80.4202);

  const computedClusters = useMemo(
    () =>
      buildEnvironmentalMemoryClusters(observations, {
        maxRadiusKm: radiusKm,
        maxWindowDays: windowDays,
        includeControlledSamples
      }),
    [observations, radiusKm, windowDays, includeControlledSamples]
  );

  const dynamicHotspots = useMemo(
    () =>
      detectEnvironmentalHotspots(observations, {
        radiusKm,
        windowDays,
        minCount: 2,
        includeControlledSamples
      }),
    [observations, radiusKm, windowDays, includeControlledSamples]
  );

  const nearbyMatches = useMemo(() => {
    const windowMs = windowDays * 86_400_000;
    const now = Date.now();
    return observations
      .filter((o) => includeControlledSamples || !isSampleRecord(o))
      .map((o) => ({
        obs: o,
        distanceKm: Number(haversineKm(probeLat, probeLon, o.latitude, o.longitude).toFixed(2))
      }))
      .filter((item) => item.distanceKm <= radiusKm && now - item.obs.createdEpochMs <= windowMs)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [observations, probeLat, probeLon, radiusKm, windowDays, includeControlledSamples]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="STAGE 6 · SPATIAL-TEMPORAL INTELLIGENCE"
        title="Environmental Memory Engine"
        description="Dynamically compares saved observations across geographic proximity, category comparability, timestamp proximity, and evidence term overlap without hardcoded connections."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={GitBranch}
        emptyTitle="No spatial-temporal clusters in active filter"
        emptyDescription="Increase the spatial radius or log 2+ nearby real observations (or toggle Controlled Sample Test Mode)."
      >
        <div className="space-y-7">
          {/* Engine Parameters & Real vs Controlled Sample Mode Controls */}
          <div className="rounded-xl border border-cyan-400/25 bg-[#0B1522] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex rounded-lg border border-[#1E344B] bg-[#060D16] p-1">
                <button
                  type="button"
                  onClick={() => setIncludeControlledSamples(false)}
                  className={`rounded-md px-3.5 py-2 text-xs font-semibold transition ${
                    !includeControlledSamples
                      ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#041017]"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  Real Saved Records Only ({realObservationCount})
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeControlledSamples(true)}
                  className={`flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition ${
                    includeControlledSamples
                      ? "bg-gradient-to-r from-amber-400 to-orange-400 text-[#041017]"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Include Controlled Samples (Test Mode)
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-2 text-[#94A3B8]">
                  <span>Proximity Radius:</span>
                  <select
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    className="rounded-md border border-[#1E344B] bg-[#060D16] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
                  >
                    <option value={2}>2.0 km</option>
                    <option value={5}>5.0 km</option>
                    <option value={10}>10.0 km</option>
                    <option value={25}>25.0 km</option>
                  </select>
                </label>
                <label className="flex items-center gap-2 text-[#94A3B8]">
                  <span>Time Window:</span>
                  <select
                    value={windowDays}
                    onChange={(e) => setWindowDays(Number(e.target.value))}
                    className="rounded-md border border-[#1E344B] bg-[#060D16] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
                  >
                    <option value={7}>7 Days</option>
                    <option value={14}>14 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={90}>90 Days</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="grid gap-4 border-t border-[#1E344B] pt-4 sm:grid-cols-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                  Comparison Factors
                </span>
                <p className="mt-1 font-display text-sm font-bold text-[#F1F5F9]">
                  GPS ({radiusKm} km) · Category · Time ({windowDays}d) · Keywords
                </p>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                  Detected Clusters
                </span>
                <p className="mt-1 font-display text-lg font-bold text-emerald-300">
                  {computedClusters.length} Cluster{computedClusters.length === 1 ? "" : "s"} Found
                </p>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                  Active Record Scope
                </span>
                <p className="mt-1 text-xs text-[#F1F5F9]">
                  {includeControlledSamples
                    ? "Controlled Sample Test Mode enabled (samples clearly badged)."
                    : "Evaluating real persisted observations only."}
                </p>
              </div>
            </div>
          </div>

          {/* Dynamic Environmental Hotspot Intelligence (Any Sri Lanka Area) */}
          <section className="space-y-4 rounded-xl border border-amber-400/25 bg-[#101E2E] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E344B] pb-3">
              <div>
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                  <Radar className="h-3.5 w-3.5" />
                  Environmental Hotspot Intelligence
                </span>
                <h2 className="font-display text-base font-semibold text-white">
                  Unusually Frequent Reporting Areas ({dynamicHotspots.length} detected)
                </h2>
              </div>
              <span className="rounded border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] text-amber-300">
                Radius ≤ {radiusKm} km · Window ≤ {windowDays}d · Review Priority Only
              </span>
            </div>

            {dynamicHotspots.length === 0 ? (
              <p className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs text-[#94A3B8]">
                No geographic area shows 2+ clustered submissions within {radiusKm} km over the last{" "}
                {windowDays} days in the active scope.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {dynamicHotspots.map((spot) => (
                  <div
                    key={spot.id}
                    className="flex flex-col justify-between space-y-3 rounded-xl border border-[#1E344B] bg-[#0B1522] p-4 text-xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] text-cyan-300">
                            {spot.id} · {spot.district}
                          </span>
                          <h3 className="font-display text-sm font-bold text-white">
                            {spot.areaLabel}
                          </h3>
                        </div>
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[9px] font-bold ${
                            spot.frequencyLevel === "HIGH_FREQUENCY"
                              ? "border-amber-400/50 bg-amber-500/15 text-amber-300"
                              : "border-cyan-400/40 bg-cyan-500/10 text-cyan-200"
                          }`}
                        >
                          {spot.frequencyLevel.replace(/_/g, " ")}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                        <div className="rounded border border-[#1E344B] bg-[#060D16] px-2.5 py-1.5">
                          <span className="text-[#94A3B8]">Observations: </span>
                          <strong className="text-emerald-300">{spot.observationCount}</strong>
                          <span className="text-[#64748B]">
                            {" "}
                            ({spot.realCount}R/{spot.sampleCount}S)
                          </span>
                        </div>
                        <div className="rounded border border-[#1E344B] bg-[#060D16] px-2.5 py-1.5">
                          <span className="text-[#94A3B8]">Cadence: </span>
                          <strong className="text-cyan-300">{spot.observationsPerWeek}/wk</strong>
                        </div>
                      </div>

                      <p className="font-mono text-[10px] text-[#94A3B8]">
                        Time Period: <span className="text-white">{spot.timePeriodLabel}</span>
                      </p>
                      <p className="text-[11px] leading-relaxed text-amber-200/90">
                        {spot.advisoryNote}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 border-t border-[#1E344B] pt-2.5">
                      {spot.observationIds.map((id) => {
                        const target = observations.find((o) => o.id === id);
                        if (!target) return null;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onInspectObservation(target)}
                            className="rounded border border-cyan-400/35 bg-[#101E2E] px-2 py-0.5 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/15"
                          >
                            {id}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-6 xl:grid-cols-12">
            {/* Left: Visual Connection Graph, Map & Timeline per Cluster */}
            <div className="space-y-6 xl:col-span-8">
              {computedClusters.length === 0 ? (
                <EmptyState
                  icon={GitBranch}
                  title="No recurring clusters detected in current scope"
                  description={
                    includeControlledSamples
                      ? "Widen the spatial radius or temporal window to detect multi-report associations."
                      : "Fewer than 2 real saved submissions fall within this radius and window. Submit 2+ nearby real reports or switch to Controlled Sample Test Mode above."
                  }
                />
              ) : (
                computedClusters.map((pat) => (
                  <MemoryClusterView
                    key={pat.id}
                    pattern={pat}
                    supportingObservations={observations.filter((o) =>
                      pat.supportingObservationIds.includes(o.id)
                    )}
                    brief={briefByPattern[pat.id]}
                    isSynthesizing={synthesizingId === pat.id}
                    onSynthesizeBrief={onSynthesizeBrief}
                    onInspectObservation={onInspectObservation}
                  />
                ))
              )}
            </div>

            {/* Right: Corridor Risk Indicators + Known-Coordinate Test Probe */}
            <aside className="space-y-5 xl:col-span-4">
              <div className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
                <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
                  <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                    <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                    Corridor Activity Indicators
                  </span>
                </div>
                <div className="space-y-3">
                  {hotspots.map((h) => (
                    <div
                      key={h.corridorName}
                      className="space-y-2 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F1F5F9]">
                          {h.corridorName}
                        </span>
                        <HotspotBadge level={h.riskLevel} />
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#94A3B8]">{h.rationale}</p>
                      <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300">
                        <span>Latest 7d: {h.recent7dCount}</span>
                        <span>Prior 7d: {h.previous7dCount}</span>
                        <span className="text-amber-300">{h.frequencyDeltaLabel}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] leading-relaxed text-amber-300">
                  Indicators help prioritize human review queues; they do not confirm environmental
                  damage or shared causation.
                </p>
              </div>

              {/* Coordinate Cluster Evaluator */}
              <div className="space-y-3.5 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
                <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                  <Compass className="h-3.5 w-3.5" />
                  Coordinate Proximity Probe
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.0001"
                    value={probeLat}
                    onChange={(e) => setProbeLat(Number(e.target.value))}
                    aria-label="Probe latitude"
                    className="rounded-md border border-[#1E344B] bg-[#060D16] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
                  />
                  <input
                    type="number"
                    step="0.0001"
                    value={probeLon}
                    onChange={(e) => setProbeLon(Number(e.target.value))}
                    aria-label="Probe longitude"
                    className="rounded-md border border-[#1E344B] bg-[#060D16] px-2.5 py-1.5 font-mono text-xs text-[#F1F5F9]"
                  />
                </div>
                <p className="font-mono text-[11px] text-emerald-300">
                  {nearbyMatches.length} observation(s) within {radiusKm} km &amp; {windowDays}d
                </p>
                <div className="space-y-1.5">
                  {nearbyMatches.map(({ obs, distanceKm }) => (
                    <button
                      type="button"
                      key={obs.id}
                      onClick={() => onInspectObservation(obs)}
                      className="flex w-full items-center justify-between rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 text-left text-[11px] hover:border-cyan-400/60"
                    >
                      <span className="flex items-center gap-1.5 truncate text-[#F1F5F9]">
                        <MapPin className="h-3 w-3 text-cyan-400" />
                        {obs.id} · {obs.siteName}
                      </span>
                      <span className="font-mono text-emerald-300">{distanceKm} km</span>
                    </button>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </PageStateBoundary>
    </div>
  );
};
