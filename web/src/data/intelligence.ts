import {
  EvidenceQualityRating,
  HotspotRiskIndicator,
  HotspotRiskLevel,
  ObservationRecord
} from "../types";
import { ProtectedZone, SRI_LANKA_PROTECTED_ZONES, haversineKm, nearestReserve } from "./corridors";

export interface ClientImageDiagnostics {
  width: number;
  height: number;
  meanBrightness0To255: number;
  sharpnessScore: number;
  isDarkOrBlurry: boolean;
  qualityScore: number;
  qualityRating: EvidenceQualityRating;
  notes: string[];
}

export async function evaluateClientImageQuality(file: File): Promise<ClientImageDiagnostics> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const width = img.naturalWidth;
    const height = img.naturalHeight;

    const canvas = document.createElement("canvas");
    const sampleSize = 64;
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        width,
        height,
        meanBrightness0To255: 128,
        sharpnessScore: 20,
        isDarkOrBlurry: width < 320 || height < 240,
        qualityScore: 68,
        qualityRating: "MODERATE",
        notes: []
      };
    }

    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    let lumaSum = 0;
    let edgeSum = 0;
    let count = 0;

    for (let y = 1; y < sampleSize - 1; y++) {
      for (let x = 1; x < sampleSize - 1; x++) {
        const idx = (y * sampleSize + x) * 4;
        const idxR = (y * sampleSize + (x + 1)) * 4;
        const idxD = ((y + 1) * sampleSize + x) * 4;

        const luma = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
        const lumaR = data[idxR] * 0.299 + data[idxR + 1] * 0.587 + data[idxR + 2] * 0.114;
        const lumaD = data[idxD] * 0.299 + data[idxD + 1] * 0.587 + data[idxD + 2] * 0.114;

        lumaSum += luma;
        edgeSum += Math.abs(luma - lumaR) + Math.abs(luma - lumaD);
        count++;
      }
    }

    const meanBrightness = Math.round(lumaSum / Math.max(1, count));
    const sharpnessScore = Math.round(edgeSum / Math.max(1, count) / 2);
    const notes: string[] = [];
    let score = 78;
    let darkOrBlurry = false;

    if (width < 320 || height < 240) {
      darkOrBlurry = true;
      score -= 18;
      notes.push(`Low resolution (${width}x${height}); small canopy details may be indistinct.`);
    }
    if (meanBrightness < 42) {
      darkOrBlurry = true;
      score -= 18;
      notes.push(`Low-light image (brightness ${meanBrightness}/255); shadow detail limited.`);
    } else if (meanBrightness > 235) {
      darkOrBlurry = true;
      score -= 10;
      notes.push(`Overexposed frame (brightness ${meanBrightness}/255); highlights washed out.`);
    }
    if (sharpnessScore < 8) {
      darkOrBlurry = true;
      score -= 15;
      notes.push(`Low edge contrast / blur detected (sharpness ${sharpnessScore}).`);
    }

    const clamped = Math.max(15, Math.min(96, score));
    const qualityRating: EvidenceQualityRating =
      clamped >= 78 && !darkOrBlurry
        ? "HIGH"
        : clamped >= 52
          ? "MODERATE"
          : clamped >= 30
            ? "LOW"
            : "INSUFFICIENT";

    return {
      width,
      height,
      meanBrightness0To255: meanBrightness,
      sharpnessScore,
      isDarkOrBlurry: darkOrBlurry,
      qualityScore: clamped,
      qualityRating,
      notes
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function computeClientChangeMetrics(
  beforeFile: File,
  afterFile: File
): Promise<{
  beforeDimensions: string;
  afterDimensions: string;
  brightnessDelta: number;
  greenCanopyIndexDelta: number;
  structuralChangePercent: number;
}> {
  const beforeUrl = URL.createObjectURL(beforeFile);
  const afterUrl = URL.createObjectURL(afterFile);
  try {
    const [bImg, aImg] = await Promise.all([loadImage(beforeUrl), loadImage(afterUrl)]);
    const grid = 24;
    const cB = document.createElement("canvas");
    const cA = document.createElement("canvas");
    cB.width = grid;
    cB.height = grid;
    cA.width = grid;
    cA.height = grid;
    const ctxB = cB.getContext("2d");
    const ctxA = cA.getContext("2d");

    if (!ctxB || !ctxA) {
      return {
        beforeDimensions: `${bImg.naturalWidth}x${bImg.naturalHeight}`,
        afterDimensions: `${aImg.naturalWidth}x${aImg.naturalHeight}`,
        brightnessDelta: 0,
        greenCanopyIndexDelta: 0,
        structuralChangePercent: 0
      };
    }

    ctxB.drawImage(bImg, 0, 0, grid, grid);
    ctxA.drawImage(aImg, 0, 0, grid, grid);
    const dB = ctxB.getImageData(0, 0, grid, grid).data;
    const dA = ctxA.getImageData(0, 0, grid, grid).data;

    let lumaB = 0;
    let lumaA = 0;
    let exgB = 0;
    let exgA = 0;
    let changed = 0;
    const total = grid * grid;

    for (let i = 0; i < dB.length; i += 4) {
      const rB = dB[i], gB = dB[i + 1], bB = dB[i + 2];
      const rA = dA[i], gA = dA[i + 1], bA = dA[i + 2];

      lumaB += rB * 0.299 + gB * 0.587 + bB * 0.114;
      lumaA += rA * 0.299 + gA * 0.587 + bA * 0.114;

      exgB += (2 * gB - rB - bB) / 255;
      exgA += (2 * gA - rA - bA) / 255;

      const diff = Math.abs(rB - rA) + Math.abs(gB - gA) + Math.abs(bB - bA);
      if (diff > 75) changed++;
    }

    return {
      beforeDimensions: `${bImg.naturalWidth}x${bImg.naturalHeight}`,
      afterDimensions: `${aImg.naturalWidth}x${aImg.naturalHeight}`,
      brightnessDelta: Math.round((lumaA - lumaB) / total),
      greenCanopyIndexDelta: Number(((exgA - exgB) / total).toFixed(3)),
      structuralChangePercent: Math.round((changed / total) * 100)
    };
  } finally {
    URL.revokeObjectURL(beforeUrl);
    URL.revokeObjectURL(afterUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = src;
  });
}

export function analyzeCorridorRisk(
  observations: ObservationRecord[],
  referenceNowMs = Date.now()
): HotspotRiskIndicator[] {
  if (!observations.length) return [];

  const sevenDays = 7 * 86_400_000;
  const fourteenDays = 14 * 86_400_000;
  const indicators: HotspotRiskIndicator[] = [];

  for (const zone of SRI_LANKA_PROTECTED_ZONES) {
    const corridorObs = observations.filter(
      (obs) => haversineKm(obs.latitude, obs.longitude, zone.latitude, zone.longitude) <= 15.0
    );
    if (!corridorObs.length) continue;

    const recent7d = corridorObs.filter(
      (obs) => referenceNowMs - obs.createdEpochMs <= sevenDays
    );
    const prior7d = corridorObs.filter((obs) => {
      const age = referenceNowMs - obs.createdEpochMs;
      return age > sevenDays && age <= fourteenDays;
    });

    const recentCount = recent7d.length;
    const prevCount = prior7d.length;
    const delta = recentCount - prevCount;

    const byCategory = new Map<string, number>();
    for (const o of corridorObs) {
      byCategory.set(o.category, (byCategory.get(o.category) ?? 0) + 1);
    }
    const hasRecurringCategory = Array.from(byCategory.values()).some((c) => c >= 2);

    let riskLevel: HotspotRiskLevel = "BASELINE";
    if ((recentCount >= 3 || (recentCount >= 2 && delta > 0)) && hasRecurringCategory) {
      riskLevel = "HIGH_REVIEW_PRIORITY";
    } else if (recentCount >= 2 || hasRecurringCategory) {
      riskLevel = "ELEVATED";
    }

    const deltaLabel =
      delta > 0 ? `+${delta} vs prior 7d` : delta < 0 ? `${delta} vs prior 7d` : "Steady vs prior 7d";

    indicators.push({
      corridorName: zone.name,
      designation: zone.designation,
      riskLevel,
      recent7dCount: recentCount,
      previous7dCount: prevCount,
      frequencyDeltaLabel: deltaLabel,
      supportingObservationIds: corridorObs.map((o) => o.id),
      rationale: `${corridorObs.length} observation(s) logged within 15 km of ${zone.name}; ${recentCount} in the latest 7-day window (${deltaLabel}).`,
      advisoryDisclaimer:
        "Risk indicator for review prioritization only — not a prediction or confirmation of environmental harm."
    });
  }

  const order: Record<HotspotRiskLevel, number> = {
    HIGH_REVIEW_PRIORITY: 3,
    ELEVATED: 2,
    BASELINE: 1
  };
  return indicators.sort(
    (a, b) => order[b.riskLevel] - order[a.riskLevel] || b.recent7dCount - a.recent7dCount
  );
}

export function activeLearningPriorityScore(obs: ObservationRecord): number {
  if (obs.reviewStatus === "HUMAN_VERIFIED" || obs.reviewStatus === "DISMISSED") return 0;
  let score = 100 - obs.confidencePercent;
  if (obs.intelligence.multimodalConsistencyStatus === "CONTRADICTORY") score += 35;
  else if (obs.intelligence.multimodalConsistencyStatus === "PARTIALLY_SUPPORTED") score += 15;
  if (obs.intelligence.evidenceQualityScore < 55) score += 20;
  if (obs.reviewStatus === "NEEDS_MORE_EVIDENCE") score += 15;
  return Math.max(0, Math.min(100, score));
}

export function retrieveConservationContext(
  lat: number,
  lon: number
): {
  zone: ProtectedZone;
  distanceKm: number;
  bufferStatus: "WITHIN_CORE_BUFFER" | "WITHIN_PERIPHERAL_BUFFER" | "OUTSIDE_BUFFER";
  disclaimer: string;
} {
  const { zone, distanceKm } = nearestReserve(lat, lon);
  const bufferStatus =
    distanceKm <= zone.coreBufferKm
      ? "WITHIN_CORE_BUFFER"
      : distanceKm <= zone.peripheralBufferKm
        ? "WITHIN_PERIPHERAL_BUFFER"
        : "OUTSIDE_BUFFER";
  return {
    zone,
    distanceKm,
    bufferStatus,
    disclaimer: `Proximity to ${zone.name} (~${distanceKm} km) provides ecological context only and does not claim an incident occurred inside reserve boundaries.`
  };
}
