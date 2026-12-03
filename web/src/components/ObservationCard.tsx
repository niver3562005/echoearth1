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
      className={`group flex w-full flex-col justify-between rounded-lg border p-4 text-left transition-all duration-200 ${
        isSelected
          ? "border-[#A6D6B5] bg-[#253630]"
          : "border-[#31433B] bg-[#1D2C28] hover:border-[#78A88A]/60 hover:bg-[#253630]/80"
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-medium text-[#A6D6B5]">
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
              className="h-14 w-14 flex-shrink-0 rounded-md border border-[#31433B] object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 flex-shrink-0 flex-col items-center justify-center rounded-md border border-[#31433B] bg-[#172522] text-[#78A88A]">
              {observation.hasAudio ? (
                <AudioLines className="h-5 w-5" />
              ) : observation.hasPhoto ? (
                <Camera className="h-5 w-5" />
              ) : (
                <Shield className="h-5 w-5" />
              )}
              <span className="mt-0.5 font-mono text-[9px] text-[#A0B1A7]">
                {observation.languageCode}
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-1 font-display text-sm font-semibold text-[#F0F4EF] group-hover:text-[#A6D6B5]">
              {observation.title}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#A0B1A7]">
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

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#31433B] pt-2.5 text-[11px] text-[#A0B1A7]">
        <span className="flex items-center gap-1 truncate">
          <MapPin className="h-3 w-3 text-[#78A88A]" />
          {observation.siteName} · {observation.intelligence.nearestReserveName} (~
          {observation.intelligence.nearestReserveDistanceKm} km)
        </span>
        <span className="font-mono text-[10px]">
          AI {observation.confidencePercent}% · {observation.observedAtLabel}
        </span>
      </div>
    </button>
  );
};
