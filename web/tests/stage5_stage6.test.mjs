import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const tmpBundlePath = "/tmp/echoearth_stage5_6_test_bundle.mjs";
let mod;

before(async () => {
  await build({
    stdin: {
      contents: `
        export * from "./web/src/data/mapFilter.ts";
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

function makeRealObs(overrides = {}) {
  return {
    id: "OBS-REAL-1001",
    title: "Real Field Report: Diesel generator near Kudawa",
    description: "Saw earthmoving equipment and heard diesel generator near Kudawa perimeter.",
    languageCode: "EN",
    category: "possible_construction_machinery",
    confidencePercent: 81,
    evidenceSummary: "Acoustic mechanical harmonics and disturbed roadside soil.",
    potentialConcern: "Possible unpermitted equipment near buffer zone.",
    limitations: "Requires on-site ranger verification.",
    suggestedNextStep: "Inspect perimeter access track.",
    latitude: 6.4055,
    longitude: 80.419,
    siteName: "Sinharaja Kudawa Trail",
    district: "Ratnapura",
    observedAtLabel: "Just now",
    createdEpochMs: Date.now() - 3_600_000,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI",
    hasPhoto: true,
    hasAudio: true,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 84,
      evidenceQualityRating: "HIGH",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["Disturbed roadside soil"],
      audioFindings: ["Diesel engine harmonics"],
      textFindings: ["Kudawa buffer"],
      acousticEnergyBars: [20, 45, 70],
      hotspotRiskLevel: "ELEVATED",
      nearestReserveName: "Sinharaja Forest Reserve",
      nearestReserveDistanceKm: 0.3,
      pipelineStagesExecuted: ["Stage 1", "Stage 2", "Stage 4"]
    },
    ...overrides
  };
}

test("Stage 5: filterMapObservations distinguishes Real vs Sample, searches by Report ID/location, and filters by date & status", () => {
  const now = Date.now();
  const real1 = makeRealObs({
    id: "OBS-REAL-A1",
    createdEpochMs: now - 2 * 86_400_000,
    reviewStatus: "HUMAN_VERIFIED",
    siteName: "Muthurajawela North"
  });
  const real2 = makeRealObs({
    id: "OBS-REAL-B2",
    createdEpochMs: now - 20 * 86_400_000,
    reviewStatus: "DISMISSED",
    category: "other_environmental_observation"
  });

  const combined = [real1, real2, ...mod.CONTROLLED_SAMPLE_OBSERVATIONS];

  // Real only vs Sample only
  const realOnly = mod.filterMapObservations(combined, {
    query: "",
    category: "ALL",
    reviewStatus: "ALL",
    origin: "REAL_ONLY",
    dateWindowDays: "ALL",
    nowMs: now
  });
  assert.equal(realOnly.length, 2);
  assert.ok(realOnly.every((o) => !mod.isSampleRecord(o)));

  const sampleOnly = mod.filterMapObservations(combined, {
    query: "",
    category: "ALL",
    reviewStatus: "ALL",
    origin: "SAMPLE_ONLY",
    dateWindowDays: "ALL",
    nowMs: now
  });
  assert.equal(sampleOnly.length, mod.CONTROLLED_SAMPLE_OBSERVATIONS.length);
  assert.ok(sampleOnly.every((o) => mod.isSampleRecord(o)));

  // Search by exact Report ID
  const byId = mod.filterMapObservations(combined, {
    query: "OBS-REAL-A1",
    category: "ALL",
    reviewStatus: "ALL",
    origin: "ALL",
    dateWindowDays: "ALL",
    nowMs: now
  });
  assert.equal(byId.length, 1);
  assert.equal(byId[0].id, "OBS-REAL-A1");

  // Date window + DISMISSED status
  const recent7d = mod.filterMapObservations(combined, {
    query: "",
    category: "ALL",
    reviewStatus: "ALL",
    origin: "REAL_ONLY",
    dateWindowDays: 7,
    nowMs: now
  });
  assert.equal(recent7d.length, 1);
  assert.equal(recent7d[0].id, "OBS-REAL-A1");

  const dismissed = mod.filterMapObservations(combined, {
    query: "",
    category: "ALL",
    reviewStatus: "DISMISSED",
    origin: "ALL",
    dateWindowDays: "ALL",
    nowMs: now
  });
  assert.equal(dismissed.length, 1);
  assert.equal(dismissed[0].id, "OBS-REAL-B2");
});

test("Stage 5: clusterMapObservations separates zoom levels and tracks realCount vs sampleCount", () => {
  const realClose = makeRealObs({ id: "OBS-REAL-Z1", latitude: 6.4054, longitude: 80.4191 });
  const pool = [realClose, ...mod.CONTROLLED_SAMPLE_OBSERVATIONS];

  const zoomedOut = mod.clusterMapObservations(pool, true, 8);
  const kudawaCluster = zoomedOut.find((g) => g.type === "cluster" && g.observations.some((o) => o.id === "OBS-REAL-Z1"));
  assert.ok(kudawaCluster, "Expected Kudawa cluster at zoom 8");
  assert.equal(kudawaCluster.realCount, 1);
  assert.ok(kudawaCluster.sampleCount >= 1);

  const zoomedIn = mod.clusterMapObservations(pool, true, 14);
  assert.equal(zoomedIn.length, pool.length);
  assert.ok(zoomedIn.every((g) => g.type === "single"));
});

test("Stage 6: buildEnvironmentalMemoryClusters dynamically clusters real submissions, controlled samples, and avoids causal claims", () => {
  const now = Date.now();
  // Controlled sample test mode
  const sampleClusters = mod.buildEnvironmentalMemoryClusters(mod.CONTROLLED_SAMPLE_OBSERVATIONS, {
    maxRadiusKm: 5.0,
    maxWindowDays: 14,
    includeControlledSamples: true
  });
  assert.ok(sampleClusters.length >= 1, "Expected controlled samples near Sinharaja Kudawa to cluster dynamically");
  assert.equal(sampleClusters[0].dataOrigin, "CONTROLLED_SAMPLE");
  assert.ok(sampleClusters[0].timeline.length >= 2);
  assert.ok(sampleClusters[0].pairwiseLinks.length >= 1);
  assert.ok(sampleClusters[0].associationReasons.length >= 3);

  // Real saved reports only (two nearby reports + one distant unrelated report)
  const r1 = makeRealObs({
    id: "OBS-REAL-K1",
    title: "Mangrove canal turbid water runoff",
    latitude: 7.0684,
    longitude: 79.8542,
    siteName: "Muthurajawela Canal",
    district: "Gampaha",
    category: "other_environmental_observation",
    description: "Turbid murky runoff observed along western mangrove drainage canal.",
    evidenceSummary: "Discolored water and foam near mangrove drainage sluice.",
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 80,
      evidenceQualityRating: "HIGH",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["Discolored canal surface"],
      audioFindings: [],
      textFindings: ["Mangrove drainage"],
      acousticEnergyBars: [],
      hotspotRiskLevel: "BASELINE",
      nearestReserveName: "Muthurajawela Wetland Sanctuary",
      nearestReserveDistanceKm: 0.4,
      pipelineStagesExecuted: ["Stage 1", "Stage 2"]
    },
    createdEpochMs: now - 3 * 86_400_000
  });
  const r2 = makeRealObs({
    id: "OBS-REAL-K2",
    title: "Mangrove drainage outlet discoloration",
    latitude: 7.0715,
    longitude: 79.8569,
    siteName: "Muthurajawela Marsh Edge",
    district: "Gampaha",
    category: "other_environmental_observation",
    description: "Second observation of turbid runoff near mangrove drainage outlet.",
    evidenceSummary: "Persistent water discoloration near drainage culvert.",
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 76,
      evidenceQualityRating: "MODERATE",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["Turbid runoff plume"],
      audioFindings: [],
      textFindings: ["Drainage culvert"],
      acousticEnergyBars: [],
      hotspotRiskLevel: "BASELINE",
      nearestReserveName: "Muthurajawela Wetland Sanctuary",
      nearestReserveDistanceKm: 0.6,
      pipelineStagesExecuted: ["Stage 1", "Stage 2"]
    },
    createdEpochMs: now - 1 * 86_400_000
  });
  const r3Far = makeRealObs({
    id: "OBS-REAL-FAR",
    latitude: 8.3114,
    longitude: 80.4037,
    siteName: "Anuradhapura Tank",
    district: "Anuradhapura",
    category: "wildlife_bird_observation",
    description: "Flock of openbill storks resting on wetland trees.",
    evidenceSummary: "Avian foraging congregation.",
    createdEpochMs: now - 2 * 86_400_000
  });

  const realClusters = mod.buildEnvironmentalMemoryClusters(
    [r1, r2, r3Far, ...mod.CONTROLLED_SAMPLE_OBSERVATIONS],
    {
      maxRadiusKm: 5.0,
      maxWindowDays: 14,
      includeControlledSamples: false
    }
  );

  assert.equal(realClusters.length, 1);
  assert.deepEqual(realClusters[0].supportingObservationIds, ["OBS-REAL-K1", "OBS-REAL-K2"]);
  assert.equal(realClusters[0].dataOrigin, "LIVE_GEMINI");
  assert.ok(realClusters[0].sharedKeywords.includes("mangrove") || realClusters[0].sharedKeywords.includes("drainage"));

  // Ethics guardrail check: never assert single shared cause or confirm pollution
  const summaryLower = realClusters[0].summary.toLowerCase();
  assert.ok(summaryLower.includes("does not confirm a single shared cause"));
  assert.ok(!summaryLower.includes("area is polluted"));
  assert.ok(!summaryLower.includes("confirmed dangerous"));
});
