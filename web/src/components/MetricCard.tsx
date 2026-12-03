import React from "react";
import { LucideIcon } from "lucide-react";

interface MetricCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone?: "forest" | "mint" | "amber" | "neutral";
  trendLabel?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  detail,
  icon: Icon,
  tone = "forest",
  trendLabel
}) => {
  const toneClasses = {
    forest: "border-[#31433B] text-[#78A88A]",
    mint: "border-[#31433B] text-[#A6D6B5]",
    amber: "border-[#D9A65A]/30 text-[#D9A65A]",
    neutral: "border-[#31433B] text-[#F0F4EF]"
  }[tone];

  const barColor = {
    forest: "bg-[#78A88A]",
    mint: "bg-[#A6D6B5]",
    amber: "bg-[#D9A65A]",
    neutral: "bg-[#A0B1A7]"
  }[tone];

  return (
    <div
      className={`group relative overflow-hidden rounded-lg border bg-[#1D2C28] p-4 transition-colors duration-200 hover:border-[#78A88A]/50 ${toneClasses}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#A0B1A7]">
          {label}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#31433B] bg-[#172522]">
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="font-display text-3xl font-bold tracking-tight text-[#F0F4EF]">
          {value}
        </span>
        {trendLabel && (
          <span className="font-mono text-[11px] text-[#A6D6B5]">{trendLabel}</span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span className={`h-1.5 w-1.5 rounded-full ${barColor}`} />
        <p className="text-xs text-[#A0B1A7]">{detail}</p>
      </div>
    </div>
  );
};
