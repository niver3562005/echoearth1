import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const tmpBundlePath = "/tmp/echoearth_stage9_10_test_bundle.mjs";
let mod;

before(async () => {
  await build({
    stdin: {
      contents: `
        export * from "./web/src/data/insightsEngine.ts";
        export * from "./web/src/data/preferences.ts";
        export * from "./web/src/data/memoryEngine.ts";
        export * from "./web/src/data/corridors.ts";
      `,
      resolveDir: process.cwd(),
      loader: "ts"
    },
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: tmpBundlePath
  });
  mod = await import(`${pathToFileURL(tmpBundlePath).href}?t=${Date.now()}`);
});

after(() => {
  if (fs.existsSync(tmpBundlePath)) {
    fs.unlinkSync(tmpBundlePath);
  }
});

function makeObs(overrides = {}) {
  return {
    id: "OBS-REAL-001",
    title: "Wetland disturbance near Muthurajawela",
    description: "Muddy silt runoff observed near mangrove roots.",
    languageCode: "EN",
    category: "possible_vegetation_disturbance",
    confidencePercent: 72,
    evidenceSummary: "Silt runoff photographed along canal bank.",
    potentialConcern: "Possible localized sediment inflow.",
    limitations: "Single daytime snapshot.",
    suggestedNextStep: "Inspect canal culvert.",
    latitude: 7.0684,
    longitude: 79.8542,
    siteName: "Muthurajawela Wetland",
    district: "Gampaha",
    observedAtLabel: "Just now",
    createdEpochMs: Date.now() - 3600_000,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI",
    hasPhoto: true,
    hasAudio: false,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 84,
      evidenceQualityRating: "HIGH",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["Exposed muddy embankment"],
      audioFindings: [],
      textFindings: ["Muddy silt runoff reported"],
      acousticEnergyBars: [],
      hotspotRiskLevel: "BASELINE",
      nearestReserveName: "Muthurajawela Sanctuary",
      nearestReserveDistanceKm: 0.4,
      pipelineStagesExecuted: ["Stage 1", "Stage 2 Gemini", "Stage 4"]
    },
    ...overrides
  };
}

test("Stage 9: Insights metrics update dynamically when underlying observations & review statuses change", () => {
  const now = Date.UTC(2026, 11, 6, 10, 0, 0);
  const sampleObs = makeObs({
    id: "OBS-SL-001",
    siteName: "Sinharaja Kudawa Trail",
    district: "Ratnapura",
    latitude: 6.4052,
    longitude: 80.4188,
    category: "possible_construction_machinery",
    dataOrigin: "CONTROLLED_SAMPLE",
    reviewStatus: "PENDING_HUMAN_REVIEW",
    createdEpochMs: now - 2 * 86_400_000,
    intelligence: {
      ...makeObs().intelligence,
      nearestReserveName: "Sinharaja Forest Reserve",
      evidenceQualityScore: 82
    }
  });

  const realObs1 = makeObs({
    id: "OBS-REAL-001",
    dataOrigin: "LIVE_GEMINI",
    reviewStatus: "PENDING_HUMAN_REVIEW",
    createdEpochMs: now - 86_400_000
  });

  const patterns1 = mod.buildEnvironmentalMemoryClusters([sampleObs, realObs1], {
    includeControlledSamples: true
  });
  const initialMetrics = mod.computeInsightMetrics([sampleObs, realObs1], patterns1);

  assert.equal(initialMetrics.totalCount, 2);
  assert.equal(initialMetrics.realCount, 1);
  assert.equal(initialMetrics.sampleCount, 1);
  assert.equal(initialMetrics.includesSampleData, true);
  assert.equal(initialMetrics.geographicDistribution.length, 2);
  assert.equal(
    initialMetrics.reviewStatusDistribution.find((s) => s.status === "HUMAN_VERIFIED").count,
    0
  );

  // Underlying change: add second nearby real observation and verify the first real observation
  const realObs1Verified = { ...realObs1, reviewStatus: "HUMAN_VERIFIED" };
  const realObs2 = makeObs({
    id: "OBS-REAL-002",
    latitude: 7.071,
    longitude: 79.856,
    createdEpochMs: now - 10_000,
    reviewStatus: "HUMAN_VERIFIED"
  });

  const filteredRealOnly = mod.filterInsightObservations(
    [sampleObs, realObs1Verified, realObs2],
    { origin: "REAL", dateWindowDays: 7, nowMs: now }
  );
  assert.equal(filteredRealOnly.length, 2);

  const realPatterns = mod.buildEnvironmentalMemoryClusters(filteredRealOnly, {
    maxRadiusKm: 10,
    maxWindowDays: 30,
    includeControlledSamples: false
  });
  const updatedMetrics = mod.computeInsightMetrics(filteredRealOnly, realPatterns);

  assert.equal(updatedMetrics.totalCount, 2);
  assert.equal(updatedMetrics.realCount, 2);
  assert.equal(updatedMetrics.sampleCount, 0);
  assert.equal(updatedMetrics.includesSampleData, false);
  assert.equal(
    updatedMetrics.reviewStatusDistribution.find((s) => s.status === "HUMAN_VERIFIED").count,
    2
  );
  assert.equal(updatedMetrics.recurringPatternSummaries.length, 1);
  assert.equal(updatedMetrics.locationComparisons[0].verifiedCount, 2);
});

test("Stage 9: Activity & Notifications update when submissions, AI logs, reviews, or preferences change", () => {
  const obs = makeObs({ id: "OBS-REAL-202" });
  const log = {
    reportId: "EVD-202",
    observationId: "OBS-REAL-202",
    modelIdentifier: "gemini-2.5-flash",
    schemaVersion: "echoearth-v2.0",
    requestTimestampIso: "2026-12-06T10:00:00Z",
    responseTimestampIso: "2026-12-06T10:00:01Z",
    latencyMs: 950,
    status: "SUCCESS",
    category: "possible_vegetation_disturbance",
    confidencePercent: 72,
    evidenceQualityScore: 84,
    multimodalStatus: "SUPPORTED",
    rawJsonResponse: "{}",
    rationale: "Validated.",
    limitations: "None",
    hasPhotoPayload: true,
    hasAudioPayload: false,
    validationResult: "PASSED_STAGE4_FUSION_GATE",
    dataOrigin: "LIVE_GEMINI"
  };
  const audit = {
    id: "AUD-202",
    observationId: "OBS-REAL-202",
    action: "HUMAN_VERIFIED",
    fromStatus: "PENDING_HUMAN_REVIEW",
    toStatus: "HUMAN_VERIFIED",
    note: "[Reviewer: Field Ranger] Confirmed on field check",
    timestampIso: "2026-12-06T10:05:00Z"
  };
  const sys = {
    id: "SYS-1",
    title: "FastAPI + Gemini Online",
    detail: "SQL connected.",
    timestampIso: "2026-12-06T10:06:00Z",
    tone: "ok"
  };

  const allFeed = mod.buildActivityNotifications({
    observations: [obs],
    evidenceLogs: [log],
    auditHistory: [audit],
    systemEvents: [sys]
  });
  assert.equal(allFeed.length, 4);
  assert.deepEqual(
    new Set(allFeed.map((e) => e.type)),
    new Set(["NEW_SUBMISSION", "AI_ANALYSIS", "REVIEW_CHANGE", "SYSTEM_UPDATE"])
  );

  // Notification preference toggle hides submissions & system updates immediately
  const filteredFeed = mod.buildActivityNotifications({
    observations: [obs],
    evidenceLogs: [log],
    auditHistory: [audit],
    systemEvents: [sys],
    preferences: {
      notifySubmissions: false,
      notifyAiAnalysis: true,
      notifyReviewChanges: true,
      notifySystemUpdates: false
    }
  });
  assert.equal(filteredFeed.length, 2);
  assert.ok(filteredFeed.every((e) => e.type === "AI_ANALYSIS" || e.type === "REVIEW_CHANGE"));
});

test("Stage 10: User preferences persist cleanly, support EN/SI/TA honestly, and sanitize bad inputs", () => {
  const memMap = new Map();
  const mockStorage = {
    getItem: (k) => (memMap.has(k) ? memMap.get(k) : null),
    setItem: (k, v) => memMap.set(k, v),
    removeItem: (k) => memMap.delete(k)
  };

  const saved = mod.saveUserPreferences(
    {
      ...mod.DEFAULT_USER_PREFERENCES,
      preferredLanguage: "SI",
      notifySystemUpdates: false,
      includeSamplesInAnalytics: false,
      reviewerDisplayName: "Ranger Perera",
      defaultLatitude: 6.4052,
      defaultLongitude: 80.4188
    },
    mockStorage
  );
  assert.equal(saved.preferredLanguage, "SI");

  const loaded = mod.loadUserPreferences(mockStorage);
  assert.equal(loaded.preferredLanguage, "SI");
  assert.equal(loaded.notifySystemUpdates, false);
  assert.equal(loaded.includeSamplesInAnalytics, false);
  assert.equal(loaded.reviewerDisplayName, "Ranger Perera");

  // Honest language disclosure check
  assert.equal(mod.LANGUAGE_SUPPORT_MATRIX.SI.inputAndSearchSupported, true);
  assert.equal(mod.LANGUAGE_SUPPORT_MATRIX.SI.uiChromeTranslated, false);
  assert.equal(mod.LANGUAGE_SUPPORT_MATRIX.TA.inputAndSearchSupported, true);
  assert.equal(mod.LANGUAGE_SUPPORT_MATRIX.TA.uiChromeTranslated, false);

  // Invalid coordinates/language sanitize safely back to valid bounds
  const sanitized = mod.sanitizePreferences({
    preferredLanguage: "FR",
    defaultLatitude: 999,
    defaultLongitude: -999
  });
  assert.equal(sanitized.preferredLanguage, "EN");
  assert.equal(sanitized.defaultLatitude, mod.DEFAULT_USER_PREFERENCES.defaultLatitude);
  assert.equal(sanitized.defaultLongitude, mod.DEFAULT_USER_PREFERENCES.defaultLongitude);

  // Reset clears storage cleanly
  const reset = mod.resetUserPreferences(mockStorage);
  assert.equal(reset.preferredLanguage, "EN");
  assert.equal(memMap.has(mod.PREFERENCES_STORAGE_KEY), false);
});

test("QA Audit: Web pages cover all routes and mobile viewport containers avoid overflow", () => {
  const appSource = fs.readFileSync("./web/src/App.tsx", "utf8");
  for (const routeKey of [
    '"overview"',
    '"map"',
    '"submit"',
    '"change"',
    '"acoustics"',
    '"memory"',
    '"intelligence"',
    '"conservation"',
    '"insights"',
    '"reports"',
    '"evidence"',
    '"review"',
    '"settings"'
  ]) {
    assert.ok(appSource.includes(routeKey), `Route ${routeKey} missing from App.tsx`);
  }
  assert.ok(appSource.includes("overflow-x-hidden"), "App shell must guard against horizontal overflow on mobile");
});
