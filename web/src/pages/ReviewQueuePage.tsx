import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  Search,
  ShieldCheck,
  Unlock,
  XCircle
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { MetricCard } from "../components/MetricCard";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { ReviewPanel } from "../components/ReviewPanel";
import { ReviewStatusBadge } from "../components/StatusIndicator";
import { activeLearningPriorityScore } from "../data/intelligence";
import {
  ReviewOriginFilter,
  ReviewQueueTab,
  ReviewerIdentity,
  computeReviewQueueCounts,
  filterReviewObservations
} from "../data/reviewFilter";
import {
  AuditHistoryEntry,
  CATEGORY_META,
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
  reviewer: ReviewerIdentity;
  firebaseConfigured: boolean;
  onFirebaseSignIn: () => Promise<void>;
  localReviewerName: string;
  onAuthorizeLocalReviewer: (name: string) => void;
  onRevokeLocalReviewer: () => void;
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
  reviewer,
  firebaseConfigured,
  onFirebaseSignIn,
  localReviewerName,
  onAuthorizeLocalReviewer,
  onRevokeLocalReviewer,
  onConfirmStatus
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [tab, setTab] = useState<ReviewQueueTab>("PENDING");
  const [categoryFilter, setCategoryFilter] = useState<ObservationCategory | "ALL">("ALL");
  const [originFilter, setOriginFilter] = useState<ReviewOriginFilter>("ALL");
  const [query, setQuery] = useState("");
  const [reviewerNameInput, setReviewerNameInput] = useState(
    localReviewerName || "Field Reviewer"
  );

  const counts = useMemo(() => computeReviewQueueCounts(observations), [observations]);

  const sortedQueue = useMemo(
    () =>
      filterReviewObservations(observations, {
        tab,
        category: categoryFilter,
        origin: originFilter,
        query
      }),
    [observations, tab, categoryFilter, originFilter, query]
  );

  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId || null);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
      const target = observations.find((o) => o.id === initialSelectedId);
      if (target) {
        if (target.reviewStatus === "HUMAN_VERIFIED") setTab("VERIFIED");
        else if (target.reviewStatus === "DISMISSED") setTab("REJECTED");
        else setTab("PENDING");
      }
    }
  }, [initialSelectedId, observations]);

  const selectedObs =
    sortedQueue.find((o) => o.id === selectedId) || sortedQueue[0] || null;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="STAGE 8 · HUMAN REVIEW & ACTIVE LEARNING CENTRE"
        title="Human Review Centre"
        description="Pending, verified, and rejected observations with strict separation between AI suggestions and authoritative human verification decisions."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={ClipboardCheck}
        emptyTitle="Review centre is empty"
        emptyDescription="Submit an environmental observation or restore sample records to test verification workflows."
      >
        <div className="space-y-6">
          {/* Reviewer Access Control Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
              reviewer.authorized
                ? "border-emerald-400/40 bg-emerald-500/10"
                : "border-rose-400/45 bg-rose-500/10"
            }`}
          >
            <div className="flex items-start gap-3">
              {reviewer.authorized ? (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              ) : (
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
              )}
              <div className="space-y-0.5 text-xs">
                <p className="font-semibold text-white">
                  {reviewer.authorized
                    ? `Authorized Reviewer Session: ${reviewer.reviewerName}`
                    : "Read-Only Mode · Reviewer Authorization Required"}
                </p>
                <p className="text-[#94A3B8]">
                  {reviewer.authorized
                    ? `Auth Mode: ${
                        reviewer.authMode === "FIREBASE_GOOGLE"
                          ? "Google Sign-In (Firebase Auth)"
                          : "Authorized Local Reviewer Session"
                      } — Verify, Reject, Request Info, and Comment actions unlocked.`
                    : firebaseConfigured
                      ? "Sign in with Google Auth to unlock human verification and audit logging."
                      : "Authorize an active reviewer session below to test Verify, Reject, and Evidence Request controls."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {firebaseConfigured ? (
                !reviewer.authorized && (
                  <button
                    type="button"
                    onClick={() => void onFirebaseSignIn()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-2 font-mono text-xs font-bold text-[#041017] hover:brightness-110"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    Sign in with Google to Review
                  </button>
                )
              ) : reviewer.authorized ? (
                <button
                  type="button"
                  onClick={onRevokeLocalReviewer}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/45 bg-[#0B1522] px-3 py-1.5 font-mono text-xs text-rose-200 hover:bg-rose-500/15"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Lock to Read-Only Visitor
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={reviewerNameInput}
                    onChange={(e) => setReviewerNameInput(e.target.value)}
                    placeholder="Reviewer name..."
                    aria-label="Authorized reviewer name"
                    className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-1.5 font-mono text-xs text-white outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    disabled={reviewerNameInput.trim().length < 2}
                    onClick={() => onAuthorizeLocalReviewer(reviewerNameInput.trim())}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-1.5 font-mono text-xs font-bold text-[#041017] hover:brightness-110 disabled:opacity-50"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    Authorize Reviewer Session
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Summary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Pending Review"
              value={counts.pending}
              detail={`${counts.inReview} in review · ${counts.needsMoreEvidence} awaiting info`}
              icon={Clock}
              tone="amber"
            />
            <MetricCard
              label="Human Verified"
              value={counts.verified}
              detail="Locked & Active Learning eligible"
              icon={CheckCircle2}
              tone="mint"
            />
            <MetricCard
              label="Rejected / Dismissed"
              value={counts.rejected}
              detail="Closed with documented dismissal reason"
              icon={XCircle}
              tone="neutral"
            />
            <MetricCard
              label="Total Queue Records"
              value={counts.all}
              detail={`${corrections.length} logged review decision(s)`}
              icon={ClipboardCheck}
              tone="forest"
            />
          </div>

          {/* Status Tabs + Search + Filters */}
          <div className="flex flex-col gap-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["PENDING", `Pending (${counts.pending})`],
                  ["VERIFIED", `Verified (${counts.verified})`],
                  ["REJECTED", `Rejected (${counts.rejected})`],
                  ["ALL", `All Records (${counts.all})`]
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-lg border px-3.5 py-2 font-mono text-xs transition ${
                    tab === key
                      ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                      : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#94A3B8]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ID, site, note..."
                  className="w-full rounded-lg border border-[#1E344B] bg-[#0B1522] py-2 pl-8 pr-3 font-mono text-xs text-white placeholder-[#94A3B8]/70 outline-none focus:border-cyan-400"
                />
              </div>

              <select
                aria-label="Filter review queue by category"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as ObservationCategory | "ALL")
                }
                className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
              >
                <option value="ALL">All Categories</option>
                {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].shortLabel}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter review queue by origin"
                value={originFilter}
                onChange={(e) => setOriginFilter(e.target.value as ReviewOriginFilter)}
                className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
              >
                <option value="ALL">Real + Sample</option>
                <option value="REAL">Real Submissions Only</option>
                <option value="SAMPLE">Controlled Samples Only</option>
              </select>
            </div>
          </div>

          {sortedQueue.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No observations match the selected review filter"
              description="Switch between Pending, Verified, Rejected, or All Records, or clear search filters."
            />
          ) : (
            <div className="grid gap-6 xl:grid-cols-12">
              {/* Left Queue Selector */}
              <aside className="space-y-3 xl:col-span-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                  Review Queue ({sortedQueue.length})
                </p>
                <div className="space-y-2.5">
                  {sortedQueue.map((obs) => {
                    const priority = activeLearningPriorityScore(obs);
                    const active = selectedObs?.id === obs.id;
                    return (
                      <button
                        key={obs.id}
                        type="button"
                        onClick={() => setSelectedId(obs.id)}
                        className={`w-full rounded-xl border p-4 text-left transition ${
                          active
                            ? "border-cyan-400 bg-[#16293E] shadow-md"
                            : "border-[#1E344B] bg-[#101E2E] hover:border-cyan-400/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-cyan-300">{obs.id}</span>
                          <ReviewStatusBadge status={obs.reviewStatus} />
                        </div>
                        <p className="mt-2 line-clamp-1 text-xs font-semibold text-[#F1F5F9]">
                          {obs.title}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#94A3B8]">
                          <span>
                            {obs.siteName}, {obs.district}
                          </span>
                          <span>{obs.observedAtLabel}</span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px]">
                          <span className="text-sky-300">
                            {CATEGORY_META[obs.category]?.shortLabel || obs.category}
                          </span>
                          {priority > 0 && (
                            <span className="text-amber-300">PRIORITY {priority}</span>
                          )}
                        </div>
                        {(obs.reviewerNote || obs.dismissReason) && (
                          <p className="mt-2 line-clamp-1 rounded border border-[#1E344B] bg-[#0B1522] px-2 py-1 font-mono text-[10px] text-[#94A3B8]">
                            Note: {obs.dismissReason || obs.reviewerNote}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Right Inspection & Verification Workbench */}
              <div className="xl:col-span-8">
                {selectedObs && (
                  <ReviewPanel
                    key={selectedObs.id}
                    observation={selectedObs}
                    auditHistory={auditHistory}
                    corrections={corrections}
                    reviewer={reviewer}
                    onConfirmStatus={onConfirmStatus}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </PageStateBoundary>
    </div>
  );
};
