import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  MapPin,
  ShieldAlert,
  XCircle
} from "lucide-react";
import { activeLearningPriorityScore } from "../data/intelligence";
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
  onConfirmStatus
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ObservationCategory>(
    observation.category
  );
  const [reviewerNote, setReviewerNote] = useState(observation.reviewerNote || "");
  const [dismissReason, setDismissReason] = useState("");
  const [confirmVerifyOpen, setConfirmVerifyOpen] = useState(false);
  const [confirmDismissOpen, setConfirmDismissOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const priority = activeLearningPriorityScore(observation);
  const isLockedVerified = observation.reviewStatus === "HUMAN_VERIFIED";

  const obsHistory = auditHistory.filter((a) => a.observationId === observation.id);
  const obsCorrections = corrections.filter((c) => c.observationId === observation.id);

  const runAction = async (status: ReviewStatus, reason?: string) => {
    setBusy(true);
    try {
      await onConfirmStatus({
        observationId: observation.id,
        newStatus: status,
        correctedCategory: selectedCategory,
        note: reviewerNote,
        dismissReason: reason
      });
      setConfirmVerifyOpen(false);
      setConfirmDismissOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#31433B] pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#A6D6B5]">
              {observation.id}
            </span>
            <OriginBadge origin={observation.dataOrigin} />
            <ReviewStatusBadge status={observation.reviewStatus} />
            {priority > 0 && (
              <span className="rounded border border-[#D9A65A]/40 bg-[#D9A65A]/10 px-2 py-0.5 font-mono text-[10px] text-[#D9A65A]">
                AL PRIORITY {priority}/100
              </span>
            )}
          </div>
          <h3 className="font-display text-lg font-semibold text-[#F0F4EF]">
            {observation.title}
          </h3>
          <p className="flex items-center gap-1.5 font-mono text-[11px] text-[#A0B1A7]">
            <MapPin className="h-3.5 w-3.5 text-[#78A88A]" />
            {observation.siteName}, {observation.district} ({observation.latitude.toFixed(4)},{" "}
            {observation.longitude.toFixed(4)})
          </p>
        </div>

        <QualityBadge
          rating={observation.intelligence.evidenceQualityRating}
          score={observation.intelligence.evidenceQualityScore}
        />
      </div>

      {/* Original Evidence & Multimodal Findings */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-md border border-[#31433B] bg-[#172522] p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#78A88A]">
            Original Community Submission ({observation.languageCode})
          </p>
          <p className="text-xs leading-relaxed text-[#F0F4EF]">{observation.description}</p>
          {observation.photoPreviewUrl && (
            <img
              src={observation.photoPreviewUrl}
              alt="Submitted field evidence"
              className="max-h-48 w-full rounded border border-[#31433B] object-cover"
            />
          )}
          {observation.audioPreviewUrl && (
            <audio controls src={observation.audioPreviewUrl} className="h-8 w-full" />
          )}
          {observation.intelligence.acousticEnergyBars.length > 0 && (
            <div className="space-y-1">
              <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">
                Acoustic Energy Envelope ({observation.audioDurationSec ?? "?"}s)
              </span>
              <div className="flex h-10 items-end gap-1 rounded border border-[#31433B] bg-[#101B19] px-2 py-1.5">
                {observation.intelligence.acousticEnergyBars.map((bar, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-sm bg-[#78A88A]"
                    style={{ height: `${bar}%` }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-md border border-[#31433B] bg-[#172522] p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#78A88A]">
              AI-Generated Findings (Assistive Only)
            </span>
            <ConsistencyBadge status={observation.intelligence.multimodalConsistencyStatus} />
          </div>
          <p className="text-xs leading-relaxed text-[#F0F4EF]">
            {observation.evidenceSummary}
          </p>

          <div className="space-y-1.5 text-[11px]">
            <p className="text-[#A0B1A7]">
              <strong className="text-[#F0F4EF]">AI Confidence:</strong>{" "}
              {observation.confidencePercent}% ·{" "}
              <strong className="text-[#F0F4EF]">Nearest Reserve:</strong>{" "}
              {observation.intelligence.nearestReserveName} (~
              {observation.intelligence.nearestReserveDistanceKm} km)
            </p>
            {observation.intelligence.multimodalConflicts.length > 0 && (
              <div className="rounded border border-[#D9786C]/40 bg-[#D9786C]/10 p-2 text-[#D9786C]">
                <strong>Conflicts Detected:</strong>{" "}
                {observation.intelligence.multimodalConflicts.join(" ")}
              </div>
            )}
            <div className="rounded border border-[#D9A65A]/35 bg-[#D9A65A]/10 p-2.5 text-[#D9A65A]">
              <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />
              <strong>Model Limitations:</strong> {observation.limitations}
            </div>
          </div>
        </div>
      </div>

      {/* Reviewer Category Correction + Action Gate */}
      <div className="rounded-md border border-[#31433B] bg-[#172522] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F0F4EF]">
            <ClipboardCheck className="h-4 w-4 text-[#A6D6B5]" />
            Human Verification & Active Learning Category Confirmation
          </span>
          <CategoryPill category={selectedCategory} compact />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => (
            <button
              type="button"
              key={cat}
              disabled={isLockedVerified}
              onClick={() => setSelectedCategory(cat)}
              className={`rounded border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-60 ${
                selectedCategory === cat
                  ? "border-[#A6D6B5] bg-[#253630] text-[#F0F4EF]"
                  : "border-[#31433B] bg-[#101B19] text-[#A0B1A7] hover:text-[#F0F4EF]"
              }`}
            >
              {CATEGORY_META[cat].shortLabel}
            </button>
          ))}
        </div>

        <textarea
          value={reviewerNote}
          onChange={(e) => setReviewerNote(e.target.value)}
          disabled={isLockedVerified}
          rows={2}
          placeholder="Add ground-verification note (permits checked, ranger inspection findings, species uncertainty)..."
          className="w-full rounded-md border border-[#31433B] bg-[#101B19] p-2.5 text-xs text-[#F0F4EF] placeholder-[#A0B1A7]/70 outline-none focus:border-[#78A88A] disabled:opacity-60"
        />

        {isLockedVerified ? (
          <div className="rounded border border-[#78A88A]/40 bg-[#78A88A]/10 px-3 py-2 text-xs text-[#A6D6B5]">
            Record is locked as HUMAN_VERIFIED. Only verified observations are marked eligible for
            Active Learning.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmDismissOpen(false);
                  setConfirmVerifyOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-md bg-[#78A88A] px-3.5 py-2 text-xs font-semibold text-[#101B19] hover:bg-[#A6D6B5]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Verify Observation
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => runAction("NEEDS_MORE_EVIDENCE")}
                className="flex items-center gap-1.5 rounded-md border border-[#D9A65A]/50 bg-[#D9A65A]/10 px-3.5 py-2 text-xs font-medium text-[#D9A65A] hover:bg-[#D9A65A]/20"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Request Further Evidence
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmVerifyOpen(false);
                  setConfirmDismissOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-md border border-[#D9786C]/45 bg-[#D9786C]/10 px-3.5 py-2 text-xs font-medium text-[#D9786C] hover:bg-[#D9786C]/20"
              >
                <XCircle className="h-3.5 w-3.5" />
                Dismiss Observation
              </button>
            </div>

            {confirmVerifyOpen && (
              <div className="rounded-md border border-[#78A88A] bg-[#101B19] p-3 text-xs space-y-2">
                <p className="font-medium text-[#F0F4EF]">
                  <ShieldAlert className="mr-1 inline h-4 w-4 text-[#A6D6B5]" />
                  Confirm Human Verification: Once marked HUMAN_VERIFIED, this status locks and
                  logs category "{CATEGORY_META[selectedCategory].shortLabel}" as Active Learning
                  eligible.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction("HUMAN_VERIFIED")}
                    className="rounded bg-[#78A88A] px-3 py-1.5 font-semibold text-[#101B19]"
                  >
                    Confirm & Lock HUMAN_VERIFIED
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmVerifyOpen(false)}
                    className="rounded border border-[#31433B] px-3 py-1.5 text-[#A0B1A7]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {confirmDismissOpen && (
              <div className="rounded-md border border-[#D9786C]/50 bg-[#101B19] p-3 text-xs space-y-2">
                <p className="font-medium text-[#F0F4EF]">
                  Provide dismissal reason (false positive, duplicate report, or permitted road work):
                </p>
                <input
                  value={dismissReason}
                  onChange={(e) => setDismissReason(e.target.value)}
                  placeholder="Required reason for dismissing this report..."
                  className="w-full rounded border border-[#31433B] bg-[#172522] px-2.5 py-1.5 text-xs text-[#F0F4EF] outline-none focus:border-[#D9786C]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy || dismissReason.trim().length < 4}
                    onClick={() => runAction("DISMISSED", dismissReason.trim())}
                    className="rounded bg-[#D9786C] px-3 py-1.5 font-semibold text-[#101B19] disabled:opacity-50"
                  >
                    Confirm Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDismissOpen(false)}
                    className="rounded border border-[#31433B] px-3 py-1.5 text-[#A0B1A7]"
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
        <div className="border-t border-[#31433B] pt-3 space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#A0B1A7]">
            Visible Audit & Active Learning History
          </p>
          <div className="space-y-1.5">
            {obsHistory.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#31433B] bg-[#172522] px-3 py-2 font-mono text-[11px]"
              >
                <span className="text-[#F0F4EF]">
                  {entry.action}: {entry.fromStatus} -&gt; {entry.toStatus}
                </span>
                <span className="text-[#A0B1A7]">{entry.timestampIso}</span>
              </div>
            ))}
            {obsCorrections.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#78A88A]/35 bg-[#101B19] px-3 py-2 font-mono text-[11px]"
              >
                <span className="text-[#A6D6B5]">
                  {c.id} · {CATEGORY_META[c.originalCategory].shortLabel} -&gt;{" "}
                  {CATEGORY_META[c.correctedCategory].shortLabel}
                </span>
                <span className={c.eligibleForActiveLearning ? "text-[#78A88A]" : "text-[#D9A65A]"}>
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
