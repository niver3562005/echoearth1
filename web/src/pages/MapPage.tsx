import React, { useState } from "react";
import { Map as MapIcon } from "lucide-react";
import { EnvironmentalMap } from "../components/EnvironmentalMap";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { ObservationRecord } from "../types";

interface MapPageProps {
  observations: ObservationRecord[];
  recurringIds: Set<string>;
  selectedObservation: ObservationRecord | null;
  onSelectObservation: (obs: ObservationRecord | null) => void;
  onOpenObservationDetails: (obs: ObservationRecord) => void;
  onOpenInReviewQueue: (obs: ObservationRecord) => void;
}

export const MapPage: React.FC<MapPageProps> = ({
  observations,
  recurringIds,
  selectedObservation,
  onSelectObservation,
  onOpenObservationDetails,
  onOpenInReviewQueue
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="STAGE 5 · GEOSPATIAL MONITORING"
        title="Environmental Map"
        description="Interactive Leaflet + OpenStreetMap explorer across Sri Lanka with category markers, zoom clustering, real-vs-sample filtering, and direct links to full observation details."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={MapIcon}
        emptyTitle="No spatial markers in active filter"
        emptyDescription="Clear the search filter or restore the Sri Lanka sample observations."
      >
        <EnvironmentalMap
          observations={observations}
          recurringIds={recurringIds}
          selectedObservation={selectedObservation}
          onSelectObservation={onSelectObservation}
          onOpenObservationDetails={onOpenObservationDetails}
          onOpenInReviewQueue={onOpenInReviewQueue}
        />
      </PageStateBoundary>
    </div>
  );
};
