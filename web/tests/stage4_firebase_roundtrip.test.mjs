import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const { initializeTestEnvironment, assertSucceeds } = require("@firebase/rules-unit-testing");

const tmpBundlePath = new URL("./.tmp_stage4_bundle.mjs", import.meta.url).pathname;
const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

let firebaseMod;
let testEnv;

before(async () => {
  await build({
    entryPoints: ["./web/src/services/firebase.ts"],
    bundle: true,
    packages: "external",
    format: "esm",
    platform: "node",
    define: {
      "import.meta.env": JSON.stringify({
        VITE_FIREBASE_API_KEY: "demo-test-key",
        VITE_FIREBASE_AUTH_DOMAIN: "demo-no-project.firebaseapp.com",
        VITE_FIREBASE_PROJECT_ID: "demo-no-project",
        VITE_FIREBASE_STORAGE_BUCKET: "demo-no-project.firebasestorage.app",
        VITE_FIREBASE_MESSAGING_SENDER_ID: "123456",
        VITE_FIREBASE_APP_ID: "1:123456:web:test",
        VITE_FIREBASE_FIRESTORE_DATABASE_ID: "(default)",
        VITE_FIREBASE_EMULATOR_HOST: `${emulatorHost}:${emulatorPort}`
      })
    },
    outfile: tmpBundlePath
  });

  firebaseMod = await import(`${pathToFileURL(tmpBundlePath).href}?t=${Date.now()}`);
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: "demo-no-project",
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort
    }
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
  if (fs.existsSync(tmpBundlePath)) fs.unlinkSync(tmpBundlePath);
});

test("Stage 4 Web Payload Roundtrip: buildFirestoreObservationPayload creates, reads (refresh query), and updates against firestore.rules", async () => {
  await testEnv.clearFirestore();
  const uid = "ranger_kudawa_01";
  const db = testEnv.authenticatedContext(uid).firestore();

  const sampleWebRecord = {
    id: "OBS-WEB-LIVE01",
    title: "Machinery acoustics near Kudawa southern boundary",
    description: "Recorded 12s audio and photo of cleared undergrowth.",
    languageCode: "EN",
    category: "possible_construction_machinery",
    confidencePercent: 83,
    evidenceSummary: "Low-frequency diesel harmonics detected with exposed trail soil.",
    potentialConcern: "Possible machinery operation near forest edge.",
    limitations: "Permitted municipal road maintenance cannot be ruled out remotely.",
    suggestedNextStep: "Dispatch forest guard to verify permit status.",
    latitude: 6.4058,
    longitude: 80.4193,
    siteName: "Sinharaja Kudawa Trail",
    district: "Ratnapura",
    observedAtLabel: "Dec 5, 10:15 AM (Firestore)",
    createdEpochMs: Date.now() - 5000,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "LIVE_GEMINI",
    hasPhoto: true,
    hasAudio: true,
    audioDurationSec: 12,
    photoStorageUrl: "https://firebasestorage.googleapis.com/v0/b/demo/o/obs_photo.jpg",
    photoStoragePath: `users/${uid}/observations/OBS-WEB-LIVE01/photo_1.jpg`,
    audioStorageUrl: "https://firebasestorage.googleapis.com/v0/b/demo/o/obs_audio.wav",
    audioStoragePath: `users/${uid}/observations/OBS-WEB-LIVE01/audio_1.wav`,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 86,
      evidenceQualityRating: "HIGH",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["Exposed trail soil"],
      audioFindings: ["Diesel mechanical harmonics"],
      textFindings: ["Southern boundary"],
      acousticEnergyBars: [25, 62, 80, 54],
      hotspotRiskLevel: "ELEVATED",
      nearestReserveName: "Sinharaja Forest Reserve",
      nearestReserveDistanceKm: 0.3,
      pipelineStagesExecuted: ["Stage 1", "Stage 2 Gemini", "Stage 4 Firestore"]
    }
  };

  const nowDate = new Date(Date.now() - 2000);
  const payload = firebaseMod.buildFirestoreObservationPayload(uid, sampleWebRecord, nowDate, nowDate);
  const obsCol = db.collection("users").doc(uid).collection("observations");

  // 1. Create observation
  await assertSucceeds(obsCol.doc(sampleWebRecord.id).set(payload));

  // 2. Simulate app refresh retrieval ordered by createdAt desc
  const retrievedSnap = await assertSucceeds(obsCol.orderBy("createdAt", "desc").get());
  assert.equal(retrievedSnap.docs.length, 1);
  const restored = retrievedSnap.docs[0].data();
  assert.equal(retrievedSnap.docs[0].id, "OBS-WEB-LIVE01");
  assert.equal(restored.photoStorageUrl, sampleWebRecord.photoStorageUrl);
  assert.equal(restored.audioStorageUrl, sampleWebRecord.audioStorageUrl);
  assert.equal(restored.reviewStatus, "PENDING_HUMAN_REVIEW");

  // 3. Human verification update
  await assertSucceeds(
    obsCol.doc("OBS-WEB-LIVE01").update({
      reviewStatus: "HUMAN_VERIFIED",
      reviewerNote: "Confirmed unpermitted earthworks with district office",
      updatedAt: new Date(Date.now() - 500)
    })
  );

  const afterReviewSnap = await assertSucceeds(obsCol.doc("OBS-WEB-LIVE01").get());
  assert.equal(afterReviewSnap.data().reviewStatus, "HUMAN_VERIFIED");
});
