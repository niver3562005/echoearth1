import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Compass, MapPin } from "lucide-react";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import { retrieveConservationContext } from "../data/intelligence";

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
  const markerRef = useRef<L.CircleMarker | null>(null);
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  const context = retrieveConservationContext(latitude, longitude);

  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [latitude, longitude],
      zoom: 9,
      zoomControl: true
    });
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 18
    }).addTo(map);

    const marker = L.circleMarker([latitude, longitude], {
      radius: 8,
      color: "#101B19",
      weight: 2,
      fillColor: "#A6D6B5",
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

    markerRef.current = marker;
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    <div className="rounded-lg border border-[#31433B] bg-[#172522] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-[#F0F4EF]">
          <MapPin className="h-4 w-4 text-[#78A88A]" />
          Geospatial Coordinates & Corridor Picker
        </span>
        <button
          type="button"
          onClick={captureGps}
          className="flex items-center gap-1.5 rounded-md border border-[#78A88A]/45 bg-[#1D2C28] px-3 py-1.5 text-xs font-medium text-[#A6D6B5] hover:bg-[#253630]"
        >
          <Compass className="h-3.5 w-3.5" />
          Capture GPS Location
        </button>
      </div>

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
            className="rounded border border-[#31433B] bg-[#101B19] px-2 py-1 text-[11px] text-[#A0B1A7] hover:border-[#78A88A] hover:text-[#F0F4EF]"
          >
            {z.siteName}
          </button>
        ))}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-[11px] text-[#A0B1A7]">
          <span>Site Name</span>
          <input
            value={siteName}
            onChange={(e) => onChange({ latitude, longitude, siteName: e.target.value, district })}
            className="w-full rounded-md border border-[#31433B] bg-[#101B19] px-2.5 py-2 text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#A0B1A7]">
          <span>District</span>
          <input
            value={district}
            onChange={(e) => onChange({ latitude, longitude, siteName, district: e.target.value })}
            className="w-full rounded-md border border-[#31433B] bg-[#101B19] px-2.5 py-2 text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#A0B1A7]">
          <span>Latitude</span>
          <input
            type="number"
            step="0.0001"
            value={latitude}
            onChange={(e) =>
              onChange({ latitude: Number(e.target.value), longitude, siteName, district })
            }
            className="w-full rounded-md border border-[#31433B] bg-[#101B19] px-2.5 py-2 font-mono text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
          />
        </label>
        <label className="space-y-1 text-[11px] text-[#A0B1A7]">
          <span>Longitude</span>
          <input
            type="number"
            step="0.0001"
            value={longitude}
            onChange={(e) =>
              onChange({ latitude, longitude: Number(e.target.value), siteName, district })
            }
            className="w-full rounded-md border border-[#31433B] bg-[#101B19] px-2.5 py-2 font-mono text-xs text-[#F0F4EF] outline-none focus:border-[#78A88A]"
          />
        </label>
      </div>

      <div
        ref={mapElRef}
        className="h-48 w-full overflow-hidden rounded-md border border-[#31433B]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A0B1A7]">
        <span>
          Click map to relocate pin · Nearest reserve:{" "}
          <strong className="text-[#A6D6B5]">
            {context.zone.name} (~{context.distanceKm} km)
          </strong>
        </span>
        {gpsMessage && <span className="font-mono text-[#D9A65A]">{gpsMessage}</span>}
      </div>
    </div>
  );
};
