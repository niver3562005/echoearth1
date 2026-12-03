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
      ? "border-[#D9786C]/40 bg-[#D9786C]/10 text-[#D9786C]"
      : statusTone === "amber"
        ? "border-[#D9A65A]/40 bg-[#D9A65A]/10 text-[#D9A65A]"
        : "border-[#78A88A]/40 bg-[#78A88A]/10 text-[#A6D6B5]";

  return (
    <section className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#31433B] pb-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#78A88A]">
              {moduleNumber}
            </span>
            <span className={`rounded border px-2 py-0.5 font-mono text-[10px] ${statusClasses}`}>
              {statusLabel}
            </span>
          </div>
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-[#F0F4EF]">
            <Icon className="h-4 w-4 text-[#A6D6B5]" />
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-[#A0B1A7]">{description}</p>
        </div>

        <div className="rounded-md border border-[#31433B] bg-[#172522] px-3 py-2 text-right">
          <span className="block font-mono text-[10px] uppercase text-[#A0B1A7]">
            Supporting Records
          </span>
          <span className="font-display text-lg font-bold text-[#F0F4EF]">{supportingCount}</span>
        </div>
      </div>

      <div className="grid gap-3 rounded-md border border-[#31433B] bg-[#172522] p-3 text-xs md:grid-cols-3">
        <div>
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Input Evidence</span>
          <p className="mt-1 text-[#F0F4EF]">{inputEvidence}</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Evidence Quality</span>
          <p className="mt-1 text-[#A6D6B5]">{qualitySummary}</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Known Limitations</span>
          <p className="mt-1 text-[#D9A65A]">{limitations}</p>
        </div>
      </div>

      <div>{children}</div>
    </section>
  );
};
