import { EvidenceLogRecord } from "../types";

export type EvidenceOriginTab = "ALL" | "REAL" | "SAMPLE";
export type EvidenceStatusFilter =
  | "ALL"
  | "SUCCESS"
  | "INCOMPLETE"
  | "FAILED"
  | "SKIPPED_TEST";

const SECRET_KEY_RE = /AIza[0-9A-Za-z_-]{16,}/g;
const SECRET_PARAM_RE = /(api[_-]?key|token|secret)\s*[:=]\s*\S+/gi;

export function sanitizeTelemetryText(text: string): string {
  return (text || "")
    .replace(SECRET_KEY_RE, "[REDACTED_KEY]")
    .replace(SECRET_PARAM_RE, "$1=[REDACTED]");
}

export function containsSensitiveKey(text: string): boolean {
  if (!text) return false;
  return /AIza[0-9A-Za-z_-]{16,}/.test(text);
}

export function isRealGeminiLog(log: EvidenceLogRecord): boolean {
  return log.dataOrigin === "LIVE_GEMINI";
}

export function hasValidatedStructuredJson(rawJson: string): boolean {
  const trimmed = (rawJson || "").trim();
  if (trimmed.length < 2) return false;
  try {
    const parsed = JSON.parse(trimmed);
    return Boolean(parsed && typeof parsed === "object" && !Array.isArray(parsed));
  } catch {
    return false;
  }
}

/**
 * Stage 7 strict verification invariant:
 * Only show a successful verification indicator when an actual live Gemini API
 * response was received, has non-empty validated JSON, and completed with SUCCESS status.
 */
export function isVerifiedRealGeminiLog(log: EvidenceLogRecord): boolean {
  if (log.dataOrigin !== "LIVE_GEMINI") return false;
  if (log.status !== "SUCCESS") return false;
  if (!log.modelIdentifier || !log.modelIdentifier.trim()) return false;
  if (!log.requestTimestampIso || !log.responseTimestampIso) return false;
  if (!hasValidatedStructuredJson(log.rawJsonResponse)) return false;
  if (containsSensitiveKey(log.rawJsonResponse) || containsSensitiveKey(log.errorMessage || "")) {
    return false;
  }
  return true;
}

export function filterEvidenceLogs(
  logs: EvidenceLogRecord[],
  options: {
    originTab?: EvidenceOriginTab;
    statusFilter?: EvidenceStatusFilter;
    query?: string;
  } = {}
): EvidenceLogRecord[] {
  const { originTab = "ALL", statusFilter = "ALL", query = "" } = options;
  const q = query.trim().toLowerCase();

  return logs.filter((log) => {
    if (originTab === "REAL" && log.dataOrigin !== "LIVE_GEMINI") return false;
    if (originTab === "SAMPLE" && log.dataOrigin !== "CONTROLLED_SAMPLE") return false;

    if (statusFilter !== "ALL" && log.status !== statusFilter) return false;

    if (q) {
      const hay = [
        log.reportId,
        log.observationId,
        log.modelIdentifier,
        log.category,
        log.rationale,
        log.limitations,
        log.errorMessage || ""
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}

export function splitRealAndSampleLogs(logs: EvidenceLogRecord[]): {
  realLogs: EvidenceLogRecord[];
  sampleLogs: EvidenceLogRecord[];
} {
  return {
    realLogs: logs.filter((l) => l.dataOrigin === "LIVE_GEMINI"),
    sampleLogs: logs.filter((l) => l.dataOrigin !== "LIVE_GEMINI")
  };
}
