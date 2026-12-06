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
  const toneStyles = {
    forest: {
      card: "border-emerald-400/30 hover:border-emerald-400/60",
      iconWrap: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
      dot: "bg-emerald-400 shadow-[0_0_8px_#34d399]",
      glow: "from-emerald-500/10"
    },
    mint: {
      card: "border-cyan-400/30 hover:border-cyan-400/60",
      iconWrap: "border-cyan-400/35 bg-cyan-500/15 text-cyan-300",
      dot: "bg-cyan-400 shadow-[0_0_8px_#22d3ee]",
      glow: "from-cyan-500/10"
    },
    amber: {
      card: "border-amber-400/35 hover:border-amber-400/65",
      iconWrap: "border-amber-400/35 bg-amber-500/15 text-amber-300",
      dot: "bg-amber-400 shadow-[0_0_8px_#fbbf24]",
      glow: "from-amber-500/10"
    },
    neutral: {
      card: "border-violet-400/30 hover:border-violet-400/60",
      iconWrap: "border-violet-400/35 bg-violet-500/15 text-violet-300",
      dot: "bg-violet-400 shadow-[0_0_8px_#a78bfa]",
      glow: "from-violet-500/10"
    }
  }[tone];

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border bg-gradient-to-br ${toneStyles.glow} via-[#101E2E] to-[#0B1522] p-5 transition-all duration-200 ${toneStyles.card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#94A3B8]">
          {label}
        </span>
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-lg border ${toneStyles.iconWrap}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="font-display text-3xl font-bold tracking-tight text-white">{value}</span>
        {trendLabel && <span className="font-mono text-[11px] text-cyan-300">{trendLabel}</span>}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${toneStyles.dot}`} />
        <p className="text-xs text-[#94A3B8]">{detail}</p>
      </div>
    </div>
  );
};
