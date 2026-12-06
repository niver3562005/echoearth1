import {
  CATEGORY_META,
  ObservationCategory,
  ObservationRecord
} from "../types";
import { haversineKm } from "./corridors";
import { isSampleRecord } from "./mapFilter";
import { extractEvidenceKeywords } from "./memoryEngine";

export interface DynamicHotspotCluster {
  id: string;
  areaLabel: string;
  district: string;
  nearestReserve: string;
  centerLatitude: number;
  centerLongitude: number;
  radiusKm: number;
  observationCount: number;
  realCount: number;
  sampleCount: number;
  verifiedCount: number;
  pendingCount: number;
  earliestIso: string;
  latestIso: string;
  spanDays: number;
  timePeriodLabel: string;
  observationsPerWeek: number;
  frequencyLevel: "HIGH_FREQUENCY" | "MODERATE_FREQUENCY" | "LOW_FREQUENCY";
  categories: ObservationCategory[];
  observationIds: string[];
  includesSampleData: boolean;
  advisoryNote: string;
}

export interface TimelineBucket {
  periodKey: string;
  periodLabel: string;
  totalCount: number;
  realCount: number;
  sampleCount: number;
  verifiedCount: number;
  pendingCount: number;
  avgQualityScore: number;
  topCategory: ObservationCategory | null;
  byCategory: Record<ObservationCategory, number>;
  observationIds: string[];
}

export interface ReportComparisonResult {
  reportAId: string;
  reportBId: string;
  distanceKm: number;
  proximityBand: "SAME_CORRIDOR_5KM" | "REGIONAL_25KM" | "DISTANT_CORRIDORS";
  timeDeltaHours: number;
  timeDeltaDays: number;
  timeDeltaLabel: string;
  chronologicalOrder: string;
  sameCategory: boolean;
  sameDistrict: boolean;
  sameNearestReserve: boolean;
  sameReviewStatus: boolean;
  sameLanguage: boolean;
  confidenceDelta: number;
  qualityDelta: number;
  sharedDescriptionTerms: string[];
  uniqueTermsA: string[];
  uniqueTermsB: string[];
  similarities: string[];
  differences: string[];
  includesSampleData: boolean;
}

export type ReportExportFormat = "markdown" | "json" | "csv";

/**
 * Environmental Hotspot Intelligence:
 * Identifies ANY geographic area across Sri Lanka with unusually frequent reports,
 * surfacing exact observation counts and time periods without claiming confirmed harm.
 */
export function detectEnvironmentalHotspots(
  observations: ObservationRecord[],
  options: {
    radiusKm?: number;
    windowDays?: number | "ALL";
    minCount?: number;
    includeControlledSamples?: boolean;
    nowMs?: number;
  } = {}
): DynamicHotspotCluster[] {
  const radiusKm = options.radiusKm ?? 10;
  const windowDays = options.windowDays ?? 30;
  const minCount = options.minCount ?? 2;
  const includeSamples = options.includeControlledSamples ?? true;
  const nowMs = options.nowMs ?? Date.now();

  const pool = observations.filter((obs) => {
    if (!includeSamples && isSampleRecord(obs)) return false;
    if (windowDays !== "ALL" && nowMs - obs.createdEpochMs > windowDays * 86_400_000) {
      return false;
    }
    return true;
  });

  if (pool.length < minCount) return [];

  // Connected spatial clustering within radiusKm
  const visited = new Set<string>();
  const clusters: DynamicHotspotCluster[] = [];

  for (const seed of pool) {
    if (visited.has(seed.id)) continue;
    const queue = [seed];
    const group: ObservationRecord[] = [];
    visited.add(seed.id);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      group.push(curr);
      for (const cand of pool) {
        if (visited.has(cand.id)) continue;
        if (haversineKm(curr.latitude, curr.longitude, cand.latitude, cand.longitude) <= radiusKm) {
          visited.add(cand.id);
          queue.push(cand);
        }
      }
    }

    if (group.length < minCount) continue;

    const sorted = [...group].sort((a, b) => a.createdEpochMs - b.createdEpochMs);
    const earliestMs = sorted[0].createdEpochMs;
    const latestMs = sorted[sorted.length - 1].createdEpochMs;
    const spanDays = Math.max(
      1,
      Math.round(((latestMs - earliestMs) / 86_400_000) * 10) / 10
    );
    const earliestIso = new Date(earliestMs).toISOString().slice(0, 10);
    const latestIso = new Date(latestMs).toISOString().slice(0, 10);
    const effectiveWeeks = Math.max(1, spanDays / 7);
    const observationsPerWeek = Number((sorted.length / effectiveWeeks).toFixed(1));

    const realCount = sorted.filter((o) => !isSampleRecord(o)).length;
    const sampleCount = sorted.length - realCount;
    const verifiedCount = sorted.filter((o) => o.reviewStatus === "HUMAN_VERIFIED").length;
    const pendingCount = sorted.filter(
      (o) =>
        o.reviewStatus === "PENDING_HUMAN_REVIEW" ||
        o.reviewStatus === "IN_REVIEW" ||
        o.reviewStatus === "NEEDS_MORE_EVIDENCE"
    ).length;

    const centerLat = Number(
      (sorted.reduce((sum, o) => sum + o.latitude, 0) / sorted.length).toFixed(4)
    );
    const centerLon = Number(
      (sorted.reduce((sum, o) => sum + o.longitude, 0) / sorted.length).toFixed(4)
    );

    const frequencyLevel: DynamicHotspotCluster["frequencyLevel"] =
      sorted.length >= 4 || observationsPerWeek >= 2.5
        ? "HIGH_FREQUENCY"
        : sorted.length >= 2
          ? "MODERATE_FREQUENCY"
          : "LOW_FREQUENCY";

    const categories = Array.from(new Set(sorted.map((o) => o.category)));
    const primary = sorted[0];

    clusters.push({
      id: `HOT-${primary.district.slice(0, 3).toUpperCase()}-${sorted.length}-${sorted[0].id.slice(-3)}`,
      areaLabel: `${primary.siteName} Area`,
      district: primary.district,
      nearestReserve: primary.intelligence.nearestReserveName,
      centerLatitude: centerLat,
      centerLongitude: centerLon,
      radiusKm,
      observationCount: sorted.length,
      realCount,
      sampleCount,
      verifiedCount,
      pendingCount,
      earliestIso,
      latestIso,
      spanDays,
      timePeriodLabel:
        earliestIso === latestIso
          ? `${earliestIso} (same-day burst)`
          : `${earliestIso} to ${latestIso} (${spanDays}d window)`,
      observationsPerWeek,
      frequencyLevel,
      categories,
      observationIds: sorted.map((o) => o.id),
      includesSampleData: sampleCount > 0,
      advisoryNote:
        "High report frequency highlights an area for prioritized human verification; it does not confirm environmental damage or unlawful activity."
    });
  }

  return clusters.sort(
    (a, b) => b.observationCount - a.observationCount || b.observationsPerWeek - a.observationsPerWeek
  );
}

function getIsoWeekKeyAndLabel(epochMs: number): { key: string; label: string } {
  const d = new Date(epochMs);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  const key = `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  const monday = new Date(epochMs);
  const diffToMon = (monday.getUTCDay() + 6) % 7;
  monday.setUTCDate(monday.getUTCDate() - diffToMon);
  const label = `Wk of ${monday.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  })}`;
  return { key, label };
}

/**
 * Environmental Timeline:
 * Lets users explore how observations in a selected Sri Lanka district/reserve change over weeks or months.
 */
export function buildEnvironmentalTimeline(params: {
  observations: ObservationRecord[];
  areaFilter?: string;
  granularity: "weekly" | "monthly";
  includeControlledSamples?: boolean;
}): TimelineBucket[] {
  const area = params.areaFilter?.trim() || "ALL";
  const includeSamples = params.includeControlledSamples ?? true;

  const filtered = params.observations.filter((obs) => {
    if (!includeSamples && isSampleRecord(obs)) return false;
    if (
      area !== "ALL" &&
      obs.district !== area &&
      obs.intelligence.nearestReserveName !== area &&
      obs.siteName !== area
    ) {
      return false;
    }
    return true;
  });

  const bucketMap = new Map<string, { label: string; rows: ObservationRecord[] }>();

  for (const obs of filtered) {
    let key: string;
    let label: string;
    if (params.granularity === "monthly") {
      const d = new Date(obs.createdEpochMs);
      key = d.toISOString().slice(0, 7);
      label = d.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC"
      });
    } else {
      const wk = getIsoWeekKeyAndLabel(obs.createdEpochMs);
      key = wk.key;
      label = wk.label;
    }

    const existing = bucketMap.get(key) ?? { label, rows: [] };
    existing.rows.push(obs);
    bucketMap.set(key, existing);
  }

  return Array.from(bucketMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periodKey, { label, rows }]) => {
      const byCategory: Record<ObservationCategory, number> = {
        possible_construction_machinery: 0,
        possible_vegetation_disturbance: 0,
        wildlife_bird_observation: 0,
        unusual_environmental_noise: 0,
        other_environmental_observation: 0
      };
      for (const r of rows) {
        byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
      }

      let topCategory: ObservationCategory | null = null;
      let topCount = 0;
      (Object.keys(byCategory) as ObservationCategory[]).forEach((cat) => {
        if (byCategory[cat] > topCount) {
          topCount = byCategory[cat];
          topCategory = cat;
        }
      });

      const realCount = rows.filter((r) => !isSampleRecord(r)).length;
      const verifiedCount = rows.filter((r) => r.reviewStatus === "HUMAN_VERIFIED").length;
      const pendingCount = rows.filter(
        (r) =>
          r.reviewStatus === "PENDING_HUMAN_REVIEW" ||
          r.reviewStatus === "IN_REVIEW" ||
          r.reviewStatus === "NEEDS_MORE_EVIDENCE"
      ).length;
      const avgQualityScore = Math.round(
        rows.reduce((sum, r) => sum + r.intelligence.evidenceQualityScore, 0) /
          Math.max(1, rows.length)
      );

      return {
        periodKey,
        periodLabel: label,
        totalCount: rows.length,
        realCount,
        sampleCount: rows.length - realCount,
        verifiedCount,
        pendingCount,
        avgQualityScore,
        topCategory,
        byCategory,
        observationIds: rows.map((r) => r.id)
      };
    });
}

/**
 * Evidence Comparison:
 * Compares two environmental reports and extracts structured similarities & differences
 * across descriptions, dates, locations, categories, and human review statuses.
 */
export function compareObservationReports(
  reportA: ObservationRecord,
  reportB: ObservationRecord
): ReportComparisonResult {
  const distanceKm = Number(
    haversineKm(
      reportA.latitude,
      reportA.longitude,
      reportB.latitude,
      reportB.longitude
    ).toFixed(2)
  );
  const proximityBand: ReportComparisonResult["proximityBand"] =
    distanceKm <= 5
      ? "SAME_CORRIDOR_5KM"
      : distanceKm <= 25
        ? "REGIONAL_25KM"
        : "DISTANT_CORRIDORS";

  const dtMs = Math.abs(reportA.createdEpochMs - reportB.createdEpochMs);
  const timeDeltaHours = Math.round((dtMs / 3_600_000) * 10) / 10;
  const timeDeltaDays = Math.round((dtMs / 86_400_000) * 10) / 10;
  const timeDeltaLabel =
    timeDeltaHours < 1
      ? "< 1 hour apart"
      : timeDeltaHours < 24
        ? `${timeDeltaHours} hour(s) apart`
        : `${timeDeltaDays} day(s) apart`;

  const chronologicalOrder =
    reportA.createdEpochMs === reportB.createdEpochMs
      ? "Logged at identical timestamp"
      : reportA.createdEpochMs < reportB.createdEpochMs
        ? `${reportA.id} preceded ${reportB.id}`
        : `${reportB.id} preceded ${reportA.id}`;

  const sameCategory = reportA.category === reportB.category;
  const sameDistrict =
    reportA.district.trim().toLowerCase() === reportB.district.trim().toLowerCase();
  const sameNearestReserve =
    reportA.intelligence.nearestReserveName === reportB.intelligence.nearestReserveName;
  const sameReviewStatus = reportA.reviewStatus === reportB.reviewStatus;
  const sameLanguage = reportA.languageCode === reportB.languageCode;

  const kwA = extractEvidenceKeywords(reportA);
  const kwB = extractEvidenceKeywords(reportB);
  const sharedDescriptionTerms = Array.from(kwA).filter((w) => kwB.has(w)).slice(0, 10);
  const uniqueTermsA = Array.from(kwA).filter((w) => !kwB.has(w)).slice(0, 8);
  const uniqueTermsB = Array.from(kwB).filter((w) => !kwA.has(w)).slice(0, 8);

  const similarities: string[] = [];
  const differences: string[] = [];

  if (sameCategory) {
    similarities.push(`Both carry AI category: ${CATEGORY_META[reportA.category]?.label || reportA.category}.`);
  } else {
    differences.push(
      `Categories differ: ${reportA.id} is "${CATEGORY_META[reportA.category]?.shortLabel}" vs ${reportB.id} is "${CATEGORY_META[reportB.category]?.shortLabel}".`
    );
  }

  if (distanceKm <= 5) {
    similarities.push(`Close geographic proximity (${distanceKm} km apart, within 5 km corridor).`);
  } else {
    differences.push(
      `Separated by ${distanceKm} km (${reportA.siteName}, ${reportA.district} vs ${reportB.siteName}, ${reportB.district}).`
    );
  }

  if (sameNearestReserve) {
    similarities.push(`Both lie nearest to ${reportA.intelligence.nearestReserveName}.`);
  } else {
    differences.push(
      `Nearest reserves differ: ${reportA.intelligence.nearestReserveName} vs ${reportB.intelligence.nearestReserveName}.`
    );
  }

  if (timeDeltaDays <= 7) {
    similarities.push(`Logged within 7 days of each other (${timeDeltaLabel}).`);
  } else {
    differences.push(`Logged ${timeDeltaLabel} (${chronologicalOrder}).`);
  }

  if (sharedDescriptionTerms.length > 0) {
    similarities.push(`Shared description/evidence terms: ${sharedDescriptionTerms.slice(0, 6).join(", ")}.`);
  } else {
    differences.push("No overlapping descriptive keywords extracted between the two narratives.");
  }

  if (sameLanguage) {
    similarities.push(`Both submitted in ${reportA.languageCode}.`);
  } else {
    differences.push(`Languages differ: ${reportA.languageCode} vs ${reportB.languageCode}.`);
  }

  if (sameReviewStatus) {
    similarities.push(`Both share human verification status: ${reportA.reviewStatus}.`);
  } else {
    differences.push(`Review status differs: ${reportA.reviewStatus} vs ${reportB.reviewStatus}.`);
  }

  return {
    reportAId: reportA.id,
    reportBId: reportB.id,
    distanceKm,
    proximityBand,
    timeDeltaHours,
    timeDeltaDays,
    timeDeltaLabel,
    chronologicalOrder,
    sameCategory,
    sameDistrict,
    sameNearestReserve,
    sameReviewStatus,
    sameLanguage,
    confidenceDelta: reportB.confidencePercent - reportA.confidencePercent,
    qualityDelta:
      reportB.intelligence.evidenceQualityScore - reportA.intelligence.evidenceQualityScore,
    sharedDescriptionTerms,
    uniqueTermsA,
    uniqueTermsB,
    similarities,
    differences,
    includesSampleData: isSampleRecord(reportA) || isSampleRecord(reportB)
  };
}

/**
 * Environmental Report Generator:
 * Generates downloadable Markdown, JSON, or CSV summaries from selected observations and time periods.
 */
export function generateEnvironmentalReport(params: {
  observations: ObservationRecord[];
  title?: string;
  dateFromIso?: string;
  dateToIso?: string;
  includeControlledSamples?: boolean;
  format: ReportExportFormat;
  generatedAtIso?: string;
}): { filename: string; mimeType: string; content: string; includedCount: number } {
  const title = (params.title || "EchoEarth Sri Lanka Environmental Summary").trim();
  const generatedAt = params.generatedAtIso || new Date().toISOString();
  const includeSamples = params.includeControlledSamples ?? true;
  const fromMs = params.dateFromIso ? Date.parse(`${params.dateFromIso}T00:00:00Z`) : null;
  const toMs = params.dateToIso ? Date.parse(`${params.dateToIso}T23:59:59Z`) : null;

  const selected = params.observations
    .filter((o) => {
      if (!includeSamples && isSampleRecord(o)) return false;
      if (fromMs !== null && Number.isFinite(fromMs) && o.createdEpochMs < fromMs) return false;
      if (toMs !== null && Number.isFinite(toMs) && o.createdEpochMs > toMs) return false;
      return true;
    })
    .sort((a, b) => b.createdEpochMs - a.createdEpochMs);

  const realCount = selected.filter((o) => !isSampleRecord(o)).length;
  const sampleCount = selected.length - realCount;
  const verifiedCount = selected.filter((o) => o.reviewStatus === "HUMAN_VERIFIED").length;
  const pendingCount = selected.filter(
    (o) =>
      o.reviewStatus === "PENDING_HUMAN_REVIEW" ||
      o.reviewStatus === "IN_REVIEW" ||
      o.reviewStatus === "NEEDS_MORE_EVIDENCE"
  ).length;
  const dismissedCount = selected.filter((o) => o.reviewStatus === "DISMISSED").length;
  const slugDate = generatedAt.slice(0, 10);

  if (params.format === "json") {
    const payload = {
      reportTitle: title,
      schemaVersion: "echoearth-v2.0",
      generatedAtIso: generatedAt,
      dateRange: {
        from: params.dateFromIso || "ALL",
        to: params.dateToIso || "ALL"
      },
      provenanceSummary: {
        totalRecords: selected.length,
        realRecords: realCount,
        controlledSampleRecords: sampleCount,
        includesControlledSamples: sampleCount > 0,
        humanVerifiedCount: verifiedCount,
        pendingReviewCount: pendingCount,
        dismissedCount
      },
      advisoryDisclaimer:
        "AI classifications are suggestive only and never confirm environmental damage or illegal activity without authoritative human verification.",
      observations: selected.map((o) => ({
        id: o.id,
        title: o.title,
        dataOrigin: o.dataOrigin,
        languageCode: o.languageCode,
        aiSuggestedCategory: o.category,
        aiConfidencePercent: o.confidencePercent,
        evidenceQualityScore: o.intelligence.evidenceQualityScore,
        humanReviewStatus: o.reviewStatus,
        reviewedBy: o.reviewedBy || null,
        siteName: o.siteName,
        district: o.district,
        nearestReserve: o.intelligence.nearestReserveName,
        latitude: o.latitude,
        longitude: o.longitude,
        observedTimestampIso: new Date(o.createdEpochMs).toISOString(),
        evidenceSummary: o.evidenceSummary,
        limitations: o.limitations
      }))
    };
    return {
      filename: `echoearth-report-${slugDate}.json`,
      mimeType: "application/json",
      content: JSON.stringify(payload, null, 2),
      includedCount: selected.length
    };
  }

  if (params.format === "csv") {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const headers = [
      "id",
      "data_origin",
      "observed_iso",
      "language",
      "site_name",
      "district",
      "nearest_reserve",
      "latitude",
      "longitude",
      "ai_category",
      "ai_confidence_pct",
      "quality_score",
      "human_review_status",
      "title",
      "evidence_summary"
    ];
    const rows = selected.map((o) =>
      [
        o.id,
        o.dataOrigin,
        new Date(o.createdEpochMs).toISOString(),
        o.languageCode,
        o.siteName,
        o.district,
        o.intelligence.nearestReserveName,
        o.latitude,
        o.longitude,
        o.category,
        o.confidencePercent,
        o.intelligence.evidenceQualityScore,
        o.reviewStatus,
        o.title,
        o.evidenceSummary
      ]
        .map(esc)
        .join(",")
    );
    return {
      filename: `echoearth-report-${slugDate}.csv`,
      mimeType: "text/csv;charset=utf-8",
      content: [headers.join(","), ...rows].join("\n"),
      includedCount: selected.length
    };
  }

  // Markdown report
  const lines: string[] = [
    `# ${title}`,
    "",
    `- **Generated At (UTC):** ${generatedAt}`,
    `- **Time Period Filter:** ${params.dateFromIso || "All Start"} to ${params.dateToIso || "Present"}`,
    `- **Records Included:** ${selected.length} (${realCount} Real Saved · ${sampleCount} Controlled Sample)`,
    `- **Human Governance Split:** ${verifiedCount} Verified · ${pendingCount} Pending/In Review · ${dismissedCount} Dismissed`,
    ""
  ];

  if (sampleCount > 0) {
    lines.push(
      "> **Controlled Sample Notice:** This export includes baseline demonstration fixtures (`CONTROLLED_SAMPLE`). Do not present sample baselines as real-world field findings.",
      ""
    );
  }

  lines.push(
    "> **Responsible AI Notice:** AI categories and confidence scores are assistive triage suggestions only. Authoritative findings require `HUMAN_VERIFIED` confirmation.",
    "",
    "## Observation Records",
    ""
  );

  if (selected.length === 0) {
    lines.push("_No observations matched the selected date range and provenance filter._");
  } else {
    for (const o of selected) {
      lines.push(
        `### ${o.id} — ${o.title}`,
        `- **Origin:** \`${o.dataOrigin}\` | **Language:** \`${o.languageCode}\` | **Timestamp:** ${new Date(o.createdEpochMs).toISOString()}`,
        `- **Location:** ${o.siteName}, ${o.district} (${o.latitude.toFixed(4)}, ${o.longitude.toFixed(4)}) · ~${o.intelligence.nearestReserveDistanceKm} km from ${o.intelligence.nearestReserveName}`,
        `- **AI Suggestion (Unconfirmed):** \`${o.category}\` (${o.confidencePercent}% confidence · Quality ${o.intelligence.evidenceQualityScore}%)`,
        `- **Human Verification Status:** \`${o.reviewStatus}\`${o.reviewedBy ? ` (Reviewed by: ${o.reviewedBy})` : ""}`,
        `- **Evidence Summary:** ${o.evidenceSummary}`,
        `- **Limitations:** ${o.limitations}`,
        ""
      );
    }
  }

  return {
    filename: `echoearth-report-${slugDate}.md`,
    mimeType: "text/markdown;charset=utf-8",
    content: lines.join("\n"),
    includedCount: selected.length
  };
}
