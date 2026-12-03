import React, { useState } from "react";
import { ChevronDown, ChevronUp, Code2, Cpu } from "lucide-react";
import { EvidenceLogRecord } from "../types";
import { ConsistencyBadge, OriginBadge } from "./StatusIndicator";

interface EvidenceViewerProps {
  log: EvidenceLogRecord;
}

export const EvidenceViewer: React.FC<EvidenceViewerProps> = ({ log }) => {
  const [expanded, setExpanded] = useState(false);

  const statusColor =
    log.status === "SUCCESS"
      ? "border-[#78A88A]/45 bg-[#78A88A]/15 text-[#A6D6B5]"
      : log.status === "FAILED"
        ? "border-[#D9786C]/45 bg-[#D9786C]/15 text-[#D9786C]"
        : log.status === "SKIPPED_TEST"
          ? "border-[#31433B] bg-[#253630] text-[#A0B1A7]"
          : "border-[#D9A65A]/40 bg-[#D9A65A]/12 text-[#D9A65A]";

  return (
    <div className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#31433B] pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#A6D6B5]">
              {log.reportId}
            </span>
            <span className="font-mono text-[11px] text-[#A0B1A7]">
              -&gt; {log.observationId}
            </span>
            <OriginBadge origin={log.dataOrigin} />
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#A0B1A7]">
            <span className="flex items-center gap-1 text-[#F0F4EF]">
              <Cpu className="h-3 w-3 text-[#78A88A]" />
              {log.modelIdentifier}
            </span>
            <span>SCHEMA: {log.schemaVersion}</span>
            <span>LATENCY: {log.latencyMs} ms</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${statusColor}`}>
            {log.status}
          </span>
          <ConsistencyBadge status={log.multimodalStatus} />
        </div>
      </div>

      <div className="grid gap-2 text-xs sm:grid-cols-3">
        <div className="rounded border border-[#31433B] bg-[#172522] p-2.5">
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Request / Response</span>
          <p className="mt-1 font-mono text-[11px] text-[#F0F4EF]">
            {log.requestTimestampIso} -&gt; {log.responseTimestampIso}
          </p>
        </div>
        <div className="rounded border border-[#31433B] bg-[#172522] p-2.5">
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Evidence Payloads</span>
          <p className="mt-1 font-mono text-[11px] text-[#F0F4EF]">
            Photo: {log.hasPhotoPayload ? "YES" : "NO"} · Audio: {log.hasAudioPayload ? "YES" : "NO"}
          </p>
        </div>
        <div className="rounded border border-[#31433B] bg-[#172522] p-2.5">
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Validation Result</span>
          <p className="mt-1 font-mono text-[11px] text-[#A6D6B5]">{log.validationResult}</p>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-[#F0F4EF]">{log.rationale}</p>
      <p className="text-[11px] text-[#D9A65A]">
        <strong>Limitations:</strong> {log.limitations}
      </p>
      {log.errorMessage && (
        <p className="rounded border border-[#D9786C]/40 bg-[#D9786C]/10 px-3 py-2 font-mono text-[11px] text-[#D9786C]">
          Error: {log.errorMessage}
        </p>
      )}

      {log.rawJsonResponse && (
        <div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 font-mono text-[11px] text-[#A6D6B5] hover:underline"
          >
            <Code2 className="h-3.5 w-3.5" />
            {expanded ? "Hide Structured JSON Output" : "Inspect Structured JSON Output"}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {expanded && (
            <pre className="mt-2 max-h-64 overflow-auto rounded-md border border-[#31433B] bg-[#101B19] p-3 font-mono text-[11px] leading-relaxed text-[#A6D6B5]">
              {log.rawJsonResponse}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};
