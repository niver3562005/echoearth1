import {
  ObservationCategory,
  ObservationRecord,
  ReviewStatus
} from "../types";
import { haversineKm } from "./corridors";

export type RecordOriginFilter = "ALL" | "REAL_ONLY" | "SAMPLE_ONLY";

export interface MapFilterCriteria {
  query: string;
  category: ObservationCategory | "ALL";
  reviewStatus: ReviewStatus | "ALL";
  origin: RecordOriginFilter;
  dateWindowDays: number | "ALL";
  startDateIso?: string;
  endDateIso?: string;
  nowMs?: number;
}

export function isSampleRecord(obs: ObservationRecord): boolean {
  return obs.dataOrigin === "CONTROLLED_SAMPLE" || obs.id.startsWith("OBS-SL-");
}

export function filterMapObservations(
  observations: ObservationRecord[],
  criteria: MapFilterCriteria
): ObservationRecord[] {
  const now = criteria.nowMs ?? Date.now();
  const q = criteria.query.trim().toLowerCase();

  const startMs = criteria.startDateIso
    ? Date.parse(`${criteria.startDateIso}T00:00:00Z`)
    : null;
  const endMs = criteria.endDateIso
    ? Date.parse(`${criteria.endDateIso}T23:59:59Z`)
    : null;

  return observations.filter((o) => {
    if (criteria.category !== "ALL" && o.category !== criteria.category) return false;
    if (criteria.reviewStatus !== "ALL" && o.reviewStatus !== criteria.reviewStatus) return false;

    const sample = isSampleRecord(o);
    if (criteria.origin === "REAL_ONLY" && sample) return false;
    if (criteria.origin === "SAMPLE_ONLY" && !sample) return false;

    if (criteria.dateWindowDays !== "ALL") {
      const maxAgeMs = criteria.dateWindowDays * 86_400_000;
      if (now - o.createdEpochMs > maxAgeMs) return false;
    }

    if (startMs && Number.isFinite(startMs) && o.createdEpochMs < startMs) return false;
    if (endMs && Number.isFinite(endMs) && o.createdEpochMs > endMs) return false;

    if (q) {
      const haystack = [
        o.id,
        o.title,
        o.siteName,
        o.district,
        o.intelligence.nearestReserveName
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export interface SpatialMarkerGroup {
  type: "cluster" | "single";
  latitude: number;
  longitude: number;
  observations: ObservationRecord[];
  realCount: number;
  sampleCount: number;
}

export function clusterMapObservations(
  observations: ObservationRecord[],
  enabled: boolean,
  zoomLevel = 8
): SpatialMarkerGroup[] {
  if (!enabled || zoomLevel >= 13) {
    return observations.map((obs) => {
      const sample = isSampleRecord(obs);
      return {
        type: "single",
        latitude: obs.latitude,
        longitude: obs.longitude,
        observations: [obs],
        realCount: sample ? 0 : 1,
        sampleCount: sample ? 1 : 0
      };
    });
  }

  const radiusKm = zoomLevel >= 11 ? 1.5 : zoomLevel >= 9 ? 4.5 : 8.0;
  const assigned = new Set<string>();
  const groups: SpatialMarkerGroup[] = [];

  for (let i = 0; i < observations.length; i++) {
    const seed = observations[i];
    if (assigned.has(seed.id)) continue;
    const members = [seed];
    for (let j = i + 1; j < observations.length; j++) {
      const cand = observations[j];
      if (assigned.has(cand.id)) continue;
      if (haversineKm(seed.latitude, seed.longitude, cand.latitude, cand.longitude) <= radiusKm) {
        members.push(cand);
      }
    }
    members.forEach((m) => assigned.add(m.id));
    const sampleCount = members.filter(isSampleRecord).length;
    const realCount = members.length - sampleCount;

    if (members.length > 1) {
      groups.push({
        type: "cluster",
        latitude: members.reduce((acc, m) => acc + m.latitude, 0) / members.length,
        longitude: members.reduce((acc, m) => acc + m.longitude, 0) / members.length,
        observations: members,
        realCount,
        sampleCount
      });
    } else {
      groups.push({
        type: "single",
        latitude: seed.latitude,
        longitude: seed.longitude,
        observations: members,
        realCount,
        sampleCount
      });
    }
  }
  return groups;
}
