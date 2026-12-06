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
    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E344B] pb-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 font-mono text-xs font-semibold text-cyan-300">
              <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
              {pattern.id}
            </span>
            <OriginBadge origin={pattern.dataOrigin} />
            <CategoryPill category={pattern.category} compact />
          </div>
          <h3 className="font-display text-base font-semibold text-[#F1F5F9]">
            {pattern.title}
          </h3>
        </div>
        <ReviewStatusBadge status={pattern.reviewStatus} />
      </div>

      <p className="text-xs leading-relaxed text-[#F1F5F9]">{pattern.summary}</p>

      <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 text-xs sm:grid-cols-4">
        <div>
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Reports</span>
          <p className="mt-0.5 font-mono font-semibold text-white">
            {pattern.supportingObservationIds.length} linked
          </p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Radius</span>
          <p className="mt-0.5 font-mono font-semibold text-emerald-300">{pattern.radiusKm} km</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Time Window</span>
          <p className="mt-0.5 font-mono text-cyan-300">{pattern.dateWindow}</p>
        </div>
        <div>
          <span className="font-mono text-[10px] uppercase text-[#94A3B8]">Corridor</span>
          <p className="mt-0.5 truncate text-[#F1F5F9]">{pattern.region}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {supportingObservations.map((obs) => (
            <button
              key={obs.id}
              type="button"
              onClick={() => onInspectObservation(obs)}
              className="rounded border border-[#1E344B] bg-[#060D16] px-2.5 py-1 font-mono text-[11px] text-cyan-300 transition hover:border-cyan-400"
            >
              {obs.id}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={isSynthesizing}
          onClick={() => onSynthesizeBrief(pattern.id)}
          className="flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/12 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-gradient-to-r hover:from-emerald-400 hover:to-cyan-400 hover:text-[#041017] disabled:opacity-60"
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
        <div className="rounded-lg border border-cyan-400/35 bg-[#060D16] p-4 text-xs space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#1E344B] pb-2">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
              <Globe className="h-3.5 w-3.5" />
              Trilingual Advisory · {brief.model_identifier}
            </span>
          </div>
          <p className="text-[#F1F5F9]">
            <strong className="text-emerald-400">Assessment:</strong> {brief.corridor_assessment}
          </p>
          <p className="text-[#F1F5F9]">
            <strong className="text-cyan-300">EN:</strong> {brief.advisory_en}
          </p>
          <p className="text-[#F1F5F9]">
            <strong className="text-emerald-300">SI:</strong> {brief.advisory_si}
          </p>
          <p className="text-[#F1F5F9]">
            <strong className="text-violet-300">TA:</strong> {brief.advisory_ta}
          </p>
          <p className="text-[11px] text-amber-300">{brief.uncertainty_note}</p>
        </div>
      )}
    </div>
  );
};
