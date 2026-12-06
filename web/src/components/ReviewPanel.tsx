import React, { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  ExternalLink,
  HelpCircle,
  Lock,
  MapPin,
  ShieldAlert,
  UserCheck,
  XCircle
} from "lucide-react";
import { activeLearningPriorityScore } from "../data/intelligence";
import { ReviewerIdentity, validateReviewAction } from "../data/reviewFilter";
import {
  AuditHistoryEntry,
  CATEGORY_META,
  ObservationCategory,
  ObservationRecord,
  ReviewCorrectionRecord,
  ReviewStatus
} from "../types";
import {
  CategoryPill,
  ConsistencyBadge,
  OriginBadge,
  QualityBadge,
  ReviewStatusBadge
} from "./StatusIndicator";

interface ReviewPanelProps {
  observation: ObservationRecord;
  auditHistory: AuditHistoryEntry[];
  corrections: ReviewCorrectionRecord[];
  reviewer: ReviewerIdentity;
  onConfirmStatus: (params: {
    observationId: string;
    newStatus: ReviewStatus;
    correctedCategory: ObservationCategory;
    note: string;
    dismissReason?: string;
  }) => Promise<void>;
}

export const ReviewPanel: React.FC<ReviewPanelProps> = ({
  observation,
  auditHistory,
  corrections,
  reviewer,
  onConfirmStatus
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ObservationCategory>(
    observation.category
  );
  const [reviewerNote, setReviewerNote] = useState(observation.reviewerNote || "");
  const [dismissReason, setDismissReason] = useState(observation.dismissReason || "");
  const [confirmVerifyOpen, setConfirmVerifyOpen] = useState(false);
  const [confirmDismissOpen, setConfirmDismissOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const priority = activeLearningPriorityScore(observation);
  const isLockedVerified = observation.reviewStatus === "HUMAN_VERIFIED";
  const controlsDisabled = isLockedVerified || !reviewer.authorized || busy;

  const photoSrc = observation.photoStorageUrl || observation.photoPreviewUrl;
  const audioSrc = observation.audioStorageUrl || observation.audioPreviewUrl;

  const obsHistory = auditHistory.filter((a) => a.observationId === observation.id);
  const obsCorrections = corrections.filter((c) => c.observationId === observation.id);
  const utcLabel = new Date(observation.createdEpochMs)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");

  const runAction = async (status: ReviewStatus, reason?: string) => {
    const check = validateReviewAction({
      observation,
      newStatus: status,
      note: reviewerNote,
      dismissReason: reason,
      reviewer
    });
    if (!check.ok) {
      setActionError(check.error);
      return;
    }
    setActionError(null);
    setBusy(true);
    try {
      await onConfirmStatus({
        observationId: observation.id,
        newStatus: status,
        correctedCategory: selectedCategory,
        note: reviewerNote.trim(),
        dismissReason: reason?.trim()
      });
      setConfirmVerifyOpen(false);
      setConfirmDismissOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-6 space-y-5 shadow-lg">
      {/* Header: Location, Date, Status, Quality */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E344B] pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-cyan-300">
              {observation.id}
            </span>
            <OriginBadge origin={observation.dataOrigin} />
            <ReviewStatusBadge status={observation.reviewStatus} />
            {priority > 0 && (
              <span className="rounded border border-amber-400/40 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                AL PRIORITY {priority}/100
              </span>
            )}
          </div>
          <h3 className="font-display text-lg font-semibold text-[#F1F5F9]">
            {observation.title}
          </h3>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
            <span className="flex items-center gap-1.5 text-white">
              <MapPin className="h-3.5 w-3.5 text-cyan-400" />
              {observation.siteName}, {observation.district} ({observation.latitude.toFixed(4)},{" "}
              {observation.longitude.toFixed(4)})
            </span>
            <span className="flex items-center gap-1 text-sky-300">
              <Calendar className="h-3.5 w-3.5" />
              {observation.observedAtLabel} · {utcLabel} UTC
            </span>
            <a
              href={`https://www.openstreetmap.org/?mlat=${observation.latitude}&mlon=${observation.longitude}#map=15/${observation.latitude}/${observation.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
            >
              OpenStreetMap <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <QualityBadge
          rating={observation.intelligence.evidenceQualityRating}
          score={observation.intelligence.evidenceQualityScore}
        />
      </div>

      {/* Distinct AI Classification vs Human Verification Comparison Strip */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-cyan-400/30 bg-[#0B1522] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
              <Cpu className="h-3.5 w-3.5" />
              AI Classification Suggestion (Unverified)
            </span>
            <span className="font-mono text-[11px] font-bold text-cyan-300">
              {observation.confidencePercent}% confidence
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CategoryPill category={observation.category} compact />
            <span className="font-mono text-[10px] text-[#94A3B8]">
              Suggestion only — not an environmental fact
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-emerald-400/30 bg-[#0B1522] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
              <UserCheck className="h-3.5 w-3.5" />
              Human Verification Status (Authoritative)
            </span>
            <ReviewStatusBadge status={observation.reviewStatus} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#94A3B8]">
            <span>
              {observation.reviewedBy
                ? `Decision by: ${observation.reviewedBy}`
                : "Pending authorized reviewer decision"}
            </span>
            {observation.reviewedAtIso && <span>{observation.reviewedAtIso}</span>}
          </div>
        </div>
      </div>

      {/* Original Evidence & Gemini Preview */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-lg border border-[#1E344B] bg-[#0B1522] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
            Report Evidence Preview ({observation.languageCode})
          </p>
          <p className="text-xs leading-relaxed text-[#F1F5F9]">{observation.description}</p>
          {photoSrc && (
            <div className="space-y-1">
              <img
                src={photoSrc}
                alt="Submitted field evidence"
                className="max-h-48 w-full rounded-lg border border-[#1E344B] object-cover"
              />
              {observation.photoStorageUrl && (
                <a
                  href={observation.photoStorageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                >
                  Open full photo in Firebase Storage <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
          {audioSrc && (
            <div className="space-y-1">
              <audio controls src={audioSrc} className="h-8 w-full" />
              {observation.audioStorageUrl && (
                <a
                  href={observation.audioStorageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
                >
                  Download audio from Firebase Storage <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
          {observation.intelligence.acousticEnergyBars.length > 0 && (
            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                Acoustic Energy Envelope ({observation.audioDurationSec ?? "?"}s)
              </span>
              <div className="flex h-10 items-end gap-1 rounded-md border border-[#1E344B] bg-[#060D16] px-2 py-1.5">
                {observation.intelligence.acousticEnergyBars.map((bar, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-sm bg-gradient-to-t from-violet-500 to-cyan-400"
                    style={{ height: `${bar}%` }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-lg border border-[#1E344B] bg-[#0B1522] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
              Gemini Analysis Preview (Assistive Only)
            </span>
            <ConsistencyBadge status={observation.intelligence.multimodalConsistencyStatus} />
          </div>
          <p className="text-xs leading-relaxed text-[#F1F5F9]">
            {observation.evidenceSummary}
          </p>

          <div className="space-y-2 text-[11px]">
            <p className="text-[#94A3B8]">
              <strong className="text-white">Potential Concern:</strong>{" "}
              {observation.potentialConcern}
            </p>
            <p className="text-[#94A3B8]">
              <strong className="text-white">Nearest Reserve:</strong>{" "}
              <span className="text-emerald-300">
                {observation.intelligence.nearestReserveName} (~
                {observation.intelligence.nearestReserveDistanceKm} km)
              </span>
            </p>
            {observation.intelligence.multimodalConflicts.length > 0 && (
              <div className="rounded-lg border border-rose-400/45 bg-rose-500/12 p-2.5 text-rose-300">
                <strong>Conflicts Detected:</strong>{" "}
                {observation.intelligence.multimodalConflicts.join(" ")}
              </div>
            )}
            <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-2.5 text-amber-300">
              <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />
              <strong>Model Limitations:</strong> {observation.limitations}
            </div>
          </div>
        </div>
      </div>

      {/* Reviewer Access Control Gate + Decision Workbench */}
      <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F1F5F9]">
            <ClipboardCheck className="h-4 w-4 text-emerald-400" />
            Human Reviewer Decision &amp; Category Confirmation
          </span>
          <CategoryPill category={selectedCategory} compact />
        </div>

        {!reviewer.authorized && (
          <div className="flex items-center gap-2.5 rounded-lg border border-rose-400/45 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
            <Lock className="h-4 w-4 shrink-0 text-rose-300" />
            <span>
              <strong>Read-Only Mode (Access Control Active):</strong> You must authorize as a
              reviewer using the Reviewer Session bar above to Verify, Reject, Request Additional
              Info, or post review comments.
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => (
            <button
              type="button"
              key={cat}
              disabled={controlsDisabled}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50 ${
                selectedCategory === cat
                  ? "border-cyan-400 bg-[#16293E] text-white"
                  : "border-[#1E344B] bg-[#060D16] text-[#94A3B8] hover:text-white"
              }`}
            >
              {CATEGORY_META[cat].shortLabel}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`reviewer-note-${observation.id}`}
            className="block font-mono text-[10px] uppercase text-[#94A3B8]"
          >
            Reviewer Comments &amp; Field Findings
          </label>
          <textarea
            id={`reviewer-note-${observation.id}`}
            value={reviewerNote}
            onChange={(e) => setReviewerNote(e.target.value)}
            disabled={controlsDisabled}
            rows={2}
            placeholder="Add ground-verification note, permit check, or specify what additional evidence is needed..."
            className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] p-3 text-xs text-[#F1F5F9] placeholder-[#94A3B8]/70 outline-none focus:border-cyan-400 disabled:opacity-50"
          />
        </div>

        {actionError && (
          <div className="rounded-lg border border-rose-400/45 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
            {actionError}
          </div>
        )}

        {isLockedVerified ? (
          <div className="rounded-lg border border-emerald-400/45 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-300">
            Record is locked as HUMAN_VERIFIED. Only verified observations are marked eligible for
            Active Learning.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => {
                  setActionError(null);
                  setConfirmDismissOpen(false);
                  setConfirmVerifyOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-bold text-[#041017] hover:brightness-110 disabled:opacity-45"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verify Observation
              </button>

              {observation.reviewStatus === "PENDING_HUMAN_REVIEW" && (
                <button
                  type="button"
                  disabled={controlsDisabled}
                  onClick={() => runAction("IN_REVIEW")}
                  className="flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/12 px-3.5 py-2 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-45"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Mark In Review
                </button>
              )}

              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => runAction("NEEDS_MORE_EVIDENCE")}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/12 px-3.5 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-45"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Request Additional Info
              </button>

              <button
                type="button"
                disabled={controlsDisabled}
                onClick={() => {
                  setActionError(null);
                  setConfirmVerifyOpen(false);
                  setConfirmDismissOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-rose-400/45 bg-rose-500/12 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-45"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject Observation
              </button>
            </div>

            {confirmVerifyOpen && (
              <div className="rounded-lg border border-emerald-400/60 bg-[#060D16] p-3.5 text-xs space-y-2.5">
                <p className="font-medium text-[#F1F5F9]">
                  <ShieldAlert className="mr-1 inline h-4 w-4 text-emerald-400" />
                  Confirm Human Verification ({reviewer.reviewerName}): Once marked HUMAN_VERIFIED,
                  this record locks and logs "{CATEGORY_META[selectedCategory].shortLabel}" as
                  Active Learning eligible.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    onClick={() => runAction("HUMAN_VERIFIED")}
                    className="rounded-md bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-1.5 font-bold text-[#041017]"
                  >
                    Confirm &amp; Lock HUMAN_VERIFIED
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmVerifyOpen(false)}
                    className="rounded-md border border-[#1E344B] px-3 py-1.5 text-[#94A3B8]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {confirmDismissOpen && (
              <div className="rounded-lg border border-rose-400/50 bg-[#060D16] p-3.5 text-xs space-y-2.5">
                <p className="font-medium text-[#F1F5F9]">
                  Provide rejection reason (false positive, duplicate report, or authorized road work):
                </p>
                <input
                  value={dismissReason}
                  onChange={(e) => setDismissReason(e.target.value)}
                  placeholder="Required reason for rejecting this observation..."
                  className="w-full rounded border border-[#1E344B] bg-[#0B1522] px-2.5 py-2 text-xs text-[#F1F5F9] outline-none focus:border-rose-400"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={controlsDisabled || dismissReason.trim().length < 4}
                    onClick={() => runAction("DISMISSED", dismissReason.trim())}
                    className="rounded-md bg-rose-500 px-3.5 py-1.5 font-semibold text-white disabled:opacity-50"
                  >
                    Confirm Reject (DISMISSED)
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDismissOpen(false)}
                    className="rounded-md border border-[#1E344B] px-3 py-1.5 text-[#94A3B8]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Audit & Active Learning History */}
      {(obsHistory.length > 0 || obsCorrections.length > 0) && (
        <div className="border-t border-[#1E344B] pt-3.5 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
            Immutable Decision Audit Trail &amp; Active Learning History
          </p>
          <div className="space-y-1.5">
            {obsHistory.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-1 rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 font-mono text-[11px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-emerald-300">
                    {entry.action}: {entry.fromStatus} -&gt; {entry.toStatus}
                    {entry.reviewerName ? ` · Reviewer: ${entry.reviewerName}` : ""}
                  </span>
                  <span className="text-[#94A3B8]">{entry.timestampIso}</span>
                </div>
                <p className="text-[#F1F5F9]">{entry.note}</p>
              </div>
            ))}
            {obsCorrections.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/35 bg-[#060D16] px-3 py-2 font-mono text-[11px]"
              >
                <span className="text-cyan-300">
                  {c.id} · AI: {CATEGORY_META[c.originalCategory].shortLabel} -&gt; Human:{" "}
                  {CATEGORY_META[c.correctedCategory].shortLabel}
                </span>
                <span className={c.eligibleForActiveLearning ? "text-emerald-400" : "text-amber-300"}>
                  AL ELIGIBLE: {c.eligibleForActiveLearning ? "YES (HUMAN_VERIFIED)" : "NO"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
