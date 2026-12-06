import React from "react";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions
}) => {
  return (
    <div className="flex flex-col gap-4 border-b border-[#1E344B] pb-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl space-y-1.5">
        <p className="bg-gradient-to-r from-emerald-400 via-cyan-400 to-sky-400 bg-clip-text font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-transparent">
          {eyebrow}
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-3xl">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-[#94A3B8]">{description}</p>
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
};
