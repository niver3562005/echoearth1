import React from "react";
import { AudioLines, Camera, MapPin, Shield } from "lucide-react";
import { ObservationRecord } from "../types";
import {
  CategoryPill,
  OriginBadge,
  QualityBadge,
  ReviewStatusBadge
} from "./StatusIndicator";

interface ObservationCardProps {
  observation: ObservationRecord;
  onSelect: (obs: ObservationRecord) => void;
  isSelected?: boolean;
}

export const ObservationCard: React.FC<ObservationCardProps> = ({
  observation,
  onSelect,
  isSelected = false
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(observation)}
      className={`group flex w-full flex-col justify-between rounded-xl border p-4.5 text-left transition-all duration-200 ${
        isSelected
          ? "border-cyan-400 bg-[#16293E] shadow-lg"
          : "border-[#1E344B] bg-[#101E2E] hover:border-cyan-400/55 hover:bg-[#132437]"
      }`}
    >
      <div className="p-4 pb-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-cyan-300">
              {observation.id}
            </span>
            <OriginBadge origin={observation.dataOrigin} />
          </div>
          <ReviewStatusBadge status={observation.reviewStatus} />
        </div>

        <div className="mt-3 flex gap-3">
          {observation.photoPreviewUrl ? (
            <img
              src={observation.photoPreviewUrl}
              alt={observation.title}
              className="h-14 w-14 flex-shrink-0 rounded-lg border border-[#1E344B] object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-lg border border-[#1E344B] bg-[#0B1522] text-cyan-300">
              {observation.hasAudio ? (
                <AudioLines className="h-5 w-5 text-violet-400" />
              ) : observation.hasPhoto ? (
                <Camera className="h-5 w-5 text-emerald-400" />
              ) : (
                <Shield className="h-5 w-5 text-cyan-400" />
              )}
              <span className="mt-0.5 font-mono text-[9px] text-[#94A3B8]">
                {observation.languageCode}
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-1 font-display text-sm font-semibold text-[#F1F5F9] group-hover:text-cyan-300">
              {observation.title}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#94A3B8]">
              {observation.description}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <CategoryPill category={observation.category} compact />
          <QualityBadge
            rating={observation.intelligence.evidenceQualityRating}
            score={observation.intelligence.evidenceQualityScore}
          />
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E344B] px-4 py-2.5 text-[11px] text-[#94A3B8]">
        <span className="flex items-center gap-1 truncate">
          <MapPin className="h-3 w-3 text-emerald-400" />
          {observation.siteName} · {observation.intelligence.nearestReserveName} (~
          {observation.intelligence.nearestReserveDistanceKm} km)
        </span>
        <span className="font-mono text-[10px] text-cyan-300/85">
          AI {observation.confidencePercent}% · {observation.observedAtLabel}
        </span>
      </div>
    </button>
  );
};
