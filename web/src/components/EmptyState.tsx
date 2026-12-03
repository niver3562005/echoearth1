import React from "react";
import { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#31433B] bg-[#172522]/70 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#31433B] bg-[#1D2C28] text-[#78A88A]">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 font-display text-base font-semibold text-[#F0F4EF]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#A0B1A7]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
