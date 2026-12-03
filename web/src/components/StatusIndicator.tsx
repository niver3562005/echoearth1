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
        borderColor: `${meta.color}40`,
        backgroundColor: `${meta.color}14`,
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
      classes: "border-[#78A88A]/40 bg-[#78A88A]/15 text-[#A6D6B5]"
    },
    IN_REVIEW: {
      label: "In Human Review",
      classes: "border-[#D9A65A]/40 bg-[#D9A65A]/15 text-[#D9A65A]"
    },
    PENDING_HUMAN_REVIEW: {
      label: "Pending Review",
      classes: "border-[#D9A65A]/40 bg-[#D9A65A]/10 text-[#D9A65A]"
    },
    NEEDS_MORE_EVIDENCE: {
      label: "Needs Evidence",
      classes: "border-[#D9786C]/40 bg-[#D9786C]/15 text-[#D9786C]"
    },
    DISMISSED: {
      label: "Dismissed",
      classes: "border-[#31433B] bg-[#253630] text-[#A0B1A7]"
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
      classes: "border-[#78A88A]/45 bg-[#78A88A]/15 text-[#A6D6B5]"
    },
    CONTROLLED_SAMPLE: {
      label: "CONTROLLED SAMPLE",
      classes: "border-[#D9A65A]/35 bg-[#D9A65A]/10 text-[#D9A65A]"
    },
    MANUAL_FALLBACK: {
      label: "MANUAL FALLBACK",
      classes: "border-[#31433B] bg-[#253630] text-[#A0B1A7]"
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
      classes: "border-[#78A88A]/40 bg-[#78A88A]/15 text-[#A6D6B5]"
    },
    PARTIALLY_SUPPORTED: {
      label: "Partially Supported",
      classes: "border-[#D9A65A]/35 bg-[#D9A65A]/10 text-[#D9A65A]"
    },
    CONTRADICTORY: {
      label: "Modality Conflict",
      classes: "border-[#D9786C]/45 bg-[#D9786C]/15 text-[#D9786C]"
    },
    SINGLE_MODALITY: {
      label: "Single Modality",
      classes: "border-[#31433B] bg-[#253630] text-[#A0B1A7]"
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
      ? "text-[#A6D6B5] border-[#78A88A]/40 bg-[#78A88A]/12"
      : rating === "MODERATE"
        ? "text-[#D9A65A] border-[#D9A65A]/35 bg-[#D9A65A]/10"
        : "text-[#D9786C] border-[#D9786C]/40 bg-[#D9786C]/12";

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
      classes: "border-[#D9786C]/45 bg-[#D9786C]/15 text-[#D9786C]"
    },
    ELEVATED: {
      label: "Elevated Corridor",
      classes: "border-[#D9A65A]/45 bg-[#D9A65A]/12 text-[#D9A65A]"
    },
    BASELINE: {
      label: "Baseline",
      classes: "border-[#31433B] bg-[#253630] text-[#A0B1A7]"
    }
  };
  const { label, classes } = map[level];
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${classes}`}>
      {label}
    </span>
  );
};
