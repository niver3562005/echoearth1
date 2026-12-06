import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Cpu,
  Eye,
  ShieldAlert,
  ShieldCheck
} from "lucide-react";
import { isVerifiedRealGeminiLog, sanitizeTelemetryText } from "../data/evidenceHelpers";
import { EvidenceLogRecord } from "../types";
import { ConsistencyBadge, OriginBadge } from "./StatusIndicator";

interface EvidenceViewerProps {
  log: EvidenceLogRecord;
  hasLinkedObservation?: boolean;
  onInspect?: (log: EvidenceLogRecord) => void;
}

export const EvidenceViewer: React.FC<EvidenceViewerProps> = ({
  log,
  hasLinkedObservation = false,
  onInspect
}) => {
  const [expanded, setExpanded] = useState(false);
  const verifiedReal = isVerifiedRealGeminiLog(log);

  const statusColor =
    log.status === "SUCCESS"
      ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-300"
      : log.status === "FAILED"
        ? "border-rose-400/45 bg-rose-500/15 text-rose-300"
        : log.status === "SKIPPED_TEST"
          ? "border-[#1E344B] bg-[#16293E] text-[#94A3B8]"
          : "border-amber-400/40 bg-amber-500/12 text-amber-300";

  return (
    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-3.5 transition hover:border-cyan-400/40">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#1E344B] pb-3.5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-cyan-300">
              {log.reportId}
            </span>
            <span className="font-mono text-[11px] text-[#94A3B8]">
              -&gt; {log.observationId}
            </span>
            <OriginBadge origin={log.dataOrigin} />
            {verifiedReal ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                Verified Real Gemini
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#1E344B] bg-[#0B1522] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                <ShieldAlert className="h-3 w-3 text-amber-400" />
                {log.dataOrigin === "CONTROLLED_SAMPLE"
                  ? "Fixture (Not Live)"
                  : log.status === "FAILED"
                    ? "Failed Call"
                    : "Partial / Unverified"}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
            <span className="flex items-center gap-1 text-[#F1F5F9]">
              <Cpu className="h-3 w-3 text-violet-400" />
              {log.modelIdentifier}
            </span>
            <span>SCHEMA: {log.schemaVersion}</span>
            <span className="text-cyan-300">DURATION: {log.latencyMs} ms</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${statusColor}`}>
            {log.status}
          </span>
          <ConsistencyBadge status={log.multimodalStatus} />
        </div>
      </div>

      <div className="grid gap-2.5 text-xs sm:grid-cols-3">
        <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3">
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Request -&gt; Response</span>
          <p className="mt-1 font-mono text-[11px] text-[#F1F5F9]">
            {log.requestTimestampIso} -&gt; {log.responseTimestampIso}
          </p>
        </div>
        <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3">
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Evidence Payloads</span>
          <p className="mt-1 font-mono text-[11px] text-[#F1F5F9]">
            Photo: {log.hasPhotoPayload ? "YES" : "NO"} · Audio: {log.hasAudioPayload ? "YES" : "NO"}
          </p>
        </div>
        <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3">
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Validation Result</span>
          <p
            className={`mt-1 font-mono text-[11px] ${
              verifiedReal ? "text-emerald-300" : "text-amber-300"
            }`}
          >
            {log.validationResult}
          </p>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-[#F1F5F9]">{log.rationale}</p>
      <p className="text-[11px] text-amber-300">
        <strong>Limitations:</strong> {log.limitations}
      </p>
      {log.errorMessage && (
        <p className="rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 font-mono text-[11px] text-rose-300">
          Error: {sanitizeTelemetryText(log.errorMessage)}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E344B]/70 pt-3">
        {log.rawJsonResponse ? (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1.5 font-mono text-[11px] text-cyan-300 hover:underline"
          >
            <Code2 className="h-3.5 w-3.5" />
            {expanded ? "Hide Raw JSON" : "Quick JSON Preview"}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        ) : (
          <span className="font-mono text-[11px] text-[#94A3B8]">
            No validated JSON payload ({log.status})
          </span>
        )}

        {onInspect && (
          <button
            type="button"
            onClick={() => onInspect(log)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Eye className="h-3.5 w-3.5" />
            {hasLinkedObservation ? "Inspect Report, Evidence & AI" : "Inspect Full Telemetry"}
          </button>
        )}
      </div>

      {expanded && log.rawJsonResponse && (
        <pre className="max-h-60 overflow-auto rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
          {sanitizeTelemetryText(log.rawJsonResponse)}
        </pre>
      )}
    </div>
  );
};
