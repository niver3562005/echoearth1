import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Cpu,
  Database,
  FileSearch,
  Search,
  ShieldCheck
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { EvidenceDetailModal } from "../components/EvidenceDetailModal";
import { EvidenceViewer } from "../components/EvidenceViewer";
import { MetricCard } from "../components/MetricCard";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import {
  EvidenceOriginTab,
  EvidenceStatusFilter,
  filterEvidenceLogs,
  isVerifiedRealGeminiLog,
  splitRealAndSampleLogs
} from "../data/evidenceHelpers";
import { EvidenceLogRecord, ObservationRecord } from "../types";

interface EvidenceCentrePageProps {
  evidenceLogs: EvidenceLogRecord[];
  observations?: ObservationRecord[];
  onOpenObservationDetails?: (obs: ObservationRecord) => void;
  onOpenInReviewQueue?: (obs: ObservationRecord) => void;
}

export const EvidenceCentrePage: React.FC<EvidenceCentrePageProps> = ({
  evidenceLogs,
  observations = [],
  onOpenObservationDetails,
  onOpenInReviewQueue
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [originTab, setOriginTab] = useState<EvidenceOriginTab>("ALL");
  const [statusFilter, setStatusFilter] = useState<EvidenceStatusFilter>("ALL");
  const [query, setQuery] = useState("");
  const [inspectedLog, setInspectedLog] = useState<EvidenceLogRecord | null>(null);

  const obsById = useMemo(() => {
    const map = new Map<string, ObservationRecord>();
    observations.forEach((o) => map.set(o.id, o));
    return map;
  }, [observations]);

  const { realLogs, sampleLogs } = useMemo(
    () => splitRealAndSampleLogs(evidenceLogs),
    [evidenceLogs]
  );

  const verifiedRealLogs = useMemo(
    () => realLogs.filter((l) => isVerifiedRealGeminiLog(l)),
    [realLogs]
  );

  const failedOrIncompleteCount = useMemo(
    () =>
      realLogs.filter((l) => l.status === "FAILED" || l.status === "INCOMPLETE").length,
    [realLogs]
  );

  const avgLatency =
    verifiedRealLogs.length > 0
      ? Math.round(
          verifiedRealLogs.reduce((acc, l) => acc + l.latencyMs, 0) / verifiedRealLogs.length
        )
      : 0;

  const filteredLogs = useMemo(
    () => filterEvidenceLogs(evidenceLogs, { originTab, statusFilter, query }),
    [evidenceLogs, originTab, statusFilter, query]
  );

  const filteredSplit = useMemo(() => splitRealAndSampleLogs(filteredLogs), [filteredLogs]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="TRANSPARENT AI TELEMETRY & VERIFICATION"
        title="AI Evidence Centre & Analysis History"
        description="Immutable audit trail proving real Gemini API requests, model versions, timestamps, latencies, and validated JSON—strictly isolated from controlled fixtures."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={FileSearch}
        emptyTitle="No telemetry audit logs in view"
        emptyDescription="Submit an observation via FastAPI + Gemini or inspect controlled baseline fixtures."
      >
        <div className="space-y-8">
          {/* Honest Telemetry Policy Banner */}
          <div className="rounded-xl border border-emerald-400/35 bg-gradient-to-r from-[#0F2422] to-[#101E2E] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-white">
                  Strict Verification &amp; Zero-Fabrication Policy
                </p>
                <p className="text-[#94A3B8]">
                  The <strong className="text-emerald-300">Verified Real Gemini</strong> indicator is
                  unlocked only after a live Gemini API response is received and passes structured
                  JSON schema validation. API keys are redacted automatically and never stored in logs.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300">
              {verifiedRealLogs.length} VERIFIED LIVE CALL{verifiedRealLogs.length === 1 ? "" : "S"}
            </span>
          </div>

          {/* Metrics Row */}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Verified Real Gemini"
              value={verifiedRealLogs.length}
              detail="Passed live API + schema validation"
              icon={ShieldCheck}
              tone="mint"
            />
            <MetricCard
              label="Failed / Incomplete Calls"
              value={failedOrIncompleteCount}
              detail="Honest non-success telemetry preserved"
              icon={AlertTriangle}
              tone="amber"
            />
            <MetricCard
              label="Controlled Baselines"
              value={sampleLogs.length}
              detail="Isolated non-live demonstration fixtures"
              icon={Database}
              tone="forest"
            />
            <MetricCard
              label="Mean Live Latency"
              value={avgLatency > 0 ? `${avgLatency} ms` : "—"}
              detail={
                avgLatency > 0 ? "Across verified Gemini requests" : "Submit live report to measure"
              }
              icon={Activity}
              tone="neutral"
            />
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col gap-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["ALL", `All Logs (${evidenceLogs.length})`],
                  ["REAL", `Real Gemini API (${realLogs.length})`],
                  ["SAMPLE", `Controlled Samples (${sampleLogs.length})`]
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setOriginTab(key)}
                  className={`rounded-lg border px-3.5 py-2 font-mono text-xs transition ${
                    originTab === key
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                      : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#94A3B8]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Report ID, OBS ID, model..."
                  className="w-full rounded-lg border border-[#1E344B] bg-[#0B1522] py-2 pl-8 pr-3 font-mono text-xs text-white placeholder-[#94A3B8]/70 outline-none focus:border-cyan-400"
                />
              </div>

              <select
                aria-label="Filter by processing status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as EvidenceStatusFilter)}
                className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
              >
                <option value="ALL">All Statuses</option>
                <option value="SUCCESS">SUCCESS</option>
                <option value="INCOMPLETE">INCOMPLETE</option>
                <option value="FAILED">FAILED</option>
                <option value="SKIPPED_TEST">SKIPPED_TEST</option>
              </select>
            </div>
          </div>

          {/* Strictly Separated Real vs Sample Sections */}
          {originTab !== "SAMPLE" && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-emerald-300">
                  <Cpu className="h-4 w-4" />
                  Real Gemini API Analysis History ({filteredSplit.realLogs.length})
                </h3>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  Persisted in SQL &amp; Cloud Firestore
                </span>
              </div>

              {filteredSplit.realLogs.length === 0 ? (
                <EmptyState
                  icon={FileSearch}
                  title="No real Gemini API records match this filter"
                  description="Submit an environmental observation via 'Submit Observation' with FastAPI + GEMINI_API_KEY active to record real Gemini telemetry here. Synthetic API logs are never fabricated."
                />
              ) : (
                <div className="grid gap-5 xl:grid-cols-2">
                  {filteredSplit.realLogs.map((log) => (
                    <EvidenceViewer
                      key={log.reportId}
                      log={log}
                      hasLinkedObservation={obsById.has(log.observationId)}
                      onInspect={setInspectedLog}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {originTab !== "REAL" && (
            <section className="space-y-4 border-t border-[#1E344B] pt-6">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-amber-300">
                  <Database className="h-4 w-4" />
                  Controlled Baseline &amp; Verification Fixtures (
                  {filteredSplit.sampleLogs.length})
                </h3>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  Isolated sample records · Never counted as Live API calls
                </span>
              </div>

              {filteredSplit.sampleLogs.length === 0 ? (
                <EmptyState
                  icon={FileSearch}
                  title="No controlled fixture records match this filter"
                  description="Adjust search text or status filter to view baseline fixtures."
                />
              ) : (
                <div className="grid gap-5 xl:grid-cols-2">
                  {filteredSplit.sampleLogs.map((log) => (
                    <EvidenceViewer
                      key={log.reportId}
                      log={log}
                      hasLinkedObservation={obsById.has(log.observationId)}
                      onInspect={setInspectedLog}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </PageStateBoundary>

      {inspectedLog && (
        <EvidenceDetailModal
          log={inspectedLog}
          observation={obsById.get(inspectedLog.observationId) || null}
          onClose={() => setInspectedLog(null)}
          onOpenObservationDetails={onOpenObservationDetails}
          onOpenInReviewQueue={onOpenInReviewQueue}
        />
      )}
    </div>
  );
};
