import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  Compass,
  Layers,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  X
} from "lucide-react";
import { SRI_LANKA_PROTECTED_ZONES, haversineKm } from "../data/corridors";
import {
  CATEGORY_META,
  ObservationCategory,
  ObservationRecord,
  ReviewStatus
} from "../types";
import {
  CategoryPill,
  ConsistencyBadge,
  OriginBadge,
  QualityBadge,
  ReviewStatusBadge
} from "./StatusIndicator";

interface EnvironmentalMapProps {
  observations: ObservationRecord[];
  recurringIds: Set<string>;
  selectedObservation: ObservationRecord | null;
  onSelectObservation: (obs: ObservationRecord | null) => void;
  onOpenInReviewQueue: (obs: ObservationRecord) => void;
}

export const EnvironmentalMap: React.FC<EnvironmentalMapProps> = ({
  observations,
  recurringIds,
  selectedObservation,
  onSelectObservation,
  onOpenInReviewQueue
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const [locationQuery, setLocationQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ObservationCategory | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | "ALL">("ALL");
  const [dateWindowDays, setDateWindowDays] = useState<number>(30);
  const [showReserves, setShowReserves] = useState(true);
  const [enableClustering, setEnableClustering] = useState(true);
  const [enableDensityLayer, setEnableDensityLayer] = useState(false);
  const [focusZone, setFocusZone] = useState<string | null>(null);
  const [mapNotice, setMapNotice] = useState<string | null>(null);

  const visibleObservations = useMemo(() => {
    const now = Date.now();
    const maxAgeMs = dateWindowDays * 86_400_000;
    const q = locationQuery.trim().toLowerCase();

    return observations.filter((o) => {
      if (categoryFilter !== "ALL" && o.category !== categoryFilter) return false;
      if (statusFilter !== "ALL" && o.reviewStatus !== statusFilter) return false;
      if (now - o.createdEpochMs > maxAgeMs) return false;
      if (
        q &&
        !o.siteName.toLowerCase().includes(q) &&
        !o.district.toLowerCase().includes(q) &&
        !o.id.toLowerCase().includes(q) &&
        !o.intelligence.nearestReserveName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [observations, categoryFilter, statusFilter, dateWindowDays, locationQuery]);

  const relatedObservations = useMemo(() => {
    if (!selectedObservation) return [];
    return observations
      .filter(
        (o) =>
          o.id !== selectedObservation.id &&
          haversineKm(
            selectedObservation.latitude,
            selectedObservation.longitude,
            o.latitude,
            o.longitude
          ) <= 10.0
      )
      .slice(0, 3);
  }, [selectedObservation, observations]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [7.45, 80.55],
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
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: true });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [selectedObservation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!focusZone) {
      map.setView([7.45, 80.55], 7, { animate: true });
      return;
    }
    const zone = SRI_LANKA_PROTECTED_ZONES.find((z) => z.name === focusZone);
    if (zone) {
      map.setView([zone.latitude, zone.longitude], 11, { animate: true });
    }
  }, [focusZone]);

  useEffect(() => {
    const group = layerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    if (showReserves) {
      SRI_LANKA_PROTECTED_ZONES.forEach((zone) => {
        L.circle([zone.latitude, zone.longitude], {
          radius: zone.coreBufferKm * 1000,
          color: "#78A88A",
          weight: 1.4,
          dashArray: "5, 5",
          fillColor: "#78A88A",
          fillOpacity: 0.08
        })
          .bindTooltip(`${zone.name} · ${zone.designation} (${zone.coreBufferKm} km buffer)`)
          .addTo(group);
      });
    }

    if (enableDensityLayer) {
      visibleObservations.forEach((obs) => {
        L.circle([obs.latitude, obs.longitude], {
          radius: 4500,
          color: "transparent",
          fillColor: obs.reviewStatus === "HUMAN_VERIFIED" ? "#78A88A" : "#D9A65A",
          fillOpacity: 0.16
        }).addTo(group);
      });
    }

    if (enableClustering) {
      const assigned = new Set<string>();
      for (let i = 0; i < visibleObservations.length; i++) {
        const seed = visibleObservations[i];
        if (assigned.has(seed.id)) continue;
        const cluster = [seed];
        for (let j = i + 1; j < visibleObservations.length; j++) {
          const cand = visibleObservations[j];
          if (assigned.has(cand.id)) continue;
          if (haversineKm(seed.latitude, seed.longitude, cand.latitude, cand.longitude) <= 3.5) {
            cluster.push(cand);
          }
        }

        if (cluster.length > 1) {
          cluster.forEach((c) => assigned.add(c.id));
          const avgLat = cluster.reduce((a, c) => a + c.latitude, 0) / cluster.length;
          const avgLon = cluster.reduce((a, c) => a + c.longitude, 0) / cluster.length;
          const clusterIcon = L.divIcon({
            className: "",
            html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:#253630;border:2px solid #A6D6B5;color:#F0F4EF;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${cluster.length}</div>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16]
          });
          const m = L.marker([avgLat, avgLon], { icon: clusterIcon });
          m.on("click", () => {
            map.setView([avgLat, avgLon], 12, { animate: true });
            onSelectObservation(cluster[0]);
          });
          m.bindTooltip(`${cluster.length} clustered reports near ${seed.siteName} (click to inspect)`);
          m.addTo(group);
          continue;
        }
        assigned.add(seed.id);
        renderMarker(seed, group, recurringIds, selectedObservation, onSelectObservation);
      }
    } else {
      visibleObservations.forEach((obs) => {
        renderMarker(obs, group, recurringIds, selectedObservation, onSelectObservation);
      });
    }
  }, [
    visibleObservations,
    recurringIds,
    showReserves,
    enableClustering,
    enableDensityLayer,
    selectedObservation,
    onSelectObservation
  ]);

  const handleCurrentLocation = () => {
    setMapNotice(null);
    if (!navigator.geolocation || !mapRef.current) {
      setMapNotice("Geolocation unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 11, {
          animate: true
        });
      },
      () => setMapNotice("Location permission denied.")
    );
  };

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="rounded-lg border border-[#31433B] bg-[#1D2C28] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A0B1A7]" />
            <input
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="Filter by site, district, or reserve..."
              className="w-full rounded-md border border-[#31433B] bg-[#101B19] py-2 pl-8 pr-3 text-xs text-[#F0F4EF] placeholder-[#A0B1A7]/70 outline-none focus:border-[#78A88A]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ObservationCategory | "ALL")}
            className="rounded-md border border-[#31433B] bg-[#101B19] px-3 py-2 text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
          >
            <option value="ALL">All Categories</option>
            {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_META[c].label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ReviewStatus | "ALL")}
            className="rounded-md border border-[#31433B] bg-[#101B19] px-3 py-2 text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
          >
            <option value="ALL">All Review Statuses</option>
            <option value="PENDING_HUMAN_REVIEW">Pending Review</option>
            <option value="IN_REVIEW">In Human Review</option>
            <option value="HUMAN_VERIFIED">Human Verified</option>
            <option value="NEEDS_MORE_EVIDENCE">Needs Evidence</option>
          </select>

          <select
            value={dateWindowDays}
            onChange={(e) => setDateWindowDays(Number(e.target.value))}
            className="rounded-md border border-[#31433B] bg-[#101B19] px-3 py-2 text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
          >
            <option value={2}>Last 48 Hours</option>
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>

          <button
            type="button"
            onClick={handleCurrentLocation}
            className="flex items-center gap-1.5 rounded-md border border-[#78A88A]/45 bg-[#172522] px-3 py-2 text-xs font-medium text-[#A6D6B5] hover:bg-[#253630]"
          >
            <Compass className="h-3.5 w-3.5" />
            My Location
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#31433B] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#A0B1A7]">
              <Layers className="h-3.5 w-3.5 text-[#78A88A]" />
              Layers:
            </span>
            <LayerToggle
              label="Protected Buffers"
              active={showReserves}
              onClick={() => setShowReserves((v) => !v)}
            />
            <LayerToggle
              label="Marker Clustering"
              active={enableClustering}
              onClick={() => setEnableClustering((v) => !v)}
            />
            <LayerToggle
              label="Activity Heatmap"
              active={enableDensityLayer}
              onClick={() => setEnableDensityLayer((v) => !v)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFocusZone(null)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                focusZone === null
                  ? "bg-[#78A88A] text-[#101B19]"
                  : "bg-[#172522] text-[#A0B1A7] hover:text-[#F0F4EF]"
              }`}
            >
              All Sri Lanka
            </button>
            {SRI_LANKA_PROTECTED_ZONES.slice(0, 5).map((z) => (
              <button
                type="button"
                key={z.name}
                onClick={() => setFocusZone(z.name)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                  focusZone === z.name
                    ? "bg-[#78A88A] text-[#101B19]"
                    : "bg-[#172522] text-[#A0B1A7] hover:text-[#F0F4EF]"
                }`}
              >
                {z.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>
        {mapNotice && <p className="text-[11px] text-[#D9A65A]">{mapNotice}</p>}
      </div>

      {/* Interactive Map + Detail Panel Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className={selectedObservation ? "lg:col-span-8" : "lg:col-span-12"}>
          <div className="relative overflow-hidden rounded-lg border border-[#31433B] bg-[#172522]">
            <div ref={containerRef} className="h-[520px] w-full" />

            {/* Map Legend Overlay */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#31433B] bg-[#172522] px-4 py-2.5 text-[11px] text-[#A0B1A7]">
              <div className="flex flex-wrap items-center gap-3">
                {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => (
                  <span key={cat} className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: CATEGORY_META[cat].color }}
                    />
                    {CATEGORY_META[cat].shortLabel}
                  </span>
                ))}
              </div>
              <span className="font-mono text-[10px]">
                {visibleObservations.length} visible · Dashed rings = 5 km protected buffers
              </span>
            </div>
          </div>
        </div>

        {/* Rich Detail Side Panel */}
        {selectedObservation && (
          <aside className="rounded-lg border border-[#78A88A]/40 bg-[#1D2C28] p-5 lg:col-span-4 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#31433B] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#A6D6B5]">
                    {selectedObservation.id}
                  </span>
                  <OriginBadge origin={selectedObservation.dataOrigin} />
                </div>
                <h3 className="mt-1.5 font-display text-base font-semibold text-[#F0F4EF]">
                  {selectedObservation.title}
                </h3>
              </div>
              <button
                onClick={() => onSelectObservation(null)}
                className="rounded p-1 text-[#A0B1A7] hover:bg-[#253630] hover:text-[#F0F4EF]"
                aria-label="Close observation detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedObservation.photoPreviewUrl && (
              <img
                src={selectedObservation.photoPreviewUrl}
                alt={selectedObservation.title}
                className="h-40 w-full rounded-md border border-[#31433B] object-cover"
              />
            )}

            <div className="flex flex-wrap gap-1.5">
              <CategoryPill category={selectedObservation.category} />
              <ReviewStatusBadge status={selectedObservation.reviewStatus} />
              <ConsistencyBadge
                status={selectedObservation.intelligence.multimodalConsistencyStatus}
              />
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-md border border-[#31433B] bg-[#172522] p-3 text-xs">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">
                  AI Confidence
                </span>
                <p className="mt-0.5 font-display text-lg font-bold text-[#F0F4EF]">
                  {selectedObservation.confidencePercent}%
                </p>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">
                  Evidence Quality
                </span>
                <div className="mt-1">
                  <QualityBadge
                    rating={selectedObservation.intelligence.evidenceQualityRating}
                    score={selectedObservation.intelligence.evidenceQualityScore}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <p className="flex items-center gap-1.5 font-mono text-[11px] text-[#A6D6B5]">
                <MapPin className="h-3.5 w-3.5" />
                {selectedObservation.latitude.toFixed(4)}, {selectedObservation.longitude.toFixed(4)} ·{" "}
                {selectedObservation.siteName}
              </p>
              <p className="leading-relaxed text-[#F0F4EF]">
                {selectedObservation.evidenceSummary}
              </p>
              <div className="rounded-md border border-[#D9A65A]/30 bg-[#D9A65A]/10 p-2.5 text-[11px] text-[#D9A65A]">
                <span className="font-semibold">Limitations: </span>
                {selectedObservation.limitations}
              </div>
            </div>

            {relatedObservations.length > 0 && (
              <div className="border-t border-[#31433B] pt-3 space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#A0B1A7]">
                  Nearby Observations (&lt;=10 km)
                </p>
                {relatedObservations.map((rel) => (
                  <button
                    key={rel.id}
                    onClick={() => onSelectObservation(rel)}
                    className="flex w-full items-center justify-between rounded border border-[#31433B] bg-[#172522] px-2.5 py-2 text-left text-[11px] hover:border-[#78A88A]"
                  >
                    <span className="truncate text-[#F0F4EF]">
                      <strong className="font-mono text-[#A6D6B5]">{rel.id}</strong> · {rel.siteName}
                    </span>
                    <Sparkles className="h-3 w-3 flex-shrink-0 text-[#78A88A]" />
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenInReviewQueue(selectedObservation)}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#78A88A] px-3 py-2 text-xs font-semibold text-[#101B19] hover:bg-[#A6D6B5]"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Open in Human Review Queue
            </button>
          </aside>
        )}
      </div>
    </div>
  );
};

function renderMarker(
  obs: ObservationRecord,
  group: L.LayerGroup,
  recurringIds: Set<string>,
  selectedObservation: ObservationRecord | null,
  onSelectObservation: (obs: ObservationRecord) => void
) {
  const meta = CATEGORY_META[obs.category];
  const isRecurring = recurringIds.has(obs.id);
  const isSelected = selectedObservation?.id === obs.id;

  if (isRecurring || isSelected) {
    L.circleMarker([obs.latitude, obs.longitude], {
      radius: isSelected ? 16 : 13,
      color: isSelected ? "#F0F4EF" : "#A6D6B5",
      weight: 1.8,
      dashArray: "4, 4",
      fillOpacity: 0.1
    }).addTo(group);
  }

  const marker = L.circleMarker([obs.latitude, obs.longitude], {
    radius: 8,
    color: "#101B19",
    weight: 2,
    fillColor: meta.color,
    fillOpacity: 0.94
  });

  marker.on("click", () => onSelectObservation(obs));
  marker.bindTooltip(`${obs.id} · ${obs.siteName} (${meta.shortLabel})`);
  marker.addTo(group);
}

const LayerToggle: React.FC<{ label: string; active: boolean; onClick: () => void }> = ({
  label,
  active,
  onClick
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`rounded border px-2.5 py-1 text-[11px] font-medium transition ${
      active
        ? "border-[#78A88A]/60 bg-[#78A88A]/18 text-[#A6D6B5]"
        : "border-[#31433B] bg-[#172522] text-[#A0B1A7]"
    }`}
  >
    {label}
  </button>
);
