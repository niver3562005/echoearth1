const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_observer_01";
const BOB_UID = "bob_observer_02";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validObservationPayload(uid, overrides = {}) {
  const now = new Date(Date.now() - 2000);
  return {
    userId: uid,
    title: "Possible machinery sound near Kudawa edge",
    description: "Short 15s audio clip and photo near forest buffer trail.",
    languageCode: "EN",
    category: "possible_construction_machinery",
    confidencePercent: 78,
    evidenceModalities: ["PHOTO", "AUDIO", "GPS"],
    evidenceSummary: "Low-frequency diesel engine harmonics observed.",
    potentialConcern: "Possible motorized equipment near forest buffer.",
    limitations: "Permitted road maintenance cannot be ruled out without ranger review.",
    suggestedNextStep: "Assign field volunteer to verify access road permits.",
    latitude: 6.4052,
    longitude: 80.4188,
    siteName: "Sinharaja Kudawa Buffer",
    district: "Ratnapura",
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI",
    requiresHumanReview: true,
    hasPhoto: true,
    hasAudio: true,
    audioDurationSec: 15,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function validEvidencePayload(uid, obsId, overrides = {}) {
  const now = new Date(Date.now() - 1000);
  return {
    userId: uid,
    observationId: obsId,
    modelIdentifier: "gemini-2.5-flash",
    requestTimestampIso: "2026-12-02T12:00:00Z",
    responseTimestampIso: "2026-12-02T12:00:02Z",
    latencyMs: 2140,
    processingStatus: "SUCCESS",
    structuredCategory: "possible_construction_machinery",
    confidencePercent: 78,
    rawJsonResponse: "{\"category\":\"possible_construction_machinery\"}",
    rationale: "Visual soil disturbance and engine signature.",
    limitations: "Distance estimated from single microphone.",
    hasPhotoPayload: true,
    hasAudioPayload: true,
    dataOrigin: "LIVE_GEMINI",
    createdAt: now,
    ...overrides,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

test("Unauthenticated user cannot read or write observations or evidenceLogs", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("observations").get());
  await assertFails(
    unauthDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_1").set(
      validObservationPayload(ALICE_UID)
    )
  );
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).collection("evidenceLogs").get());
});

test("Owner can create observation, update reviewStatus until HUMAN_VERIFIED, then terminal lock blocks further edits", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const obsRef = aliceDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_sl_1");

  await assertSucceeds(obsRef.set(validObservationPayload(ALICE_UID)));

  // Query list aligned with Kotlin repository
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("observations").get()
  );

  // Move to IN_REVIEW
  await assertSucceeds(
    obsRef.update({
      reviewStatus: "IN_REVIEW",
      reviewerNote: "Assigned to Ratnapura volunteer",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Move to HUMAN_VERIFIED (terminal state)
  await assertSucceeds(
    obsRef.update({
      reviewStatus: "HUMAN_VERIFIED",
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Further update after HUMAN_VERIFIED must fail
  await assertFails(
    obsRef.update({
      reviewStatus: "PENDING_HUMAN_REVIEW",
      updatedAt: new Date(Date.now() - 100),
    })
  );
});

test("Rejects @DocumentId id field, invalid category, future timestamp, and cross-user access", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();

  // Reject extra 'id' field
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_bad_id").set(
      validObservationPayload(ALICE_UID, { id: "obs_bad_id" })
    )
  );

  // Reject invalid category
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_bad_cat").set(
      validObservationPayload(ALICE_UID, { category: "illegal_logging_confirmed" })
    )
  );

  // Reject future timestamp
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_future").set(
      validObservationPayload(ALICE_UID, { createdAt: new Date(Date.now() + 60000) })
    )
  );

  // Create valid doc as Alice, ensure Bob cannot read or write it
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_alice").set(
      validObservationPayload(ALICE_UID)
    )
  );
  await assertFails(bobDb.collection("users").doc(ALICE_UID).collection("observations").get());
  await assertFails(
    bobDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_alice").update({
      reviewStatus: "HUMAN_VERIFIED",
      updatedAt: new Date(Date.now() - 100),
    })
  );
});

test("EvidenceLogs are immutable after creation and MemoryPatterns allow valid cluster updates", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const logRef = aliceDb.collection("users").doc(ALICE_UID).collection("evidenceLogs").doc("evd_1");
  await assertSucceeds(logRef.set(validEvidencePayload(ALICE_UID, "obs_alice")));
  await assertFails(logRef.update({ processingStatus: "FAILED" }));
  await assertFails(logRef.delete());

  const patRef = aliceDb.collection("users").doc(ALICE_UID).collection("memoryPatterns").doc("pat_1");
  const now = new Date(Date.now() - 2000);
  await assertSucceeds(
    patRef.set({
      userId: ALICE_UID,
      title: "Kudawa Corridor Cluster",
      category: "possible_construction_machinery",
      region: "Ratnapura",
      radiusKm: 1.5,
      dateWindow: "Last 7 days",
      patternConfidenceLabel: "AI-suggested spatial match (requires human verification)",
      summary: "Two nearby observations share machinery category within 1.5 km.",
      supportingObservationIds: ["obs_1", "obs_2"],
      dataOrigin: "LIVE_GEMINI",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    patRef.update({
      supportingObservationIds: ["obs_1", "obs_2", "obs_3"],
      updatedAt: new Date(Date.now() - 500),
    })
  );
});

test("Supports echoearth-v2.0 Intelligence fields and enforces Active Learning gate on immutable reviewCorrections", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const obsRef = aliceDb.collection("users").doc(ALICE_UID).collection("observations").doc("obs_v2_1");

  await assertSucceeds(
    obsRef.set(
      validObservationPayload(ALICE_UID, {
        schemaVersion: "echoearth-v2.0",
        evidenceQualityScore: 84,
        evidenceQualityRating: "HIGH",
        multimodalConsistencyStatus: "SUPPORTED",
        multimodalConflicts: [],
        imageFindings: ["Exposed soil along western perimeter"],
        audioFindings: ["Low-frequency mechanical hum"],
        textFindings: ["Observed near buffer trail"],
        hotspotRiskLevel: "ELEVATED",
      })
    )
  );

  const corrCol = aliceDb.collection("users").doc(ALICE_UID).collection("reviewCorrections");
  const now = new Date(Date.now() - 1000);

  // Reject Active Learning flag on unverified report
  await assertFails(
    corrCol.doc("corr_unverified_al").set({
      userId: ALICE_UID,
      observationId: "obs_v2_1",
      originalCategory: "possible_construction_machinery",
      correctedCategory: "possible_vegetation_disturbance",
      reviewStatus: "PENDING_HUMAN_REVIEW",
      reviewerNote: "Needs ground check",
      evidenceQualityScore: 84,
      eligibleForActiveLearning: true,
      modelIdentifier: "gemini-2.5-flash",
      schemaVersion: "echoearth-v2.0",
      createdAt: now,
    })
  );

  // Accept valid HUMAN_VERIFIED correction and verify immutability
  const verifiedCorrRef = corrCol.doc("corr_verified_1");
  await assertSucceeds(
    verifiedCorrRef.set({
      userId: ALICE_UID,
      observationId: "obs_v2_1",
      originalCategory: "possible_construction_machinery",
      correctedCategory: "possible_vegetation_disturbance",
      reviewStatus: "HUMAN_VERIFIED",
      reviewerNote: "Verified by local ranger",
      evidenceQualityScore: 84,
      eligibleForActiveLearning: true,
      modelIdentifier: "gemini-2.5-flash",
      schemaVersion: "echoearth-v2.0",
      createdAt: now,
    })
  );
  await assertFails(verifiedCorrRef.update({ eligibleForActiveLearning: false }));
  await assertFails(verifiedCorrRef.delete());
});

test("Stage 4 Web & Storage persistence: saves Storage URLs, DISMISSED updates, ordered retrieval, and immutable auditHistory", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const obsCol = aliceDb.collection("users").doc(ALICE_UID).collection("observations");
  const now = new Date(Date.now() - 1500);

  await assertSucceeds(
    obsCol.doc("OBS-API-WEB01").set(
      validObservationPayload(ALICE_UID, {
        photoStorageUrl: "https://firebasestorage.googleapis.com/v0/b/demo/o/photo.jpg",
        photoStoragePath: `users/${ALICE_UID}/observations/OBS-API-WEB01/photo_sample.jpg`,
        audioStorageUrl: "https://firebasestorage.googleapis.com/v0/b/demo/o/audio.wav",
        audioStoragePath: `users/${ALICE_UID}/observations/OBS-API-WEB01/audio_sample.wav`,
        observedAtLabel: "Saved in Firestore & Storage",
        createdEpochMs: Date.now() - 1500,
        nearestReserveName: "Sinharaja Forest Reserve",
        nearestReserveDistanceKm: 0.4,
        acousticEnergyBars: [22, 48, 70, 52, 31],
        pipelineStagesExecuted: ["Stage 1", "Stage 2 Gemini", "Stage 3A", "Stage 4"],
      })
    )
  );

  // Ordered retrieval by createdAt descending
  const listSnap = await assertSucceeds(obsCol.orderBy("createdAt", "desc").get());
  if (listSnap.docs.length !== 1 || listSnap.docs[0].id !== "OBS-API-WEB01") {
    throw new Error("Expected saved observation to be retrieved in descending createdAt query");
  }

  // Dismiss observation with reason and corrected category
  await assertSucceeds(
    obsCol.doc("OBS-API-WEB01").update({
      reviewStatus: "DISMISSED",
      category: "other_environmental_observation",
      dismissReason: "Verified as authorized culvert grading",
      updatedAt: new Date(Date.now() - 300),
    })
  );

  // Immutable auditHistory entry
  const audRef = aliceDb.collection("users").doc(ALICE_UID).collection("auditHistory").doc("AUD-001");
  await assertSucceeds(
    audRef.set({
      userId: ALICE_UID,
      observationId: "OBS-API-WEB01",
      action: "DISMISSED",
      fromStatus: "PENDING_HUMAN_REVIEW",
      toStatus: "DISMISSED",
      note: "Verified as authorized culvert grading",
      timestampIso: "2026-12-05T10:00:00Z",
      createdAt: now,
    })
  );
  await assertFails(audRef.update({ action: "HUMAN_VERIFIED" }));
  await assertFails(audRef.delete());
});


