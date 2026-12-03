import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileCheck2,
  GitBranch,
  MapPin,
  Plus,
  ShieldCheck,
  Trees
} from "lucide-react";
import { NavRoute } from "../components/AppSidebar";
import { ActivityTrendChart, CategoryDistributionDonut } from "../components/DashboardCharts";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { ObservationCard } from "../components/ObservationCard";
import { PageHeader } from "../components/PageHeader";
import { HotspotBadge } from "../components/StatusIndicator";
import { HotspotRiskIndicator, ObservationRecord, RecurringPattern } from "../types";

interface OverviewPageProps {
  observations: ObservationRecord[];
  patterns: RecurringPattern[];
  hotspots: HotspotRiskIndicator[];
  onNavigate: (route: NavRoute) => void;
  onSelectObservation: (obs: ObservationRecord) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  observations,
  patterns,
  hotspots,
  onNavigate,
  onSelectObservation
}) => {
  const pendingCount = observations.filter(
    (o) =>
      o.reviewStatus === "PENDING_HUMAN_REVIEW" ||
      o.reviewStatus === "IN_REVIEW" ||
      o.reviewStatus === "NEEDS_MORE_EVIDENCE"
  ).length;
  const liveCount = observations.filter((o) => o.dataOrigin === "LIVE_GEMINI").length;
  const sampleCount = observations.filter((o) => o.dataOrigin === "CONTROLLED_SAMPLE").length;
  const protectedNearbyCount = new Set(
    observations
      .filter((o) => o.intelligence.nearestReserveDistanceKm <= 10)
      .map((o) => o.intelligence.nearestReserveName)
  ).size;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ENVIRONMENTAL INTELLIGENCE PLATFORM"
        title="Understand the signals of our environment."
        description="AI-powered environmental observations, spatial intelligence and emerging ecological patterns across Sri Lanka."
        actions={
          <button
            type="button"
            onClick={() => onNavigate("submit")}
            className="flex items-center gap-2 rounded-md bg-[#78A88A] px-4 py-2.5 text-xs font-semibold text-[#101B19] transition hover:bg-[#A6D6B5]"
          >
            <Plus className="h-4 w-4" />
            Submit Observation
          </button>
        }
      />

      {/* Responsible AI & Provenance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#31433B] bg-[#172522] px-4 py-3 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#78A88A]" />
          <p className="text-[#A0B1A7]">
            <strong className="text-[#F0F4EF]">Responsible AI Notice:</strong> AI outputs classify
            acoustic, visual, and text clues as assistive hypotheses only. Every record requires human
            verification before any ecological conclusion.
          </p>
        </div>
        <span className="font-mono text-[11px] text-[#D9A65A]">
          LIVE: {liveCount} · CONTROLLED BASELINE: {sampleCount}
        </span>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total Observations"
          value={observations.length}
          detail={`${liveCount} live · ${sampleCount} controlled samples`}
          icon={FileCheck2}
          tone="forest"
        />
        <MetricCard
          label="Pending Human Reviews"
          value={pendingCount}
          detail="Awaiting volunteer or ranger sign-off"
          icon={Clock}
          tone="amber"
        />
        <MetricCard
          label="Detected Memory Patterns"
          value={patterns.length}
          detail="5 km · 14-day spatial-temporal clusters"
          icon={GitBranch}
          tone="mint"
        />
        <MetricCard
          label="Protected Areas Nearby"
          value={protectedNearbyCount}
          detail="Reserves within 10 km buffer proximity"
          icon={Trees}
          tone="neutral"
        />
      </div>

      {/* Main Analytics Row: Activity Trend (Left) + Category Donut (Right) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ActivityTrendChart observations={observations} />
        </div>
        <div className="lg:col-span-5">
          <CategoryDistributionDonut observations={observations} />
        </div>
      </div>

      {/* Bottom Row: Recent Observations + Environmental Intelligence Highlights */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F0F4EF]">
              Recent Environmental Observations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("map")}
              className="flex items-center gap-1 font-mono text-[11px] text-[#A6D6B5] hover:underline"
            >
              View on Map <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          {observations.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No observations match your current search"
              description="Clear the search filter or submit a new environmental observation."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {observations.slice(0, 4).map((obs) => (
                <ObservationCard
                  key={obs.id}
                  observation={obs}
                  onSelect={onSelectObservation}
                />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F0F4EF]">
              Intelligence Highlights
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("memory")}
              className="font-mono text-[11px] text-[#A6D6B5] hover:underline"
            >
              Memory -&gt;
            </button>
          </div>

          <div className="space-y-3">
            {hotspots.slice(0, 2).map((h) => (
              <div
                key={h.corridorName}
                className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-[#F0F4EF]">
                    {h.corridorName}
                  </span>
                  <HotspotBadge level={h.riskLevel} />
                </div>
                <p className="text-[11px] leading-relaxed text-[#A0B1A7]">{h.rationale}</p>
                <p className="font-mono text-[10px] text-[#D9A65A]">{h.frequencyDeltaLabel}</p>
              </div>
            ))}

            {patterns.slice(0, 1).map((pat) => (
              <div
                key={pat.id}
                className="rounded-lg border border-[#78A88A]/35 bg-[#172522] p-4 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#A6D6B5]">
                  <AlertTriangle className="h-3.5 w-3.5 text-[#D9A65A]" />
                  EMERGING CLUSTER · {pat.id}
                </div>
                <p className="text-xs font-semibold text-[#F0F4EF]">{pat.title}</p>
                <p className="text-[11px] text-[#A0B1A7]">{pat.summary}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
