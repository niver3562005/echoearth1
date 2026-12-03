import React, { useMemo, useState } from "react";
import { Compass, GitBranch, MapPin, ShieldAlert } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { PatternCard } from "../components/PatternCard";
import { HotspotBadge } from "../components/StatusIndicator";
import { haversineKm } from "../data/corridors";
import {
  HotspotRiskIndicator,
  ObservationRecord,
  RecurringPattern,
  TrilingualBrief
} from "../types";

interface MemoryPageProps {
  observations: ObservationRecord[];
  patterns: RecurringPattern[];
  hotspots: HotspotRiskIndicator[];
  briefByPattern: Record<string, TrilingualBrief>;
  synthesizingId: string | null;
  onSynthesizeBrief: (patternId: string) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

export const MemoryPage: React.FC<MemoryPageProps> = ({
  observations,
  patterns,
  hotspots,
  briefByPattern,
  synthesizingId,
  onSynthesizeBrief,
  onInspectObservation
}) => {
  const [probeLat, setProbeLat] = useState(6.4075);
  const [probeLon, setProbeLon] = useState(80.4202);

  const nearbyMatches = useMemo(() => {
    const windowMs = 14 * 86_400_000;
    const now = Date.now();
    return observations
      .map((o) => ({
        obs: o,
        distanceKm: Number(haversineKm(probeLat, probeLon, o.latitude, o.longitude).toFixed(2))
      }))
      .filter((item) => item.distanceKm <= 5.0 && now - item.obs.createdEpochMs <= windowMs)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [observations, probeLat, probeLon]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="SPATIAL-TEMPORAL INTELLIGENCE"
        title="Environmental Memory"
        description="Discover recurring environmental signals across space and time."
      />

      {/* Explicit 5 km / 14-day Clustering Parameter Banner */}
      <div className="grid gap-3 rounded-lg border border-[#31433B] bg-[#172522] p-4 sm:grid-cols-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#78A88A]">
            Spatial Threshold
          </span>
          <p className="mt-1 font-display text-lg font-bold text-[#F0F4EF]">5.0 km Haversine Radius</p>
          <p className="text-[11px] text-[#A0B1A7]">Clusters related categories without false isolation</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#78A88A]">
            Temporal Window
          </span>
          <p className="mt-1 font-display text-lg font-bold text-[#F0F4EF]">14-Day Sliding Window</p>
          <p className="text-[11px] text-[#A0B1A7]">Compares latest 7 days vs prior 7 days for cadence shifts</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#78A88A]">
            Active Clusters
          </span>
          <p className="mt-1 font-display text-lg font-bold text-[#A6D6B5]">
            {patterns.length} Detected Pattern{patterns.length === 1 ? "" : "s"}
          </p>
          <p className="text-[11px] text-[#A0B1A7]">Every cluster requires human review sign-off</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Recurring Spatial-Temporal Patterns */}
        <div className="space-y-4 lg:col-span-8">
          <h2 className="font-display text-base font-semibold text-[#F0F4EF]">
            Spatial-Temporal Observation Clusters
          </h2>
          {patterns.length === 0 ? (
            <EmptyState
              icon={GitBranch}
              title="No recurring clusters detected yet"
              description="Clusters appear automatically when two or more related observations occur within 5 km and 14 days."
            />
          ) : (
            patterns.map((pat) => (
              <PatternCard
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
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#31433B] pb-2.5">
              <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#A6D6B5]">
                <ShieldAlert className="h-3.5 w-3.5 text-[#D9A65A]" />
                Predictive Corridor Risk Indicators
              </span>
            </div>
            <div className="space-y-2.5">
              {hotspots.map((h) => (
                <div
                  key={h.corridorName}
                  className="rounded-md border border-[#31433B] bg-[#172522] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F0F4EF]">{h.corridorName}</span>
                    <HotspotBadge level={h.riskLevel} />
                  </div>
                  <p className="text-[11px] text-[#A0B1A7]">{h.rationale}</p>
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#A6D6B5]">
                    <span>Latest 7d: {h.recent7dCount}</span>
                    <span>Prior 7d: {h.previous7dCount}</span>
                    <span className="text-[#D9A65A]">{h.frequencyDeltaLabel}</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[10px] text-[#D9A65A]">
              Indicators prioritize ranger review queues; they do not predict or confirm harm.
            </p>
          </div>

          {/* Coordinate Cluster Evaluator */}
          <div className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-4 space-y-3">
            <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#78A88A]">
              <Compass className="h-3.5 w-3.5" />
              Known-Coordinate Cluster Probe
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.0001"
                value={probeLat}
                onChange={(e) => setProbeLat(Number(e.target.value))}
                className="rounded border border-[#31433B] bg-[#101B19] px-2.5 py-1.5 font-mono text-xs text-[#F0F4EF]"
              />
              <input
                type="number"
                step="0.0001"
                value={probeLon}
                onChange={(e) => setProbeLon(Number(e.target.value))}
                className="rounded border border-[#31433B] bg-[#101B19] px-2.5 py-1.5 font-mono text-xs text-[#F0F4EF]"
              />
            </div>
            <p className="font-mono text-[11px] text-[#A6D6B5]">
              {nearbyMatches.length} observation(s) within 5.0 km & 14 days
            </p>
            <div className="space-y-1.5">
              {nearbyMatches.map(({ obs, distanceKm }) => (
                <button
                  key={obs.id}
                  onClick={() => onInspectObservation(obs)}
                  className="flex w-full items-center justify-between rounded border border-[#31433B] bg-[#172522] px-2.5 py-1.5 text-left text-[11px] hover:border-[#78A88A]"
                >
                  <span className="flex items-center gap-1.5 truncate text-[#F0F4EF]">
                    <MapPin className="h-3 w-3 text-[#78A88A]" />
                    {obs.id} · {obs.siteName}
                  </span>
                  <span className="font-mono text-[#A6D6B5]">{distanceKm} km</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
