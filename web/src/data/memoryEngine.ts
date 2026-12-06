import {
  CATEGORY_META,
  DataOrigin,
  MemoryAssociationLink,
  MemoryTimelineEvent,
  ObservationCategory,
  ObservationRecord,
  RecurringPattern
} from "../types";
import { haversineKm } from "./corridors";

export interface MemoryEngineOptions {
  maxRadiusKm?: number;
  maxWindowDays?: number;
  includeControlledSamples?: boolean;
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "near",
  "from",
  "that",
  "this",
  "into",
  "along",
  "sample",
  "controlled",
  "possible",
  "observation",
  "report",
  "reported",
  "detected",
  "observed",
  "noted",
  "confirmed",
  "without",
  "within",
  "could",
  "after",
  "before",
  "about",
  "there",
  "were",
  "been",
  "being",
  "have",
  "other",
  "environmental",
  "sri",
  "lanka",
  "audio",
  "photo",
  "clip",
  "image",
  "field",
  "visual"
]);

export function extractEvidenceKeywords(obs: ObservationRecord): Set<string> {
  const combinedText = [
    obs.title,
    obs.description,
    obs.evidenceSummary,
    ...obs.intelligence.imageFindings,
    ...obs.intelligence.audioFindings,
    ...obs.intelligence.textFindings
  ]
    .join(" ")
    .toLowerCase();

  const tokens = combinedText.match(/[\p{L}\p{M}]{3,}/gu) || [];
  const keywords = new Set<string>();
  for (const token of tokens) {
    // Require >=4 chars for Latin words to skip short noise, >=3 for Sinhala/Tamil words
    const isAsciiLatin = /^[a-z]+$/.test(token);
    if (isAsciiLatin && token.length < 4) continue;
    if (!STOPWORDS.has(token)) {
      keywords.add(token);
    }
  }
  return keywords;
}

function categoriesAreComparable(a: ObservationCategory, b: ObservationCategory): boolean {
  if (a === b) return true;
  const disturbanceGroup: ObservationCategory[] = [
    "possible_construction_machinery",
    "possible_vegetation_disturbance",
    "unusual_environmental_noise"
  ];
  return disturbanceGroup.includes(a) && disturbanceGroup.includes(b);
}

/**
 * EchoEarth Environmental Memory Engine (Stage 6):
 * Associates saved observations by geographic proximity, category comparability,
 * observation date/time window, and overlapping evidence keywords.
 * Never claims shared causation or confirms pollution/harm without human verification.
 */
export function buildEnvironmentalMemoryClusters(
  observations: ObservationRecord[],
  options: MemoryEngineOptions = {}
): RecurringPattern[] {
  const maxRadiusKm = options.maxRadiusKm ?? 5.0;
  const maxWindowDays = options.maxWindowDays ?? 14;
  const maxWindowMs = maxWindowDays * 86_400_000;
  const includeSamples = options.includeControlledSamples ?? false;

  const pool = includeSamples
    ? [...observations]
    : observations.filter((o) => o.dataOrigin !== "CONTROLLED_SAMPLE");

  if (pool.length < 2) return [];

  const keywordCache = new Map<string, Set<string>>();
  for (const obs of pool) {
    keywordCache.set(obs.id, extractEvidenceKeywords(obs));
  }

  // Build adjacency graph using spatial, temporal, category, and evidence similarity rules
  const adj = new Map<string, Map<string, MemoryAssociationLink>>();
  for (const obs of pool) {
    adj.set(obs.id, new Map());
  }

  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const a = pool[i];
      const b = pool[j];
      const distKm = haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
      const dtMs = Math.abs(a.createdEpochMs - b.createdEpochMs);

      if (distKm > maxRadiusKm || dtMs > maxWindowMs) continue;

      const sameCat = a.category === b.category;
      const comparableCat = categoriesAreComparable(a.category, b.category);
      const kwA = keywordCache.get(a.id) || new Set<string>();
      const kwB = keywordCache.get(b.id) || new Set<string>();
      const sharedKeywords = Array.from(kwA).filter((k) => kwB.has(k)).slice(0, 6);

      if (!comparableCat && sharedKeywords.length < 2) continue;

      const timeDeltaHours = Math.max(1, Math.round(dtMs / 3_600_000));
      const roundedDist = Math.round(distKm * 100) / 100;
      const reasonParts = [
        `${roundedDist} km apart`,
        timeDeltaHours >= 24
          ? `${Math.round((timeDeltaHours / 24) * 10) / 10}d apart`
          : `${timeDeltaHours}h apart`,
        sameCat
          ? `shared category (${CATEGORY_META[a.category]?.shortLabel || a.category})`
          : `related categories (${CATEGORY_META[a.category]?.shortLabel || a.category} / ${CATEGORY_META[b.category]?.shortLabel || b.category})`
      ];
      if (sharedKeywords.length > 0) {
        reasonParts.push(`shared terms: ${sharedKeywords.slice(0, 3).join(", ")}`);
      }

      const linkAB: MemoryAssociationLink = {
        sourceId: a.id,
        targetId: b.id,
        distanceKm: roundedDist,
        timeDeltaHours,
        sharedCategory: sameCat,
        sharedKeywords,
        reasonSummary: reasonParts.join(" · ")
      };
      adj.get(a.id)!.set(b.id, linkAB);
      adj.get(b.id)!.set(a.id, {
        ...linkAB,
        sourceId: b.id,
        targetId: a.id
      });
    }
  }

  // Extract connected components as clusters
  const visited = new Set<string>();
  const patterns: RecurringPattern[] = [];

  for (const seed of pool) {
    if (visited.has(seed.id)) continue;
    if ((adj.get(seed.id)?.size ?? 0) === 0) continue;

    const queue = [seed.id];
    const componentIds: string[] = [];
    visited.add(seed.id);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      componentIds.push(curr);
      const neighbors = adj.get(curr);
      if (!neighbors) continue;
      for (const nextId of neighbors.keys()) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push(nextId);
        }
      }
    }

    if (componentIds.length < 2) continue;

    const clusterObs = pool
      .filter((o) => componentIds.includes(o.id))
      .sort((a, b) => a.createdEpochMs - b.createdEpochMs);

    const pairwiseLinks: MemoryAssociationLink[] = [];
    const seenPairs = new Set<string>();
    for (const o of clusterObs) {
      const neighbors = adj.get(o.id);
      if (!neighbors) continue;
      for (const link of neighbors.values()) {
        const key = [link.sourceId, link.targetId].sort().join("__");
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          pairwiseLinks.push(link);
        }
      }
    }

    let maxPairDist = 0.1;
    for (let x = 0; x < clusterObs.length; x++) {
      for (let y = x + 1; y < clusterObs.length; y++) {
        maxPairDist = Math.max(
          maxPairDist,
          haversineKm(
            clusterObs[x].latitude,
            clusterObs[x].longitude,
            clusterObs[y].latitude,
            clusterObs[y].longitude
          )
        );
      }
    }
    const radiusKm = Math.round(maxPairDist * 10) / 10;

    const earliestMs = clusterObs[0].createdEpochMs;
    const latestMs = clusterObs[clusterObs.length - 1].createdEpochMs;
    const spanDays = Math.max(0, Math.round(((latestMs - earliestMs) / 86_400_000) * 10) / 10);
    const earliestIso = new Date(earliestMs).toISOString();
    const latestIso = new Date(latestMs).toISOString();

    const sharedCategories = Array.from(new Set(clusterObs.map((o) => o.category)));
    const primaryCategory = sharedCategories[0];

    const sharedKeywords = Array.from(
      new Set(pairwiseLinks.flatMap((l) => l.sharedKeywords))
    ).slice(0, 8);

    const allControlled = clusterObs.every((o) => o.dataOrigin === "CONTROLLED_SAMPLE");
    const clusterOrigin: DataOrigin = allControlled ? "CONTROLLED_SAMPLE" : "LIVE_GEMINI";

    const associationReasons: string[] = [
      `Geographic proximity: ${clusterObs.length} observations located within ${radiusKm} km near ${clusterObs[0].intelligence.nearestReserveName || clusterObs[0].siteName}.`,
      `Temporal proximity: Logged across a ${spanDays === 0 ? "same-day (<24h)" : `${spanDays}-day`} span within the ${maxWindowDays}-day memory window.`,
      `Category linkage: ${sharedCategories.map((c) => CATEGORY_META[c]?.label || c).join(" & ")}.`
    ];
    if (sharedKeywords.length > 0) {
      associationReasons.push(
        `Overlapping evidence terms: "${sharedKeywords.slice(0, 5).join('", "')}".`
      );
    }

    const timeline: MemoryTimelineEvent[] = clusterObs.map((o) => ({
      observationId: o.id,
      title: o.title,
      siteName: o.siteName,
      district: o.district,
      latitude: o.latitude,
      longitude: o.longitude,
      category: o.category,
      reviewStatus: o.reviewStatus,
      dataOrigin: o.dataOrigin,
      createdEpochMs: o.createdEpochMs,
      timestampIso: new Date(o.createdEpochMs).toISOString(),
      evidenceSnippet: o.evidenceSummary || o.description
    }));

    const hasVerified = clusterObs.some((o) => o.reviewStatus === "HUMAN_VERIFIED");
    const patternReviewStatus = hasVerified ? "IN_REVIEW" : "PENDING_HUMAN_REVIEW";

    patterns.push({
      id: `PAT-${allControlled ? "SAMPLE" : "MEM"}-${clusterObs
        .map((c) => c.id.replace(/[^A-Z0-9]/gi, "").slice(-4))
        .join("-")
        .slice(0, 14)}`,
      title: `${allControlled ? "Controlled Test Cluster: " : ""}Recurring ${CATEGORY_META[primaryCategory]?.shortLabel || primaryCategory} Signals near ${clusterObs[0].siteName}`,
      category: primaryCategory,
      region: `${clusterObs[0].siteName}, ${clusterObs[0].district}`,
      radiusKm,
      dateWindow: spanDays === 0 ? "Same-day span (<24h)" : `${spanDays}-day span (within ${maxWindowDays}d)`,
      confidenceLabel:
        clusterObs.length >= 3
          ? "Strong spatial-temporal overlap · Joint human review recommended"
          : "Moderate spatial-temporal overlap · Human review recommended",
      summary: `${clusterObs.length} observations near ${clusterObs[0].siteName} share spatial proximity (${radiusKm} km) and temporal overlap (${spanDays} days). Potential recurring environmental activity may merit coordinated field inspection; proximity alone does not confirm a single shared cause or establish pollution/harm without verified human evidence.`,
      supportingObservationIds: clusterObs.map((c) => c.id),
      reviewStatus: patternReviewStatus,
      dataOrigin: clusterOrigin,
      sharedCategories,
      associationReasons,
      sharedKeywords,
      spanDays,
      earliestIso,
      latestIso,
      pairwiseLinks,
      timeline
    });
  }

  return patterns.sort(
    (a, b) => b.supportingObservationIds.length - a.supportingObservationIds.length
  );
}
