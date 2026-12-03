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
    <div className="flex flex-col gap-4 border-b border-[#31433B] pb-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl space-y-1.5">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#78A88A]">
          {eyebrow}
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#F0F4EF] sm:text-3xl">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-[#A0B1A7]">{description}</p>
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
};
