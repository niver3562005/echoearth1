import { activeLearningPriorityScore } from "./intelligence";
import { isSampleRecord } from "./mapFilter";
import { ObservationCategory, ObservationRecord, ReviewStatus } from "../types";

export type ReviewQueueTab = "PENDING" | "VERIFIED" | "REJECTED" | "ALL";
export type ReviewOriginFilter = "ALL" | "REAL" | "SAMPLE";

export interface ReviewerIdentity {
  authorized: boolean;
  reviewerId: string;
  reviewerName: string;
  reviewerEmail?: string;
  authMode: "FIREBASE_GOOGLE" | "AUTHORIZED_LOCAL_SESSION" | "UNAUTHORIZED";
}

export interface ReviewQueueCounts {
  all: number;
  pending: number;
  inReview: number;
  needsMoreEvidence: number;
  verified: number;
  rejected: number;
}

export function isPendingReviewStatus(status: ReviewStatus): boolean {
  return (
    status === "PENDING_HUMAN_REVIEW" ||
    status === "IN_REVIEW" ||
    status === "NEEDS_MORE_EVIDENCE"
  );
}

export function computeReviewQueueCounts(observations: ObservationRecord[]): ReviewQueueCounts {
  let pending = 0;
  let inReview = 0;
  let needsMoreEvidence = 0;
  let verified = 0;
  let rejected = 0;

  for (const obs of observations) {
    if (obs.reviewStatus === "HUMAN_VERIFIED") {
      verified += 1;
    } else if (obs.reviewStatus === "DISMISSED") {
      rejected += 1;
    } else {
      pending += 1;
      if (obs.reviewStatus === "IN_REVIEW") inReview += 1;
      if (obs.reviewStatus === "NEEDS_MORE_EVIDENCE") needsMoreEvidence += 1;
    }
  }

  return {
    all: observations.length,
    pending,
    inReview,
    needsMoreEvidence,
    verified,
    rejected
  };
}

export function filterReviewObservations(
  observations: ObservationRecord[],
  options: {
    tab?: ReviewQueueTab;
    category?: ObservationCategory | "ALL";
    origin?: ReviewOriginFilter;
    query?: string;
  } = {}
): ObservationRecord[] {
  const { tab = "ALL", category = "ALL", origin = "ALL", query = "" } = options;
  const q = query.trim().toLowerCase();

  const filtered = observations.filter((obs) => {
    if (tab === "PENDING" && !isPendingReviewStatus(obs.reviewStatus)) return false;
    if (tab === "VERIFIED" && obs.reviewStatus !== "HUMAN_VERIFIED") return false;
    if (tab === "REJECTED" && obs.reviewStatus !== "DISMISSED") return false;

    if (category !== "ALL" && obs.category !== category) return false;

    const sample = isSampleRecord(obs);
    if (origin === "REAL" && sample) return false;
    if (origin === "SAMPLE" && !sample) return false;

    if (q) {
      const hay = [
        obs.id,
        obs.title,
        obs.description,
        obs.siteName,
        obs.district,
        obs.reviewerNote || "",
        obs.dismissReason || ""
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const scoreDiff = activeLearningPriorityScore(b) - activeLearningPriorityScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    return b.createdEpochMs - a.createdEpochMs;
  });
}

export function resolveReviewerIdentity(params: {
  firebaseConfigured: boolean;
  firebaseUser: {
    uid: string;
    displayName: string | null;
    email: string | null;
  } | null;
  localReviewerAuthorized: boolean;
  localReviewerName: string;
}): ReviewerIdentity {
  if (params.firebaseUser) {
    const label =
      params.firebaseUser.displayName ||
      params.firebaseUser.email ||
      `Reviewer (${params.firebaseUser.uid.slice(0, 6)})`;
    return {
      authorized: true,
      reviewerId: params.firebaseUser.uid,
      reviewerName: label,
      reviewerEmail: params.firebaseUser.email || undefined,
      authMode: "FIREBASE_GOOGLE"
    };
  }

  if (params.firebaseConfigured) {
    return {
      authorized: false,
      reviewerId: "",
      reviewerName: "Unauthenticated Visitor",
      authMode: "UNAUTHORIZED"
    };
  }

  if (params.localReviewerAuthorized && params.localReviewerName.trim().length >= 2) {
    return {
      authorized: true,
      reviewerId: "local-authorized-reviewer",
      reviewerName: params.localReviewerName.trim(),
      authMode: "AUTHORIZED_LOCAL_SESSION"
    };
  }

  return {
    authorized: false,
    reviewerId: "",
    reviewerName: "Unauthenticated Visitor",
    authMode: "UNAUTHORIZED"
  };
}

export function validateReviewAction(params: {
  observation: ObservationRecord;
  newStatus: ReviewStatus;
  note: string;
  dismissReason?: string;
  reviewer: ReviewerIdentity;
}): { ok: true } | { ok: false; error: string } {
  if (!params.reviewer.authorized) {
    return {
      ok: false,
      error: "Access denied: Sign in as an authorized reviewer before modifying review status."
    };
  }

  if (params.observation.reviewStatus === "HUMAN_VERIFIED") {
    return {
      ok: false,
      error: "Record is locked as HUMAN_VERIFIED and cannot be altered."
    };
  }

  if (params.newStatus === "DISMISSED") {
    const reason = (params.dismissReason || "").trim();
    if (reason.length < 4) {
      return {
        ok: false,
        error: "Rejecting an observation requires a clear reason (at least 4 characters)."
      };
    }
  }

  if (params.newStatus === "NEEDS_MORE_EVIDENCE") {
    const note = (params.note || "").trim();
    if (note.length < 4) {
      return {
        ok: false,
        error: "Requesting additional information requires a reviewer comment specifying what evidence is needed."
      };
    }
  }

  return { ok: true };
}
