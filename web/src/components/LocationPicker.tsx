import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Compass, ExternalLink, MapPin } from "lucide-react";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import { retrieveConservationContext } from "../data/intelligence";
import { BASEMAP_MODES, BasemapMode, SRI_LANKA_COASTLINE } from "../data/mapTiles";

interface LocationPickerProps {
  latitude: number;
  longitude: number;
  siteName: string;
  district: string;
  onChange: (next: {
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
  }) => void;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  latitude,
  longitude,
  siteName,
  district,
  onChange
}) => {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const [basemap, setBasemap] = useState<BasemapMode>("osm_standard");
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  const context = retrieveConservationContext(latitude, longitude);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [latitude, longitude],
      zoom: 9,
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
    const tileLayer = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
      ...(spec.subdomains ? { subdomains: spec.subdomains } : {})
    });
    let fallbackApplied = false;
    tileLayer.on("tileerror", () => {
      if (!fallbackApplied && spec.fallbackUrl) {
        fallbackApplied = true;
        tileLayer.setUrl(spec.fallbackUrl);
      }
    });
    tileLayer.addTo(map);
    tileRef.current = tileLayer;

    const marker = L.circleMarker([latitude, longitude], {
      radius: 9,
      color: "#060D16",
      weight: 2.2,
      fillColor: "#22D3EE",
      fillOpacity: 1
    }).addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(5));
      const lon = Number(e.latlng.lng.toFixed(5));
      const nearest = retrieveConservationContext(lat, lon);
      onChange({
        latitude: lat,
        longitude: lon,
        siteName: `Pinned Point near ${nearest.zone.siteName}`,
        district: nearest.zone.district
      });
    });

    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(mapElRef.current);
    window.setTimeout(() => map.invalidateSize({ animate: false }), 120);

    markerRef.current = marker;
    mapRef.current = map;

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const spec = BASEMAP_MODES[basemap];
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const nextLayer = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
      ...(spec.subdomains ? { subdomains: spec.subdomains } : {})
    });
    let fallbackApplied = false;
    nextLayer.on("tileerror", () => {
      if (!fallbackApplied && spec.fallbackUrl) {
        fallbackApplied = true;
        nextLayer.setUrl(spec.fallbackUrl);
      }
    });
    nextLayer.addTo(map);
    nextLayer.bringToBack();
    tileRef.current = nextLayer;
  }, [basemap]);

  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
    }
    if (mapRef.current) {
      mapRef.current.panTo([latitude, longitude], { animate: true });
    }
  }, [latitude, longitude]);

  const captureGps = () => {
    setGpsMessage(null);
    if (!navigator.geolocation) {
      setGpsMessage("Browser geolocation unavailable; enter coordinates or pin on the map.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        const nearest = retrieveConservationContext(lat, lon);
        onChange({
          latitude: lat,
          longitude: lon,
          siteName: "Browser GPS Capture",
          district: nearest.zone.district
        });
        setGpsMessage(`GPS locked (${lat}, ${lon})`);
      },
      () => {
        setGpsMessage("GPS permission denied; pin a point on the map or enter manually.");
      }
    );
  };

  return (
    <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
          <MapPin className="h-4 w-4 text-cyan-400" />
          Geospatial Coordinates & Corridor Picker
        </span>
        <button
          type="button"
          onClick={captureGps}
          className="flex items-center gap-1.5 rounded-md border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-500/20"
        >
          <Compass className="h-3.5 w-3.5" />
          Capture GPS Location
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {SRI_LANKA_PROTECTED_ZONES.slice(0, 6).map((z) => (
            <button
              type="button"
              key={z.name}
              onClick={() =>
                onChange({
                  latitude: z.latitude,
                  longitude: z.longitude,
                  siteName: z.siteName,
                  district: z.district
                })
              }
              className="rounded-md border border-[#1E344B] bg-[#0B1522] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:border-cyan-400/60 hover:text-white"
            >
              {z.siteName}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(Object.keys(BASEMAP_MODES) as BasemapMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setBasemap(mode)}
              className={`rounded px-2 py-1 text-[10px] font-mono ${
                basemap === mode
                  ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#041017] font-semibold"
                  : "bg-[#0B1522] text-[#94A3B8] hover:text-white"
              }`}
            >
              {BASEMAP_MODES[mode].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-[11px] text-[#94A3B8]">
          <span>Site Name</span>
          <input
            value={siteName}
            onChange={(e) => onChange({ latitude, longitude, siteName: e.target.value, district })}
            className="w-full rounded-md border border-[#1E344B] bg-[#060D16] px-3 py-2 text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#94A3B8]">
          <span>District</span>
          <input
            value={district}
            onChange={(e) => onChange({ latitude, longitude, siteName, district: e.target.value })}
            className="w-full rounded-md border border-[#1E344B] bg-[#060D16] px-3 py-2 text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#94A3B8]">
          <span>Latitude</span>
          <input
            type="number"
            step="0.0001"
            value={latitude}
            onChange={(e) =>
              onChange({ latitude: Number(e.target.value), longitude, siteName, district })
            }
            className="w-full rounded-md border border-[#1E344B] bg-[#060D16] px-3 py-2 font-mono text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#94A3B8]">
          <span>Longitude</span>
          <input
            type="number"
            step="0.0001"
            value={longitude}
            onChange={(e) =>
              onChange({ latitude, longitude: Number(e.target.value), siteName, district })
            }
            className="w-full rounded-md border border-[#1E344B] bg-[#060D16] px-3 py-2 font-mono text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
          />
        </label>
      </div>

      <div
        ref={mapElRef}
        className={`h-64 w-full overflow-hidden rounded-lg border border-[#1E344B] ${
          BASEMAP_MODES[basemap].applyMidnightFilter ? "echoearth-midnight-tiles" : ""
        }`}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
        <span>
          Click map to move pin · Nearest reserve:{" "}
          <strong className="text-emerald-300">
            {context.zone.name} (~{context.distanceKm} km)
          </strong>
        </span>
        <a
          href={`https://www.google.com/maps?q=${latitude},${longitude}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-400 hover:underline"
        >
          Verify in Google Maps <ExternalLink className="h-3 w-3" />
        </a>
        {gpsMessage && <span className="font-mono text-amber-400">{gpsMessage}</span>}
      </div>
    </div>
  );
};
