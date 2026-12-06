import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  Database,
  Filter,
  FlaskConical,
  GitBranch,
  MapPin,
  PlusCircle,
  ShieldCheck
} from "lucide-react";
import { NavRoute } from "../components/AppSidebar";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { buildEnvironmentalTimeline } from "../data/hotspotAndTimeline";
import {
  ActivityEventType,
  ActivityNotification,
  InsightDateWindow,
  InsightOriginScope,
  computeInsightMetrics,
  filterInsightObservations
} from "../data/insightsEngine";
import { buildEnvironmentalMemoryClusters } from "../data/memoryEngine";
import {
  CATEGORY_META,
  ObservationCategory,
  ObservationRecord
} from "../types";

interface InsightsPageProps {
  observations: ObservationRecord[];
  activityFeed: ActivityNotification[];
  defaultIncludeSamples: boolean;
  onInspectObservation: (obs: ObservationRecord) => void;
  onNavigate: (route: NavRoute) => void;
}

export const InsightsPage: React.FC<InsightsPageProps> = ({
  observations,
  activityFeed,
  defaultIncludeSamples,
  onInspectObservation,
  onNavigate
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [originScope, setOriginScope] = useState<InsightOriginScope>(() =>
    defaultIncludeSamples ? "ALL" : "REAL"
  );
  const [dateWindow, setDateWindow] = useState<InsightDateWindow>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<ObservationCategory | "ALL">("ALL");
  const [activityFilter, setActivityFilter] = useState<ActivityEventType | "ALL">("ALL");
  const [timelineArea, setTimelineArea] = useState<string>("ALL");
  const [timelineGranularity, setTimelineGranularity] = useState<"weekly" | "monthly">("weekly");

  const filteredObservations = useMemo(
    () =>
      filterInsightObservations(observations, {
        dateWindowDays: dateWindow,
        category: categoryFilter,
        origin: originScope
      }),
    [observations, dateWindow, categoryFilter, originScope]
  );

  const areaOptions = useMemo(() => {
    const names = new Set<string>();
    observations.forEach((o) => {
      if (o.district) names.add(o.district);
      if (o.intelligence.nearestReserveName) names.add(o.intelligence.nearestReserveName);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [observations]);

  const timelineBaseObservations = useMemo(
    () =>
      filterInsightObservations(observations, {
        dateWindowDays: "ALL",
        category: categoryFilter,
        origin: originScope
      }),
    [observations, categoryFilter, originScope]
  );

  const timelineBuckets = useMemo(
    () =>
      buildEnvironmentalTimeline({
        observations: timelineBaseObservations,
        areaFilter: timelineArea,
        granularity: timelineGranularity,
        includeControlledSamples: originScope !== "REAL"
      }),
    [timelineBaseObservations, timelineArea, timelineGranularity, originScope]
  );

  const dynamicPatterns = useMemo(
    () =>
      buildEnvironmentalMemoryClusters(filteredObservations, {
        maxRadiusKm: 10,
        maxWindowDays: 30,
        includeControlledSamples: originScope !== "REAL"
      }),
    [filteredObservations, originScope]
  );

  const metrics = useMemo(
    () => computeInsightMetrics(filteredObservations, dynamicPatterns),
    [filteredObservations, dynamicPatterns]
  );

  const visibleActivity = useMemo(
    () =>
      activityFilter === "ALL"
        ? activityFeed
        : activityFeed.filter((ev) => ev.type === activityFilter),
    [activityFeed, activityFilter]
  );

  const maxTimeCount = Math.max(1, ...metrics.overTime.map((pt) => pt.total));
  const maxGeoCount = Math.max(1, ...metrics.geographicDistribution.map((g) => g.count));

  const dataBadgeLabel = metrics.includesSampleData
    ? "SAMPLE-DATA INCLUDED (BASELINE + LIVE)"
    : "REAL SAVED OBSERVATIONS ONLY";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="STAGE 9 · DATA-DRIVEN ANALYTICS & TELEMETRY STREAM"
        title="Environmental Insights & Activity"
        description="Dynamic visualizations computed strictly from active saved observations and live audit feeds—never fabricated statistics."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={BarChart3}
        emptyTitle="No observations match the selected analytics filters"
        emptyDescription="Broaden the date range, switch category filter to All, or include Controlled Samples to view baseline telemetry."
      >
        <div className="space-y-7">
          {/* Honest Data Provenance Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
              metrics.includesSampleData
                ? "border-amber-400/45 bg-amber-500/10"
                : "border-emerald-400/40 bg-emerald-500/10"
            }`}
          >
            <div className="flex items-start gap-3 text-xs">
              {metrics.includesSampleData ? (
                <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              ) : (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              )}
              <div className="space-y-1">
                <p className="font-semibold text-white">
                  {metrics.includesSampleData
                    ? "Controlled Sample Fixtures Included in Active Charts"
                    : "Verified Live & Manual Saved Observations Scope"}
                </p>
                <p className="text-[#94A3B8]">
                  {metrics.includesSampleData
                    ? `Showing ${metrics.realCount} real saved submission(s) and ${metrics.sampleCount} clearly labelled controlled baseline sample(s). Sample baselines are NOT real-world field statistics.`
                    : `Showing ${metrics.realCount} real saved submission(s). Controlled sample fixtures are excluded.`}
                </p>
              </div>
            </div>
            <span
              className={`rounded-full border px-3 py-1 font-mono text-[10px] font-bold ${
                metrics.includesSampleData
                  ? "border-amber-400/50 bg-[#0B1522] text-amber-300"
                  : "border-emerald-400/50 bg-[#0B1522] text-emerald-300"
              }`}
            >
              {dataBadgeLabel}
            </span>
          </div>

          {/* Filter Toolbar */}
          <div className="flex flex-col gap-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                <Filter className="h-3.5 w-3.5" />
                Scope:
              </span>
              {(
                [
                  ["ALL", `All Records (${observations.length})`],
                  [
                    "REAL",
                    `Real Saved Only (${
                      observations.filter((o) => o.dataOrigin !== "CONTROLLED_SAMPLE").length
                    })`
                  ],
                  [
                    "SAMPLE",
                    `Samples Only (${
                      observations.filter((o) => o.dataOrigin === "CONTROLLED_SAMPLE").length
                    })`
                  ]
                ] as const
              ).map(([scopeKey, label]) => (
                <button
                  key={scopeKey}
                  type="button"
                  onClick={() => setOriginScope(scopeKey)}
                  className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition ${
                    originScope === scopeKey
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                      : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                <Calendar className="h-3.5 w-3.5 text-cyan-400" />
                <select
                  aria-label="Filter insights by date window"
                  value={String(dateWindow)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDateWindow(v === "ALL" ? "ALL" : (Number(v) as 7 | 14 | 30));
                  }}
                  className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                >
                  <option value="ALL">All Dates</option>
                  <option value="7">Last 7 Days</option>
                  <option value="14">Last 14 Days</option>
                  <option value="30">Last 30 Days</option>
                </select>
              </label>

              <select
                aria-label="Filter insights by category"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as ObservationCategory | "ALL")
                }
                className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
              >
                <option value="ALL">All Categories</option>
                {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* KPI Summary Row */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Filtered Observations"
              value={metrics.totalCount}
              detail={`${metrics.realCount} real · ${metrics.sampleCount} controlled sample`}
              icon={Database}
              tone="forest"
            />
            <MetricCard
              label="Active Districts"
              value={metrics.geographicDistribution.length}
              detail="Distinct Sri Lanka administrative districts"
              icon={MapPin}
              tone="neutral"
            />
            <MetricCard
              label="Recurring Clusters"
              value={metrics.recurringPatternSummaries.length}
              detail="Dynamic 10 km / 30d Memory clusters"
              icon={GitBranch}
              tone="mint"
            />
            <MetricCard
              label="Activity Events"
              value={visibleActivity.length}
              detail="Submissions, AI logs, reviews & system alerts"
              icon={Bell}
              tone="amber"
            />
          </div>

          {metrics.totalCount === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No matching observations for insights"
              description="Submit a new environmental observation or include Controlled Sample baselines to compute analytics."
              action={
                <button
                  type="button"
                  onClick={() => onNavigate("submit")}
                  className="rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-bold text-[#041017]"
                >
                  Submit Observation
                </button>
              }
            />
          ) : (
            <>
              {/* Row 1: Category Breakdown + Observations Over Time */}
              <div className="grid gap-6 xl:grid-cols-12">
                {/* 1. Reports by Category */}
                <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-5">
                  <div className="flex items-start justify-between gap-2 border-b border-[#1E344B] pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                        Chart 01 · Taxonomy
                      </span>
                      <h2 className="font-display text-base font-semibold text-white">
                        Reports by Category
                      </h2>
                    </div>
                    <ChartScopePill includesSampleData={metrics.includesSampleData} />
                  </div>

                  <div className="space-y-3">
                    {metrics.byCategory.map((row) => (
                      <div key={row.category} className="space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-medium text-[#F1F5F9]">
                            {row.label}
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-[#94A3B8]">
                            {row.count} ({row.percent}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#060D16]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${row.percent}%`,
                              backgroundColor: row.color
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 2. Observations Over Time */}
                <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1E344B] pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                        Chart 02 · Temporal Timeline
                      </span>
                      <h2 className="font-display text-base font-semibold text-white">
                        Observations Over Time
                      </h2>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[10px]">
                      <span className="flex items-center gap-1 text-emerald-300">
                        <span className="h-2 w-2 rounded-full bg-emerald-400" />
                        Real
                      </span>
                      <span className="flex items-center gap-1 text-amber-300">
                        <span className="h-2 w-2 rounded-full bg-amber-400" />
                        Sample
                      </span>
                      <ChartScopePill includesSampleData={metrics.includesSampleData} />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7">
                    {metrics.overTime.slice(-14).map((pt) => {
                      const totalH = Math.max(10, Math.round((pt.total / maxTimeCount) * 100));
                      const realPct = pt.total > 0 ? Math.round((pt.realCount / pt.total) * 100) : 0;
                      const samplePct = 100 - realPct;
                      return (
                        <div
                          key={pt.dateKey}
                          className="flex flex-col items-center justify-end rounded-lg border border-[#1E344B] bg-[#0B1522] p-2.5"
                        >
                          <span className="mb-1.5 font-mono text-[11px] font-bold text-white">
                            {pt.total}
                          </span>
                          <div className="flex h-28 w-7 flex-col justify-end overflow-hidden rounded bg-[#060D16]">
                            <div
                              className="flex w-full flex-col justify-end overflow-hidden rounded-t"
                              style={{ height: `${totalH}%` }}
                            >
                              {samplePct > 0 && (
                                <div
                                  className="w-full bg-amber-400/80"
                                  style={{ height: `${samplePct}%` }}
                                  title={`${pt.sampleCount} controlled sample`}
                                />
                              )}
                              {realPct > 0 && (
                                <div
                                  className="w-full bg-emerald-400"
                                  style={{ height: `${realPct}%` }}
                                  title={`${pt.realCount} real submission(s)`}
                                />
                              )}
                            </div>
                          </div>
                          <span className="mt-2 font-mono text-[10px] text-[#94A3B8]">
                            {pt.dateLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Row 2: Geographic Distribution + Review-Status Distribution */}
              <div className="grid gap-6 xl:grid-cols-12">
                {/* 3. Geographic Distribution */}
                <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
                  <div className="flex items-start justify-between gap-2 border-b border-[#1E344B] pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-sky-400">
                        Chart 03 · Geographic Spread
                      </span>
                      <h2 className="font-display text-base font-semibold text-white">
                        Distribution by District &amp; Corridor
                      </h2>
                    </div>
                    <ChartScopePill includesSampleData={metrics.includesSampleData} />
                  </div>

                  <div className="space-y-3">
                    {metrics.geographicDistribution.map((geo) => {
                      const barPct = Math.round((geo.count / maxGeoCount) * 100);
                      return (
                        <div
                          key={geo.district}
                          className="space-y-1.5 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-white">{geo.district}</span>
                              <span className="ml-2 font-mono text-[10px] text-cyan-300">
                                {geo.nearestReserve}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-[#94A3B8]">
                              {geo.count} report{geo.count === 1 ? "" : "s"} ({geo.realCount} real ·{" "}
                              {geo.sampleCount} sample)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#060D16]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 4. Review-Status Distribution */}
                <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
                  <div className="flex items-start justify-between gap-2 border-b border-[#1E344B] pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-amber-400">
                        Chart 04 · Governance Gate
                      </span>
                      <h2 className="font-display text-base font-semibold text-white">
                        Review-Status Distribution
                      </h2>
                    </div>
                    <ChartScopePill includesSampleData={metrics.includesSampleData} />
                  </div>

                  {/* Stacked Horizontal Summary Bar */}
                  <div className="flex h-5 w-full overflow-hidden rounded-full border border-[#1E344B] bg-[#060D16]">
                    {metrics.reviewStatusDistribution.map((st) =>
                      st.count > 0 ? (
                        <div
                          key={st.status}
                          title={`${st.label}: ${st.count} (${st.percent}%)`}
                          style={{
                            width: `${st.percent}%`,
                            backgroundColor: st.color
                          }}
                        />
                      ) : null
                    )}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {metrics.reviewStatusDistribution.map((st) => (
                      <div
                        key={st.status}
                        className="flex items-center justify-between rounded-lg border border-[#1E344B] bg-[#0B1522] px-3.5 py-2.5 text-xs"
                      >
                        <span className="flex items-center gap-2 text-[#F1F5F9]">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: st.color }}
                          />
                          {st.label}
                        </span>
                        <span className="font-mono font-semibold text-white">
                          {st.count} ({st.percent}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Row 3: Recurring Pattern Summaries + Location-Based Comparisons */}
              <div className="grid gap-6 xl:grid-cols-12">
                {/* 5. Recurring-Pattern Summaries */}
                <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-5">
                  <div className="flex items-start justify-between gap-2 border-b border-[#1E344B] pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
                        Chart 05 · Environmental Memory
                      </span>
                      <h2 className="font-display text-base font-semibold text-white">
                        Recurring-Pattern Summaries
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("memory")}
                      className="font-mono text-[11px] text-cyan-300 hover:underline"
                    >
                      Open Memory →
                    </button>
                  </div>

                  {metrics.recurringPatternSummaries.length === 0 ? (
                    <p className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs text-[#94A3B8]">
                      No recurring multi-report clusters detected in this filter scope yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {metrics.recurringPatternSummaries.map((pat) => (
                        <div
                          key={pat.id}
                          className="space-y-1.5 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-cyan-300">
                              {pat.id} · {pat.categoryLabel}
                            </span>
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                                pat.isSampleDerived
                                  ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
                                  : "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                              }`}
                            >
                              {pat.isSampleDerived ? "SAMPLE CLUSTER" : "LIVE CLUSTER"}
                            </span>
                          </div>
                          <p className="font-semibold text-white">{pat.title}</p>
                          <div className="flex flex-wrap justify-between gap-2 font-mono text-[10px] text-[#94A3B8]">
                            <span>{pat.region}</span>
                            <span>
                              {pat.observationCount} reports · {pat.spanDays}d span ·{" "}
                              {pat.confidenceLabel}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 6. Location-Based Comparisons */}
                <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-7">
                  <div className="flex items-start justify-between gap-2 border-b border-[#1E344B] pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-violet-300">
                        Chart 06 · Cross-Site Matrix
                      </span>
                      <h2 className="font-display text-base font-semibold text-white">
                        Location-Based Comparisons
                      </h2>
                    </div>
                    <ChartScopePill includesSampleData={metrics.includesSampleData} />
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead>
                        <tr className="border-b border-[#1E344B] text-[10px] uppercase tracking-wider text-[#94A3B8]">
                          <th className="pb-2.5 pr-3">Site / District</th>
                          <th className="pb-2.5 pr-3">Reports</th>
                          <th className="pb-2.5 pr-3">Verified / Pending</th>
                          <th className="pb-2.5 pr-3">Mean Quality</th>
                          <th className="pb-2.5">Origin Split</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E344B]/70">
                        {metrics.locationComparisons.map((loc) => (
                          <tr key={`${loc.siteName}-${loc.district}`}>
                            <td className="py-2.5 pr-3 font-sans">
                              <p className="font-semibold text-white">{loc.siteName}</p>
                              <p className="text-[11px] text-[#94A3B8]">
                                {loc.district} · {loc.nearestReserve}
                              </p>
                            </td>
                            <td className="py-2.5 pr-3 text-cyan-300">{loc.totalCount}</td>
                            <td className="py-2.5 pr-3">
                              <span className="text-emerald-300">{loc.verifiedCount}V</span> /{" "}
                              <span className="text-amber-300">{loc.pendingCount}P</span>
                            </td>
                            <td className="py-2.5 pr-3 text-white">{loc.avgQualityScore}%</td>
                            <td className="py-2.5 text-[11px]">
                              <span className="text-emerald-300">{loc.realCount} real</span> ·{" "}
                              <span className="text-amber-300">{loc.sampleCount} sample</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              {/* Environmental Timeline (Weekly / Monthly Area Evolution) */}
              <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E344B] pb-3.5">
                  <div>
                    <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                      <Clock className="h-3.5 w-3.5" />
                      Environmental Timeline · Area Evolution
                    </span>
                    <h2 className="font-display text-lg font-semibold text-white">
                      Observations Over Weeks &amp; Months
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label="Filter timeline by area"
                      value={timelineArea}
                      onChange={(e) => setTimelineArea(e.target.value)}
                      className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                    >
                      <option value="ALL">All Sri Lanka Areas</option>
                      {areaOptions.map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>

                    <div className="inline-flex rounded-lg border border-[#1E344B] bg-[#0B1522] p-0.5 font-mono text-[11px]">
                      {(["weekly", "monthly"] as const).map((gran) => (
                        <button
                          key={gran}
                          type="button"
                          onClick={() => setTimelineGranularity(gran)}
                          className={`rounded-md px-3 py-1 capitalize transition ${
                            timelineGranularity === gran
                              ? "bg-gradient-to-r from-emerald-400 to-cyan-400 font-bold text-[#041017]"
                              : "text-[#94A3B8] hover:text-white"
                          }`}
                        >
                          {gran}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {timelineBuckets.length === 0 ? (
                  <p className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs text-[#94A3B8]">
                    No timeline buckets match the selected area and provenance filter.
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {timelineBuckets.map((b) => {
                      const topLabel = b.topCategory
                        ? CATEGORY_META[b.topCategory]?.shortLabel
                        : "None";
                      return (
                        <div
                          key={b.periodKey}
                          className="space-y-2.5 rounded-xl border border-[#1E344B] bg-[#0B1522] p-4 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-cyan-300">
                              {b.periodLabel}
                            </span>
                            <span className="rounded border border-[#1E344B] bg-[#060D16] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                              {b.periodKey}
                            </span>
                          </div>

                          <div className="flex items-baseline justify-between">
                            <span className="font-display text-2xl font-bold text-white">
                              {b.totalCount}
                            </span>
                            <span className="font-mono text-[10px] text-[#94A3B8]">
                              <span className="text-emerald-300">{b.realCount} real</span> ·{" "}
                              <span className="text-amber-300">{b.sampleCount} sample</span>
                            </span>
                          </div>

                          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#060D16]">
                            {b.realCount > 0 && (
                              <div
                                className="bg-emerald-400"
                                style={{
                                  width: `${Math.round((b.realCount / b.totalCount) * 100)}%`
                                }}
                              />
                            )}
                            {b.sampleCount > 0 && (
                              <div
                                className="bg-amber-400/80"
                                style={{
                                  width: `${Math.round((b.sampleCount / b.totalCount) * 100)}%`
                                }}
                              />
                            )}
                          </div>

                          <div className="space-y-1 border-t border-[#1E344B] pt-2 text-[11px]">
                            <p className="text-[#94A3B8]">
                              Dominant Signal: <span className="text-white">{topLabel}</span>
                            </p>
                            <div className="flex justify-between font-mono text-[10px]">
                              <span className="text-emerald-300">
                                {b.verifiedCount}V / {b.pendingCount}P
                              </span>
                              <span className="text-cyan-300">Avg Quality {b.avgQualityScore}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {/* Activity & Notifications Feed */}
          <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E344B] pb-3.5">
              <div>
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                  <Activity className="h-3.5 w-3.5" />
                  Live Event Ledger
                </span>
                <h2 className="font-display text-lg font-semibold text-white">
                  Activity &amp; Notifications Feed
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["ALL", "All Activity"],
                    ["NEW_SUBMISSION", "Submissions"],
                    ["AI_ANALYSIS", "AI Analyses"],
                    ["REVIEW_CHANGE", "Review Changes"],
                    ["SYSTEM_UPDATE", "System Updates"]
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActivityFilter(key)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] transition ${
                      activityFilter === key
                        ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                        : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {visibleActivity.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#94A3B8]">
                No notifications match the active filter or your notification preferences in Profile &amp; Settings.
              </p>
            ) : (
              <div className="space-y-2.5">
                {visibleActivity.slice(0, 25).map((item) => {
                  const linkedObs = item.observationId
                    ? observations.find((o) => o.id === item.observationId) || null
                    : null;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 text-xs"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <EventIcon type={item.type} tone={item.tone} />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-white">{item.title}</span>
                            <span
                              className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                                item.tone === "ok"
                                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                                  : item.tone === "warn"
                                    ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
                                    : "border-cyan-400/35 bg-cyan-500/10 text-cyan-200"
                              }`}
                            >
                              {item.badgeLabel}
                            </span>
                            {item.isSampleDerived && (
                              <span className="rounded border border-amber-400/30 bg-[#060D16] px-1.5 py-0.5 font-mono text-[9px] text-amber-300">
                                SAMPLE
                              </span>
                            )}
                          </div>
                          <p className="text-[#94A3B8]">{item.detail}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] text-[#64748B]">
                          {item.timestampIso.slice(0, 19).replace("T", " ")}Z
                        </span>
                        {linkedObs ? (
                          <button
                            type="button"
                            onClick={() => onInspectObservation(linkedObs)}
                            className="rounded-md border border-cyan-400/40 bg-[#101E2E] px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/15"
                          >
                            Inspect
                          </button>
                        ) : item.type === "AI_ANALYSIS" ? (
                          <button
                            type="button"
                            onClick={() => onNavigate("evidence")}
                            className="rounded-md border border-cyan-400/40 bg-[#101E2E] px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/15"
                          >
                            Evidence
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </PageStateBoundary>
    </div>
  );
};

const ChartScopePill: React.FC<{ includesSampleData: boolean }> = ({ includesSampleData }) => (
  <span
    className={`rounded border px-2 py-0.5 font-mono text-[9px] font-semibold ${
      includesSampleData
        ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
        : "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
    }`}
  >
    {includesSampleData ? "SAMPLE INCLUDED" : "REAL DATA"}
  </span>
);

const EventIcon: React.FC<{ type: ActivityEventType; tone: "ok" | "warn" | "info" }> = ({
  type,
  tone
}) => {
  const color =
    tone === "ok" ? "text-emerald-400" : tone === "warn" ? "text-amber-300" : "text-cyan-400";
  if (type === "NEW_SUBMISSION") return <PlusCircle className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />;
  if (type === "AI_ANALYSIS") return <Cpu className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />;
  if (type === "REVIEW_CHANGE")
    return <ClipboardCheck className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />;
  if (tone === "warn") return <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />;
  return <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />;
};
