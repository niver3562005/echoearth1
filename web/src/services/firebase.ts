import { FirebaseApp, getApps, initializeApp } from "firebase/app";
import {
  Auth,
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut
} from "firebase/auth";
import {
  Firestore,
  Timestamp,
  collection,
  connectFirestoreEmulator,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc
} from "firebase/firestore";
import {
  FirebaseStorage,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable
} from "firebase/storage";
import {
  AuditHistoryEntry,
  DataOrigin,
  EvidenceLogRecord,
  ObservationCategory,
  ObservationRecord,
  RecurringPattern,
  ReviewCorrectionRecord,
  ReviewStatus
} from "../types";
import { retrieveConservationContext } from "../data/intelligence";

const DEFAULT_DATABASE_ID = "ai-studio-android-echoeart-060b93a5-8768-4567-b163-b52de5c2e230";

const firebaseEnvConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() || "",
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() || "",
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() || "",
  storageBucket: (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() || "",
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() || "",
  appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() || "",
  databaseId:
    (import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID as string | undefined)?.trim() ||
    DEFAULT_DATABASE_ID,
  emulatorHost: (import.meta.env.VITE_FIREBASE_EMULATOR_HOST as string | undefined)?.trim() || ""
};

export interface FirebaseRuntimeStatus {
  configured: boolean;
  projectId: string;
  databaseId: string;
  storageBucket: string;
  emulatorHost: string;
  user: {
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let cachedStorage: FirebaseStorage | null = null;
let emulatorConnected = false;

export function isFirebaseWebConfigured(): boolean {
  if (firebaseEnvConfig.emulatorHost && firebaseEnvConfig.projectId) {
    return true;
  }
  return Boolean(
    firebaseEnvConfig.apiKey &&
      firebaseEnvConfig.projectId &&
      firebaseEnvConfig.appId
  );
}

export function getFirebaseRuntimeConfigMeta() {
  return {
    configured: isFirebaseWebConfigured(),
    projectId: firebaseEnvConfig.projectId || "gen-lang-client-0917671935",
    databaseId: firebaseEnvConfig.databaseId,
    storageBucket:
      firebaseEnvConfig.storageBucket || "gen-lang-client-0917671935.firebasestorage.app",
    emulatorHost: firebaseEnvConfig.emulatorHost,
    hasApiKey: Boolean(firebaseEnvConfig.apiKey),
    hasAppId: Boolean(firebaseEnvConfig.appId)
  };
}

function ensureFirebaseServices(): {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage | null;
} | null {
  if (!isFirebaseWebConfigured()) return null;

  if (!cachedApp) {
    const existing = getApps()[0];
    cachedApp =
      existing ||
      initializeApp({
        apiKey: firebaseEnvConfig.apiKey || "demo-emulator-key",
        authDomain:
          firebaseEnvConfig.authDomain || `${firebaseEnvConfig.projectId}.firebaseapp.com`,
        projectId: firebaseEnvConfig.projectId,
        storageBucket:
          firebaseEnvConfig.storageBucket || `${firebaseEnvConfig.projectId}.firebasestorage.app`,
        messagingSenderId: firebaseEnvConfig.messagingSenderId || undefined,
        appId: firebaseEnvConfig.appId || "1:000000000000:web:echoearth"
      });
  }

  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }

  if (!cachedDb) {
    cachedDb = getFirestore(cachedApp, firebaseEnvConfig.databaseId);
    if (firebaseEnvConfig.emulatorHost && !emulatorConnected) {
      const [host, portStr] = firebaseEnvConfig.emulatorHost.split(":");
      const port = Number(portStr) || 8085;
      connectFirestoreEmulator(cachedDb, host, port);
      emulatorConnected = true;
    }
  }

  if (!cachedStorage && firebaseEnvConfig.storageBucket) {
    try {
      cachedStorage = getStorage(cachedApp);
    } catch {
      cachedStorage = null;
    }
  }

  return { app: cachedApp, auth: cachedAuth, db: cachedDb, storage: cachedStorage };
}

export function subscribeToFirebaseAuth(
  onUserChange: (user: FirebaseRuntimeStatus["user"]) => void
): () => void {
  const services = ensureFirebaseServices();
  if (!services) {
    onUserChange(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, (user: User | null) => {
    if (!user) {
      onUserChange(null);
      return;
    }
    onUserChange({
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      photoURL: user.photoURL
    });
  });
}

export async function signInWithGoogleFirebase(): Promise<FirebaseRuntimeStatus["user"]> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error(
      "Firebase Web SDK environment variables (VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID) are not configured."
    );
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const cred = await signInWithPopup(services.auth, provider);
    return {
      uid: cred.user.uid,
      displayName: cred.user.displayName,
      email: cred.user.email,
      photoURL: cred.user.photoURL
    };
  } catch (err: any) {
    if (err?.code === "auth/popup-blocked") {
      await signInWithRedirect(services.auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signOutFirebase(): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return cleaned || `ID-${Date.now()}`;
}

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null) {
      out[k] = v;
    }
  }
  return out;
}

export async function uploadEvidenceToFirebaseStorage(params: {
  uid: string;
  observationId: string;
  photo?: File | null;
  audio?: Blob | null;
  onProgress?: (pct: number) => void;
}): Promise<{
  photoStorageUrl?: string;
  photoStoragePath?: string;
  audioStorageUrl?: string;
  audioStoragePath?: string;
}> {
  const services = ensureFirebaseServices();
  if (!services?.storage) {
    return {};
  }
  const safeObsId = sanitizeDocId(params.observationId);
  const result: {
    photoStorageUrl?: string;
    photoStoragePath?: string;
    audioStorageUrl?: string;
    audioStoragePath?: string;
  } = {};

  const uploadSingle = (fileOrBlob: Blob, path: string, contentType: string) =>
    new Promise<string>((resolve, reject) => {
      const storageRef = ref(services.storage!, path);
      const task = uploadBytesResumable(storageRef, fileOrBlob, { contentType });
      task.on(
        "state_changed",
        (snap) => {
          if (snap.totalBytes > 0 && params.onProgress) {
            params.onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          }
        },
        (err) => reject(err),
        async () => {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        }
      );
    });

  if (params.photo) {
    const ext = params.photo.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `users/${params.uid}/observations/${safeObsId}/photo_${Date.now()}.${ext}`;
    result.photoStorageUrl = await uploadSingle(
      params.photo,
      path,
      params.photo.type || "image/jpeg"
    );
    result.photoStoragePath = path;
  }

  if (params.audio) {
    const baseMime = (params.audio.type || "audio/webm").split(";")[0].trim().toLowerCase();
    const ext = baseMime.includes("wav")
      ? "wav"
      : baseMime.includes("mp3") || baseMime.includes("mpeg")
        ? "mp3"
        : baseMime.includes("ogg")
          ? "ogg"
          : baseMime.includes("flac")
            ? "flac"
            : "webm";
    const path = `users/${params.uid}/observations/${safeObsId}/audio_${Date.now()}.${ext}`;
    result.audioStorageUrl = await uploadSingle(params.audio, path, baseMime);
    result.audioStoragePath = path;
  }

  return result;
}

export function buildFirestoreObservationPayload(
  uid: string,
  obs: ObservationRecord,
  createdAtValue: any,
  updatedAtValue: any
): Record<string, any> {
  const modalities: string[] = ["TEXT", "GPS"];
  if (obs.hasPhoto) modalities.push("PHOTO");
  if (obs.hasAudio) modalities.push("AUDIO");

  const padMin3 = (val: string, fallback: string) => {
    const t = (val || fallback).trim();
    return t.length >= 3 ? t : t.padEnd(3, ".");
  };

  return stripUndefined({
    userId: uid,
    title: padMin3(obs.title, "Field environmental observation").slice(0, 180),
    description: padMin3(obs.description, "Field report submitted").slice(0, 2000),
    languageCode: ["EN", "SI", "TA"].includes(obs.languageCode) ? obs.languageCode : "EN",
    category: obs.category,
    confidencePercent: Math.max(0, Math.min(100, Math.round(obs.confidencePercent))),
    evidenceModalities: modalities.slice(0, 6),
    evidenceSummary: (obs.evidenceSummary || "Submitted observation").slice(0, 1500),
    potentialConcern: (obs.potentialConcern || "Requires human review").slice(0, 1000),
    limitations: (obs.limitations || "On-site human verification required").slice(0, 1500),
    suggestedNextStep: (obs.suggestedNextStep || "Assign to field reviewer").slice(0, 1000),
    latitude: Math.max(-90, Math.min(90, obs.latitude)),
    longitude: Math.max(-180, Math.min(180, obs.longitude)),
    siteName: (obs.siteName || "Sri Lanka Field Site").padEnd(2, " ").slice(0, 150),
    district: (obs.district || "Colombo").padEnd(2, " ").slice(0, 100),
    reviewStatus: obs.reviewStatus,
    dataOrigin: obs.dataOrigin === "MANUAL_FALLBACK" ? "MANUAL_FALLBACK" : "LIVE_GEMINI",
    requiresHumanReview: true,
    hasPhoto: Boolean(obs.hasPhoto),
    hasAudio: Boolean(obs.hasAudio),
    audioDurationSec:
      obs.audioDurationSec !== undefined
        ? Math.max(0, Math.min(600, Math.round(obs.audioDurationSec)))
        : undefined,
    photoStorageUrl: obs.photoStorageUrl?.slice(0, 1000),
    photoStoragePath: obs.photoStoragePath?.slice(0, 300),
    audioStorageUrl: obs.audioStorageUrl?.slice(0, 1000),
    audioStoragePath: obs.audioStoragePath?.slice(0, 300),
    reviewerNote: obs.reviewerNote?.slice(0, 500),
    dismissReason: obs.dismissReason?.slice(0, 500),
    observedAtLabel: obs.observedAtLabel?.slice(0, 100),
    createdEpochMs: Math.max(0, Math.round(obs.createdEpochMs)),
    evidenceQualityScore: Math.max(
      0,
      Math.min(100, Math.round(obs.intelligence.evidenceQualityScore))
    ),
    evidenceQualityRating: obs.intelligence.evidenceQualityRating,
    multimodalConsistencyStatus: obs.intelligence.multimodalConsistencyStatus,
    multimodalConflicts: obs.intelligence.multimodalConflicts.slice(0, 10),
    imageFindings: obs.intelligence.imageFindings.slice(0, 10),
    audioFindings: obs.intelligence.audioFindings.slice(0, 10),
    textFindings: obs.intelligence.textFindings.slice(0, 10),
    acousticEnergyBars: obs.intelligence.acousticEnergyBars.slice(0, 32),
    hotspotRiskLevel: obs.intelligence.hotspotRiskLevel,
    nearestReserveName: obs.intelligence.nearestReserveName?.slice(0, 150),
    nearestReserveDistanceKm: obs.intelligence.nearestReserveDistanceKm,
    pipelineStagesExecuted: obs.intelligence.pipelineStagesExecuted.slice(0, 12),
    schemaVersion: (obs.intelligence.schemaVersion || "echoearth-v2.0").slice(0, 40),
    createdAt: createdAtValue,
    updatedAt: updatedAtValue
  });
}

export async function saveEvidenceLogToFirestore(
  uid: string,
  evidenceLog: EvidenceLogRecord
): Promise<void> {
  if (evidenceLog.dataOrigin !== "LIVE_GEMINI") return;
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error("Firebase is not configured.");
  }
  const safeObsId = sanitizeDocId(evidenceLog.observationId);
  const safeReportId = sanitizeDocId(evidenceLog.reportId);
  const evdRef = doc(services.db, "users", uid, "evidenceLogs", safeReportId);
  await setDoc(
    evdRef,
    stripUndefined({
      userId: uid,
      observationId: safeObsId,
      modelIdentifier: (evidenceLog.modelIdentifier || "gemini-2.5-flash").slice(0, 100),
      schemaVersion: (evidenceLog.schemaVersion || "echoearth-v2.0").slice(0, 40),
      requestTimestampIso: (evidenceLog.requestTimestampIso || new Date().toISOString()).slice(
        0,
        64
      ),
      responseTimestampIso: (evidenceLog.responseTimestampIso || new Date().toISOString()).slice(
        0,
        64
      ),
      latencyMs: Math.max(0, Math.min(300000, Math.round(evidenceLog.latencyMs))),
      processingStatus: ["SUCCESS", "FAILED", "INCOMPLETE"].includes(evidenceLog.status)
        ? evidenceLog.status
        : "INCOMPLETE",
      structuredCategory: evidenceLog.category,
      confidencePercent: Math.max(0, Math.min(100, Math.round(evidenceLog.confidencePercent))),
      evidenceQualityScore: Math.max(
        0,
        Math.min(100, Math.round(evidenceLog.evidenceQualityScore))
      ),
      multimodalStatus: evidenceLog.multimodalStatus,
      rawJsonResponse: (evidenceLog.rawJsonResponse || "").slice(0, 7900),
      rationale: (evidenceLog.rationale || "").slice(0, 1950),
      limitations: (evidenceLog.limitations || "").slice(0, 1950),
      hasPhotoPayload: Boolean(evidenceLog.hasPhotoPayload),
      hasAudioPayload: Boolean(evidenceLog.hasAudioPayload),
      errorMessage: evidenceLog.errorMessage?.slice(0, 950),
      dataOrigin: "LIVE_GEMINI",
      createdAt: serverTimestamp()
    })
  );
}

export async function saveObservationToFirestore(params: {
  uid: string;
  observation: ObservationRecord;
  evidenceLog?: EvidenceLogRecord | null;
}): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error("Firebase is not configured.");
  }
  const safeObsId = sanitizeDocId(params.observation.id);
  const obsRef = doc(services.db, "users", params.uid, "observations", safeObsId);
  const obsPayload = buildFirestoreObservationPayload(
    params.uid,
    params.observation,
    serverTimestamp(),
    serverTimestamp()
  );
  await setDoc(obsRef, obsPayload);

  if (params.evidenceLog && params.evidenceLog.dataOrigin === "LIVE_GEMINI") {
    await saveEvidenceLogToFirestore(params.uid, params.evidenceLog);
  }
}

export async function updateReviewDecisionInFirestore(params: {
  uid: string;
  observationId: string;
  originalCategory: ObservationCategory;
  correctedCategory: ObservationCategory;
  fromStatus: ReviewStatus;
  newStatus: ReviewStatus;
  reviewerNote?: string;
  dismissReason?: string;
  evidenceQualityScore: number;
  auditEntry: AuditHistoryEntry;
  correctionRecord: ReviewCorrectionRecord;
}): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) return;
  if (params.observationId.startsWith("OBS-SL-")) return;

  const safeObsId = sanitizeDocId(params.observationId);
  const obsRef = doc(services.db, "users", params.uid, "observations", safeObsId);
  await updateDoc(
    obsRef,
    stripUndefined({
      reviewStatus: params.newStatus,
      category: params.correctedCategory,
      reviewerNote: params.reviewerNote?.trim() ? params.reviewerNote.trim().slice(0, 500) : undefined,
      dismissReason: params.dismissReason?.trim()
        ? params.dismissReason.trim().slice(0, 500)
        : undefined,
      updatedAt: serverTimestamp()
    })
  );

  const safeAudId = sanitizeDocId(params.auditEntry.id);
  await setDoc(
    doc(services.db, "users", params.uid, "auditHistory", safeAudId),
    {
      userId: params.uid,
      observationId: safeObsId,
      action: params.auditEntry.action.slice(0, 64),
      fromStatus: params.fromStatus,
      toStatus: params.newStatus,
      note: (params.auditEntry.note || "Reviewer decision recorded").slice(0, 500),
      timestampIso: params.auditEntry.timestampIso.slice(0, 64),
      createdAt: serverTimestamp()
    }
  );

  const safeCorrId = sanitizeDocId(params.correctionRecord.id);
  await setDoc(
    doc(services.db, "users", params.uid, "reviewCorrections", safeCorrId),
    stripUndefined({
      userId: params.uid,
      observationId: safeObsId,
      originalCategory: params.originalCategory,
      correctedCategory: params.correctedCategory,
      reviewStatus: params.newStatus,
      reviewerNote: params.correctionRecord.reviewerNote?.slice(0, 500),
      evidenceQualityScore: Math.max(0, Math.min(100, Math.round(params.evidenceQualityScore))),
      eligibleForActiveLearning: params.newStatus === "HUMAN_VERIFIED",
      modelIdentifier: (params.correctionRecord.modelIdentifier || "gemini-2.5-flash").slice(0, 100),
      schemaVersion: (params.correctionRecord.schemaVersion || "echoearth-v2.0").slice(0, 40),
      createdAt: serverTimestamp()
    })
  );
}

export async function syncMemoryPatternsToFirestore(
  uid: string,
  patterns: RecurringPattern[]
): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) return;
  const livePatterns = patterns.filter((p) => p.dataOrigin === "LIVE_GEMINI");
  for (const pat of livePatterns.slice(0, 15)) {
    const safeId = sanitizeDocId(pat.id);
    const patRef = doc(services.db, "users", uid, "memoryPatterns", safeId);
    await setDoc(
      patRef,
      {
        userId: uid,
        title: pat.title.slice(0, 180),
        category: pat.category,
        region: pat.region.slice(0, 150),
        radiusKm: Math.max(0, Math.min(500, pat.radiusKm)),
        dateWindow: pat.dateWindow.slice(0, 100),
        patternConfidenceLabel: pat.confidenceLabel.slice(0, 120),
        summary: pat.summary.slice(0, 1500),
        supportingObservationIds: pat.supportingObservationIds.slice(0, 20),
        dataOrigin: "LIVE_GEMINI",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
  }
}

export async function loadWorkspaceFromFirestore(uid: string): Promise<{
  observations: ObservationRecord[];
  evidenceLogs: EvidenceLogRecord[];
  auditHistory: AuditHistoryEntry[];
  corrections: ReviewCorrectionRecord[];
}> {
  const services = ensureFirebaseServices();
  if (!services) {
    return { observations: [], evidenceLogs: [], auditHistory: [], corrections: [] };
  }

  const [obsSnap, evdSnap, audSnap, corrSnap] = await Promise.all([
    getDocs(
      query(
        collection(services.db, "users", uid, "observations"),
        orderBy("createdAt", "desc")
      )
    ),
    getDocs(
      query(
        collection(services.db, "users", uid, "evidenceLogs"),
        orderBy("createdAt", "desc")
      )
    ),
    getDocs(
      query(
        collection(services.db, "users", uid, "auditHistory"),
        orderBy("createdAt", "desc")
      )
    ),
    getDocs(
      query(
        collection(services.db, "users", uid, "reviewCorrections"),
        orderBy("createdAt", "desc")
      )
    )
  ]);

  const observations: ObservationRecord[] = obsSnap.docs.map((d) => {
    const data = d.data();
    const createdTs = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : null;
    const epochMs = Number(data.createdEpochMs || createdTs || Date.now());
    const lat = Number(data.latitude || 7.55);
    const lon = Number(data.longitude || 80.55);
    const ctx = retrieveConservationContext(lat, lon);
    const dateStr = new Date(epochMs).toLocaleString("en-LK", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });

    return {
      id: d.id,
      title: String(data.title || "Saved observation"),
      description: String(data.description || ""),
      languageCode: (["EN", "SI", "TA"].includes(data.languageCode) ? data.languageCode : "EN") as
        | "EN"
        | "SI"
        | "TA",
      category: data.category as ObservationCategory,
      confidencePercent: Number(data.confidencePercent ?? 0),
      evidenceSummary: String(data.evidenceSummary || ""),
      potentialConcern: String(data.potentialConcern || ""),
      limitations: String(data.limitations || ""),
      suggestedNextStep: String(data.suggestedNextStep || ""),
      latitude: lat,
      longitude: lon,
      siteName: String(data.siteName || "Sri Lanka Field Site"),
      district: String(data.district || "Colombo"),
      observedAtLabel: String(data.observedAtLabel || `${dateStr} (Firestore)`),
      createdEpochMs: epochMs,
      reviewStatus: (data.reviewStatus || "PENDING_HUMAN_REVIEW") as ReviewStatus,
      dataOrigin: (data.dataOrigin || "LIVE_GEMINI") as DataOrigin,
      hasPhoto: Boolean(data.hasPhoto),
      hasAudio: Boolean(data.hasAudio),
      audioDurationSec: data.audioDurationSec ? Number(data.audioDurationSec) : undefined,
      photoPreviewUrl: data.photoStorageUrl || undefined,
      audioPreviewUrl: data.audioStorageUrl || undefined,
      photoStorageUrl: data.photoStorageUrl || undefined,
      photoStoragePath: data.photoStoragePath || undefined,
      audioStorageUrl: data.audioStorageUrl || undefined,
      audioStoragePath: data.audioStoragePath || undefined,
      storedInFirestore: true,
      reviewerNote: data.reviewerNote || undefined,
      dismissReason: data.dismissReason || undefined,
      intelligence: {
        schemaVersion: String(data.schemaVersion || "echoearth-v2.0"),
        evidenceQualityScore: Number(data.evidenceQualityScore ?? 70),
        evidenceQualityRating: data.evidenceQualityRating || "MODERATE",
        multimodalConsistencyStatus: data.multimodalConsistencyStatus || "SINGLE_MODALITY",
        multimodalConflicts: Array.isArray(data.multimodalConflicts) ? data.multimodalConflicts : [],
        imageFindings: Array.isArray(data.imageFindings) ? data.imageFindings : [],
        audioFindings: Array.isArray(data.audioFindings) ? data.audioFindings : [],
        textFindings: Array.isArray(data.textFindings) ? data.textFindings : [],
        acousticEnergyBars: Array.isArray(data.acousticEnergyBars) ? data.acousticEnergyBars : [],
        hotspotRiskLevel: data.hotspotRiskLevel || "BASELINE",
        nearestReserveName: String(data.nearestReserveName || ctx.zone.name),
        nearestReserveDistanceKm: Number(data.nearestReserveDistanceKm ?? ctx.distanceKm),
        pipelineStagesExecuted: Array.isArray(data.pipelineStagesExecuted)
          ? data.pipelineStagesExecuted
          : ["Cloud Firestore Persisted"]
      }
    };
  });

  const evidenceLogs: EvidenceLogRecord[] = evdSnap.docs.map((d) => {
    const data = d.data();
    return {
      reportId: d.id,
      observationId: String(data.observationId || ""),
      modelIdentifier: String(data.modelIdentifier || "gemini-2.5-flash"),
      schemaVersion: String(data.schemaVersion || "echoearth-v2.0"),
      requestTimestampIso: String(data.requestTimestampIso || ""),
      responseTimestampIso: String(data.responseTimestampIso || ""),
      latencyMs: Number(data.latencyMs ?? 0),
      status: data.processingStatus || "SUCCESS",
      category: data.structuredCategory as ObservationCategory,
      confidencePercent: Number(data.confidencePercent ?? 0),
      evidenceQualityScore: Number(data.evidenceQualityScore ?? 70),
      multimodalStatus: data.multimodalStatus || "SINGLE_MODALITY",
      rawJsonResponse: String(data.rawJsonResponse || ""),
      rationale: String(data.rationale || ""),
      limitations: String(data.limitations || ""),
      hasPhotoPayload: Boolean(data.hasPhotoPayload),
      hasAudioPayload: Boolean(data.hasAudioPayload),
      validationResult:
        data.processingStatus === "SUCCESS"
          ? "PASSED_STAGE4_FUSION_GATE"
          : data.processingStatus === "INCOMPLETE"
            ? "PARTIAL_FALLBACK_VALIDATED"
            : "FAILED_API_OR_VALIDATION",
      errorMessage: data.errorMessage || undefined,
      dataOrigin: "LIVE_GEMINI"
    };
  });

  const auditHistory: AuditHistoryEntry[] = audSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      observationId: String(data.observationId || ""),
      action: String(data.action || "UPDATED"),
      fromStatus: (data.fromStatus || "PENDING_HUMAN_REVIEW") as ReviewStatus,
      toStatus: (data.toStatus || "IN_REVIEW") as ReviewStatus,
      note: String(data.note || ""),
      timestampIso: String(data.timestampIso || "")
    };
  });

  const corrections: ReviewCorrectionRecord[] = corrSnap.docs.map((d) => {
    const data = d.data();
    const ts =
      data.createdAt instanceof Timestamp
        ? data.createdAt.toDate().toISOString()
        : new Date().toISOString();
    return {
      id: d.id,
      observationId: String(data.observationId || ""),
      originalCategory: data.originalCategory as ObservationCategory,
      correctedCategory: data.correctedCategory as ObservationCategory,
      reviewStatus: data.reviewStatus as ReviewStatus,
      reviewerNote: String(data.reviewerNote || ""),
      evidenceQualityScore: Number(data.evidenceQualityScore ?? 70),
      eligibleForActiveLearning: Boolean(data.eligibleForActiveLearning),
      modelIdentifier: String(data.modelIdentifier || "gemini-2.5-flash"),
      schemaVersion: String(data.schemaVersion || "echoearth-v2.0"),
      recordedAtIso: ts
    };
  });

  return { observations, evidenceLogs, auditHistory, corrections };
}
