import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  FileCheck2,
  Languages,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Tag
} from "lucide-react";
import { AudioRecorder } from "../components/AudioRecorder";
import { EvidenceUploader } from "../components/EvidenceUploader";
import { PipelineLoadingState } from "../components/LoadingState";
import { LocationPicker } from "../components/LocationPicker";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { CategoryPill, QualityBadge } from "../components/StatusIndicator";
import { ClientImageDiagnostics, retrieveConservationContext } from "../data/intelligence";
import { ApiHealthStatus } from "../services/api";
import { FirebaseRuntimeStatus } from "../services/firebase";
import { CATEGORY_META, ObservationCategory, ObservationRecord } from "../types";

export interface SubmitAnalyzeResult {
  observation: ObservationRecord;
  reportId: string;
  storedInSql: boolean;
  storedInFirestore: boolean;
}

interface SubmitObservationPageProps {
  apiHealth: ApiHealthStatus;
  firebaseStatus: FirebaseRuntimeStatus;
  onFirebaseSignIn: () => void;
  onSubmitAnalyze: (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    selectedCategory: ObservationCategory;
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
    onUploadProgress: (pct: number) => void;
  }) => Promise<SubmitAnalyzeResult>;
  onSaveManualFallback: (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    selectedCategory: ObservationCategory;
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
  }) => Promise<ObservationRecord>;
  defaultLanguage?: "EN" | "SI" | "TA";
  defaultLocation?: {
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
  };
  onOpenDetails: (obs: ObservationRecord) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

const SCENARIO_PRESETS: {
  label: string;
  languageCode: "EN" | "SI" | "TA";
  category: ObservationCategory;
  description: string;
  siteName: string;
  district: string;
  latitude: number;
  longitude: number;
}[] = [
  {
    label: "Machinery · Sinharaja",
    languageCode: "EN",
    category: "possible_construction_machinery",
    description:
      "Heavy diesel engine and earthmoving excavator noise heard for 15 minutes near the eastern forest buffer trail.",
    siteName: "Sinharaja Kudawa Trail",
    district: "Ratnapura",
    latitude: 6.4055,
    longitude: 80.4192
  },
  {
    label: "Wetland Birds · Gampaha",
    languageCode: "EN",
    category: "wildlife_bird_observation",
    description:
      "Multiple white wading birds foraging near coastal mangrove roots at dawn; species uncertain from distance.",
    siteName: "Muthurajawela Wetland",
    district: "Gampaha",
    latitude: 7.0684,
    longitude: 79.8542
  },
  {
    label: "Canopy Clearing · Matale (SI)",
    languageCode: "SI",
    category: "possible_vegetation_disturbance",
    description:
      "වන මායිමේ අලුතින් කපන ලද ගස් කඳන් කිහිපයක් සහ පඳුරු හෙළි කිරීමක් දක්නට ලැබුණි.",
    siteName: "Knuckles Perimeter",
    district: "Matale",
    latitude: 7.4621,
    longitude: 80.785
  },
  {
    label: "Canal Noise · Colombo (TA)",
    languageCode: "TA",
    category: "other_environmental_observation",
    description:
      "சாலையோர வடிகால் கால்வாயில் மழை இல்லாத நிலையிலும் கலங்கிய நீர் தேங்கியுள்ளது.",
    siteName: "Colombo Canal Point",
    district: "Colombo",
    latitude: 6.9271,
    longitude: 79.8612
  }
];

const STEPS = [
  { num: 1, title: "1. Evidence Upload & Preview" },
  { num: 2, title: "2. Category, Notes & Location" },
  { num: 3, title: "3. Validate & Submit to Gemini" }
] as const;

export const SubmitObservationPage: React.FC<SubmitObservationPageProps> = ({
  apiHealth,
  firebaseStatus,
  onFirebaseSignIn,
  onSubmitAnalyze,
  onSaveManualFallback,
  defaultLanguage = "EN",
  defaultLocation,
  onOpenDetails,
  onInspectObservation
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [languageCode, setLanguageCode] = useState<"EN" | "SI" | "TA">(defaultLanguage);
  const [selectedCategory, setSelectedCategory] = useState<ObservationCategory>(
    "possible_construction_machinery"
  );
  const [description, setDescription] = useState("");
  const [siteName, setSiteName] = useState(
    defaultLocation?.siteName || "Sinharaja Kudawa Trail"
  );
  const [district, setDistrict] = useState(defaultLocation?.district || "Ratnapura");
  const [latitude, setLatitude] = useState(defaultLocation?.latitude ?? 6.4052);
  const [longitude, setLongitude] = useState(defaultLocation?.longitude ?? 80.4188);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [imageDiag, setImageDiag] = useState<ClientImageDiagnostics | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [loadingStage, setLoadingStage] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<SubmitAnalyzeResult | null>(null);
  const [manualResult, setManualResult] = useState<ObservationRecord | null>(null);

  const reserveContext = retrieveConservationContext(latitude, longitude);

  const hasValidCoordinates =
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180 &&
    !(latitude === 0 && longitude === 0);

  const hasWrittenOrMedia = description.trim().length >= 5 || Boolean(photoFile) || Boolean(audioBlob);

  useEffect(() => {
    if (!isSubmitting) {
      setLoadingStage(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadingStage((prev) => (prev < 2 ? prev + 1 : prev));
    }, 900);
    return () => window.clearInterval(timer);
  }, [isSubmitting]);

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmissionResult(null);
    setManualResult(null);

    if (!hasWrittenOrMedia) {
      setErrorMsg(
        "Validation error: Enter at least 5 characters of observation notes, or attach a photograph or audio recording."
      );
      return;
    }
    if (!hasValidCoordinates) {
      setErrorMsg("Validation error: Enter valid Sri Lanka latitude and longitude coordinates.");
      return;
    }

    setIsSubmitting(true);
    setUploadPercent(0);
    setLoadingStage(0);
    try {
      const result = await onSubmitAnalyze({
        description:
          description.trim() ||
          `Field media submission (${photoFile ? "photo" : ""}${audioBlob ? " audio" : ""}) at ${siteName}.`,
        languageCode,
        selectedCategory,
        latitude,
        longitude,
        siteName,
        district,
        photo: photoFile,
        audio: audioBlob,
        audioDurationSec: audioDuration,
        onUploadProgress: (pct) => setUploadPercent(pct)
      });
      setLoadingStage(3);
      setSubmissionResult(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} You can fix configuration or save directly using the SQL Development Fallback below.`
          : "Gemini analysis request failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleManualSave = async () => {
    setErrorMsg(null);
    setSubmissionResult(null);
    if (!hasWrittenOrMedia) {
      setErrorMsg(
        "Validation error: Provide a written description (5+ chars), photo, or audio before saving."
      );
      return;
    }
    if (!hasValidCoordinates) {
      setErrorMsg("Validation error: Enter valid latitude and longitude coordinates.");
      return;
    }
    const saved = await onSaveManualFallback({
      description: description.trim() || `Manual fallback observation at ${siteName}.`,
      languageCode,
      selectedCategory,
      latitude,
      longitude,
      siteName,
      district,
      photo: photoFile,
      audio: audioBlob,
      audioDurationSec: audioDuration
    });
    setManualResult(saved);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="MULTIMODAL FIELD CAPTURE · STAGE 2 & STAGE 3"
        title="Submit Observation"
        description="3-step environmental reporting workflow with client evidence previews, GPS permission or manual pin fallback, real server-side Google Gemini analysis, and transparent persistence."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={Sparkles}
        emptyTitle="Submission draft cleared"
        emptyDescription="Select a Sri Lanka field preset or attach photo, audio, and coordinates to start a submission."
      >
        <div className="space-y-6">
          {/* Quick Scenario Presets */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#1E344B] bg-[#0B1522] px-5 py-3.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
              Sri Lanka Field Scenario Presets:
            </span>
            {SCENARIO_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setLanguageCode(p.languageCode);
                  setSelectedCategory(p.category);
                  setDescription(p.description);
                  setSiteName(p.siteName);
                  setDistrict(p.district);
                  setLatitude(p.latitude);
                  setLongitude(p.longitude);
                  setErrorMsg(null);
                }}
                className="rounded-md border border-[#1E344B] bg-[#101E2E] px-3 py-1.5 text-xs text-[#94A3B8] transition hover:border-cyan-400/60 hover:text-white"
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* 3-Step Multi-Step Navigator */}
          <div className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((s) => {
              const active = step === s.num;
              const completed = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setStep(s.num)}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                    active
                      ? "border-cyan-400 bg-gradient-to-r from-emerald-500/15 via-cyan-500/12 to-[#101E2E] text-white"
                      : completed
                        ? "border-emerald-400/45 bg-[#0B1522] text-emerald-300"
                        : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <span className="text-xs font-semibold">{s.title}</span>
                  {completed && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAnalyzeSubmit} className="space-y-6">
            {/* STEP 1: EVIDENCE UPLOAD & PREVIEW */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <EvidenceUploader
                    label="A. Photograph Evidence (JPEG / PNG / WebP · max 10 MB)"
                    file={photoFile}
                    onFileChange={(f, diag) => {
                      setPhotoFile(f);
                      setImageDiag(diag ?? null);
                    }}
                  />
                  <AudioRecorder
                    audioBlob={audioBlob}
                    durationSec={audioDuration}
                    onAudioChange={(blob, sec) => {
                      setAudioBlob(blob);
                      setAudioDuration(sec);
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E344B] bg-[#0B1522] p-4">
                  <div className="text-xs text-[#94A3B8]">
                    {photoFile || audioBlob
                      ? `Evidence attached: ${photoFile ? `Photo (${photoFile.name})` : "No photo"} · ${
                          audioBlob ? `Audio (${audioDuration}s)` : "No audio"
                        }`
                      : "Attachments are optional if you provide a detailed written description in Step 2."}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-bold text-[#041017] hover:brightness-110"
                  >
                    Next: Category, Notes & Location
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: CATEGORY, WRITTEN NOTES & GPS / MANUAL LOCATION */}
            {step === 2 && (
              <div className="grid gap-6 xl:grid-cols-12">
                <div className="space-y-5 xl:col-span-6">
                  {/* Category Picker */}
                  <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-3">
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-sm font-semibold text-[#F1F5F9]">
                        B. Environmental Observation Category
                      </h3>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => {
                        const meta = CATEGORY_META[cat];
                        const active = selectedCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                              active
                                ? "border-cyan-400 bg-cyan-500/15 text-white"
                                : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
                              style={{ backgroundColor: meta.color }}
                            />
                            <span className="font-medium">{meta.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Written Observation Notes */}
                  <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[#F1F5F9]">
                          C. Written Observation (EN / SI / TA)
                        </h3>
                        <p className="text-xs text-[#94A3B8]">
                          Describe what was directly seen or heard, avoiding assumptions.
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {(
                          [
                            ["EN", "English"],
                            ["SI", "සිංහල"],
                            ["TA", "தமிழ்"]
                          ] as const
                        ).map(([code, label]) => (
                          <button
                            type="button"
                            key={code}
                            onClick={() => setLanguageCode(code)}
                            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                              languageCode === code
                                ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                                : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8]"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value.slice(0, 1500))}
                      rows={5}
                      placeholder="Describe environmental sounds, visible vegetation or water changes, wildlife sightings, time of day, and uncertainty..."
                      className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] p-4 text-xs leading-relaxed text-[#F1F5F9] placeholder-[#94A3B8]/70 outline-none focus:border-cyan-400"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#94A3B8]">
                      <span>
                        {imageDiag
                          ? `Photo Pre-Check: ${imageDiag.qualityScore}% (${imageDiag.qualityRating})`
                          : "Minimum 5 chars if no media attached"}
                      </span>
                      <span>{description.length} / 1500 chars</span>
                    </div>

                    <div className="flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-[#0B1522] px-3 py-2 text-[11px] text-emerald-200">
                      <Languages className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>
                        Language-Aware Analysis ({languageCode}): Gemini translates findings to English
                        while preserving original{" "}
                        {languageCode === "SI"
                          ? "Sinhala (සිංහල)"
                          : languageCode === "TA"
                            ? "Tamil (தமிழ்)"
                            : "English"}{" "}
                        local terms and Unicode Memory indexing.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-5 xl:col-span-6">
                  <LocationPicker
                    latitude={latitude}
                    longitude={longitude}
                    siteName={siteName}
                    district={district}
                    onChange={(loc) => {
                      setLatitude(loc.latitude);
                      setLongitude(loc.longitude);
                      setSiteName(loc.siteName);
                      setDistrict(loc.district);
                    }}
                  />

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#1E344B] bg-[#0B1522] p-4">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="flex items-center gap-1.5 rounded-lg border border-[#1E344B] bg-[#101E2E] px-4 py-2.5 text-xs text-[#F1F5F9] hover:border-cyan-400/50"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back: Evidence
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-bold text-[#041017] hover:brightness-110"
                    >
                      Next: Review & Submit
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: VALIDATION, HONEST PERSISTENCE BANNER, PROGRESS & STRUCTURED GEMINI RESULT */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="grid gap-6 xl:grid-cols-12">
                  {/* Left: Pre-submit Validation Summary */}
                  <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-6 space-y-4 xl:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-3">
                      <h3 className="flex items-center gap-2 font-display text-base font-semibold text-white">
                        <FileCheck2 className="h-4 w-4 text-cyan-400" />
                        Submission Validation Checklist
                      </h3>
                      <CategoryPill category={selectedCategory} compact />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 space-y-1">
                        <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                          Photo &amp; Audio Attachments
                        </span>
                        <p className="font-medium text-white">
                          {photoFile ? `Photo: ${photoFile.name}` : "No photo attached"} ·{" "}
                          {audioBlob ? `Audio: ${audioDuration}s` : "No audio attached"}
                        </p>
                      </div>
                      <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 space-y-1">
                        <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                          Location &amp; Reserve Buffer
                        </span>
                        <p className="font-medium text-emerald-300">
                          {siteName} ({latitude.toFixed(4)}, {longitude.toFixed(4)})
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">
                          ~{reserveContext.distanceKm} km from {reserveContext.zone.name}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                          Written Observation ({languageCode})
                        </span>
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          <Languages className="h-3 w-3" />
                          Language-Aware Gemini + Unicode Memory Active
                        </span>
                      </div>
                      <p className="text-[#F1F5F9]">
                        {description.trim() || (
                          <span className="text-amber-300">
                            No written text entered (media-only submission).
                          </span>
                        )}
                      </p>
                    </div>

                    {/* Honest Persistence & Gemini Backend Status Banner */}
                    <div className="rounded-lg border border-cyan-400/35 bg-[#060D16] p-4 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-cyan-300">
                        <span className="flex items-center gap-2">
                          <Database className="h-3.5 w-3.5" />
                          Persistence:{" "}
                          {firebaseStatus.configured && firebaseStatus.user
                            ? `Firebase Firestore (${firebaseStatus.databaseId.slice(0, 18)}...) + Storage`
                            : apiHealth.online && apiHealth.sqlConnected
                              ? `SQL (${apiHealth.sqlEngine || "sqlite3"})`
                              : "Browser Session Fallback"}
                        </span>
                        {firebaseStatus.configured && !firebaseStatus.user && (
                          <button
                            type="button"
                            onClick={onFirebaseSignIn}
                            className="rounded border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                          >
                            Sign in with Google to Sync Cloud
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-[#94A3B8]">
                        Gemini Status:{" "}
                        {apiHealth.online && apiHealth.geminiConfigured
                          ? "Server-side GEMINI_API_KEY configured & ready for live structured JSON analysis."
                          : apiHealth.online
                            ? "FastAPI backend is online, but GEMINI_API_KEY is not configured in backend environment."
                            : "Backend API unreachable; start FastAPI on port 8000 with GEMINI_API_KEY."}
                      </p>
                    </div>
                  </div>

                  {/* Right: Submission Controls & Progress */}
                  <div className="flex flex-col justify-between rounded-xl border border-[#1E344B] bg-[#0B1522] p-6 space-y-4 xl:col-span-5">
                    <div className="space-y-3">
                      <h3 className="font-display text-base font-semibold text-white">
                        Dispatch Evidence
                      </h3>
                      <p className="text-xs leading-relaxed text-[#94A3B8]">
                        Evidence uploads securely to the backend API (`GEMINI_API_KEY` stays strictly
                        server-side). Every AI output requires mandatory human verification.
                      </p>

                      {isSubmitting && (
                        <div className="space-y-2 rounded-lg border border-cyan-400/35 bg-[#101E2E] p-3">
                          <div className="flex items-center justify-between font-mono text-[11px] text-cyan-300">
                            <span>Upload &amp; Pipeline Progress</span>
                            <span>{uploadPercent}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#060D16]">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-200"
                              style={{ width: `${Math.max(8, uploadPercent)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <button
                        type="submit"
                        disabled={isSubmitting || !hasWrittenOrMedia || !hasValidCoordinates}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 px-5 py-3 text-xs font-bold text-[#041017] shadow-md transition hover:brightness-110 disabled:opacity-50"
                      >
                        <Sparkles className="h-4 w-4" />
                        {isSubmitting
                          ? "Uploading & Analysing with Gemini..."
                          : "Analyse with Google Gemini & Save"}
                      </button>

                      <button
                        type="button"
                        disabled={isSubmitting || !hasWrittenOrMedia || !hasValidCoordinates}
                        onClick={handleManualSave}
                        className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#1E344B] bg-[#101E2E] px-4 py-3 text-xs text-[#F1F5F9] transition hover:border-cyan-400/60 disabled:opacity-50"
                      >
                        <Save className="h-4 w-4 text-cyan-400" />
                        Save Development Draft without AI
                      </button>

                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-transparent py-2 text-xs text-[#94A3B8] hover:text-white"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to Step 2
                      </button>
                    </div>
                  </div>
                </div>

                {isSubmitting && <PipelineLoadingState activeStepIndex={loadingStage} />}

                {errorMsg && (
                  <div className="flex items-start gap-3 rounded-xl border border-rose-400/45 bg-rose-500/12 p-5 text-xs text-rose-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    <div>
                      <p className="font-semibold">Submission or Gemini Analysis Error</p>
                      <p className="mt-1 text-white/90">{errorMsg}</p>
                    </div>
                  </div>
                )}

                {manualResult && (
                  <div className="rounded-xl border border-cyan-400/45 bg-[#0B1522] p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
                        <CheckCircle2 className="h-4 w-4" />
                        Report Saved · {manualResult.id}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenDetails(manualResult)}
                          className="font-mono text-xs text-cyan-300 underline"
                        >
                          Full Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectObservation(manualResult)}
                          className="font-mono text-xs text-emerald-300 underline"
                        >
                          Open in Review Queue →
                        </button>
                      </div>
                    </div>
                    <p className="text-[#94A3B8]">
                      Persistence:{" "}
                      {manualResult.storedInFirestore
                        ? "Persisted to Cloud Firestore & Firebase Storage."
                        : `${manualResult.observedAtLabel}.`}
                    </p>
                  </div>
                )}

                {submissionResult && (
                  <div className="rounded-xl border border-emerald-400/50 bg-[#0B1522] p-6 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E344B] pb-3.5">
                      <div>
                        <span className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          Live Gemini Structured Analysis Complete
                        </span>
                        <p className="mt-1 font-mono text-[11px] text-cyan-300">
                          Report ID: {submissionResult.observation.id} · Evidence Log:{" "}
                          {submissionResult.reportId} ·{" "}
                          {submissionResult.storedInFirestore
                            ? "Persisted to Cloud Firestore + Storage"
                            : submissionResult.storedInSql
                              ? "Saved in SQL Development DB"
                              : "Session only"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <QualityBadge
                          rating={submissionResult.observation.intelligence.evidenceQualityRating}
                          score={submissionResult.observation.intelligence.evidenceQualityScore}
                        />
                        <button
                          type="button"
                          onClick={() => onOpenDetails(submissionResult.observation)}
                          className="rounded-lg border border-cyan-400/50 bg-[#101E2E] px-3 py-2 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/15"
                        >
                          Full Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onInspectObservation(submissionResult.observation)}
                          className="rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-2 font-mono text-[11px] font-bold text-[#041017]"
                        >
                          Review Queue →
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-lg border border-[#1E344B] bg-[#101E2E] p-4 space-y-1.5">
                        <span className="font-mono text-[10px] uppercase text-cyan-400">
                          Category &amp; Confidence
                        </span>
                        <div className="flex items-center justify-between pt-1">
                          <CategoryPill category={submissionResult.observation.category} />
                          <span className="font-mono font-bold text-white">
                            {submissionResult.observation.confidencePercent}% confidence
                          </span>
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#1E344B] bg-[#101E2E] p-4 space-y-1.5">
                        <span className="font-mono text-[10px] uppercase text-emerald-400">
                          Human Verification Requirement
                        </span>
                        <p className="flex items-center gap-1.5 font-semibold text-amber-300">
                          <ShieldAlert className="h-4 w-4" />
                          REQUIRED (Status: {submissionResult.observation.reviewStatus})
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5 rounded-lg border border-[#1E344B] bg-[#060D16] p-4">
                      <p className="text-[#F1F5F9]">
                        <strong className="text-emerald-400">Summary &amp; Evidence Description:</strong>{" "}
                        {submissionResult.observation.evidenceSummary}
                      </p>
                      <p className="text-[#F1F5F9]">
                        <strong className="text-cyan-400">Potential Environmental Concern:</strong>{" "}
                        {submissionResult.observation.potentialConcern}
                      </p>
                      <p className="text-amber-300">
                        <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
                        <strong>Limitations &amp; Uncertainty:</strong>{" "}
                        {submissionResult.observation.limitations}
                      </p>
                      <p className="text-[#94A3B8]">
                        <strong className="text-white">Suggested Next Step:</strong>{" "}
                        {submissionResult.observation.suggestedNextStep}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </form>
        </div>
      </PageStateBoundary>
    </div>
  );
};
