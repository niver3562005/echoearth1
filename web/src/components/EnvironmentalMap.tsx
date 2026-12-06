import React, { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  AlertTriangle,
  Calendar,
  Compass,
  ExternalLink,
  Eye,
  Layers,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  X
} from "lucide-react";
import { SRI_LANKA_PROTECTED_ZONES, haversineKm } from "../data/corridors";
import {
  RecordOriginFilter,
  clusterMapObservations,
  filterMapObservations,
  isSampleRecord
} from "../data/mapFilter";
import { BASEMAP_MODES, BasemapMode, SRI_LANKA_COASTLINE } from "../data/mapTiles";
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
  onOpenObservationDetails: (obs: ObservationRecord) => void;
  onOpenInReviewQueue: (obs: ObservationRecord) => void;
}

export const EnvironmentalMap: React.FC<EnvironmentalMapProps> = ({
  observations,
  recurringIds,
  selectedObservation,
  onSelectObservation,
  onOpenObservationDetails,
  onOpenInReviewQueue
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const observationsRef = useRef<ObservationRecord[]>(observations);
  observationsRef.current = observations;

  const [basemap, setBasemap] = useState<BasemapMode>("osm_standard");
  const [locationQuery, setLocationQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ObservationCategory | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | "ALL">("ALL");
  const [originFilter, setOriginFilter] = useState<RecordOriginFilter>("ALL");
  const [dateWindowDays, setDateWindowDays] = useState<number | "ALL">(30);
  const [startDateIso, setStartDateIso] = useState("");
  const [endDateIso, setEndDateIso] = useState("");
  const [showReserves, setShowReserves] = useState(true);
  const [enableClustering, setEnableClustering] = useState(true);
  const [enableDensityLayer, setEnableDensityLayer] = useState(false);
  const [focusZone, setFocusZone] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(8);

  const [tilesLoading, setTilesLoading] = useState<boolean>(true);
  const [tileErrorCount, setTileErrorCount] = useState<number>(0);
  const [tileReloadNonce, setTileReloadNonce] = useState<number>(0);
  const [mapNotice, setMapNotice] = useState<string | null>(null);

  const visibleObservations = useMemo(
    () =>
      filterMapObservations(observations, {
        query: locationQuery,
        category: categoryFilter,
        reviewStatus: statusFilter,
        origin: originFilter,
        dateWindowDays,
        startDateIso: startDateIso || undefined,
        endDateIso: endDateIso || undefined
      }),
    [
      observations,
      locationQuery,
      categoryFilter,
      statusFilter,
      originFilter,
      dateWindowDays,
      startDateIso,
      endDateIso
    ]
  );

  const realVisibleCount = useMemo(
    () => visibleObservations.filter((o) => !isSampleRecord(o)).length,
    [visibleObservations]
  );
  const sampleVisibleCount = visibleObservations.length - realVisibleCount;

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

  // Initialize Leaflet + OpenStreetMap
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [7.55, 80.55],
      zoom: 8,
      zoomControl: true
    });

    // Offline-safe Sri Lanka coastline polygon underneath external OSM tiles
    L.polygon(SRI_LANKA_COASTLINE, {
      color: "#2DD4BF",
      weight: 1.5,
      opacity: 0.55,
      fillColor: "#0D2436",
      fillOpacity: 0.65
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on("zoomend", () => {
      setZoomLevel(map.getZoom());
    });

    // Delegated click handler for interactive buttons inside Leaflet marker popups
    const handlePopupButtonClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      const detailsBtn = target.closest<HTMLElement>("[data-open-details]");
      if (detailsBtn) {
        const obsId = detailsBtn.getAttribute("data-open-details");
        const found = observationsRef.current.find((o) => o.id === obsId);
        if (found) onOpenObservationDetails(found);
        return;
      }
      const reviewBtn = target.closest<HTMLElement>("[data-open-review]");
      if (reviewBtn) {
        const obsId = reviewBtn.getAttribute("data-open-review");
        const found = observationsRef.current.find((o) => o.id === obsId);
        if (found) onOpenInReviewQueue(found);
      }
    };
    el.addEventListener("click", handlePopupButtonClick);

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(el);
    window.setTimeout(() => map.invalidateSize({ animate: false }), 120);

    return () => {
      el.removeEventListener("click", handlePopupButtonClick);
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Attach / switch OpenStreetMap & resilient basemap tile layers with loading & error tracking
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    setTilesLoading(true);
    setTileErrorCount(0);

    const spec = BASEMAP_MODES[basemap];
    const options: L.TileLayerOptions = {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom
    };
    if (spec.subdomains) {
      options.subdomains = spec.subdomains;
    }

    const layer = L.tileLayer(spec.url, options);
    let fallbackApplied = false;

    layer.on("loading", () => setTilesLoading(true));
    layer.on("load", () => setTilesLoading(false));
    layer.on("tileerror", () => {
      setTileErrorCount((c) => c + 1);
      if (!fallbackApplied && spec.fallbackUrl) {
        fallbackApplied = true;
        layer.setUrl(spec.fallbackUrl);
      } else {
        setTilesLoading(false);
      }
    });

    layer.addTo(map);
    layer.bringToBack();
    tileLayerRef.current = layer;

    const safetyTimeout = window.setTimeout(() => setTilesLoading(false), 3500);
    return () => window.clearTimeout(safetyTimeout);
  }, [basemap, tileReloadNonce]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: true });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [selectedObservation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedObservation) {
      map.setView([selectedObservation.latitude, selectedObservation.longitude], Math.max(map.getZoom(), 11), {
        animate: true
      });
    }
  }, [selectedObservation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!focusZone) {
      map.setView([7.55, 80.55], 8, { animate: true });
      return;
    }
    const zone = SRI_LANKA_PROTECTED_ZONES.find((z) => z.name === focusZone);
    if (zone) {
      map.setView([zone.latitude, zone.longitude], 11, { animate: true });
    }
  }, [focusZone]);

  // Render reserves, density layer, clusters, and markers
  useEffect(() => {
    const group = layerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    if (showReserves) {
      SRI_LANKA_PROTECTED_ZONES.forEach((zone) => {
        L.circle([zone.latitude, zone.longitude], {
          radius: zone.coreBufferKm * 1000,
          color: "#10B981",
          weight: 1.8,
          dashArray: "5, 5",
          fillColor: "#10B981",
          fillOpacity: 0.14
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
          fillColor: isSampleRecord(obs)
            ? "#F59E0B"
            : obs.reviewStatus === "HUMAN_VERIFIED"
              ? "#06B6D4"
              : "#10B981",
          fillOpacity: 0.22
        }).addTo(group);
      });
    }

    const markerGroups = clusterMapObservations(visibleObservations, enableClustering, zoomLevel);

    markerGroups.forEach((mg) => {
      if (mg.type === "cluster") {
        const hasReal = mg.realCount > 0;
        const borderCol = hasReal ? "#22D3EE" : "#F59E0B";
        const bgGrad =
          mg.realCount > 0 && mg.sampleCount > 0
            ? "linear-gradient(135deg,#10B981,#F59E0B)"
            : hasReal
              ? "linear-gradient(135deg,#06B6D4,#10B981)"
              : "linear-gradient(135deg,#F59E0B,#D97706)";

        const clusterIcon = L.divIcon({
          className: "",
          html: `<div style="display:flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:9999px;background:${bgGrad};border:2.5px solid ${borderCol};color:#041017;font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:800;box-shadow:0 0 18px rgba(6,182,212,0.45);">${mg.observations.length}</div>`,
          iconSize: [38, 38],
          iconAnchor: [19, 19]
        });

        const m = L.marker([mg.latitude, mg.longitude], { icon: clusterIcon });
        const listHtml = mg.observations
          .slice(0, 5)
          .map((o) => {
            const sample = isSampleRecord(o);
            const tag = sample
              ? `<span style="color:#FBBF24;">[SAMPLE]</span>`
              : `<span style="color:#34D399;">[REAL]</span>`;
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid #1E344B;">
              <span style="font-size:11px;color:#F1F5F9;">${tag} <strong>${escapeHtml(o.id)}</strong> · ${escapeHtml(o.siteName)}</span>
              <button type="button" data-open-details="${escapeHtml(o.id)}" style="background:#0E7490;color:#fff;border:0;border-radius:4px;padding:2px 6px;font-size:10px;cursor:pointer;">View</button>
            </div>`;
          })
          .join("");

        m.bindPopup(
          `<div style="min-width:240px;font-family:system-ui,sans-serif;color:#F1F5F9;">
            <div style="font-weight:700;font-size:12px;color:#22D3EE;margin-bottom:4px;">Cluster of ${mg.observations.length} Reports</div>
            <div style="font-size:11px;color:#94A3B8;margin-bottom:6px;">${mg.realCount} Real Submission(s) · ${mg.sampleCount} Controlled Sample(s)</div>
            ${listHtml}
            <div style="margin-top:6px;font-size:10px;color:#94A3B8;">Zoom in further to separate individual markers.</div>
          </div>`
        );

        m.on("click", () => {
          map.setView([mg.latitude, mg.longitude], Math.min(14, map.getZoom() + 2), { animate: true });
          onSelectObservation(mg.observations[0]);
        });
        m.bindTooltip(
          `${mg.observations.length} clustered reports (${mg.realCount} real, ${mg.sampleCount} sample)`
        );
        m.addTo(group);
        return;
      }

      const obs = mg.observations[0];
      renderObservationMarker(
        obs,
        group,
        recurringIds,
        selectedObservation,
        onSelectObservation
      );
    });
  }, [
    visibleObservations,
    recurringIds,
    showReserves,
    enableClustering,
    enableDensityLayer,
    selectedObservation,
    onSelectObservation,
    zoomLevel
  ]);

  const handleCurrentLocation = () => {
    setMapNotice(null);
    if (!navigator.geolocation) {
      setMapNotice("Geolocation unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        mapRef.current?.setView([pos.coords.latitude, pos.coords.longitude], 12, {
          animate: true
        });
      },
      () => setMapNotice("Location permission denied.")
    );
  };

  const resetAllFilters = () => {
    setLocationQuery("");
    setCategoryFilter("ALL");
    setStatusFilter("ALL");
    setOriginFilter("ALL");
    setDateWindowDays("ALL");
    setStartDateIso("");
    setEndDateIso("");
    setFocusZone(null);
  };

  return (
    <div className="space-y-5">
      {/* Stage 5 Map Filter & OpenStreetMap Layer Toolbar */}
      <div className="rounded-xl border border-[#1E344B] bg-[#101E2E]/95 p-5 shadow-lg space-y-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400/80" />
            <input
              value={locationQuery}
              onChange={(e) => setLocationQuery(e.target.value)}
              placeholder="Search by Report ID (OBS-...), site, district, or reserve..."
              className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] py-2.5 pl-9 pr-3 text-xs text-[#F1F5F9] placeholder-[#94A3B8]/70 outline-none focus:border-cyan-400"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as ObservationCategory | "ALL")}
            aria-label="Filter by environmental category"
            className="md:col-span-3 rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2.5 text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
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
            aria-label="Filter by review status"
            className="md:col-span-2 rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2.5 text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
          >
            <option value="ALL">All Review Statuses</option>
            <option value="PENDING_HUMAN_REVIEW">Pending Review</option>
            <option value="IN_REVIEW">In Human Review</option>
            <option value="HUMAN_VERIFIED">Human Verified</option>
            <option value="NEEDS_MORE_EVIDENCE">Needs Evidence</option>
            <option value="DISMISSED">Dismissed</option>
          </select>

          <select
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value as RecordOriginFilter)}
            aria-label="Filter by record origin"
            className="md:col-span-2 rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2.5 text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
          >
            <option value="ALL">All Origins (Real + Sample)</option>
            <option value="REAL_ONLY">Real Submissions Only</option>
            <option value="SAMPLE_ONLY">Controlled Samples Only</option>
          </select>

          <button
            type="button"
            onClick={handleCurrentLocation}
            className="md:col-span-1 flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2.5 text-xs font-medium text-cyan-300 transition hover:bg-cyan-500/20"
            title="Center map on current GPS location"
          >
            <Compass className="h-4 w-4" />
            <span className="md:hidden xl:inline">GPS</span>
          </button>
        </div>

        {/* Date Presets + Custom Date Range + OSM Basemap & Layer Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#1E344B] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
              <Calendar className="h-3.5 w-3.5" />
              Date:
            </span>
            <select
              value={dateWindowDays}
              onChange={(e) =>
                setDateWindowDays(e.target.value === "ALL" ? "ALL" : Number(e.target.value))
              }
              aria-label="Date preset window"
              className="rounded-md border border-[#1E344B] bg-[#060D16] px-2.5 py-1.5 text-[11px] text-[#F1F5F9] outline-none focus:border-cyan-400"
            >
              <option value={2}>Last 48 Hours</option>
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value="ALL">All Dates</option>
            </select>

            <input
              type="date"
              value={startDateIso}
              onChange={(e) => setStartDateIso(e.target.value)}
              aria-label="Start date filter"
              className="rounded-md border border-[#1E344B] bg-[#060D16] px-2 py-1 text-[11px] text-[#F1F5F9] outline-none focus:border-cyan-400"
            />
            <span className="text-[10px] text-[#94A3B8]">to</span>
            <input
              type="date"
              value={endDateIso}
              onChange={(e) => setEndDateIso(e.target.value)}
              aria-label="End date filter"
              className="rounded-md border border-[#1E344B] bg-[#060D16] px-2 py-1 text-[11px] text-[#F1F5F9] outline-none focus:border-cyan-400"
            />

            <span className="ml-2 flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
              Basemap:
            </span>
            {(Object.keys(BASEMAP_MODES) as BasemapMode[]).map((mode) => (
              <LayerToggle
                key={mode}
                label={BASEMAP_MODES[mode].label}
                active={basemap === mode}
                onClick={() => setBasemap(mode)}
              />
            ))}

            <span className="ml-2 flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
              <Layers className="h-3.5 w-3.5 text-emerald-400" />
              Layers:
            </span>
            <LayerToggle
              label="Reserves"
              active={showReserves}
              onClick={() => setShowReserves((v) => !v)}
            />
            <LayerToggle
              label="Clustering"
              active={enableClustering}
              onClick={() => setEnableClustering((v) => !v)}
            />
            <LayerToggle
              label="Heatmap"
              active={enableDensityLayer}
              onClick={() => setEnableDensityLayer((v) => !v)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFocusZone(null)}
              className={`rounded-md px-3 py-1.5 text-[11px] font-semibold transition ${
                focusZone === null
                  ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#041017]"
                  : "bg-[#0B1522] text-[#94A3B8] hover:text-white"
              }`}
            >
              All Sri Lanka
            </button>
            {SRI_LANKA_PROTECTED_ZONES.slice(0, 5).map((z) => (
              <button
                type="button"
                key={z.name}
                onClick={() => setFocusZone(z.name)}
                className={`rounded-md px-3 py-1.5 text-[11px] font-medium transition ${
                  focusZone === z.name
                    ? "bg-gradient-to-r from-emerald-400 to-cyan-400 font-semibold text-[#041017]"
                    : "bg-[#0B1522] text-[#94A3B8] hover:text-white"
                }`}
              >
                {z.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Real vs Controlled Sample Summary Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E344B] bg-[#060D16] px-4 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 font-mono text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400" />
              {realVisibleCount} Real Submission{realVisibleCount === 1 ? "" : "s"}
            </span>
            <span className="flex items-center gap-1.5 font-mono text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full border border-dashed border-amber-300 bg-amber-500/40" />
              {sampleVisibleCount} Controlled Sample{sampleVisibleCount === 1 ? "" : "s"}
            </span>
            <span className="font-mono text-[#94A3B8]">
              Zoom {zoomLevel} · Click markers for popup &amp; full details
            </span>
          </div>
          {visibleObservations.length === 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="font-mono text-cyan-300 underline hover:text-cyan-200"
            >
              Reset active filters
            </button>
          )}
        </div>

        {mapNotice && <p className="text-xs text-amber-400">{mapNotice}</p>}
      </div>

      {/* Map Canvas + Slide-Aside Detail Panel */}
      <div className="flex flex-col gap-5 xl:flex-row">
        <div className="relative min-w-0 flex-1 overflow-hidden rounded-xl border border-[#1E344B] bg-[#0B1522] shadow-xl">
          {/* Map Loading Overlay Badge */}
          {tilesLoading && (
            <div className="pointer-events-none absolute left-14 top-3 z-[400] flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-[#060D16]/90 px-3 py-1.5 font-mono text-[11px] text-cyan-300 shadow-lg backdrop-blur-md">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading OpenStreetMap tiles...
            </div>
          )}

          {/* Tile Network Error Banner */}
          {tileErrorCount > 3 && (
            <div className="absolute right-3 top-3 z-[400] flex items-center gap-2 rounded-lg border border-amber-400/45 bg-[#060D16]/92 px-3 py-1.5 text-[11px] text-amber-200 shadow-lg backdrop-blur-md">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              <span>Map tiles slow/unreachable; showing Sri Lanka vector boundary.</span>
              <button
                type="button"
                onClick={() => setTileReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] text-amber-200 hover:bg-amber-500/30"
              >
                <RefreshCw className="h-3 w-3" /> Retry
              </button>
            </div>
          )}

          <div
            ref={containerRef}
            className={`h-[560px] w-full xl:h-[660px] ${
              BASEMAP_MODES[basemap].applyMidnightFilter ? "echoearth-midnight-tiles" : ""
            }`}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E344B] bg-[#0B1522] px-5 py-3 text-xs text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-4">
              {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => (
                <span key={cat} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full shadow-sm"
                    style={{ backgroundColor: CATEGORY_META[cat].color }}
                  />
                  {CATEGORY_META[cat].shortLabel}
                </span>
              ))}
            </div>
            <span className="font-mono text-[11px] text-cyan-300/90">
              {visibleObservations.length} visible · OpenStreetMap + Leaflet
            </span>
          </div>
        </div>

        {selectedObservation && (
          <aside className="w-full shrink-0 space-y-5 rounded-xl border border-cyan-400/35 bg-[#101E2E] p-6 shadow-2xl xl:w-[410px]">
            <div className="flex items-start justify-between gap-3 border-b border-[#1E344B] pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    {selectedObservation.id}
                  </span>
                  <OriginBadge origin={selectedObservation.dataOrigin} />
                </div>
                <h3 className="font-display text-lg font-semibold leading-snug text-[#F1F5F9]">
                  {selectedObservation.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onSelectObservation(null)}
                className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#16293E] hover:text-white"
                aria-label="Close observation detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(selectedObservation.photoStorageUrl || selectedObservation.photoPreviewUrl) && (
              <img
                src={selectedObservation.photoStorageUrl || selectedObservation.photoPreviewUrl}
                alt={selectedObservation.title}
                className="h-44 w-full rounded-lg border border-[#1E344B] object-cover"
              />
            )}

            <div className="flex flex-wrap gap-2">
              <CategoryPill category={selectedObservation.category} />
              <ReviewStatusBadge status={selectedObservation.reviewStatus} />
              <ConsistencyBadge
                status={selectedObservation.intelligence.multimodalConsistencyStatus}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  AI Confidence
                </span>
                <p className="mt-1 font-display text-2xl font-bold text-cyan-300">
                  {selectedObservation.confidencePercent}%
                </p>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  Evidence Quality
                </span>
                <div className="mt-2">
                  <QualityBadge
                    rating={selectedObservation.intelligence.evidenceQualityRating}
                    score={selectedObservation.intelligence.evidenceQualityScore}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-mono text-[11px] text-emerald-300">
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  {selectedObservation.latitude.toFixed(4)}, {selectedObservation.longitude.toFixed(4)} ·{" "}
                  {selectedObservation.siteName}
                </p>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${selectedObservation.latitude}&mlon=${selectedObservation.longitude}#map=14/${selectedObservation.latitude}/${selectedObservation.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-400 hover:text-sky-300 hover:underline"
                >
                  OpenStreetMap <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <p className="text-[#F1F5F9]">{selectedObservation.evidenceSummary}</p>

              <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-[11px] text-amber-300">
                <span className="font-semibold">Limitations: </span>
                {selectedObservation.limitations}
              </div>
            </div>

            {relatedObservations.length > 0 && (
              <div className="space-y-2.5 border-t border-[#1E344B] pt-4">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                  Nearby Observations (&lt;=10 km)
                </p>
                {relatedObservations.map((rel) => (
                  <button
                    type="button"
                    key={rel.id}
                    onClick={() => onSelectObservation(rel)}
                    className="flex w-full items-center justify-between rounded-lg border border-[#1E344B] bg-[#0B1522] px-3 py-2.5 text-left text-xs hover:border-cyan-400/60"
                  >
                    <span className="truncate text-[#F1F5F9]">
                      <strong className="font-mono text-cyan-300">{rel.id}</strong> · {rel.siteName}
                    </span>
                    <Sparkles className="h-3.5 w-3.5 flex-shrink-0 text-emerald-400" />
                  </button>
                ))}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onOpenObservationDetails(selectedObservation)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/45 bg-[#0B1522] px-3 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/15"
              >
                <Eye className="h-4 w-4" />
                Full Details
              </button>
              <button
                type="button"
                onClick={() => onOpenInReviewQueue(selectedObservation)}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 px-3 py-2.5 text-xs font-bold text-[#041017] shadow-md transition hover:brightness-110"
              >
                <ShieldAlert className="h-4 w-4" />
                Review Queue
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderObservationMarker(
  obs: ObservationRecord,
  group: L.LayerGroup,
  recurringIds: Set<string>,
  selectedObservation: ObservationRecord | null,
  onSelectObservation: (obs: ObservationRecord) => void
) {
  const meta = CATEGORY_META[obs.category];
  const isRecurring = recurringIds.has(obs.id);
  const isSelected = selectedObservation?.id === obs.id;
  const sample = isSampleRecord(obs);

  if (isRecurring || isSelected) {
    L.circleMarker([obs.latitude, obs.longitude], {
      radius: isSelected ? 19 : 14,
      color: isSelected ? "#38BDF8" : "#10B981",
      weight: 2.2,
      dashArray: "4, 4",
      fillOpacity: 0.16
    }).addTo(group);
  }

  // Category-colored divIcon marker with clear distinction between Real Submissions & Controlled Samples
  const outerRing = sample ? "2px dashed #FBBF24" : "2.5px solid #FFFFFF";
  const innerDot = sample ? "" : `<span style="width:5px;height:5px;border-radius:9999px;background:#041017;"></span>`;
  const icon = L.divIcon({
    className: "",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:9999px;background:${meta.color};border:${outerRing};box-shadow:0 2px 8px rgba(0,0,0,0.65);">${innerDot}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

  const marker = L.marker([obs.latitude, obs.longitude], { icon });
  const originLabel = sample
    ? `<span style="background:rgba(245,158,11,0.18);color:#FBBF24;border:1px solid rgba(245,158,11,0.45);padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;">CONTROLLED SAMPLE</span>`
    : `<span style="background:rgba(16,185,129,0.2);color:#34D399;border:1px solid rgba(16,185,129,0.45);padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700;">REAL SUBMISSION</span>`;

  marker.bindPopup(
    `<div style="min-width:240px;max-width:290px;font-family:system-ui,sans-serif;color:#F1F5F9;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px;">
        <span style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:11px;color:#22D3EE;">${escapeHtml(obs.id)}</span>
        ${originLabel}
      </div>
      <div style="font-weight:700;font-size:13px;line-height:1.3;margin-bottom:4px;">${escapeHtml(obs.title)}</div>
      <div style="font-size:11px;color:#94A3B8;margin-bottom:6px;">
        ${escapeHtml(meta.label)} · ${escapeHtml(obs.siteName)}, ${escapeHtml(obs.district)}
      </div>
      <div style="font-size:11px;color:#CBD5E1;margin-bottom:8px;">
        Status: <strong style="color:#E2E8F0;">${escapeHtml(obs.reviewStatus)}</strong> · ${escapeHtml(obs.observedAtLabel)}
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" data-open-details="${escapeHtml(obs.id)}" style="flex:1;background:linear-gradient(90deg,#34D399,#22D3EE);color:#041017;border:0;border-radius:6px;padding:6px 8px;font-size:11px;font-weight:700;cursor:pointer;">
          Observation Details →
        </button>
        <button type="button" data-open-review="${escapeHtml(obs.id)}" style="background:#101E2E;color:#CBD5E1;border:1px solid #1E344B;border-radius:6px;padding:6px 8px;font-size:11px;cursor:pointer;">
          Review
        </button>
      </div>
    </div>`
  );

  marker.on("click", () => onSelectObservation(obs));
  marker.bindTooltip(
    `${sample ? "[SAMPLE]" : "[REAL]"} ${obs.id} · ${obs.siteName} (${meta.shortLabel})`
  );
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
    className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition ${
      active
        ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200"
        : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
    }`}
  >
    {label}
  </button>
);
