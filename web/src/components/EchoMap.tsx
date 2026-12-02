import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import { CATEGORY_META, ObservationRecord } from "../types";

interface EchoMapProps {
  observations: ObservationRecord[];
  recurringIds: Set<string>;
  onSelectObservation: (obs: ObservationRecord) => void;
  focusZoneName: string | null;
}

export const EchoMap: React.FC<EchoMapProps> = ({
  observations,
  recurringIds,
  onSelectObservation,
  focusZoneName
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [7.55, 80.55],
      zoom: 7,
      zoomControl: true
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
      maxZoom: 18
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!focusZoneName) {
      map.setView([7.55, 80.55], 7, { animate: true });
      return;
    }
    const zone = SRI_LANKA_PROTECTED_ZONES.find((z) => z.name === focusZoneName);
    if (zone) {
      map.setView([zone.latitude, zone.longitude], 11, { animate: true });
    }
  }, [focusZoneName]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    SRI_LANKA_PROTECTED_ZONES.forEach((zone) => {
      L.circle([zone.latitude, zone.longitude], {
        radius: 5000,
        color: "#22C55E",
        weight: 1.5,
        dashArray: "5, 5",
        fillColor: "#22C55E",
        fillOpacity: 0.06
      })
        .bindTooltip(`${zone.name} (${zone.designation})`)
        .addTo(group);
    });

    observations.forEach((obs) => {
      const meta = CATEGORY_META[obs.category];
      const isRecurring = recurringIds.has(obs.id);

      if (isRecurring) {
        L.circleMarker([obs.latitude, obs.longitude], {
          radius: 15,
          color: "#2DD4BF",
          weight: 2,
          dashArray: "4, 4",
          fillOpacity: 0.08
        }).addTo(group);
      }

      const marker = L.circleMarker([obs.latitude, obs.longitude], {
        radius: 8,
        color: "#090D0C",
        weight: 2,
        fillColor: meta.color,
        fillOpacity: 0.92
      });

      marker.on("click", () => onSelectObservation(obs));
      marker.bindTooltip(`${obs.id} · ${obs.siteName}`);
      marker.addTo(group);
    });
  }, [observations, recurringIds, onSelectObservation]);

  return (
    <div
      ref={containerRef}
      className="h-[420px] w-full rounded-xl border border-emerald-500/20 overflow-hidden"
    />
  );
};
