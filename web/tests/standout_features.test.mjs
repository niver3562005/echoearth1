import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const tmpBundlePath = "/tmp/echoearth_standout_features_bundle.mjs";
let mod;

before(async () => {
  await build({
    stdin: {
      contents: `
        export * from "./web/src/data/hotspotAndTimeline.ts";
        export * from "./web/src/data/memoryEngine.ts";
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
    id: "OBS-REAL-100",
    title: "Kandy watershed turbidity spike",
    description: "Muddy silt runoff observed along roadside canal culvert.",
    languageCode: "EN",
    category: "other_environmental_observation",
    confidencePercent: 74,
    evidenceSummary: "Turbid water observed along drainage culvert.",
    potentialConcern: "Localized sediment inflow.",
    limitations: "Single daytime inspection.",
    suggestedNextStep: "Inspect upstream storm drain.",
    latitude: 7.2906,
    longitude: 80.6337,
    siteName: "Kandy Lake Catchment",
    district: "Kandy",
    observedAtLabel: "Just now",
    createdEpochMs: Date.UTC(2026, 11, 5, 8, 0, 0),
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
      imageFindings: ["Muddy water discoloration"],
      audioFindings: [],
      textFindings: ["Muddy silt runoff observed"],
      acousticEnergyBars: [],
      hotspotRiskLevel: "BASELINE",
      nearestReserveName: "Knuckles Conservation Forest",
      nearestReserveDistanceKm: 18.4,
      pipelineStagesExecuted: ["Stage 1", "Stage 2 Gemini", "Stage 4"]
    },
    ...overrides
  };
}

test("Standout 1: Dynamic Hotspot Intelligence detects frequent geographic areas anywhere in Sri Lanka without claiming confirmed damage", () => {
  const nowMs = Date.UTC(2026, 11, 6, 12, 0, 0);
  // Outside the 8 fixed reserve centroids (Kandy ~18km from Knuckles)
  const kandy1 = makeObs({
    id: "OBS-REAL-K1",
    latitude: 7.2906,
    longitude: 80.6337,
    createdEpochMs: nowMs - 5 * 86_400_000,
    dataOrigin: "LIVE_GEMINI"
  });
  const kandy2 = makeObs({
    id: "OBS-REAL-K2",
    latitude: 7.295,
    longitude: 80.638,
    createdEpochMs: nowMs - 1 * 86_400_000,
    dataOrigin: "LIVE_GEMINI"
  });
  const sampleSingle = makeObs({
    id: "OBS-SL-001",
    latitude: 6.4052,
    longitude: 80.4188,
    siteName: "Sinharaja Kudawa Trail",
    district: "Ratnapura",
    createdEpochMs: nowMs - 2 * 86_400_000,
    dataOrigin: "CONTROLLED_SAMPLE"
  });

  const spots = mod.detectEnvironmentalHotspots([kandy1, kandy2, sampleSingle], {
    radiusKm: 5,
    windowDays: 30,
    minCount: 2,
    includeControlledSamples: false,
    nowMs
  });

  assert.equal(spots.length, 1);
  assert.equal(spots[0].district, "Kandy");
  assert.equal(spots[0].observationCount, 2);
  assert.equal(spots[0].realCount, 2);
  assert.equal(spots[0].sampleCount, 0);
  assert.ok(spots[0].timePeriodLabel.includes("to"));
  assert.match(spots[0].advisoryNote.toLowerCase(), /does not confirm environmental damage/);
});

test("Standout 2: Environmental Timeline aggregates observations across weeks and months per area", () => {
  const octObs = makeObs({
    id: "OBS-T1",
    district: "Ratnapura",
    createdEpochMs: Date.UTC(2026, 9, 12, 9, 0, 0),
    category: "possible_construction_machinery",
    reviewStatus: "HUMAN_VERIFIED",
    dataOrigin: "LIVE_GEMINI"
  });
  const novObs1 = makeObs({
    id: "OBS-T2",
    district: "Ratnapura",
    createdEpochMs: Date.UTC(2026, 10, 4, 9, 0, 0),
    category: "possible_vegetation_disturbance",
    dataOrigin: "LIVE_GEMINI"
  });
  const novObs2 = makeObs({
    id: "OBS-T3",
    district: "Ratnapura",
    createdEpochMs: Date.UTC(2026, 10, 18, 9, 0, 0),
    category: "possible_vegetation_disturbance",
    dataOrigin: "CONTROLLED_SAMPLE"
  });
  const otherDistrict = makeObs({
    id: "OBS-T4",
    district: "Gampaha",
    createdEpochMs: Date.UTC(2026, 10, 18, 9, 0, 0),
    dataOrigin: "LIVE_GEMINI"
  });

  const monthlyRatnapura = mod.buildEnvironmentalTimeline({
    observations: [octObs, novObs1, novObs2, otherDistrict],
    areaFilter: "Ratnapura",
    granularity: "monthly",
    includeControlledSamples: true
  });

  assert.equal(monthlyRatnapura.length, 2);
  assert.equal(monthlyRatnapura[0].periodKey, "2026-10");
  assert.equal(monthlyRatnapura[0].totalCount, 1);
  assert.equal(monthlyRatnapura[0].verifiedCount, 1);
  assert.equal(monthlyRatnapura[1].periodKey, "2026-11");
  assert.equal(monthlyRatnapura[1].totalCount, 2);
  assert.equal(monthlyRatnapura[1].realCount, 1);
  assert.equal(monthlyRatnapura[1].sampleCount, 1);
  assert.equal(monthlyRatnapura[1].topCategory, "possible_vegetation_disturbance");

  const weeklyRatnapuraRealOnly = mod.buildEnvironmentalTimeline({
    observations: [octObs, novObs1, novObs2, otherDistrict],
    areaFilter: "Ratnapura",
    granularity: "weekly",
    includeControlledSamples: false
  });
  assert.equal(weeklyRatnapuraRealOnly.length, 2);
  assert.ok(weeklyRatnapuraRealOnly.every((b) => b.sampleCount === 0));
});

test("Standout 3: Multilingual Unicode keyword extraction links Sinhala and Tamil observations", () => {
  const si1 = makeObs({
    id: "OBS-SI-1",
    languageCode: "SI",
    title: "සිංහල වන මායිම නිරීක්ෂණය",
    description: "වන මායිමේ අලුතින් කපන ලද ගස් කඳන් කිහිපයක් දක්නට ලැබුණි",
    evidenceSummary: "වන මායිමේ ගස් කඳන් පිළිබඳ වාර්තාව.",
    latitude: 7.4621,
    longitude: 80.785,
    createdEpochMs: Date.UTC(2026, 11, 4, 9, 0, 0),
    intelligence: {
      ...makeObs().intelligence,
      imageFindings: [],
      textFindings: ["අලුතින් කපන ලද ගස් කඳන්"]
    }
  });
  const si2 = makeObs({
    id: "OBS-SI-2",
    languageCode: "SI",
    title: "නකල්ස් මායිම් වාර්තාව",
    description: "මායිමේ ගස් කඳන් ඉවත් කිරීමක් වාර්තා විය",
    evidenceSummary: "ගස් කඳන් ඉවත් කිරීම.",
    latitude: 7.465,
    longitude: 80.788,
    createdEpochMs: Date.UTC(2026, 11, 5, 9, 0, 0),
    intelligence: {
      ...makeObs().intelligence,
      imageFindings: [],
      textFindings: ["ගස් කඳන් ඉවත් කිරීමක්"]
    }
  });
  const ta1 = makeObs({
    id: "OBS-TA-1",
    languageCode: "TA",
    title: "கால்வாய் நீர் நிலைமை",
    description: "வடிகால் கால்வாயில் கலங்கிய நீர் தேங்கியுள்ளது",
    evidenceSummary: "கால்வாயில் கலங்கிய நீர்.",
    latitude: 6.9271,
    longitude: 79.8612,
    createdEpochMs: Date.UTC(2026, 11, 5, 9, 0, 0),
    intelligence: {
      ...makeObs().intelligence,
      imageFindings: [],
      textFindings: ["கலங்கிய நீர் தேங்கியுள்ளது"]
    }
  });

  const siKw1 = mod.extractEvidenceKeywords(si1);
  const taKw1 = mod.extractEvidenceKeywords(ta1);
  assert.ok(siKw1.has("කඳන්"), "Expected Sinhala Unicode token extraction");
  assert.ok(taKw1.has("கால்வாயில்"), "Expected Tamil Unicode token extraction");

  const clusters = mod.buildEnvironmentalMemoryClusters([si1, si2], {
    maxRadiusKm: 5,
    maxWindowDays: 14,
    includeControlledSamples: true,
    nowMs: Date.UTC(2026, 11, 6, 9, 0, 0)
  });
  assert.equal(clusters.length, 1);
  assert.ok(clusters[0].sharedKeywords.includes("කඳන්"));
});

test("Standout 4: Evidence Comparison computes spatial distance, date delta, shared terms, and differences", () => {
  const repA = makeObs({
    id: "OBS-CMP-A",
    languageCode: "EN",
    description: "Diesel excavator machinery clearing bamboo thicket near river trail.",
    category: "possible_construction_machinery",
    district: "Ratnapura",
    siteName: "Kudawa East",
    latitude: 6.4052,
    longitude: 80.4188,
    createdEpochMs: Date.UTC(2026, 11, 1, 10, 0, 0),
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI"
  });
  const repB = makeObs({
    id: "OBS-CMP-B",
    languageCode: "EN",
    description: "Fresh excavator tracks and felled bamboo along Kudawa river access.",
    category: "possible_vegetation_disturbance",
    district: "Ratnapura",
    siteName: "Kudawa West",
    latitude: 6.412,
    longitude: 80.421,
    createdEpochMs: Date.UTC(2026, 11, 4, 10, 0, 0),
    reviewStatus: "HUMAN_VERIFIED",
    dataOrigin: "CONTROLLED_SAMPLE"
  });

  const cmp = mod.compareObservationReports(repA, repB);
  assert.equal(cmp.reportAId, "OBS-CMP-A");
  assert.equal(cmp.reportBId, "OBS-CMP-B");
  assert.ok(cmp.distanceKm > 0 && cmp.distanceKm < 2);
  assert.equal(cmp.proximityBand, "SAME_CORRIDOR_5KM");
  assert.equal(cmp.timeDeltaDays, 3);
  assert.equal(cmp.chronologicalOrder, "OBS-CMP-A preceded OBS-CMP-B");
  assert.equal(cmp.sameCategory, false);
  assert.equal(cmp.sameReviewStatus, false);
  assert.equal(cmp.includesSampleData, true);
  assert.ok(cmp.sharedDescriptionTerms.includes("excavator"));
  assert.ok(cmp.sharedDescriptionTerms.includes("bamboo"));
  assert.ok(cmp.similarities.length >= 3);
  assert.ok(cmp.differences.length >= 2);
});

test("Standout 5: Environmental Report Generator builds downloadable Markdown, JSON, and CSV with provenance gates", () => {
  const realRec = makeObs({
    id: "OBS-EXP-REAL",
    dataOrigin: "LIVE_GEMINI",
    createdEpochMs: Date.UTC(2026, 11, 3, 12, 0, 0),
    reviewStatus: "HUMAN_VERIFIED"
  });
  const sampleRec = makeObs({
    id: "OBS-SL-001",
    dataOrigin: "CONTROLLED_SAMPLE",
    createdEpochMs: Date.UTC(2026, 11, 4, 12, 0, 0),
    reviewStatus: "PENDING_HUMAN_REVIEW"
  });
  const oldRec = makeObs({
    id: "OBS-EXP-OLD",
    dataOrigin: "LIVE_GEMINI",
    createdEpochMs: Date.UTC(2026, 9, 1, 12, 0, 0)
  });

  const md = mod.generateEnvironmentalReport({
    observations: [realRec, sampleRec, oldRec],
    title: "December Corridor Audit",
    dateFromIso: "2026-12-01",
    dateToIso: "2026-12-06",
    includeControlledSamples: false,
    format: "markdown",
    generatedAtIso: "2026-12-06T12:00:00Z"
  });

  assert.equal(md.filename, "echoearth-report-2026-12-06.md");
  assert.equal(md.includedCount, 1);
  assert.match(md.content, /OBS-EXP-REAL/);
  assert.doesNotMatch(md.content, /OBS-SL-001/);
  assert.doesNotMatch(md.content, /OBS-EXP-OLD/);
  assert.match(md.content, /Responsible AI Notice/);

  const json = mod.generateEnvironmentalReport({
    observations: [realRec, sampleRec],
    includeControlledSamples: true,
    format: "json",
    generatedAtIso: "2026-12-06T12:00:00Z"
  });
  const parsed = JSON.parse(json.content);
  assert.equal(parsed.provenanceSummary.totalRecords, 2);
  assert.equal(parsed.provenanceSummary.realRecords, 1);
  assert.equal(parsed.provenanceSummary.controlledSampleRecords, 1);
  assert.equal(parsed.provenanceSummary.includesControlledSamples, true);

  const csv = mod.generateEnvironmentalReport({
    observations: [realRec, sampleRec],
    includeControlledSamples: true,
    format: "csv",
    generatedAtIso: "2026-12-06T12:00:00Z"
  });
  assert.equal(csv.includedCount, 2);
  assert.equal(csv.content.split("\n").length, 3);
});
