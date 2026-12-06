export type BasemapMode = "osm_standard" | "osm_midnight" | "esri_satellite" | "opentopo";

export interface BasemapSpec {
  id: BasemapMode;
  label: string;
  url: string;
  fallbackUrl: string;
  subdomains?: string[];
  attribution: string;
  maxZoom: number;
  applyMidnightFilter: boolean;
}

export const BASEMAP_MODES: Record<BasemapMode, BasemapSpec> = {
  osm_standard: {
    id: "osm_standard",
    label: "OpenStreetMap",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    fallbackUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19,
    applyMidnightFilter: false
  },
  osm_midnight: {
    id: "osm_midnight",
    label: "Midnight OSM",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    fallbackUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 19,
    applyMidnightFilter: true
  },
  esri_satellite: {
    id: "esri_satellite",
    label: "Satellite Imagery",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    fallbackUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics",
    maxZoom: 18,
    applyMidnightFilter: false
  },
  opentopo: {
    id: "opentopo",
    label: "Topographic",
    url: "https://a.tile.opentopomap.org/{z}/{x}/{y}.png",
    fallbackUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "Map data &copy; OpenStreetMap contributors, SRTM | Style &copy; OpenTopoMap",
    maxZoom: 17,
    applyMidnightFilter: false
  }
};

/**
 * Offline-safe Sri Lanka coastline polygon (coarse simplified boundary)
 * rendered inside Leaflet beneath tile layers so geographic orientation
 * stays visible even in air-gapped or throttled Docker environments.
 */
export const SRI_LANKA_COASTLINE: [number, number][] = [
  [9.82, 80.22],
  [9.66, 80.42],
  [9.38, 80.65],
  [8.95, 80.98],
  [8.58, 81.24],
  [8.22, 81.46],
  [7.72, 81.71],
  [7.18, 81.86],
  [6.72, 81.82],
  [6.35, 81.55],
  [6.12, 81.12],
  [5.94, 80.54],
  [6.02, 80.21],
  [6.42, 79.99],
  [6.93, 79.84],
  [7.48, 79.8],
  [8.02, 79.72],
  [8.55, 79.88],
  [9.04, 79.91],
  [9.45, 79.96],
  [9.72, 80.04],
  [9.82, 80.22]
];
