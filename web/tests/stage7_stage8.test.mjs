import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const tmpBundlePath = "/tmp/echoearth_stage7_8_test_bundle.mjs";
let mod;

before(async () => {
  await build({
    stdin: {
      contents: `
        export * from "./web/src/data/evidenceHelpers.ts";
        export * from "./web/src/data/reviewFilter.ts";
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
    id: "OBS-API-101",
    title: "Machinery audio near Sinharaja Kudawa",
    description: "Intermittent diesel hum recorded at perimeter.",
    languageCode: "EN",
    category: "possible_construction_machinery",
    confidencePercent: 78,
    evidenceSummary: "Acoustic mechanical harmonics observed.",
    potentialConcern: "Possible machinery near reserve boundary.",
    limitations: "Permitted maintenance cannot be excluded.",
    suggestedNextStep: "Inspect perimeter road.",
    latitude: 6.4052,
    longitude: 80.4188,
    siteName: "Sinharaja Kudawa",
    district: "Ratnapura",
    observedAtLabel: "Just now",
    createdEpochMs: Date.now() - 10_000,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI",
    hasPhoto: false,
    hasAudio: true,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 76,
      evidenceQualityRating: "HIGH",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: [],
      audioFindings: ["100 Hz diesel hum"],
      textFindings: ["Diesel hum reported"],
      acousticEnergyBars: [20, 65, 80],
      hotspotRiskLevel: "ELEVATED",
      nearestReserveName: "Sinharaja Forest Reserve",
      nearestReserveDistanceKm: 0.4,
      pipelineStagesExecuted: ["Stage 1", "Stage 2 Gemini", "Stage 4"]
    },
    ...overrides
  };
}

function makeEvidenceLog(overrides = {}) {
  return {
    reportId: "EVD-LIVE-001",
    observationId: "OBS-API-101",
    modelIdentifier: "gemini-2.5-flash",
    schemaVersion: "echoearth-v2.0",
    requestTimestampIso: "2026-12-06T08:00:00Z",
    responseTimestampIso: "2026-12-06T08:00:01Z",
    latencyMs: 1120,
    status: "SUCCESS",
    category: "possible_construction_machinery",
    confidencePercent: 78,
    evidenceQualityScore: 76,
    multimodalStatus: "SUPPORTED",
    rawJsonResponse: JSON.stringify({
      title: "Machinery audio near Sinharaja Kudawa",
      category: "possible_construction_machinery",
      confidence: 78
    }),
    rationale: "Validated multimodal fusion output.",
    limitations: "Single microphone clip.",
    hasPhotoPayload: false,
    hasAudioPayload: true,
    validationResult: "PASSED_STAGE4_FUSION_GATE",
    dataOrigin: "LIVE_GEMINI",
    ...overrides
  };
}

test("Stage 7: Verified Real Gemini badge only triggers for validated SUCCESS live calls", () => {
  const realSuccess = makeEvidenceLog();
  const realIncomplete = makeEvidenceLog({
    reportId: "EVD-LIVE-002",
    status: "INCOMPLETE",
    errorMessage: "WebM audio deferred for manual playback"
  });
  const realFailed = makeEvidenceLog({
    reportId: "EVD-LIVE-003",
    status: "FAILED",
    rawJsonResponse: "",
    errorMessage: "Gemini timeout"
  });
  const realBadJson = makeEvidenceLog({
    reportId: "EVD-LIVE-004",
    rawJsonResponse: "not valid json"
  });
  const sampleFixture = makeEvidenceLog({
    reportId: "EVD-SL-001",
    status: "SUCCESS",
    dataOrigin: "CONTROLLED_SAMPLE"
  });

  assert.equal(mod.isVerifiedRealGeminiLog(realSuccess), true);
  assert.equal(mod.isVerifiedRealGeminiLog(realIncomplete), false);
  assert.equal(mod.isVerifiedRealGeminiLog(realFailed), false);
  assert.equal(mod.isVerifiedRealGeminiLog(realBadJson), false);
  assert.equal(mod.isVerifiedRealGeminiLog(sampleFixture), false);
});

test("Stage 7: Secret redaction strips API keys and splits real vs sample logs cleanly", () => {
  const dirty = "Request failed with AIzaSySecretExample9876543210XYZ and api_key=supersecret123";
  const cleaned = mod.sanitizeTelemetryText(dirty);
  assert.equal(mod.containsSensitiveKey(cleaned), false);
  assert.match(cleaned, /\[REDACTED_KEY\]/);
  assert.match(cleaned, /api_key=\[REDACTED\]/);

  const leakyLog = makeEvidenceLog({
    rawJsonResponse: "{\"error\":\"AIzaSySecretExample9876543210XYZ\"}"
  });
  assert.equal(mod.isVerifiedRealGeminiLog(leakyLog), false);

  const logs = [
    makeEvidenceLog({ reportId: "EVD-LIVE-1", dataOrigin: "LIVE_GEMINI", status: "SUCCESS" }),
    makeEvidenceLog({ reportId: "EVD-LIVE-2", dataOrigin: "LIVE_GEMINI", status: "FAILED" }),
    makeEvidenceLog({ reportId: "EVD-SL-1", dataOrigin: "CONTROLLED_SAMPLE", status: "CONTROLLED_BASELINE" })
  ];
  const split = mod.splitRealAndSampleLogs(logs);
  assert.equal(split.realLogs.length, 2);
  assert.equal(split.sampleLogs.length, 1);

  const onlyFailedReal = mod.filterEvidenceLogs(logs, {
    originTab: "REAL",
    statusFilter: "FAILED"
  });
  assert.equal(onlyFailedReal.length, 1);
  assert.equal(onlyFailedReal[0].reportId, "EVD-LIVE-2");
});

test("Stage 8: Review Queue tabs, category/origin filtering, and counts stay accurate", () => {
  const rows = [
    makeObs({ id: "OBS-P1", reviewStatus: "PENDING_HUMAN_REVIEW", dataOrigin: "LIVE_GEMINI" }),
    makeObs({ id: "OBS-P2", reviewStatus: "NEEDS_MORE_EVIDENCE", dataOrigin: "LIVE_GEMINI" }),
    makeObs({ id: "OBS-V1", reviewStatus: "HUMAN_VERIFIED", dataOrigin: "LIVE_GEMINI" }),
    makeObs({ id: "OBS-R1", reviewStatus: "DISMISSED", dataOrigin: "CONTROLLED_SAMPLE" })
  ];

  const counts = mod.computeReviewQueueCounts(rows);
  assert.equal(counts.all, 4);
  assert.equal(counts.pending, 2);
  assert.equal(counts.needsMoreEvidence, 1);
  assert.equal(counts.verified, 1);
  assert.equal(counts.rejected, 1);

  assert.equal(mod.filterReviewObservations(rows, { tab: "PENDING" }).length, 2);
  assert.equal(mod.filterReviewObservations(rows, { tab: "VERIFIED" }).length, 1);
  assert.equal(mod.filterReviewObservations(rows, { tab: "REJECTED" }).length, 1);
  assert.equal(
    mod.filterReviewObservations(rows, { tab: "ALL", origin: "REAL" }).length,
    3
  );
  assert.equal(
    mod.filterReviewObservations(rows, { tab: "ALL", origin: "SAMPLE" }).length,
    1
  );
});

test("Stage 8: Reviewer access control blocks unauthorized users and validates decisions", () => {
  const obs = makeObs({ reviewStatus: "PENDING_HUMAN_REVIEW" });

  // Unauthenticated when Firebase is configured
  const unauthFirebase = mod.resolveReviewerIdentity({
    firebaseConfigured: true,
    firebaseUser: null,
    localReviewerAuthorized: true,
    localReviewerName: "Local Tester"
  });
  assert.equal(unauthFirebase.authorized, false);
  const blocked = mod.validateReviewAction({
    observation: obs,
    newStatus: "HUMAN_VERIFIED",
    note: "Verified on site",
    reviewer: unauthFirebase
  });
  assert.equal(blocked.ok, false);

  // Authorized Google Sign-In reviewer
  const googleReviewer = mod.resolveReviewerIdentity({
    firebaseConfigured: true,
    firebaseUser: { uid: "uid-ranger-1", displayName: "Ranger Silva", email: "silva@lk.org" },
    localReviewerAuthorized: false,
    localReviewerName: ""
  });
  assert.equal(googleReviewer.authorized, true);
  assert.equal(googleReviewer.authMode, "FIREBASE_GOOGLE");

  // Rejecting requires reason >= 4 chars
  const rejectNoReason = mod.validateReviewAction({
    observation: obs,
    newStatus: "DISMISSED",
    note: "",
    dismissReason: "",
    reviewer: googleReviewer
  });
  assert.equal(rejectNoReason.ok, false);

  // Requesting additional info requires a specific comment
  const infoNoNote = mod.validateReviewAction({
    observation: obs,
    newStatus: "NEEDS_MORE_EVIDENCE",
    note: "",
    reviewer: googleReviewer
  });
  assert.equal(infoNoNote.ok, false);

  const infoValid = mod.validateReviewAction({
    observation: obs,
    newStatus: "NEEDS_MORE_EVIDENCE",
    note: "Please upload daylight photo of culvert boundary.",
    reviewer: googleReviewer
  });
  assert.equal(infoValid.ok, true);

  // Terminal HUMAN_VERIFIED lock prevents further changes
  const lockedObs = makeObs({ reviewStatus: "HUMAN_VERIFIED" });
  const lockedCheck = mod.validateReviewAction({
    observation: lockedObs,
    newStatus: "DISMISSED",
    note: "",
    dismissReason: "Attempt override",
    reviewer: googleReviewer
  });
  assert.equal(lockedCheck.ok, false);
});
