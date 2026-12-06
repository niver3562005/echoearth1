import React from "react";
import {
  CATEGORY_META,
  DataOrigin,
  EvidenceQualityRating,
  HotspotRiskLevel,
  MultimodalConsistencyStatus,
  ObservationCategory,
  ReviewStatus
} from "../types";

export const CategoryPill: React.FC<{ category: ObservationCategory; compact?: boolean }> = ({
  category,
  compact = false
}) => {
  const meta = CATEGORY_META[category];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium"
      style={{
        borderColor: `${meta.color}4D`,
        backgroundColor: `${meta.color}1A`,
        color: meta.color
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
};

export const ReviewStatusBadge: React.FC<{ status: ReviewStatus }> = ({ status }) => {
  const config: Record<ReviewStatus, { label: string; classes: string }> = {
    HUMAN_VERIFIED: {
      label: "Human Verified",
      classes: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300"
    },
    IN_REVIEW: {
      label: "In Human Review",
      classes: "border-cyan-400/45 bg-cyan-500/15 text-cyan-300"
    },
    PENDING_HUMAN_REVIEW: {
      label: "Pending Review",
      classes: "border-amber-400/45 bg-amber-500/12 text-amber-300"
    },
    NEEDS_MORE_EVIDENCE: {
      label: "Needs Evidence",
      classes: "border-rose-400/45 bg-rose-500/15 text-rose-300"
    },
    DISMISSED: {
      label: "Dismissed",
      classes: "border-[#1E344B] bg-[#16293E] text-[#94A3B8]"
    }
  };
  const { label, classes } = config[status];
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${classes}`}
    >
      {label}
    </span>
  );
};

export const OriginBadge: React.FC<{ origin: DataOrigin }> = ({ origin }) => {
  const map: Record<DataOrigin, { label: string; classes: string }> = {
    LIVE_GEMINI: {
      label: "LIVE GEMINI",
      classes: "border-cyan-400/45 bg-cyan-500/15 text-cyan-300"
    },
    CONTROLLED_SAMPLE: {
      label: "CONTROLLED SAMPLE",
      classes: "border-amber-400/40 bg-amber-500/10 text-amber-300"
    },
    MANUAL_FALLBACK: {
      label: "MANUAL FALLBACK",
      classes: "border-[#1E344B] bg-[#16293E] text-[#94A3B8]"
    }
  };
  const { label, classes } = map[origin];
  return (
    <span
      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] tracking-wider ${classes}`}
    >
      {label}
    </span>
  );
};

export const ConsistencyBadge: React.FC<{ status: MultimodalConsistencyStatus }> = ({
  status
}) => {
  const map: Record<MultimodalConsistencyStatus, { label: string; classes: string }> = {
    SUPPORTED: {
      label: "Supported Across Modalities",
      classes: "border-emerald-400/45 bg-emerald-500/15 text-emerald-300"
    },
    PARTIALLY_SUPPORTED: {
      label: "Partially Supported",
      classes: "border-amber-400/40 bg-amber-500/12 text-amber-300"
    },
    CONTRADICTORY: {
      label: "Modality Conflict",
      classes: "border-rose-400/45 bg-rose-500/15 text-rose-300"
    },
    SINGLE_MODALITY: {
      label: "Single Modality",
      classes: "border-[#1E344B] bg-[#16293E] text-[#94A3B8]"
    }
  };
  const { label, classes } = map[status];
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${classes}`}>
      {label}
    </span>
  );
};

export const QualityBadge: React.FC<{ rating: EvidenceQualityRating; score: number }> = ({
  rating,
  score
}) => {
  const color =
    rating === "HIGH"
      ? "text-emerald-300 border-emerald-400/40 bg-emerald-500/12"
      : rating === "MODERATE"
        ? "text-amber-300 border-amber-400/40 bg-amber-500/12"
        : "text-rose-300 border-rose-400/45 bg-rose-500/12";

  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] ${color}`}>
      QUALITY {score}% · {rating}
    </span>
  );
};

export const HotspotBadge: React.FC<{ level: HotspotRiskLevel }> = ({ level }) => {
  const map: Record<HotspotRiskLevel, { label: string; classes: string }> = {
    HIGH_REVIEW_PRIORITY: {
      label: "High Review Priority",
      classes: "border-rose-400/45 bg-rose-500/15 text-rose-300"
    },
    ELEVATED: {
      label: "Elevated Corridor",
      classes: "border-amber-400/45 bg-amber-500/12 text-amber-300"
    },
    BASELINE: {
      label: "Baseline",
      classes: "border-[#1E344B] bg-[#16293E] text-[#94A3B8]"
    }
  };
  const { label, classes } = map[level];
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${classes}`}>
      {label}
    </span>
  );
};
