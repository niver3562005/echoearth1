import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  AudioLines,
  CheckCircle2,
  Compass,
  FileText,
  GitBranch,
  MapPin,
  Mic,
  ShieldAlert,
  Sparkles,
  Upload
} from "lucide-react";
import { EchoMap } from "./components/EchoMap";
import {
  CONTROLLED_SAMPLE_EVIDENCE,
  CONTROLLED_SAMPLE_OBSERVATIONS,
  CONTROLLED_SAMPLE_PATTERNS,
  SRI_LANKA_PROTECTED_ZONES,
  detectLivePatterns,
  nearestReserve
} from "./data/corridors";
import { analyzeObservationViaApi, synthesizeBriefViaApi } from "./services/api";
import {
  CATEGORY_META,
  EvidenceLogRecord,
  ObservationCategory,
  ObservationRecord,
  ReviewStatus,
  TrilingualBrief
} from "./types";

type TabKey = "dashboard" | "submit" | "map" | "memory" | "evidence";

export default function App() {
  const [tab, setTab] = useState<TabKey>("dashboard");
  const [observations, setObservations] = useState<ObservationRecord[]>(
    CONTROLLED_SAMPLE_OBSERVATIONS
  );
  const [evidenceLogs, setEvidenceLogs] = useState<EvidenceLogRecord[]>(
    CONTROLLED_SAMPLE_EVIDENCE
  );
  const [selectedObs, setSelectedObs] = useState<ObservationRecord | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<ObservationCategory | "ALL">("ALL");
  const [focusZone, setFocusZone] = useState<string | null>(null);

  // Submit form state
  const [languageCode, setLanguageCode] = useState<ObservationRecord["languageCode"]>("EN");
  const [description, setDescription] = useState("");
  const [siteName, setSiteName] = useState("Sinharaja Kudawa Trail");
  const [district, setDistrict] = useState("Ratnapura");
  const [latitude, setLatitude] = useState(6.4052);
  const [longitude, setLongitude] = useState(80.4188);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [briefByPattern, setBriefByPattern] = useState<Record<string, TrilingualBrief>>({});
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const patterns = useMemo(() => {
    const live = detectLivePatterns(observations);
    return [...live, ...CONTROLLED_SAMPLE_PATTERNS];
  }, [observations]);

  const recurringIds = useMemo(
    () => new Set(patterns.flatMap((p) => p.supportingObservationIds)),
    [patterns]
  );

  const filteredObservations = useMemo(
    () =>
      observations.filter(
        (o) => categoryFilter === "ALL" || o.category === categoryFilter
      ),
    [observations, categoryFilter]
  );

  const verifiedCount = observations.filter((o) => o.reviewStatus === "HUMAN_VERIFIED").length;
  const verificationRate = Math.round((verifiedCount / Math.max(1, observations.length)) * 100);
  const bufferCount = observations.filter(
    (o) => nearestReserve(o.latitude, o.longitude).distanceKm <= 10
  ).length;

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setSubmitError("Browser geolocation unavailable; using selected Sri Lanka corridor.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(5)));
        setLongitude(Number(pos.coords.longitude.toFixed(5)));
        setSiteName("Browser GPS Capture");
      },
      () => {
        setSubmitError("Location permission denied; manual Sri Lanka corridor fallback active.");
      }
    );
  };

  const toggleRecording = async () => {
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        setAudioBlob(new Blob(chunksRef.current, { type: "audio/webm" }));
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setIsRecording(true);
    } catch {
      setSubmitError("Microphone permission denied or unavailable; upload an audio file instead.");
    }
  };

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const { observation, evidenceLog } = await analyzeObservationViaApi({
        description,
        languageCode,
        latitude,
        longitude,
        siteName,
        district,
        photo: photoFile,
        audio: audioBlob
      });
      setObservations((prev) => [observation, ...prev]);
      setEvidenceLogs((prev) => [evidenceLog, ...prev]);
      setSelectedObs(observation);
      setTab("dashboard");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? `${err.message} (Ensure FastAPI backend is running on VITE_API_BASE_URL)`
          : "Analysis failed."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveManualFallback = () => {
    const id = `OBS-MAN-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const manual: ObservationRecord = {
      id,
      title: description.slice(0, 64) || "Manual fallback field report",
      description: description || "Manual fallback observation without AI classification.",
      languageCode,
      category: "other_environmental_observation",
      confidencePercent: 0,
      evidenceSummary: "Saved via manual fallback when AI backend was offline.",
      potentialConcern: "Unclassified — requires human reviewer inspection.",
      limitations: "No AI classification applied.",
      suggestedNextStep: "Inspect attached metadata directly.",
      latitude,
      longitude,
      siteName,
      district,
      observedAtLabel: "Just now (Manual Fallback)",
      createdEpochMs: Date.now(),
      reviewStatus: "PENDING_HUMAN_REVIEW",
      dataOrigin: "MANUAL_FALLBACK",
      hasPhoto: Boolean(photoFile),
      hasAudio: Boolean(audioBlob)
    };
    setObservations((prev) => [manual, ...prev]);
    setTab("dashboard");
  };

  const updateReviewStatus = (id: string, status: ReviewStatus, note?: string) => {
    setObservations((prev) =>
      prev.map((o) => (o.id === id ? { ...o, reviewStatus: status, reviewerNote: note ?? o.reviewerNote } : o))
    );
    setSelectedObs((prev) =>
      prev && prev.id === id ? { ...prev, reviewStatus: status, reviewerNote: note ?? prev.reviewerNote } : prev
    );
  };

  const generateBrief = async (patternId: string) => {
    const pat = patterns.find((p) => p.id === patternId);
    if (!pat) return;
    const supporting = observations.filter((o) => pat.supportingObservationIds.includes(o.id));
    try {
      const brief = await synthesizeBriefViaApi(pat, supporting);
      setBriefByPattern((prev) => ({ ...prev, [patternId]: brief }));
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to generate trilingual brief.");
    }
  };

  return (
    <div className="min-h-screen bg-[#090D0C] text-[#E6F1EE]">
      <header className="sticky top-0 z-20 border-b border-emerald-500/20 bg-[#090D0C]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-emeraldAccent" />
              <h1 className="text-lg font-bold tracking-tight">EchoEarth</h1>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-mono text-tealAccent">
                SRI LANKA · CROSS-PLATFORM WEB & PWA
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Listen to the environment. Understand its changes. Protect what matters.
            </p>
          </div>

          <nav className="flex flex-wrap gap-1.5">
            {(
              [
                ["dashboard", "Dashboard", Activity],
                ["submit", "Submit", Mic],
                ["map", "Live Map", MapPin],
                ["memory", "Memory", GitBranch],
                ["evidence", "Evidence", FileText]
              ] as const
            ).map(([key, label, IconComp]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  tab === key
                    ? "bg-emerald-500 text-obsidian"
                    : "bg-[#111716] text-slate-300 hover:bg-[#17211F]"
                }`}
              >
                <IconComp className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {submitError && (
          <div className="flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            <span>{submitError}</span>
            <button onClick={() => setSubmitError(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {tab === "dashboard" && (
          <section className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard title="Total Observations" value={String(observations.length)} accent="text-emeraldAccent" />
              <StatCard
                title="Pending Human Review"
                value={String(observations.filter((o) => o.reviewStatus !== "HUMAN_VERIFIED").length)}
                accent="text-amberReview"
              />
              <StatCard title="Reserve Buffer (<=10km)" value={String(bufferCount)} accent="text-tealAccent" />
              <StatCard title="Human Verified Rate" value={`${verificationRate}%`} accent="text-emeraldAccent" />
            </div>

            <div className="rounded-2xl border border-emerald-500/20 bg-[#111716] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Recent Environmental Observations</h2>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setCategoryFilter("ALL")}
                    className={`rounded-md px-2.5 py-1 text-xs ${
                      categoryFilter === "ALL" ? "bg-tealAccent text-obsidian font-semibold" : "bg-[#17211F] text-slate-300"
                    }`}
                  >
                    All
                  </button>
                  {(Object.keys(CATEGORY_META) as ObservationCategory[]).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-md px-2.5 py-1 text-xs ${
                        categoryFilter === cat ? "bg-emeraldAccent text-obsidian font-semibold" : "bg-[#17211F] text-slate-300"
                      }`}
                    >
                      {CATEGORY_META[cat].label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {filteredObservations.map((obs) => {
                  const res = nearestReserve(obs.latitude, obs.longitude);
                  return (
                    <div
                      key={obs.id}
                      onClick={() => setSelectedObs(obs)}
                      className="cursor-pointer rounded-xl border border-emerald-500/15 bg-[#090D0C] p-4 transition hover:border-tealAccent/50"
                    >
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-mono text-tealAccent">{obs.id}</span>
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                            obs.dataOrigin === "CONTROLLED_SAMPLE"
                              ? "bg-amber-500/15 text-amberReview"
                              : "bg-emerald-500/15 text-emeraldAccent"
                          }`}
                        >
                          {obs.dataOrigin.replace("_", " ")}
                        </span>
                      </div>
                      <h3 className="font-semibold text-slate-100">{obs.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-400">{obs.description}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                        <span>
                          {obs.siteName} · {res.zone.name} (~{res.distanceKm} km)
                        </span>
                        <span className="text-emeraldAccent">{obs.reviewStatus}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {tab === "submit" && (
          <form
            onSubmit={handleAnalyzeSubmit}
            className="space-y-4 rounded-2xl border border-emerald-500/20 bg-[#111716] p-6"
          >
            <h2 className="text-lg font-semibold">Submit Field Observation (Desktop / Browser / Mobile)</h2>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["EN", "EN · English"],
                  ["SI", "SI · සිංහල"],
                  ["TA", "TA · தமிழ்"]
                ] as const
              ).map(([lang, label]) => (
                <button
                  type="button"
                  key={lang}
                  onClick={() => setLanguageCode(lang)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    languageCode === lang ? "bg-emeraldAccent text-obsidian" : "bg-[#17211F] text-slate-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Describe machinery sounds, bird sightings, canopy clearing, or water changes in English, Sinhala, or Tamil..."
              className="w-full rounded-xl border border-emerald-500/20 bg-[#090D0C] p-3 text-sm text-slate-100 outline-none focus:border-tealAccent"
            />

            <div className="grid gap-4 md:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-emerald-500/20 bg-[#090D0C] p-3 text-xs">
                <Upload className="h-4 w-4 text-tealAccent" />
                <span>{photoFile ? `Photo: ${photoFile.name}` : "Attach Photograph"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
              </label>

              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-[#090D0C] p-3 text-xs">
                <button
                  type="button"
                  onClick={toggleRecording}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium ${
                    isRecording ? "bg-rose-500 text-white" : "bg-emerald-500/20 text-emeraldAccent"
                  }`}
                >
                  <AudioLines className="h-4 w-4" />
                  {isRecording ? "Stop Mic" : "Record Audio"}
                </button>
                <span className="text-slate-400">
                  {audioBlob ? `Captured (${Math.round(audioBlob.size / 1024)} KB)` : "No audio recorded"}
                </span>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-4">
              <input
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="Site name"
                className="rounded-lg border border-emerald-500/20 bg-[#090D0C] px-3 py-2 text-xs"
              />
              <input
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="District"
                className="rounded-lg border border-emerald-500/20 bg-[#090D0C] px-3 py-2 text-xs"
              />
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="rounded-lg border border-emerald-500/20 bg-[#090D0C] px-3 py-2 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleLocateMe}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-tealAccent/40 bg-tealAccent/10 px-3 py-2 text-xs text-tealAccent"
              >
                <Compass className="h-3.5 w-3.5" />
                Capture Browser GPS
              </button>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 rounded-xl bg-emeraldAccent px-5 py-2.5 text-sm font-semibold text-obsidian disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {isSubmitting ? "Analyzing with Gemini..." : "Analyze with Gemini API"}
              </button>
              <button
                type="button"
                onClick={handleSaveManualFallback}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs text-slate-300"
              >
                Save Manual Fallback
              </button>
            </div>
          </form>
        )}

        {tab === "map" && (
          <section className="space-y-4 rounded-2xl border border-emerald-500/20 bg-[#111716] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Sri Lanka Environmental Map (Leaflet + OpenStreetMap)</h2>
                <p className="text-xs text-slate-400">
                  Dashed emerald circles mark 5 km reserve buffers; dashed teal halos mark recurring-pattern links.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setFocusZone(null)}
                  className={`rounded-md px-2.5 py-1 text-xs ${
                    focusZone === null ? "bg-emeraldAccent text-obsidian font-semibold" : "bg-[#17211F]"
                  }`}
                >
                  All Island
                </button>
                {SRI_LANKA_PROTECTED_ZONES.slice(0, 5).map((z) => (
                  <button
                    key={z.name}
                    onClick={() => setFocusZone(z.name)}
                    className={`rounded-md px-2.5 py-1 text-xs ${
                      focusZone === z.name ? "bg-emeraldAccent text-obsidian font-semibold" : "bg-[#17211F]"
                    }`}
                  >
                    {z.name.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>

            <EchoMap
              observations={filteredObservations}
              recurringIds={recurringIds}
              onSelectObservation={setSelectedObs}
              focusZoneName={focusZone}
            />
          </section>
        )}

        {tab === "memory" && (
          <section className="space-y-4">
            {patterns.map((pat) => {
              const brief = briefByPattern[pat.id];
              return (
                <div key={pat.id} className="rounded-2xl border border-tealAccent/30 bg-[#111716] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-tealAccent">{pat.id}</span>
                    <span className="text-xs text-slate-400">
                      {pat.region} · {pat.radiusKm} km · {pat.dateWindow}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold">{pat.title}</h3>
                  <p className="text-sm text-slate-300">{pat.summary}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {pat.supportingObservationIds.map((id) => (
                      <span key={id} className="rounded bg-[#090D0C] px-2.5 py-1 font-mono text-xs text-emeraldAccent">
                        {id}
                      </span>
                    ))}
                    <button
                      onClick={() => generateBrief(pat.id)}
                      className="ml-auto rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emeraldAccent hover:bg-emerald-500/25"
                    >
                      Generate Trilingual Brief (Gemini)
                    </button>
                  </div>
                  {brief && (
                    <div className="rounded-xl border border-emerald-500/20 bg-[#090D0C] p-4 text-xs space-y-2">
                      <p><strong className="text-tealAccent">Assessment:</strong> {brief.corridor_assessment}</p>
                      <p><strong className="text-emeraldAccent">EN:</strong> {brief.advisory_en}</p>
                      <p><strong className="text-emeraldAccent">SI:</strong> {brief.advisory_si}</p>
                      <p><strong className="text-emeraldAccent">TA:</strong> {brief.advisory_ta}</p>
                      <p className="text-amberReview">{brief.uncertainty_note}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {tab === "evidence" && (
          <section className="space-y-3">
            {evidenceLogs.map((log) => (
              <div key={log.reportId} className="rounded-2xl border border-emerald-500/20 bg-[#111716] p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-tealAccent">
                    {log.reportId} -&gt; {log.observationId}
                  </span>
                  <span className="font-mono text-emeraldAccent">
                    {log.modelIdentifier} · {log.status} · {log.latencyMs} ms
                  </span>
                </div>
                <p className="text-sm text-slate-200">{log.rationale}</p>
                <p className="text-xs text-amberReview">Limitations: {log.limitations}</p>
              </div>
            ))}
          </section>
        )}

        {selectedObs && (
          <div className="rounded-2xl border border-tealAccent/40 bg-[#111716] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {selectedObs.id} — {selectedObs.title}
              </h3>
              <button onClick={() => setSelectedObs(null)} className="text-xs text-slate-400 underline">
                Close
              </button>
            </div>
            <p className="text-sm text-slate-300">{selectedObs.evidenceSummary}</p>
            <p className="text-xs text-amberReview">Limitations: {selectedObs.limitations}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={() => updateReviewStatus(selectedObs.id, "HUMAN_VERIFIED")}
                className="flex items-center gap-1.5 rounded-lg bg-emeraldAccent px-3 py-1.5 text-xs font-semibold text-obsidian"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve (Human Verified)
              </button>
              <button
                onClick={() => updateReviewStatus(selectedObs.id, "NEEDS_MORE_EVIDENCE")}
                className="flex items-center gap-1.5 rounded-lg border border-amberReview/50 px-3 py-1.5 text-xs text-amberReview"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Request More Evidence
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ title, value, accent }: { title: string; value: string; accent: string }) {
  return (
    <div className="rounded-2xl border border-emerald-500/20 bg-[#111716] p-4">
      <p className="text-xs text-slate-400">{title}</p>
      <p className={`mt-2 text-2xl font-bold ${accent}`}>{value}</p>
    </div>
  );
}
