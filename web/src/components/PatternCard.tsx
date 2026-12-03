import React from "react";
import { GitBranch, Globe, Loader2, Sparkles } from "lucide-react";
import { ObservationRecord, RecurringPattern, TrilingualBrief } from "../types";
import { CategoryPill, OriginBadge, ReviewStatusBadge } from "./StatusIndicator";

interface PatternCardProps {
  pattern: RecurringPattern;
  supportingObservations: ObservationRecord[];
  brief?: TrilingualBrief;
  isSynthesizing: boolean;
  onSynthesizeBrief: (patternId: string) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

export const PatternCard: React.FC<PatternCardProps> = ({
  pattern,
  supportingObservations,
  brief,
  isSynthesizing,
  onSynthesizeBrief,
  onInspectObservation
}) => {
  return (
    <div className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#31433B] pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 font-mono text-xs font-semibold text-[#A6D6B5]">
              <GitBranch className="h-3.5 w-3.5 text-[#78A88A]" />
              {pattern.id}
            </span>
            <OriginBadge origin={pattern.dataOrigin} />
            <CategoryPill category={pattern.category} compact />
          </div>
          <h3 className="font-display text-base font-semibold text-[#F0F4EF]">
            {pattern.title}
          </h3>
        </div>
        <ReviewStatusBadge status={pattern.reviewStatus} />
      </div>

      <p className="text-xs leading-relaxed text-[#F0F4EF]">{pattern.summary}</p>

      <div className="grid grid-cols-2 gap-2.5 rounded-md border border-[#31433B] bg-[#172522] p-3 text-xs sm:grid-cols-4">
        <div>
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Reports</span>
          <p className="mt-0.5 font-mono font-semibold text-[#F0F4EF]">
            {pattern.supportingObservationIds.length} linked
          </p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Radius</span>
          <p className="mt-0.5 font-mono font-semibold text-[#A6D6B5]">{pattern.radiusKm} km</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Time Window</span>
          <p className="mt-0.5 font-mono text-[#F0F4EF]">{pattern.dateWindow}</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">Corridor</span>
          <p className="mt-0.5 truncate text-[#F0F4EF]">{pattern.region}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {supportingObservations.map((obs) => (
            <button
              key={obs.id}
              type="button"
              onClick={() => onInspectObservation(obs)}
              className="rounded border border-[#31433B] bg-[#101B19] px-2.5 py-1 font-mono text-[11px] text-[#A6D6B5] transition hover:border-[#78A88A]"
            >
              {obs.id}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={isSynthesizing}
          onClick={() => onSynthesizeBrief(pattern.id)}
          className="flex items-center gap-1.5 rounded-md border border-[#78A88A]/50 bg-[#253630] px-3 py-1.5 text-xs font-medium text-[#A6D6B5] hover:bg-[#78A88A] hover:text-[#101B19] disabled:opacity-60"
        >
          {isSynthesizing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          Generate Trilingual Brief (EN / SI / TA)
        </button>
      </div>

      {brief && (
        <div className="rounded-md border border-[#78A88A]/35 bg-[#101B19] p-4 text-xs space-y-2">
          <div className="flex items-center justify-between border-b border-[#31433B] pb-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#A6D6B5]">
              <Globe className="h-3.5 w-3.5" />
              Trilingual Advisory · {brief.model_identifier}
            </span>
          </div>
          <p className="text-[#F0F4EF]">
            <strong className="text-[#78A88A]">Assessment:</strong> {brief.corridor_assessment}
          </p>
          <p className="text-[#F0F4EF]">
            <strong className="text-[#A6D6B5]">EN:</strong> {brief.advisory_en}
          </p>
          <p className="text-[#F0F4EF]">
            <strong className="text-[#A6D6B5]">SI:</strong> {brief.advisory_si}
          </p>
          <p className="text-[#F0F4EF]">
            <strong className="text-[#A6D6B5]">TA:</strong> {brief.advisory_ta}
          </p>
          <p className="text-[11px] text-[#D9A65A]">{brief.uncertainty_note}</p>
        </div>
      )}
    </div>
  );
};
