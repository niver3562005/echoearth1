import React from "react";
import { LucideIcon } from "lucide-react";

interface IntelligenceModuleCardProps {
  moduleNumber: string;
  title: string;
  description: string;
  inputEvidence: string;
  statusLabel: string;
  statusTone?: "forest" | "amber" | "coral";
  qualitySummary: string;
  limitations: string;
  supportingCount: number;
  icon: LucideIcon;
  children: React.ReactNode;
}

export const IntelligenceModuleCard: React.FC<IntelligenceModuleCardProps> = ({
  moduleNumber,
  title,
  description,
  inputEvidence,
  statusLabel,
  statusTone = "forest",
  qualitySummary,
  limitations,
  supportingCount,
  icon: Icon,
  children
}) => {
  const statusClasses =
    statusTone === "coral"
      ? "border-rose-400/45 bg-rose-500/12 text-rose-300"
      : statusTone === "amber"
        ? "border-amber-400/45 bg-amber-500/12 text-amber-300"
        : "border-cyan-400/40 bg-cyan-500/12 text-cyan-300";

  return (
    <section className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-6 space-y-5 shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E344B] pb-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-400">
              {moduleNumber}
            </span>
            <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${statusClasses}`}>
              {statusLabel}
            </span>
          </div>
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[#F1F5F9]">
            <Icon className="h-4.5 w-4.5 text-emerald-400" />
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-[#94A3B8]">{description}</p>
        </div>

        <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] px-3.5 py-2 text-right">
          <span className="block font-mono text-[10px] uppercase text-[#94A3B8]">
            Supporting Records
          </span>
          <span className="font-display text-lg font-bold text-cyan-300">{supportingCount}</span>
        </div>
      </div>

      <div className="grid gap-3 rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs md:grid-cols-3">
        <div>
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Input Evidence</span>
          <p className="mt-1 text-[#F1F5F9]">{inputEvidence}</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Evidence Quality</span>
          <p className="mt-1 text-emerald-300">{qualitySummary}</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Known Limitations</span>
          <p className="mt-1 text-amber-300">{limitations}</p>
        </div>
      </div>

      <div>{children}</div>
    </section>
  );
};
