import React, { useMemo } from "react";
import {
  AlertTriangle,
  AudioLines,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  Cpu,
  ExternalLink,
  FileSearch,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  X
} from "lucide-react";
import {
  isVerifiedRealGeminiLog,
  sanitizeTelemetryText
} from "../data/evidenceHelpers";
import {
  CATEGORY_META,
  EvidenceLogRecord,
  ObservationRecord
} from "../types";
import {
  CategoryPill,
  ConsistencyBadge,
  OriginBadge,
  ReviewStatusBadge
} from "./StatusIndicator";

interface EvidenceDetailModalProps {
  log: EvidenceLogRecord;
  observation?: ObservationRecord | null;
  onClose: () => void;
  onOpenObservationDetails?: (obs: ObservationRecord) => void;
  onOpenInReviewQueue?: (obs: ObservationRecord) => void;
}

export const EvidenceDetailModal: React.FC<EvidenceDetailModalProps> = ({
  log,
  observation,
  onClose,
  onOpenObservationDetails,
  onOpenInReviewQueue
}) => {
  const verifiedReal = isVerifiedRealGeminiLog(log);
  const photoSrc = observation?.photoStorageUrl || observation?.photoPreviewUrl;
  const audioSrc = observation?.audioStorageUrl || observation?.audioPreviewUrl;

  const formattedJson = useMemo(() => {
    const clean = sanitizeTelemetryText(log.rawJsonResponse || "");
    if (!clean.trim()) return "";
    try {
      return JSON.stringify(JSON.parse(clean), null, 2);
    } catch {
      return clean;
    }
  }, [log.rawJsonResponse]);

  const statusStyle =
    log.status === "SUCCESS"
      ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-300"
      : log.status === "FAILED"
        ? "border-rose-400/45 bg-rose-500/15 text-rose-300"
        : log.status === "INCOMPLETE"
          ? "border-amber-400/45 bg-amber-500/15 text-amber-300"
          : "border-[#1E344B] bg-[#16293E] text-[#94A3B8]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`AI Evidence Analysis Inspector for ${log.reportId}`}
    >
      <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[#1E344B] bg-[#0B1522] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-4 border-b border-[#1E344B] bg-[#0B1522]/95 px-6 py-4 backdrop-blur-md">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-cyan-300">{log.reportId}</span>
              <span className="font-mono text-[11px] text-[#94A3B8]">
                -&gt; {log.observationId}
              </span>
              <OriginBadge origin={log.dataOrigin} />
              <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${statusStyle}`}>
                STATUS: {log.status}
              </span>
              {verifiedReal ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  VERIFIED REAL GEMINI RESPONSE
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/12 px-2.5 py-0.5 font-mono text-[10px] text-amber-300">
                  <ShieldX className="h-3.5 w-3.5" />
                  {log.dataOrigin === "CONTROLLED_SAMPLE"
                    ? "CONTROLLED FIXTURE (NOT LIVE API)"
                    : "UNVERIFIED / INCOMPLETE OR FAILED"}
                </span>
              )}
            </div>
            <h2 className="font-display text-lg font-bold text-white">
              {observation?.title || `Gemini Analysis Telemetry (${log.observationId})`}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#1E344B] bg-[#101E2E] p-2 text-[#94A3B8] hover:border-cyan-400 hover:text-white"
            aria-label="Close evidence inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 p-6 text-xs">
          {/* Model, Timestamps & Processing Duration Telemetry */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                <Cpu className="h-3 w-3 text-violet-400" /> Model Identifier
              </span>
              <p className="font-mono font-semibold text-white">{log.modelIdentifier}</p>
              <p className="font-mono text-[11px] text-cyan-300">Schema: {log.schemaVersion}</p>
            </div>

            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                <Calendar className="h-3 w-3 text-sky-400" /> Request -&gt; Response
              </span>
              <p className="font-mono text-[11px] text-white">{log.requestTimestampIso}</p>
              <p className="font-mono text-[11px] text-emerald-300">{log.responseTimestampIso}</p>
            </div>

            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                <Clock className="h-3 w-3 text-cyan-400" /> Processing Duration
              </span>
              <p className="font-display text-xl font-bold text-cyan-300">{log.latencyMs} ms</p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                Payloads: Photo={log.hasPhotoPayload ? "YES" : "NO"} · Audio=
                {log.hasAudioPayload ? "YES" : "NO"}
              </p>
            </div>

            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                <FileSearch className="h-3 w-3 text-emerald-400" /> Validation Gate
              </span>
              <p
                className={`font-mono font-semibold ${
                  verifiedReal ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                {log.validationResult}
              </p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                No API keys stored in logs
              </p>
            </div>
          </div>

          {/* Safe Error Alert if FAILED / INCOMPLETE */}
          {log.errorMessage && (
            <div className="rounded-xl border border-rose-400/45 bg-rose-500/12 p-4 text-rose-200">
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                Safe Diagnostic Error (API Credentials Redacted)
              </div>
              <p className="mt-1.5 font-mono text-xs leading-relaxed">
                {sanitizeTelemetryText(log.errorMessage)}
              </p>
            </div>
          )}

          {/* Side-by-Side: Original Report & Uploaded Evidence vs Actual AI Result */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Left: Original Report + Uploaded Evidence */}
            <div className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-3">
                <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                  Original Report &amp; Uploaded Evidence
                </span>
                {observation && <ReviewStatusBadge status={observation.reviewStatus} />}
              </div>

              {observation ? (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
                    <span className="flex items-center gap-1 text-white">
                      <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                      {observation.siteName}, {observation.district} (
                      {observation.latitude.toFixed(4)}, {observation.longitude.toFixed(4)})
                    </span>
                    <span>Lang: {observation.languageCode}</span>
                    <span>{observation.observedAtLabel}</span>
                  </div>

                  <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5">
                    <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                      Reporter Description
                    </span>
                    <p className="mt-1 leading-relaxed text-[#F1F5F9]">
                      {observation.description}
                    </p>
                  </div>

                  {photoSrc ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] uppercase text-emerald-300">
                          Submitted Photo Evidence
                        </span>
                        {observation.photoStorageUrl && (
                          <a
                            href={observation.photoStorageUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                          >
                            Storage URL <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <img
                        src={photoSrc}
                        alt={observation.title}
                        className="max-h-52 w-full rounded-lg border border-[#1E344B] bg-[#060D16] object-cover"
                      />
                    </div>
                  ) : (
                    <p className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                      Photo Payload: {log.hasPhotoPayload ? "Attached in API call" : "None attached"}
                    </p>
                  )}

                  {(audioSrc || observation.intelligence.acousticEnergyBars.length > 0) ? (
                    <div className="space-y-2 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-violet-300">
                          <AudioLines className="h-3.5 w-3.5" />
                          Audio Payload ({observation.audioDurationSec ?? "?"}s)
                        </span>
                        {observation.audioStorageUrl && (
                          <a
                            href={observation.audioStorageUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                          >
                            Storage URL <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {audioSrc && <audio controls src={audioSrc} className="h-8 w-full" />}
                      {observation.intelligence.acousticEnergyBars.length > 0 && (
                        <div className="flex h-10 items-end gap-1 rounded bg-[#060D16] px-2 py-1.5">
                          {observation.intelligence.acousticEnergyBars.map((bar, idx) => (
                            <div
                              key={idx}
                              className="flex-1 rounded-sm bg-gradient-to-t from-violet-500 to-cyan-400"
                              style={{ height: `${Math.max(12, Math.min(100, bar))}%` }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                      Audio Payload: {log.hasAudioPayload ? "Attached in API call" : "None attached"}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-[#94A3B8]">
                  <p className="font-semibold text-white">
                    No persisted observation linked to {log.observationId}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed">
                    {log.status === "FAILED"
                      ? "Because this Gemini API call failed before producing a valid observation, no AI-classified report was created—only this honest telemetry audit log was saved."
                      : "This audit record is from a standalone test or baseline fixture."}
                  </p>
                </div>
              )}
            </div>

            {/* Right: Actual AI Result & Structured Output */}
            <div className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-3">
                <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                  Actual AI Analysis Result (Assistive Suggestion Only)
                </span>
                <ConsistencyBadge status={log.multimodalStatus} />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <CategoryPill category={log.category} />
                <span className="rounded-md border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-200">
                  AI Confidence: {log.confidencePercent}%
                </span>
                <span className="rounded-md border border-[#1E344B] bg-[#0B1522] px-2.5 py-1 font-mono text-[11px] text-[#F1F5F9]">
                  Quality: {log.evidenceQualityScore}/100
                </span>
              </div>

              <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 space-y-1.5">
                <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  Structured Evidence Rationale
                </span>
                <p className="leading-relaxed text-[#F1F5F9]">{log.rationale}</p>
              </div>

              <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-amber-200">
                <ShieldAlert className="mr-1.5 inline h-3.5 w-3.5 text-amber-400" />
                <strong>Declared Limitations:</strong> {log.limitations}
              </div>

              <div className="space-y-1.5">
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-cyan-300">
                  <Code2 className="h-3.5 w-3.5" />
                  Raw Validated Structured JSON Response
                </span>
                {formattedJson ? (
                  <pre className="max-h-64 overflow-auto rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                    {formattedJson}
                  </pre>
                ) : (
                  <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono text-[11px] text-[#94A3B8]">
                    No validated JSON payload was returned ({log.status}).
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E344B] pt-4">
            <span className="font-mono text-[11px] text-[#94A3B8]">
              AI Category: {CATEGORY_META[log.category]?.label || log.category} · Human verification
              remains separate and mandatory.
            </span>
            <div className="flex flex-wrap gap-2.5">
              {observation && onOpenObservationDetails && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenObservationDetails(observation);
                  }}
                  className="rounded-lg border border-[#1E344B] bg-[#101E2E] px-4 py-2 font-semibold text-cyan-300 hover:border-cyan-400"
                >
                  Open Observation Record
                </button>
              )}
              {observation && onOpenInReviewQueue && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInReviewQueue(observation);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 font-bold text-[#041017] hover:brightness-110"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  Inspect in Review Centre
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
