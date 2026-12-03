import React, { useMemo, useState } from "react";
import { FileSearch } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { EvidenceViewer } from "../components/EvidenceViewer";
import { PageHeader } from "../components/PageHeader";
import { EvidenceLogRecord } from "../types";

type AuditFilter = "ALL" | "LIVE" | "SAMPLE" | "FAILED" | "SKIPPED";

export const EvidenceCentrePage: React.FC<{ evidenceLogs: EvidenceLogRecord[] }> = ({
  evidenceLogs
}) => {
  const [filter, setFilter] = useState<AuditFilter>("ALL");

  const filteredLogs = useMemo(() => {
    return evidenceLogs.filter((log) => {
      if (filter === "LIVE") return log.dataOrigin === "LIVE_GEMINI" && log.status === "SUCCESS";
      if (filter === "SAMPLE") return log.dataOrigin === "CONTROLLED_SAMPLE";
      if (filter === "FAILED") return log.status === "FAILED";
      if (filter === "SKIPPED") return log.status === "SKIPPED_TEST";
      return true;
    });
  }, [evidenceLogs, filter]);

  const counts = {
    ALL: evidenceLogs.length,
    LIVE: evidenceLogs.filter((l) => l.dataOrigin === "LIVE_GEMINI" && l.status === "SUCCESS").length,
    SAMPLE: evidenceLogs.filter((l) => l.dataOrigin === "CONTROLLED_SAMPLE").length,
    FAILED: evidenceLogs.filter((l) => l.status === "FAILED").length,
    SKIPPED: evidenceLogs.filter((l) => l.status === "SKIPPED_TEST").length
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="TRANSPARENT AI TELEMETRY"
        title="Evidence Centre"
        description="Complete audit log of Gemini API calls, model and schema versions, request latencies, validation invariants, and clearly separated controlled baseline fixtures."
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["ALL", `All Logs (${counts.ALL})`],
            ["LIVE", `Live Gemini (${counts.LIVE})`],
            ["SAMPLE", `Controlled Samples (${counts.SAMPLE})`],
            ["FAILED", `Failed Requests (${counts.FAILED})`],
            ["SKIPPED", `Skipped Tests (${counts.SKIPPED})`]
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-md border px-3 py-1.5 font-mono text-[11px] transition ${
              filter === key
                ? "border-[#A6D6B5] bg-[#253630] text-[#F0F4EF]"
                : "border-[#31433B] bg-[#172522] text-[#A0B1A7] hover:text-[#F0F4EF]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filteredLogs.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No records in this audit category"
          description="Live Gemini telemetry appears automatically after submitting an observation via the backend API. No synthetic API logs are ever fabricated."
        />
      ) : (
        <div className="space-y-3">
          {filteredLogs.map((log) => (
            <EvidenceViewer key={log.reportId} log={log} />
          ))}
        </div>
      )}
    </div>
  );
};
