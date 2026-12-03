import React, { useMemo, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { ReviewPanel } from "../components/ReviewPanel";
import { ReviewStatusBadge } from "../components/StatusIndicator";
import { activeLearningPriorityScore } from "../data/intelligence";
import {
  AuditHistoryEntry,
  ObservationCategory,
  ObservationRecord,
  ReviewCorrectionRecord,
  ReviewStatus
} from "../types";

interface ReviewQueuePageProps {
  observations: ObservationRecord[];
  initialSelectedId?: string | null;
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

export const ReviewQueuePage: React.FC<ReviewQueuePageProps> = ({
  observations,
  initialSelectedId,
  auditHistory,
  corrections,
  onConfirmStatus
}) => {
  const [showPendingOnly, setShowPendingOnly] = useState(false);

  const sortedQueue = useMemo(() => {
    const filtered = showPendingOnly
      ? observations.filter(
          (o) => o.reviewStatus !== "HUMAN_VERIFIED" && o.reviewStatus !== "DISMISSED"
        )
      : observations;

    return [...filtered].sort(
      (a, b) => activeLearningPriorityScore(b) - activeLearningPriorityScore(a)
    );
  }, [observations, showPendingOnly]);

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId || null);
  const selectedObs =
    sortedQueue.find((o) => o.id === selectedId) || sortedQueue[0] || null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ACTIVE LEARNING & VERIFICATION WORKFLOW"
        title="Human Review Queue"
        description="Pending and contradictory observations are automatically prioritized for volunteer/ranger verification. Only HUMAN_VERIFIED records become Active Learning eligible."
        actions={
          <button
            type="button"
            onClick={() => setShowPendingOnly((v) => !v)}
            className={`rounded-md border px-3 py-2 font-mono text-[11px] transition ${
              showPendingOnly
                ? "border-[#D9A65A] bg-[#D9A65A]/15 text-[#D9A65A]"
                : "border-[#31433B] bg-[#172522] text-[#A0B1A7]"
            }`}
          >
            {showPendingOnly ? "Showing Pending Only" : "Showing All Records"}
          </button>
        }
      />

      {sortedQueue.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No observations in the selected queue view"
          description="Switch to all records or submit a new observation to review."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Queue Selector */}
          <aside className="space-y-2 lg:col-span-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#A0B1A7]">
              Priority Queue ({sortedQueue.length})
            </p>
            <div className="space-y-2">
              {sortedQueue.map((obs) => {
                const priority = activeLearningPriorityScore(obs);
                const active = selectedObs?.id === obs.id;
                return (
                  <button
                    key={obs.id}
                    type="button"
                    onClick={() => setSelectedId(obs.id)}
                    className={`w-full rounded-lg border p-3.5 text-left transition ${
                      active
                        ? "border-[#A6D6B5] bg-[#253630]"
                        : "border-[#31433B] bg-[#1D2C28] hover:border-[#78A88A]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#A6D6B5]">{obs.id}</span>
                      <ReviewStatusBadge status={obs.reviewStatus} />
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-xs font-semibold text-[#F0F4EF]">
                      {obs.title}
                    </p>
                    <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#A0B1A7]">
                      <span>{obs.siteName}</span>
                      {priority > 0 && <span className="text-[#D9A65A]">PRIORITY {priority}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Inspection & Verification Workbench */}
          <div className="lg:col-span-8">
            {selectedObs && (
              <ReviewPanel
                key={selectedObs.id}
                observation={selectedObs}
                auditHistory={auditHistory}
                corrections={corrections}
                onConfirmStatus={onConfirmStatus}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
