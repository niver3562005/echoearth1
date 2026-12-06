import React, { useMemo, useState } from "react";
import { Compass, MapPin, Search, ShieldCheck, Trees } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import { retrieveConservationContext } from "../data/intelligence";

export const ConservationKnowledgePage: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [query, setQuery] = useState("");
  const [lookupLat, setLookupLat] = useState(6.4052);
  const [lookupLon, setLookupLon] = useState(80.4188);

  const filteredZones = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SRI_LANKA_PROTECTED_ZONES;
    return SRI_LANKA_PROTECTED_ZONES.filter(
      (z) =>
        z.name.toLowerCase().includes(q) ||
        z.designation.toLowerCase().includes(q) ||
        z.district.toLowerCase().includes(q) ||
        z.habitatSummary.toLowerCase().includes(q)
    );
  }, [query]);

  const proximityResult = useMemo(
    () => retrieveConservationContext(lookupLat, lookupLon),
    [lookupLat, lookupLon]
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="STAGE 3A CONSERVATION KNOWLEDGE BASE"
        title="Sri Lanka Conservation Registry"
        description="Source-backed protected reserve boundaries, IUCN/Ramsar/UNESCO ecological context, and non-accusatory proximity guidance across 8 priority Sri Lankan corridors."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={Trees}
        emptyTitle="No conservation zones match this search"
        emptyDescription="Clear the district or reserve keyword filter to browse all 8 curated Sri Lankan reserves."
      >
        <div className="space-y-6">
          {/* Search + Interactive GPS Proximity Resolver */}
          <div className="grid gap-5 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 lg:grid-cols-12">
            <div className="space-y-2 lg:col-span-5">
              <label className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                Search Reserves, Designations & Districts
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400/80" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., Sinharaja, UNESCO, Ramsar, Matale..."
                  className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] py-2.5 pl-9 pr-3 text-xs text-white placeholder-[#94A3B8]/70 outline-none focus:border-cyan-400"
                />
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Showing {filteredZones.length} of {SRI_LANKA_PROTECTED_ZONES.length} verified Sri Lankan reserves.
              </p>
            </div>

            <div className="space-y-2 border-t border-[#1E344B] pt-4 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                  <Compass className="h-3.5 w-3.5" />
                  Haversine Reserve Proximity Lookup
                </span>
                <span className="rounded border border-cyan-400/35 bg-[#060D16] px-2.5 py-0.5 font-mono text-[11px] text-cyan-300">
                  Nearest: {proximityResult.zone.name} (~{proximityResult.distanceKm} km)
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="number"
                  step="0.0001"
                  value={lookupLat}
                  onChange={(e) => setLookupLat(Number(e.target.value))}
                  className="rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2 font-mono text-xs text-white"
                  aria-label="Lookup Latitude"
                />
                <input
                  type="number"
                  step="0.0001"
                  value={lookupLon}
                  onChange={(e) => setLookupLon(Number(e.target.value))}
                  className="rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2 font-mono text-xs text-white"
                  aria-label="Lookup Longitude"
                />
              </div>
              <p className="text-[11px] text-amber-300">{proximityResult.disclaimer}</p>
            </div>
          </div>

          {/* 8 Reserve Knowledge Cards */}
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredZones.map((zone) => (
              <div
                key={zone.name}
                className="flex flex-col justify-between rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-4 transition hover:border-emerald-400/50"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      {zone.district}
                    </span>
                    <span className="font-mono text-[10px] text-cyan-300">
                      Core {zone.coreBufferKm} km · Outer {zone.peripheralBufferKm} km
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-white">{zone.name}</h3>
                  <p className="text-xs font-medium text-cyan-300">{zone.designation}</p>
                  <p className="text-xs leading-relaxed text-[#94A3B8]">{zone.habitatSummary}</p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {zone.ecologicalSensitivities.map((s) => (
                      <span
                        key={s}
                        className="rounded-md border border-[#1E344B] bg-[#0B1522] px-2 py-0.5 text-[10px] text-[#F1F5F9]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#1E344B] pt-3">
                  <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#94A3B8]">
                    <MapPin className="h-3 w-3 text-cyan-400" />
                    {zone.latitude.toFixed(4)}, {zone.longitude.toFixed(4)}
                  </p>
                  <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-300">
                    <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
                    {zone.reportingGuidance}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </PageStateBoundary>
    </div>
  );
};
