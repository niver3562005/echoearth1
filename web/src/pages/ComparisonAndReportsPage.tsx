import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Download,
  Eye,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GitCompare,
  Layers,
  MapPin,
  ShieldCheck,
  Square
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { CategoryPill, QualityBadge, ReviewStatusBadge } from "../components/StatusIndicator";
import {
  ReportExportFormat,
  compareObservationReports,
  generateEnvironmentalReport
} from "../data/hotspotAndTimeline";
import { isSampleRecord } from "../data/mapFilter";
import { ObservationRecord } from "../types";

interface ComparisonAndReportsPageProps {
  observations: ObservationRecord[];
  defaultIncludeSamples: boolean;
  onInspectObservation: (obs: ObservationRecord) => void;
  onReportDownloaded: (filename: string, format: ReportExportFormat, includedCount: number) => void;
}

export const ComparisonAndReportsPage: React.FC<ComparisonAndReportsPageProps> = ({
  observations,
  defaultIncludeSamples,
  onInspectObservation,
  onReportDownloaded
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [activeTab, setActiveTab] = useState<"compare" | "generator">("compare");

  // Tab 1: Evidence Comparison state
  const [reportAId, setReportAId] = useState<string>(() => observations[0]?.id ?? "");
  const [reportBId, setReportBId] = useState<string>(
    () => observations[1]?.id ?? observations[0]?.id ?? ""
  );

  useEffect(() => {
    if (observations.length === 0) return;
    if (!observations.some((o) => o.id === reportAId)) {
      setReportAId(observations[0].id);
    }
    if (!observations.some((o) => o.id === reportBId)) {
      setReportBId(observations[1]?.id ?? observations[0].id);
    }
  }, [observations, reportAId, reportBId]);

  const reportA = useMemo(
    () => observations.find((o) => o.id === reportAId) ?? observations[0] ?? null,
    [observations, reportAId]
  );
  const reportB = useMemo(
    () => observations.find((o) => o.id === reportBId) ?? observations[1] ?? observations[0] ?? null,
    [observations, reportBId]
  );

  const comparison = useMemo(() => {
    if (!reportA || !reportB) return null;
    return compareObservationReports(reportA, reportB);
  }, [reportA, reportB]);

  // Tab 2: Environmental Report Generator state
  const [reportTitle, setReportTitle] = useState(
    "EchoEarth Sri Lanka Environmental Monitoring Brief"
  );
  const [dateFromIso, setDateFromIso] = useState("");
  const [dateToIso, setDateToIso] = useState("");
  const [includeControlledSamples, setIncludeControlledSamples] = useState(defaultIncludeSamples);
  const [exportFormat, setExportFormat] = useState<ReportExportFormat>("markdown");
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    observations.map((o) => o.id)
  );

  // Keep newly submitted observations selected by default when observations list grows
  useEffect(() => {
    setSelectedIds((prev) => {
      const prevSet = new Set(prev);
      const validIds = new Set(observations.map((o) => o.id));
      const kept = prev.filter((id) => validIds.has(id));
      const added = observations.filter((o) => !prevSet.has(o.id)).map((o) => o.id);
      return kept.length === 0 && prev.length === 0 ? observations.map((o) => o.id) : [...added, ...kept];
    });
  }, [observations]);

  const candidateObservations = useMemo(
    () => observations.filter((o) => selectedIds.includes(o.id)),
    [observations, selectedIds]
  );

  const generatedReport = useMemo(
    () =>
      generateEnvironmentalReport({
        observations: candidateObservations,
        title: reportTitle,
        dateFromIso: dateFromIso || undefined,
        dateToIso: dateToIso || undefined,
        includeControlledSamples,
        format: exportFormat
      }),
    [candidateObservations, reportTitle, dateFromIso, dateToIso, includeControlledSamples, exportFormat]
  );

  const handleToggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDownload = () => {
    if (generatedReport.includedCount === 0) return;
    const blob = new Blob([generatedReport.content], { type: generatedReport.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = generatedReport.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onReportDownloaded(generatedReport.filename, exportFormat, generatedReport.includedCount);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="STANDOUT INTELLIGENCE · EVIDENCE COMPARISON & EXPORT"
        title="Compare Reports & Export Summaries"
        description="Compare two environmental observations across descriptions, dates, and GPS coordinates, or compile downloadable Markdown, JSON, and CSV field reports with strict provenance separation."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={GitCompare}
        emptyTitle="No observations loaded for comparison or export"
        emptyDescription="Submit field observations or load baseline records to compare reports or build summaries."
      >
        <div className="space-y-6">
          {/* Tab Switcher */}
          <div className="inline-flex flex-wrap gap-2 rounded-xl border border-[#1E344B] bg-[#0B1522] p-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("compare")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "compare"
                  ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#041017]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <GitCompare className="h-4 w-4" />
              Evidence Comparison (2 Reports)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("generator")}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "generator"
                  ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#041017]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              <Download className="h-4 w-4" />
              Environmental Report Generator
            </button>
          </div>

          {observations.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No observations available"
              description="Submit an observation first to compare records or export summaries."
            />
          ) : activeTab === "compare" ? (
            <div className="space-y-6">
              {/* Two-Report Picker */}
              <div className="grid gap-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                    Report A (Primary Reference)
                  </label>
                  <select
                    aria-label="Select Report A"
                    value={reportA?.id ?? ""}
                    onChange={(e) => setReportAId(e.target.value)}
                    className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
                  >
                    {observations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} · {o.siteName} ({o.languageCode}) [{isSampleRecord(o) ? "SAMPLE" : "REAL"}]
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                    Report B (Comparison Target)
                  </label>
                  <select
                    aria-label="Select Report B"
                    value={reportB?.id ?? ""}
                    onChange={(e) => setReportBId(e.target.value)}
                    className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-400"
                  >
                    {observations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.id} · {o.siteName} ({o.languageCode}) [{isSampleRecord(o) ? "SAMPLE" : "REAL"}]
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {reportA && reportB && comparison && (
                <>
                  {comparison.includesSampleData && (
                    <div className="flex items-start gap-3 rounded-xl border border-amber-400/45 bg-amber-500/10 p-4 text-xs">
                      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                      <p className="text-[#F1F5F9]">
                        <strong className="text-amber-300">Controlled Sample Provenance Notice:</strong>{" "}
                        At least one compared record is a <code>CONTROLLED_SAMPLE</code> baseline fixture. Similarity metrics help evaluate matching logic and must not be treated as real-world ecological claims.
                      </p>
                    </div>
                  )}

                  {reportA.id === reportB.id && (
                    <div className="flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-cyan-300" />
                      Select two distinct reports above to inspect cross-report spatial, temporal, and narrative differences.
                    </div>
                  )}

                  {/* Summary Metrics Bar */}
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                        GPS Separation
                      </span>
                      <p className="font-display text-xl font-bold text-white">
                        {comparison.distanceKm} km
                      </p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        {comparison.proximityBand.replace(/_/g, " ")}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                        Date / Time Delta
                      </span>
                      <p className="font-display text-xl font-bold text-white">
                        {comparison.timeDeltaLabel}
                      </p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        {comparison.chronologicalOrder}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
                        Category Alignment
                      </span>
                      <p className="font-display text-lg font-bold text-white">
                        {comparison.sameCategory ? "Identical AI Category" : "Divergent Categories"}
                      </p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        Δ Confidence: {comparison.confidenceDelta >= 0 ? "+" : ""}
                        {comparison.confidenceDelta}%
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-violet-300">
                        Governance Status
                      </span>
                      <p className="font-display text-lg font-bold text-white">
                        {comparison.sameReviewStatus ? "Matching Status" : "Different Status"}
                      </p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        Δ Evidence Quality: {comparison.qualityDelta >= 0 ? "+" : ""}
                        {comparison.qualityDelta}%
                      </p>
                    </div>
                  </div>

                  {/* Side-by-Side Descriptions, Dates, Locations */}
                  <div className="grid gap-6 lg:grid-cols-2">
                    {[
                      { label: "Report A", obs: reportA, uniqueTerms: comparison.uniqueTermsA, accent: "border-cyan-400/35" },
                      { label: "Report B", obs: reportB, uniqueTerms: comparison.uniqueTermsB, accent: "border-emerald-400/35" }
                    ].map(({ label, obs, uniqueTerms, accent }) => (
                      <section
                        key={`${label}-${obs.id}`}
                        className={`space-y-4 rounded-xl border ${accent} bg-[#101E2E] p-5`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1E344B] pb-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                                {label} · {obs.id}
                              </span>
                              <span
                                className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                                  isSampleRecord(obs)
                                    ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
                                    : "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                                }`}
                              >
                                {obs.dataOrigin}
                              </span>
                              <span className="rounded border border-[#1E344B] bg-[#060D16] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                                {obs.languageCode}
                              </span>
                            </div>
                            <h3 className="font-display text-base font-semibold text-white">
                              {obs.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectObservation(obs)}
                            className="flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-[#0B1522] px-3 py-1.5 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/15"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <CategoryPill category={obs.category} compact />
                          <ReviewStatusBadge status={obs.reviewStatus} />
                          <QualityBadge
                            rating={obs.intelligence.evidenceQualityRating}
                            score={obs.intelligence.evidenceQualityScore}
                          />
                        </div>

                        <div className="space-y-3 text-xs">
                          <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 space-y-1">
                            <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                              Original Description
                            </span>
                            <p className="leading-relaxed text-[#F1F5F9]">{obs.description}</p>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3 space-y-1">
                              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-cyan-400">
                                <Calendar className="h-3 w-3" />
                                Observed Timestamp
                              </span>
                              <p className="font-mono text-[11px] text-white">
                                {new Date(obs.createdEpochMs).toISOString().replace(/\.\d{3}Z$/, "Z")}
                              </p>
                              <p className="text-[11px] text-[#94A3B8]">{obs.observedAtLabel}</p>
                            </div>

                            <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3 space-y-1">
                              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-emerald-400">
                                <MapPin className="h-3 w-3" />
                                Location &amp; Reserve
                              </span>
                              <p className="font-semibold text-white">
                                {obs.siteName}, {obs.district}
                              </p>
                              <p className="font-mono text-[10px] text-[#94A3B8]">
                                {obs.latitude.toFixed(4)}, {obs.longitude.toFixed(4)} ·{" "}
                                {obs.intelligence.nearestReserveName}
                              </p>
                            </div>
                          </div>

                          <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3 space-y-1.5">
                            <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                              Distinct Narrative Keywords ({label})
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {uniqueTerms.length === 0 ? (
                                <span className="text-[11px] text-[#64748B]">
                                  No unique keywords beyond shared vocabulary.
                                </span>
                              ) : (
                                uniqueTerms.map((term) => (
                                  <span
                                    key={term}
                                    className="rounded border border-[#1E344B] bg-[#060D16] px-2 py-0.5 font-mono text-[10px] text-cyan-200"
                                  >
                                    {term}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </section>
                    ))}
                  </div>

                  {/* Shared Vocabulary + Key Similarities & Differences */}
                  <div className="grid gap-6 lg:grid-cols-2">
                    <section className="space-y-3 rounded-xl border border-emerald-400/35 bg-[#101E2E] p-5">
                      <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        Key Similarities ({comparison.similarities.length})
                      </h3>
                      {comparison.similarities.length === 0 ? (
                        <p className="text-xs text-[#94A3B8]">
                          No strong categorical, spatial, temporal, or lexical overlap detected.
                        </p>
                      ) : (
                        <ul className="space-y-2 text-xs text-[#F1F5F9]">
                          {comparison.similarities.map((item) => (
                            <li
                              key={item}
                              className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3.5 py-2.5"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                      {comparison.sharedDescriptionTerms.length > 0 && (
                        <div className="pt-1">
                          <span className="font-mono text-[10px] uppercase text-emerald-400">
                            Shared Keywords (EN / SI / TA Unicode):
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {comparison.sharedDescriptionTerms.map((t) => (
                              <span
                                key={t}
                                className="rounded border border-emerald-400/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-200"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>

                    <section className="space-y-3 rounded-xl border border-amber-400/35 bg-[#101E2E] p-5">
                      <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-amber-300">
                        <GitCompare className="h-4 w-4" />
                        Key Differences ({comparison.differences.length})
                      </h3>
                      {comparison.differences.length === 0 ? (
                        <p className="text-xs text-[#94A3B8]">
                          Selected reports align across category, proximity, timing, language, and review status.
                        </p>
                      ) : (
                        <ul className="space-y-2 text-xs text-[#F1F5F9]">
                          {comparison.differences.map((item) => (
                            <li
                              key={item}
                              className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3.5 py-2.5"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* TAB 2: ENVIRONMENTAL REPORT GENERATOR */
            <div className="grid gap-6 xl:grid-cols-12">
              {/* Left Configuration & Observation Selection */}
              <div className="space-y-5 xl:col-span-5">
                <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
                  <div className="border-b border-[#1E344B] pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                      Summary Configuration
                    </span>
                    <h2 className="font-display text-base font-semibold text-white">
                      Time Period, Format &amp; Provenance
                    </h2>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-[#94A3B8]">
                        Report Title
                      </label>
                      <input
                        type="text"
                        value={reportTitle}
                        onChange={(e) => setReportTitle(e.target.value)}
                        className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block font-mono text-[10px] uppercase text-[#94A3B8]">
                          From Date
                        </label>
                        <input
                          type="date"
                          aria-label="Report start date"
                          value={dateFromIso}
                          onChange={(e) => setDateFromIso(e.target.value)}
                          className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-mono text-[10px] uppercase text-[#94A3B8]">
                          To Date
                        </label>
                        <input
                          type="date"
                          aria-label="Report end date"
                          value={dateToIso}
                          onChange={(e) => setDateToIso(e.target.value)}
                          className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
                        />
                      </div>
                    </div>

                    <div>
                      <span className="mb-1.5 block font-mono text-[10px] uppercase text-[#94A3B8]">
                        Export Format
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ["markdown", "Markdown (.md)", FileText],
                            ["json", "JSON (.json)", FileCode2],
                            ["csv", "CSV (.csv)", FileSpreadsheet]
                          ] as const
                        ).map(([fmt, label, Icon]) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setExportFormat(fmt)}
                            className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-mono text-[11px] transition ${
                              exportFormat === fmt
                                ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                                : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#1E344B] bg-[#0B1522] px-3.5 py-2.5">
                      <span className="text-xs text-[#F1F5F9]">
                        Include Controlled Sample Fixtures (`CONTROLLED_SAMPLE`)
                      </span>
                      <input
                        type="checkbox"
                        checked={includeControlledSamples}
                        onChange={(e) => setIncludeControlledSamples(e.target.checked)}
                        className="h-4 w-4 accent-amber-400"
                      />
                    </label>
                  </div>
                </section>

                {/* Observation Checklist */}
                <section className="space-y-3 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                      Observations ({selectedIds.length} / {observations.length} selected)
                    </span>
                    <div className="flex gap-2 font-mono text-[10px]">
                      <button
                        type="button"
                        onClick={() => setSelectedIds(observations.map((o) => o.id))}
                        className="rounded border border-[#1E344B] bg-[#0B1522] px-2 py-1 text-cyan-300 hover:border-cyan-400/50"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="rounded border border-[#1E344B] bg-[#0B1522] px-2 py-1 text-[#94A3B8] hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {observations.map((obs) => {
                      const checked = selectedIds.includes(obs.id);
                      const sample = isSampleRecord(obs);
                      return (
                        <button
                          key={obs.id}
                          type="button"
                          onClick={() => handleToggleId(obs.id)}
                          className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left text-xs transition ${
                            checked
                              ? "border-cyan-400/45 bg-[#0B1522]"
                              : "border-[#1E344B] bg-[#060D16] opacity-70"
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                          ) : (
                            <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
                          )}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-white">
                                {obs.id} · {obs.siteName}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] ${
                                  sample
                                    ? "border-amber-400/40 bg-amber-500/10 text-amber-300"
                                    : "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                                }`}
                              >
                                {sample ? "SAMPLE" : "REAL"}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-[#94A3B8]">{obs.title}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Right Live Preview & Download Action */}
              <div className="space-y-4 xl:col-span-7">
                <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E344B] pb-3.5">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                        Live Export Preview
                      </span>
                      <h2 className="font-display text-base font-semibold text-white">
                        {generatedReport.filename}
                      </h2>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        {generatedReport.includedCount} record(s) matched filters ·{" "}
                        {generatedReport.content.length.toLocaleString()} characters
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={generatedReport.includedCount === 0}
                      onClick={handleDownload}
                      className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 px-4 py-2.5 text-xs font-bold text-[#041017] shadow-md transition hover:brightness-110 disabled:opacity-45"
                    >
                      <Download className="h-4 w-4" />
                      Download {exportFormat.toUpperCase()} Report
                    </button>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-lg border border-emerald-400/30 bg-[#0B1522] p-3 text-[11px] text-[#94A3B8]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      Every generated summary separates <code className="text-white">dataOrigin</code>{" "}
                      (<code>LIVE_GEMINI</code> / <code>MANUAL_FALLBACK</code> vs{" "}
                      <code>CONTROLLED_SAMPLE</code>) and embeds EchoEarth’s Responsible AI caveat that
                      unverified records are triage suggestions only.
                    </span>
                  </div>

                  <pre className="max-h-[520px] overflow-auto rounded-lg border border-[#1E344B] bg-[#060D16] p-4 font-mono text-[11px] leading-relaxed text-cyan-100">
                    {generatedReport.content}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      </PageStateBoundary>
    </div>
  );
};
