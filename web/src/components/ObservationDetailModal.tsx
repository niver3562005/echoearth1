import React from "react";
import {
  AudioLines,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Database,
  ExternalLink,
  FileSearch,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Trees,
  X
} from "lucide-react";
import {
  AuditHistoryEntry,
  CATEGORY_META,
  EvidenceLogRecord,
  ObservationRecord
} from "../types";
import { isSampleRecord } from "../data/mapFilter";
import {
  CategoryPill,
  ConsistencyBadge,
  OriginBadge,
  QualityBadge,
  ReviewStatusBadge
} from "./StatusIndicator";

interface ObservationDetailModalProps {
  observation: ObservationRecord;
  evidenceLogs: EvidenceLogRecord[];
  auditHistory: AuditHistoryEntry[];
  onClose: () => void;
  onOpenOnMap: (obs: ObservationRecord) => void;
  onOpenInReviewQueue: (obs: ObservationRecord) => void;
}

export const ObservationDetailModal: React.FC<ObservationDetailModalProps> = ({
  observation,
  evidenceLogs,
  auditHistory,
  onClose,
  onOpenOnMap,
  onOpenInReviewQueue
}) => {
  const sample = isSampleRecord(observation);
  const relatedLogs = evidenceLogs.filter((l) => l.observationId === observation.id);
  const relatedAudits = auditHistory.filter((a) => a.observationId === observation.id);
  const photoSrc = observation.photoStorageUrl || observation.photoPreviewUrl;
  const audioSrc = observation.audioStorageUrl || observation.audioPreviewUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Observation details for ${observation.id}`}
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#1E344B] bg-[#0B1522] shadow-2xl">
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-4 border-b border-[#1E344B] bg-[#0B1522]/95 px-6 py-4 backdrop-blur-md">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-cyan-300">{observation.id}</span>
              <OriginBadge origin={observation.dataOrigin} />
              <span
                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  sample
                    ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
                    : "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                }`}
              >
                {sample ? "CONTROLLED SAMPLE" : "REAL FIELD SUBMISSION"}
              </span>
              {observation.storedInFirestore && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[10px] text-sky-300">
                  <Database className="h-3 w-3" />
                  Firestore
                </span>
              )}
            </div>
            <h2 className="font-display text-lg font-bold text-white">{observation.title}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#1E344B] bg-[#101E2E] p-2 text-[#94A3B8] hover:border-cyan-400 hover:text-white"
            aria-label="Close observation details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 p-6 text-xs">
          {/* Top Status & Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <CategoryPill category={observation.category} />
            <ReviewStatusBadge status={observation.reviewStatus} />
            <ConsistencyBadge status={observation.intelligence.multimodalConsistencyStatus} />
            <QualityBadge
              rating={observation.intelligence.evidenceQualityRating}
              score={observation.intelligence.evidenceQualityScore}
            />
          </div>

          {/* Spatial, Temporal, and Confidence Grid */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                <MapPin className="h-3 w-3 text-cyan-400" /> Coordinates
              </span>
              <p className="font-mono font-semibold text-white">
                {observation.latitude.toFixed(4)}, {observation.longitude.toFixed(4)}
              </p>
              <p className="truncate text-[11px] text-[#94A3B8]">
                {observation.siteName}, {observation.district}
              </p>
            </div>
            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                <Trees className="h-3 w-3 text-emerald-400" /> Reserve Context
              </span>
              <p className="font-semibold text-emerald-300">
                {observation.intelligence.nearestReserveName}
              </p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                ~{observation.intelligence.nearestReserveDistanceKm} km proximity
              </p>
            </div>
            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-[#94A3B8]">
                <Calendar className="h-3 w-3 text-sky-400" /> Timestamp
              </span>
              <p className="font-semibold text-white">{observation.observedAtLabel}</p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                {new Date(observation.createdEpochMs).toISOString().slice(0, 16).replace("T", " ")} UTC
              </p>
            </div>
            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 space-y-1">
              <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                AI Classification Confidence
              </span>
              <p className="font-display text-2xl font-bold text-cyan-300">
                {observation.confidencePercent}%
              </p>
              <p className="text-[11px] text-amber-300">Human verification required</p>
            </div>
          </div>

          {/* Evidence Media Section */}
          {(photoSrc || audioSrc || observation.intelligence.acousticEnergyBars.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {photoSrc && (
                <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-emerald-300">
                      Uploaded Photo Evidence
                    </span>
                    {observation.photoStorageUrl && (
                      <a
                        href={observation.photoStorageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                      >
                        Firebase Storage <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <img
                    src={photoSrc}
                    alt={observation.title}
                    className="h-52 w-full rounded-lg border border-[#1E344B] bg-[#060D16] object-cover"
                  />
                </div>
              )}

              {(audioSrc || observation.intelligence.acousticEnergyBars.length > 0) && (
                <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-violet-300">
                      <AudioLines className="h-3.5 w-3.5" />
                      Audio Evidence ({observation.audioDurationSec || 0}s)
                    </span>
                    {observation.audioStorageUrl && (
                      <a
                        href={observation.audioStorageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                      >
                        Firebase Storage <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {audioSrc && <audio controls src={audioSrc} className="w-full" />}
                  {observation.intelligence.acousticEnergyBars.length > 0 && (
                    <div className="flex h-16 items-end gap-1 rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2">
                      {observation.intelligence.acousticEnergyBars.map((val, idx) => (
                        <div
                          key={idx}
                          className="flex-1 rounded-sm bg-gradient-to-t from-violet-500 to-cyan-400"
                          style={{ height: `${Math.max(12, Math.min(100, val))}%` }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Narrative & Structured Gemini Analysis */}
          <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-3 leading-relaxed">
            <div>
              <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                Reporter Description ({observation.languageCode})
              </span>
              <p className="mt-1 text-[#F1F5F9]">{observation.description}</p>
            </div>
            <div className="border-t border-[#1E344B] pt-3">
              <span className="font-mono text-[10px] uppercase text-emerald-400">
                AI Evidence Explanation
              </span>
              <p className="mt-1 text-[#F1F5F9]">{observation.evidenceSummary}</p>
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase text-cyan-400">
                Potential Environmental Concern (Suggestive Only)
              </span>
              <p className="mt-1 text-[#F1F5F9]">{observation.potentialConcern}</p>
            </div>
            <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-amber-200">
              <ShieldAlert className="mr-1.5 inline h-3.5 w-3.5 text-amber-400" />
              <strong>Limitations &amp; Uncertainty:</strong> {observation.limitations}
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase text-sky-400">
                Suggested Next Step
              </span>
              <p className="mt-1 text-[#F1F5F9]">{observation.suggestedNextStep}</p>
            </div>
          </div>

          {/* Analysis History & Review Audit Trail */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-2.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-cyan-300">
                <FileSearch className="h-3.5 w-3.5" />
                AI Analysis History ({relatedLogs.length})
              </span>
              {relatedLogs.length === 0 ? (
                <p className="text-[11px] text-[#94A3B8]">
                  No separate Gemini API call log attached (manual draft or baseline dataset).
                </p>
              ) : (
                relatedLogs.map((log) => (
                  <div
                    key={log.reportId}
                    className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 space-y-1 text-[11px]"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-cyan-300">{log.reportId}</span>
                      <span className="text-emerald-300">
                        {log.status} · {log.latencyMs}ms
                      </span>
                    </div>
                    <p className="text-[#94A3B8]">
                      Model: {log.modelIdentifier} · Category:{" "}
                      {CATEGORY_META[log.category]?.shortLabel || log.category}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 space-y-2.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Human Review History ({relatedAudits.length})
              </span>
              {relatedAudits.length === 0 ? (
                <p className="text-[11px] text-[#94A3B8]">
                  {observation.reviewerNote
                    ? `Note: ${observation.reviewerNote}`
                    : "Awaiting first human reviewer action."}
                </p>
              ) : (
                relatedAudits.map((aud) => (
                  <div
                    key={aud.id}
                    className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 space-y-1 text-[11px]"
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="text-emerald-300">{aud.action}</span>
                      <span className="text-[#94A3B8]">{aud.timestampIso}</span>
                    </div>
                    <p className="text-[#F1F5F9]">
                      {aud.fromStatus} → {aud.toStatus}: {aud.note}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Footer Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#1E344B] pt-4">
            <button
              type="button"
              onClick={() => onOpenOnMap(observation)}
              className="flex items-center gap-2 rounded-lg border border-[#1E344B] bg-[#101E2E] px-4 py-2.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400"
            >
              <MapPin className="h-4 w-4" />
              Focus on Environmental Map
            </button>
            <button
              type="button"
              onClick={() => onOpenInReviewQueue(observation)}
              className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-bold text-[#041017] hover:brightness-110"
            >
              <ClipboardCheck className="h-4 w-4" />
              Open in Human Review Queue
              <CheckCircle2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
