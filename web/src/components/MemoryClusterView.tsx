import React, { useEffect, useRef } from "react";
import L from "leaflet";
import {
  Calendar,
  GitBranch,
  Globe,
  Loader2,
  MapPin,
  Network,
  ShieldAlert,
  Sparkles,
  Tag
} from "lucide-react";
import { isSampleRecord } from "../data/mapFilter";
import { BASEMAP_MODES, SRI_LANKA_COASTLINE } from "../data/mapTiles";
import {
  CATEGORY_META,
  ObservationRecord,
  RecurringPattern,
  TrilingualBrief
} from "../types";
import { CategoryPill, OriginBadge, ReviewStatusBadge } from "./StatusIndicator";

interface MemoryClusterViewProps {
  pattern: RecurringPattern;
  supportingObservations: ObservationRecord[];
  brief?: TrilingualBrief;
  isSynthesizing: boolean;
  onSynthesizeBrief: (patternId: string) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

export const MemoryClusterView: React.FC<MemoryClusterViewProps> = ({
  pattern,
  supportingObservations,
  brief,
  isSynthesizing,
  onSynthesizeBrief,
  onInspectObservation
}) => {
  const miniMapContainerRef = useRef<HTMLDivElement | null>(null);
  const miniMapRef = useRef<L.Map | null>(null);
  const miniLayerRef = useRef<L.LayerGroup | null>(null);

  const timelineEvents = pattern.timeline ?? [];
  const pairwiseLinks = pattern.pairwiseLinks ?? [];
  const associationReasons = pattern.associationReasons ?? [];
  const sharedCategories = pattern.sharedCategories ?? [pattern.category];
  const sharedKeywords = pattern.sharedKeywords ?? [];

  // Initialize Cluster Mini-Map
  useEffect(() => {
    const el = miniMapContainerRef.current;
    if (!el || miniMapRef.current) return;

    const map = L.map(el, {
      center: [7.55, 80.55],
      zoom: 11,
      zoomControl: true
    });

    L.polygon(SRI_LANKA_COASTLINE, {
      color: "#2DD4BF",
      weight: 1.2,
      opacity: 0.45,
      fillColor: "#0D2436",
      fillOpacity: 0.6
    }).addTo(map);

    const spec = BASEMAP_MODES.osm_standard;
    L.tileLayer(spec.url, { attribution: spec.attribution, maxZoom: spec.maxZoom }).addTo(map);

    miniLayerRef.current = L.layerGroup().addTo(map);
    miniMapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      miniMapRef.current = null;
      miniLayerRef.current = null;
    };
  }, []);

  // Update Cluster Mini-Map Pins & Connection Lines
  useEffect(() => {
    const map = miniMapRef.current;
    const group = miniLayerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    if (supportingObservations.length === 0) return;

    const byId = new Map(supportingObservations.map((o) => [o.id, o]));
    const boundsPoints: [number, number][] = supportingObservations.map((o) => [
      o.latitude,
      o.longitude
    ]);

    const avgLat = boundsPoints.reduce((acc, p) => acc + p[0], 0) / boundsPoints.length;
    const avgLon = boundsPoints.reduce((acc, p) => acc + p[1], 0) / boundsPoints.length;

    // Cluster radius ring
    L.circle([avgLat, avgLon], {
      radius: Math.max(500, pattern.radiusKm * 1000),
      color: "#22D3EE",
      weight: 1.5,
      dashArray: "6, 5",
      fillColor: "#06B6D4",
      fillOpacity: 0.1
    }).addTo(group);

    // Draw association arcs between related reports
    pairwiseLinks.forEach((link) => {
      const a = byId.get(link.sourceId);
      const b = byId.get(link.targetId);
      if (!a || !b) return;
      L.polyline(
        [
          [a.latitude, a.longitude],
          [b.latitude, b.longitude]
        ],
        {
          color: "#34D399",
          weight: 2.2,
          dashArray: "5, 4",
          opacity: 0.85
        }
      )
        .bindTooltip(`${link.sourceId} ↔ ${link.targetId}: ${link.reasonSummary}`)
        .addTo(group);
    });

    // Plot each observation pin
    supportingObservations.forEach((obs) => {
      const meta = CATEGORY_META[obs.category];
      const sample = isSampleRecord(obs);
      const marker = L.circleMarker([obs.latitude, obs.longitude], {
        radius: 8,
        color: sample ? "#FBBF24" : "#FFFFFF",
        weight: 2.2,
        fillColor: meta.color,
        fillOpacity: 0.96
      });
      marker.bindTooltip(
        `${sample ? "[SAMPLE]" : "[REAL]"} ${obs.id} · ${obs.siteName} (${obs.observedAtLabel})`
      );
      marker.on("click", () => onInspectObservation(obs));
      marker.addTo(group);
    });

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13);
    } else {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36], maxZoom: 14 });
    }
  }, [pattern, supportingObservations, pairwiseLinks, onInspectObservation]);

  // Precompute SVG connection graph coordinates in circular ring
  const graphSize = 310;
  const cx = graphSize / 2;
  const cy = graphSize / 2;
  const ringR = supportingObservations.length <= 2 ? 84 : 102;
  const nodePositions = new Map<string, { x: number; y: number }>();
  supportingObservations.forEach((obs, idx) => {
    const angle = (idx / Math.max(1, supportingObservations.length)) * Math.PI * 2 - Math.PI / 2;
    nodePositions.set(obs.id, {
      x: cx + ringR * Math.cos(angle),
      y: cy + ringR * Math.sin(angle)
    });
  });

  return (
    <div className="space-y-5 rounded-2xl border border-[#1E344B] bg-[#101E2E] p-6 shadow-xl">
      {/* Cluster Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E344B] pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-cyan-300">
              <GitBranch className="h-4 w-4 text-emerald-400" />
              {pattern.id}
            </span>
            <OriginBadge origin={pattern.dataOrigin} />
            {sharedCategories.map((cat) => (
              <CategoryPill key={cat} category={cat} compact />
            ))}
          </div>
          <h3 className="font-display text-lg font-bold text-white">{pattern.title}</h3>
          <p className="font-mono text-[11px] text-[#94A3B8]">
            {pattern.supportingObservationIds.length} related observations · {pattern.radiusKm} km
            spread · {pattern.dateWindow} · {pattern.region}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ReviewStatusBadge status={pattern.reviewStatus} />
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
            Trilingual Brief (EN / SI / TA)
          </button>
        </div>
      </div>

      {/* Non-Accusatory Recurring Pattern Explanation + Association Rationale */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-cyan-400/30 bg-[#0B1522] p-4 lg:col-span-6">
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Possible Recurring-Pattern Explanation (Suggestive Only)
          </span>
          <p className="text-xs leading-relaxed text-[#F1F5F9]">{pattern.summary}</p>
          <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-[11px] text-amber-200">
            <ShieldAlert className="mr-1.5 inline h-3.5 w-3.5 text-amber-400" />
            <strong>Verification Guardrail:</strong> Spatial and category clustering suggests a
            candidate recurring pattern for human inspection. It does{" "}
            <strong>not confirm a single shared cause</strong> and does{" "}
            <strong>not label any site polluted or dangerous</strong> without verified evidence.
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-[#1E344B] bg-[#0B1522] p-4 lg:col-span-6">
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
            <Tag className="h-3.5 w-3.5" />
            Why These Observations Were Associated
          </span>
          <ul className="space-y-1.5 text-xs text-[#F1F5F9]">
            {associationReasons.map((reason, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-emerald-400" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
          {sharedKeywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="font-mono text-[10px] text-[#94A3B8]">Shared Terms:</span>
              {sharedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="rounded-full border border-cyan-400/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Visual Connection Graph + Interactive Cluster Map */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Visual Connection Graph */}
        <div className="rounded-xl border border-[#1E344B] bg-[#060D16] p-4 space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-violet-300">
              <Network className="h-3.5 w-3.5" />
              Visual Connection Graph
            </span>
            <span className="font-mono text-[10px] text-[#94A3B8]">Click node to inspect</span>
          </div>

          <div className="flex items-center justify-center">
            <svg
              viewBox={`0 0 ${graphSize} ${graphSize}`}
              className="h-[260px] w-full max-w-[310px]"
              role="img"
              aria-label={`Observation connection graph for ${pattern.id}`}
            >
              {/* Connection edges */}
              {pairwiseLinks.map((link) => {
                const p1 = nodePositions.get(link.sourceId);
                const p2 = nodePositions.get(link.targetId);
                if (!p1 || !p2) return null;
                const mx = (p1.x + p2.x) / 2;
                const my = (p1.y + p2.y) / 2;
                return (
                  <g key={`${link.sourceId}-${link.targetId}`}>
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={link.sharedCategory ? "#34D399" : "#22D3EE"}
                      strokeWidth={2}
                      strokeDasharray={link.sharedCategory ? undefined : "4 3"}
                      strokeOpacity={0.75}
                    />
                    <rect
                      x={mx - 28}
                      y={my - 9}
                      width={56}
                      height={18}
                      rx={5}
                      fill="#0B1522"
                      stroke="#1E344B"
                    />
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fill="#A5F3FC"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {link.distanceKm}km ·{" "}
                      {link.timeDeltaHours >= 24
                        ? `${Math.round(link.timeDeltaHours / 24)}d`
                        : `${link.timeDeltaHours}h`}
                    </text>
                  </g>
                );
              })}

              {/* Observation nodes */}
              {supportingObservations.map((obs) => {
                const pos = nodePositions.get(obs.id);
                if (!pos) return null;
                const meta = CATEGORY_META[obs.category];
                const sample = isSampleRecord(obs);
                return (
                  <g
                    key={obs.id}
                    className="cursor-pointer"
                    onClick={() => onInspectObservation(obs)}
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={20}
                      fill="#101E2E"
                      stroke={sample ? "#FBBF24" : "#34D399"}
                      strokeWidth={2}
                      strokeDasharray={sample ? "3 2" : undefined}
                    />
                    <circle cx={pos.x} cy={pos.y} r={9} fill={meta.color} />
                    <text
                      x={pos.x}
                      y={pos.y + 32}
                      textAnchor="middle"
                      fill="#F1F5F9"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {obs.id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Interactive Cluster Map View */}
        <div className="overflow-hidden rounded-xl border border-[#1E344B] bg-[#060D16] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#1E344B] px-4 py-2.5">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
              <MapPin className="h-3.5 w-3.5" />
              Cluster Spatial Map (OpenStreetMap + Proximity Links)
            </span>
            <span className="font-mono text-[10px] text-[#94A3B8]">
              Dashed lines show paired associations
            </span>
          </div>
          <div ref={miniMapContainerRef} className="h-[270px] w-full" />
        </div>
      </div>

      {/* Chronological Timeline of Linked Observations */}
      <div className="space-y-3 rounded-xl border border-[#1E344B] bg-[#0B1522] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
            <Calendar className="h-3.5 w-3.5" />
            Chronological Timeline of Related Observations ({timelineEvents.length})
          </span>
          <span className="font-mono text-[10px] text-[#94A3B8]">
            Click any Report ID to view full evidence details
          </span>
        </div>

        <div className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-0.5 before:bg-[#1E344B]">
          {timelineEvents.map((ev) => {
            const matchedObs = supportingObservations.find((o) => o.id === ev.observationId);
            const meta = CATEGORY_META[ev.category];
            return (
              <div
                key={ev.observationId}
                className="relative rounded-lg border border-[#1E344B] bg-[#101E2E] p-3 text-xs"
              >
                <span
                  className="absolute -left-[17px] top-4 h-2.5 w-2.5 rounded-full border border-[#060D16]"
                  style={{ backgroundColor: meta.color }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => matchedObs && onInspectObservation(matchedObs)}
                      className="font-mono font-bold text-cyan-300 underline hover:text-cyan-200"
                    >
                      {ev.observationId}
                    </button>
                    <OriginBadge origin={ev.dataOrigin} />
                    <CategoryPill category={ev.category} compact />
                    <ReviewStatusBadge status={ev.reviewStatus} />
                  </div>
                  <span className="font-mono text-[10px] text-[#94A3B8]">
                    {ev.timestampIso.slice(0, 16).replace("T", " ")} UTC · {ev.siteName}
                  </span>
                </div>
                <p className="mt-1.5 font-semibold text-white">{ev.title}</p>
                <p className="mt-1 text-[11px] text-[#94A3B8]">{ev.evidenceSnippet}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trilingual Advisory Brief if synthesized */}
      {brief && (
        <div className="space-y-2.5 rounded-xl border border-cyan-400/35 bg-[#060D16] p-4 text-xs">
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
