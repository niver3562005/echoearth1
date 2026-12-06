import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import { BASEMAP_MODES, SRI_LANKA_COASTLINE } from "../data/mapTiles";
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

    L.polygon(SRI_LANKA_COASTLINE, {
      color: "#2DD4BF",
      weight: 1.5,
      opacity: 0.5,
      fillColor: "#0D2436",
      fillOpacity: 0.55
    }).addTo(map);

    const spec = BASEMAP_MODES.osm_standard;
    const layer = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
      ...(spec.subdomains ? { subdomains: spec.subdomains } : {})
    });
    let fallbackApplied = false;
    layer.on("tileerror", () => {
      if (!fallbackApplied && spec.fallbackUrl) {
        fallbackApplied = true;
        layer.setUrl(spec.fallbackUrl);
      }
    });
    layer.addTo(map);

    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(containerRef.current);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      ro.disconnect();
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
        color: "#10B981",
        weight: 1.6,
        dashArray: "5, 5",
        fillColor: "#10B981",
        fillOpacity: 0.1
      })
        .bindTooltip(`${zone.name} (${zone.designation})`)
        .addTo(group);
    });

    observations.forEach((obs) => {
      const meta = CATEGORY_META[obs.category];
      const isRecurring = recurringIds.has(obs.id);
      const isSample = obs.dataOrigin === "CONTROLLED_SAMPLE" || obs.id.startsWith("OBS-SL-");

      if (isRecurring) {
        L.circleMarker([obs.latitude, obs.longitude], {
          radius: 15,
          color: "#22D3EE",
          weight: 2,
          dashArray: "4, 4",
          fillOpacity: 0.12
        }).addTo(group);
      }

      const marker = L.circleMarker([obs.latitude, obs.longitude], {
        radius: isSample ? 7.5 : 9,
        color: isSample ? "#F59E0B" : "#FFFFFF",
        weight: isSample ? 2 : 2.5,
        dashArray: isSample ? "3, 3" : undefined,
        fillColor: meta.color,
        fillOpacity: isSample ? 0.85 : 1.0
      });

      marker.on("click", () => onSelectObservation(obs));
      marker.bindTooltip(
        `${isSample ? "[SAMPLE]" : "[REAL]"} ${obs.id} · ${obs.siteName}`
      );
      marker.addTo(group);
    });
  }, [observations, recurringIds, onSelectObservation]);

  return (
    <div
      ref={containerRef}
      className="h-[460px] w-full overflow-hidden rounded-xl border border-[#1E344B]"
    />
  );
};
