import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Save, Sparkles } from "lucide-react";
import { AudioRecorder } from "../components/AudioRecorder";
import { EvidenceUploader } from "../components/EvidenceUploader";
import { PipelineLoadingState } from "../components/LoadingState";
import { LocationPicker } from "../components/LocationPicker";
import { PageHeader } from "../components/PageHeader";
import { ClientImageDiagnostics } from "../data/intelligence";
import { ObservationRecord } from "../types";

interface SubmitObservationPageProps {
  onSubmitAnalyze: (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
  }) => Promise<ObservationRecord>;
  onSaveManualFallback: (payload: {
    description: string;
    languageCode: "EN" | "SI" | "TA";
    latitude: number;
    longitude: number;
    siteName: string;
    district: string;
    photo: File | null;
    audio: Blob | null;
    audioDurationSec: number;
  }) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

const SCENARIO_PRESETS: {
  label: string;
  languageCode: "EN" | "SI" | "TA";
  description: string;
  siteName: string;
  district: string;
  latitude: number;
  longitude: number;
}[] = [
  {
    label: "Machinery · Sinharaja",
    languageCode: "EN",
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
    description:
      "වන මායිමේ අලුතින් කපන ලද ගස් කඳන් කිහිපයක් සහ පඳුරු හෙළි කිරීමක් දක්නට ලැබුණි.",
    siteName: "Knuckles Perimeter",
    district: "Matale",
    latitude: 7.4621,
    longitude: 80.785
  },
  {
    label: "Canal Turbidity · Colombo (TA)",
    languageCode: "TA",
    description:
      "சாலையோர வடிகால் கால்வாயில் மழை இல்லாத நிலையிலும் கலங்கிய நீர் தேங்கியுள்ளது.",
    siteName: "Colombo Canal Point",
    district: "Colombo",
    latitude: 6.9271,
    longitude: 79.8612
  }
];

export const SubmitObservationPage: React.FC<SubmitObservationPageProps> = ({
  onSubmitAnalyze,
  onSaveManualFallback,
  onInspectObservation
}) => {
  const [languageCode, setLanguageCode] = useState<"EN" | "SI" | "TA">("EN");
  const [description, setDescription] = useState("");
  const [siteName, setSiteName] = useState("Sinharaja Kudawa Trail");
  const [district, setDistrict] = useState("Ratnapura");
  const [latitude, setLatitude] = useState(6.4052);
  const [longitude, setLongitude] = useState(80.4188);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [imageDiag, setImageDiag] = useState<ClientImageDiagnostics | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdObs, setCreatedObs] = useState<ObservationRecord | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedObs(null);

    if (description.trim().length < 5 && !photoFile && !audioBlob) {
      setErrorMsg("Enter at least 5 characters of description, or attach a photo or audio clip.");
      return;
    }

    setIsSubmitting(true);
    setLoadingStage(0);
    try {
      const obs = await onSubmitAnalyze({
        description:
          description.trim() ||
          `Field media submission (${photoFile ? "photo" : ""}${audioBlob ? " audio" : ""}) at ${siteName}.`,
        languageCode,
        latitude,
        longitude,
        siteName,
        district,
        photo: photoFile,
        audio: audioBlob,
        audioDurationSec: audioDuration
      });
      setLoadingStage(3);
      setCreatedObs(obs);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message}. Verify FastAPI backend & GEMINI_API_KEY, or save via Manual Fallback.`
          : "Gemini analysis failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="MULTIMODAL FIELD CAPTURE"
        title="Submit Environmental Observation"
        description="Attach field photography, environmental audio, multilingual observations (English, Sinhala, Tamil), and GPS coordinates for EchoEarth Gemini pipeline analysis."
      />

      {/* Quick Sri Lanka Field Scenario Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#A0B1A7]">
          Field Scenario Presets:
        </span>
        {SCENARIO_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setLanguageCode(p.languageCode);
              setDescription(p.description);
              setSiteName(p.siteName);
              setDistrict(p.district);
              setLatitude(p.latitude);
              setLongitude(p.longitude);
              setErrorMsg(null);
            }}
            className="rounded border border-[#31433B] bg-[#172522] px-2.5 py-1 text-[11px] text-[#A0B1A7] hover:border-[#78A88A] hover:text-[#F0F4EF]"
          >
            {p.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Section A & B: Photo & Audio */}
        <div className="grid gap-4 lg:grid-cols-2">
          <EvidenceUploader
            label="A. Photo Evidence"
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

        {/* Section C: Observation Description */}
        <div className="rounded-lg border border-[#31433B] bg-[#172522] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F0F4EF]">
              C. Observation Description (English, Sinhala, or Tamil)
            </span>
            <div className="flex gap-1.5">
              {(
                [
                  ["EN", "English"],
                  ["SI", "සිංහල (Sinhala)"],
                  ["TA", "தமிழ் (Tamil)"]
                ] as const
              ).map(([code, label]) => (
                <button
                  type="button"
                  key={code}
                  onClick={() => setLanguageCode(code)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                    languageCode === code
                      ? "border-[#A6D6B5] bg-[#253630] text-[#F0F4EF]"
                      : "border-[#31433B] bg-[#101B19] text-[#A0B1A7]"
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
            rows={4}
            placeholder="Describe environmental sounds, visible canopy or water shifts, wildlife behavior, time of day, and uncertainty..."
            className="w-full rounded-md border border-[#31433B] bg-[#101B19] p-3 text-xs leading-relaxed text-[#F0F4EF] placeholder-[#A0B1A7]/70 outline-none focus:border-[#78A88A]"
          />

          <div className="flex items-center justify-between font-mono text-[10px] text-[#A0B1A7]">
            <span>
              {imageDiag
                ? `Pre-check Photo Quality: ${imageDiag.qualityScore}% (${imageDiag.qualityRating})`
                : "Optional photo pre-check ready"}
            </span>
            <span>{description.length} / 1500 chars</span>
          </div>
        </div>

        {/* Section D: Location */}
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

        {/* Section E: Analysis Action & Real Pipeline Loader */}
        {isSubmitting && <PipelineLoadingState activeStepIndex={loadingStage} />}

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-lg border border-[#D9786C]/45 bg-[#D9786C]/10 p-4 text-xs text-[#D9786C]">
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <div>
              <p className="font-semibold">Backend Analysis Unavailable or Rejected</p>
              <p className="mt-1 text-[#F0F4EF]/90">{errorMsg}</p>
            </div>
          </div>
        )}

        {createdObs && (
          <div className="rounded-lg border border-[#78A88A]/50 bg-[#1D2C28] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#A6D6B5]">
                <CheckCircle2 className="h-4 w-4" />
                Live Gemini Analysis Complete · {createdObs.id}
              </span>
              <button
                type="button"
                onClick={() => onInspectObservation(createdObs)}
                className="font-mono text-[11px] text-[#A6D6B5] underline"
              >
                Inspect in Review Queue -&gt;
              </button>
            </div>
            <p className="text-xs text-[#F0F4EF]">{createdObs.evidenceSummary}</p>
            <p className="font-mono text-[11px] text-[#D9A65A]">
              Confidence: {createdObs.confidencePercent}% · Quality:{" "}
              {createdObs.intelligence.evidenceQualityScore}% (
              {createdObs.intelligence.evidenceQualityRating}) · Consistency:{" "}
              {createdObs.intelligence.multimodalConsistencyStatus}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 rounded-md bg-[#78A88A] px-5 py-2.5 text-xs font-semibold text-[#101B19] transition hover:bg-[#A6D6B5] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {isSubmitting ? "Running EchoEarth Pipeline..." : "Analyse Environmental Evidence"}
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() =>
              onSaveManualFallback({
                description:
                  description.trim() || `Manual fallback observation at ${siteName}.`,
                languageCode,
                latitude,
                longitude,
                siteName,
                district,
                photo: photoFile,
                audio: audioBlob,
                audioDurationSec: audioDuration
              })
            }
            className="flex items-center gap-1.5 rounded-md border border-[#31433B] bg-[#1D2C28] px-4 py-2.5 text-xs text-[#F0F4EF] hover:border-[#78A88A]"
          >
            <Save className="h-3.5 w-3.5 text-[#A0B1A7]" />
            Save Manual Fallback (No AI)
          </button>
        </div>
      </form>
    </div>
  );
};
