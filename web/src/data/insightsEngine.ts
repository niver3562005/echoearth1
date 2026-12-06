import {
  AuditHistoryEntry,
  CATEGORY_META,
  EvidenceLogRecord,
  ObservationCategory,
  ObservationRecord,
  RecurringPattern,
  ReviewStatus
} from "../types";
import { isSampleRecord } from "./mapFilter";
import { NotificationPreferences } from "./preferences";

export type InsightOriginScope = "ALL" | "REAL" | "SAMPLE";
export type InsightDateWindow = 7 | 14 | 30 | "ALL";

export interface InsightFilterOptions {
  dateWindowDays?: InsightDateWindow;
  category?: ObservationCategory | "ALL";
  origin?: InsightOriginScope;
  nowMs?: number;
}

export interface CategoryInsightRow {
  category: ObservationCategory;
  label: string;
  shortLabel: string;
  color: string;
  count: number;
  realCount: number;
  sampleCount: number;
  percent: number;
}

export interface TimeSeriesInsightPoint {
  dateKey: string;
  dateLabel: string;
  total: number;
  realCount: number;
  sampleCount: number;
  verifiedCount: number;
}

export interface GeographicInsightRow {
  district: string;
  nearestReserve: string;
  count: number;
  realCount: number;
  sampleCount: number;
  verifiedCount: number;
  pendingCount: number;
}

export interface ReviewStatusInsightRow {
  status: ReviewStatus;
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface LocationComparisonRow {
  siteName: string;
  district: string;
  nearestReserve: string;
  totalCount: number;
  realCount: number;
  sampleCount: number;
  verifiedCount: number;
  pendingCount: number;
  avgQualityScore: number;
  avgConfidencePercent: number;
  categoriesPresent: number;
}

export interface PatternInsightSummary {
  id: string;
  title: string;
  region: string;
  categoryLabel: string;
  observationCount: number;
  spanDays: number;
  confidenceLabel: string;
  isSampleDerived: boolean;
}

export interface EnvironmentalInsightsSummary {
  totalCount: number;
  realCount: number;
  sampleCount: number;
  includesSampleData: boolean;
  byCategory: CategoryInsightRow[];
  overTime: TimeSeriesInsightPoint[];
  geographicDistribution: GeographicInsightRow[];
  reviewStatusDistribution: ReviewStatusInsightRow[];
  recurringPatternSummaries: PatternInsightSummary[];
  locationComparisons: LocationComparisonRow[];
}

export type ActivityEventType =
  | "NEW_SUBMISSION"
  | "AI_ANALYSIS"
  | "REVIEW_CHANGE"
  | "SYSTEM_UPDATE";

export interface SystemActivityInput {
  id: string;
  title: string;
  detail: string;
  timestampIso: string;
  tone?: "ok" | "warn" | "info";
}

export interface ActivityNotification {
  id: string;
  type: ActivityEventType;
  title: string;
  detail: string;
  timestampIso: string;
  epochMs: number;
  badgeLabel: string;
  tone: "ok" | "warn" | "info";
  isSampleDerived: boolean;
  observationId?: string;
  reportId?: string;
}

const REVIEW_STATUS_META: Record<ReviewStatus, { label: string; color: string }> = {
  PENDING_HUMAN_REVIEW: { label: "Pending Review", color: "#F59E0B" },
  IN_REVIEW: { label: "In Review", color: "#38BDF8" },
  NEEDS_MORE_EVIDENCE: { label: "Needs Info", color: "#FB923C" },
  HUMAN_VERIFIED: { label: "Human Verified", color: "#10B981" },
  DISMISSED: { label: "Rejected / Dismissed", color: "#F43F5E" }
};

export function filterInsightObservations(
  observations: ObservationRecord[],
  options: InsightFilterOptions
): ObservationRecord[] {
  const nowMs = options.nowMs ?? Date.now();
  const cutoffMs =
    options.dateWindowDays && options.dateWindowDays !== "ALL"
      ? nowMs - options.dateWindowDays * 86_400_000
      : null;

  return observations.filter((obs) => {
    const sample = isSampleRecord(obs);
    if (options.origin === "REAL" && sample) return false;
    if (options.origin === "SAMPLE" && !sample) return false;
    if (options.category && options.category !== "ALL" && obs.category !== options.category) {
      return false;
    }
    if (cutoffMs !== null && obs.createdEpochMs < cutoffMs) {
      return false;
    }
    return true;
  });
}

export function computeInsightMetrics(
  observations: ObservationRecord[],
  patterns: RecurringPattern[]
): EnvironmentalInsightsSummary {
  const totalCount = observations.length;
  const realCount = observations.filter((o) => !isSampleRecord(o)).length;
  const sampleCount = totalCount - realCount;
  const includesSampleData = sampleCount > 0;

  // 1. Reports by Category
  const byCategory: CategoryInsightRow[] = (
    Object.keys(CATEGORY_META) as ObservationCategory[]
  ).map((cat) => {
    const matching = observations.filter((o) => o.category === cat);
    const catReal = matching.filter((o) => !isSampleRecord(o)).length;
    const count = matching.length;
    return {
      category: cat,
      label: CATEGORY_META[cat].label,
      shortLabel: CATEGORY_META[cat].shortLabel,
      color: CATEGORY_META[cat].color,
      count,
      realCount: catReal,
      sampleCount: count - catReal,
      percent: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0
    };
  });

  // 2. Observations Over Time (grouped by UTC calendar date)
  const dayBuckets = new Map<string, TimeSeriesInsightPoint>();
  const sortedAsc = [...observations].sort((a, b) => a.createdEpochMs - b.createdEpochMs);
  for (const obs of sortedAsc) {
    const d = new Date(obs.createdEpochMs);
    const dateKey = d.toISOString().slice(0, 10);
    const dateLabel = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const existing = dayBuckets.get(dateKey) ?? {
      dateKey,
      dateLabel,
      total: 0,
      realCount: 0,
      sampleCount: 0,
      verifiedCount: 0
    };
    const sample = isSampleRecord(obs);
    existing.total += 1;
    if (sample) existing.sampleCount += 1;
    else existing.realCount += 1;
    if (obs.reviewStatus === "HUMAN_VERIFIED") existing.verifiedCount += 1;
    dayBuckets.set(dateKey, existing);
  }
  const overTime = Array.from(dayBuckets.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  // 3. Geographic Distribution (by district)
  const districtMap = new Map<string, GeographicInsightRow>();
  for (const obs of observations) {
    const key = obs.district || "Unknown District";
    const existing = districtMap.get(key) ?? {
      district: key,
      nearestReserve: obs.intelligence.nearestReserveName,
      count: 0,
      realCount: 0,
      sampleCount: 0,
      verifiedCount: 0,
      pendingCount: 0
    };
    const sample = isSampleRecord(obs);
    existing.count += 1;
    if (sample) existing.sampleCount += 1;
    else existing.realCount += 1;
    if (obs.reviewStatus === "HUMAN_VERIFIED") existing.verifiedCount += 1;
    if (
      obs.reviewStatus === "PENDING_HUMAN_REVIEW" ||
      obs.reviewStatus === "IN_REVIEW" ||
      obs.reviewStatus === "NEEDS_MORE_EVIDENCE"
    ) {
      existing.pendingCount += 1;
    }
    districtMap.set(key, existing);
  }
  const geographicDistribution = Array.from(districtMap.values()).sort(
    (a, b) => b.count - a.count || a.district.localeCompare(b.district)
  );

  // 4. Review-Status Distribution
  const reviewStatusDistribution: ReviewStatusInsightRow[] = (
    Object.keys(REVIEW_STATUS_META) as ReviewStatus[]
  ).map((status) => {
    const count = observations.filter((o) => o.reviewStatus === status).length;
    return {
      status,
      label: REVIEW_STATUS_META[status].label,
      count,
      percent: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0,
      color: REVIEW_STATUS_META[status].color
    };
  });

  // 5. Recurring-Pattern Summaries (filtered to active observation set)
  const activeIds = new Set(observations.map((o) => o.id));
  const recurringPatternSummaries: PatternInsightSummary[] = patterns
    .filter((p) => p.supportingObservationIds.some((id) => activeIds.has(id)))
    .map((p) => ({
      id: p.id,
      title: p.title,
      region: p.region,
      categoryLabel: CATEGORY_META[p.category]?.shortLabel || p.category,
      observationCount: p.supportingObservationIds.length,
      spanDays: p.spanDays ?? 0,
      confidenceLabel: p.confidenceLabel,
      isSampleDerived: p.dataOrigin === "CONTROLLED_SAMPLE"
    }));

  // 6. Location-Based Comparisons (site-level metrics)
  const siteMap = new Map<
    string,
    {
      siteName: string;
      district: string;
      nearestReserve: string;
      rows: ObservationRecord[];
    }
  >();
  for (const obs of observations) {
    const key = `${obs.siteName}::${obs.district}`;
    const existing = siteMap.get(key) ?? {
      siteName: obs.siteName,
      district: obs.district,
      nearestReserve: obs.intelligence.nearestReserveName,
      rows: []
    };
    existing.rows.push(obs);
    siteMap.set(key, existing);
  }

  const locationComparisons: LocationComparisonRow[] = Array.from(siteMap.values())
    .map((group) => {
      const n = group.rows.length;
      const real = group.rows.filter((r) => !isSampleRecord(r)).length;
      const verified = group.rows.filter((r) => r.reviewStatus === "HUMAN_VERIFIED").length;
      const pending = group.rows.filter(
        (r) =>
          r.reviewStatus === "PENDING_HUMAN_REVIEW" ||
          r.reviewStatus === "IN_REVIEW" ||
          r.reviewStatus === "NEEDS_MORE_EVIDENCE"
      ).length;
      const avgQual = Math.round(
        group.rows.reduce((sum, r) => sum + r.intelligence.evidenceQualityScore, 0) / Math.max(1, n)
      );
      const avgConf = Math.round(
        group.rows.reduce((sum, r) => sum + r.confidencePercent, 0) / Math.max(1, n)
      );
      const cats = new Set(group.rows.map((r) => r.category)).size;
      return {
        siteName: group.siteName,
        district: group.district,
        nearestReserve: group.nearestReserve,
        totalCount: n,
        realCount: real,
        sampleCount: n - real,
        verifiedCount: verified,
        pendingCount: pending,
        avgQualityScore: avgQual,
        avgConfidencePercent: avgConf,
        categoriesPresent: cats
      };
    })
    .sort((a, b) => b.totalCount - a.totalCount || b.avgQualityScore - a.avgQualityScore);

  return {
    totalCount,
    realCount,
    sampleCount,
    includesSampleData,
    byCategory,
    overTime,
    geographicDistribution,
    reviewStatusDistribution,
    recurringPatternSummaries,
    locationComparisons
  };
}

function parseIsoEpoch(iso: string, fallbackMs: number): number {
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

export function buildActivityNotifications(params: {
  observations: ObservationRecord[];
  evidenceLogs: EvidenceLogRecord[];
  auditHistory: AuditHistoryEntry[];
  systemEvents?: SystemActivityInput[];
  preferences?: NotificationPreferences;
}): ActivityNotification[] {
  const prefs: NotificationPreferences = params.preferences ?? {
    notifySubmissions: true,
    notifyAiAnalysis: true,
    notifyReviewChanges: true,
    notifySystemUpdates: true
  };

  const items: ActivityNotification[] = [];

  // 1. New Report Submissions
  if (prefs.notifySubmissions) {
    for (const obs of params.observations) {
      const sample = isSampleRecord(obs);
      const iso = new Date(obs.createdEpochMs).toISOString();
      items.push({
        id: `SUB-${obs.id}`,
        type: "NEW_SUBMISSION",
        title: `${sample ? "Baseline Sample" : "New Observation"}: ${obs.siteName}`,
        detail: `${obs.id} (${obs.district}) · ${obs.title}`,
        timestampIso: iso,
        epochMs: obs.createdEpochMs,
        badgeLabel: sample ? "SAMPLE RECORD" : "NEW REPORT",
        tone: sample ? "info" : "ok",
        isSampleDerived: sample,
        observationId: obs.id
      });
    }
  }

  // 2. AI Analysis Completions / Failures / Incomplete
  if (prefs.notifyAiAnalysis) {
    for (const log of params.evidenceLogs) {
      const sample = log.dataOrigin === "CONTROLLED_SAMPLE";
      const epochMs = parseIsoEpoch(log.responseTimestampIso || log.requestTimestampIso, Date.now());
      const failed = log.status === "FAILED" || log.status === "INCOMPLETE";
      items.push({
        id: `AI-${log.reportId}`,
        type: "AI_ANALYSIS",
        title:
          log.status === "SUCCESS"
            ? `Gemini Analysis Validated (${log.observationId})`
            : log.status === "CONTROLLED_BASELINE"
              ? `Baseline Sample AI Output (${log.observationId})`
              : `Gemini Analysis ${log.status} (${log.observationId})`,
        detail: failed
          ? `${log.modelIdentifier} · ${log.errorMessage || log.limitations}`
          : `${log.modelIdentifier} · ${log.latencyMs} ms · ${log.validationResult}`,
        timestampIso: log.responseTimestampIso || log.requestTimestampIso,
        epochMs,
        badgeLabel: log.status,
        tone: failed ? "warn" : sample ? "info" : "ok",
        isSampleDerived: sample,
        observationId: log.observationId,
        reportId: log.reportId
      });
    }
  }

  // 3. Review Status Changes
  if (prefs.notifyReviewChanges) {
    const seenAuditObs = new Set<string>();
    for (const entry of params.auditHistory) {
      seenAuditObs.add(entry.observationId);
      const epochMs = parseIsoEpoch(entry.timestampIso, Date.now());
      items.push({
        id: `REV-${entry.id}`,
        type: "REVIEW_CHANGE",
        title: `Review Decision: ${entry.observationId} -> ${entry.toStatus}`,
        detail: entry.note,
        timestampIso: entry.timestampIso,
        epochMs,
        badgeLabel: entry.toStatus,
        tone:
          entry.toStatus === "HUMAN_VERIFIED"
            ? "ok"
            : entry.toStatus === "DISMISSED"
              ? "warn"
              : "info",
        isSampleDerived: entry.observationId.startsWith("OBS-SL-"),
        observationId: entry.observationId
      });
    }

    // Also reflect pre-reviewed observations without an in-session audit entry yet
    for (const obs of params.observations) {
      if (
        !seenAuditObs.has(obs.id) &&
        (obs.reviewStatus === "HUMAN_VERIFIED" ||
          obs.reviewStatus === "DISMISSED" ||
          obs.reviewStatus === "NEEDS_MORE_EVIDENCE")
      ) {
        const tsIso = obs.reviewedAtIso || new Date(obs.createdEpochMs + 60_000).toISOString();
        items.push({
          id: `REV-OBS-${obs.id}`,
          type: "REVIEW_CHANGE",
          title: `Review Status (${obs.reviewStatus}): ${obs.id}`,
          detail:
            obs.dismissReason ||
            obs.reviewerNote ||
            `${obs.siteName} marked ${obs.reviewStatus}`,
          timestampIso: tsIso,
          epochMs: parseIsoEpoch(tsIso, obs.createdEpochMs + 60_000),
          badgeLabel: obs.reviewStatus,
          tone: obs.reviewStatus === "HUMAN_VERIFIED" ? "ok" : "warn",
          isSampleDerived: isSampleRecord(obs),
          observationId: obs.id
        });
      }
    }
  }

  // 4. Relevant System Updates
  if (prefs.notifySystemUpdates && params.systemEvents) {
    for (const sys of params.systemEvents) {
      const epochMs = parseIsoEpoch(sys.timestampIso, Date.now());
      items.push({
        id: `SYS-${sys.id}`,
        type: "SYSTEM_UPDATE",
        title: sys.title,
        detail: sys.detail,
        timestampIso: sys.timestampIso,
        epochMs,
        badgeLabel: "SYSTEM",
        tone: sys.tone ?? "info",
        isSampleDerived: false
      });
    }
  }

  return items.sort((a, b) => b.epochMs - a.epochMs);
}
