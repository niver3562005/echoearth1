import React, { useState } from "react";
import { AlertTriangle, Camera, GitCompare, Loader2, ShieldCheck, Sun } from "lucide-react";
import { EvidenceUploader } from "../components/EvidenceUploader";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { computeClientChangeMetrics } from "../data/intelligence";
import { ChangeDetectionReport } from "../types";

interface SampleChangeScenario {
  id: string;
  siteContext: string;
  beforeDate: string;
  afterDate: string;
  exgDelta: number;
  brightnessDelta: number;
  structuralDiffPercent: number;
  significance: "SIGNIFICANT_CHANGE" | "MODERATE_VISUAL_SHIFT" | "MINIMAL";
  vegetationSummary: string;
  waterLandSummary: string;
  confounderNote: string;
  limitations: string;
}

const SAMPLE_CHANGE_SCENARIOS: SampleChangeScenario[] = [
  {
    id: "CHG-SL-01",
    siteContext: "Sinharaja Kudawa Eastern Buffer Margin",
    beforeDate: "Sample Baseline · 14 Nov 2026",
    afterDate: "Sample Follow-Up · 03 Dec 2026",
    exgDelta: -0.14,
    brightnessDelta: +18.4,
    structuralDiffPercent: 46.2,
    significance: "MODERATE_VISUAL_SHIFT",
    vegetationSummary:
      "Excess-Green (ExG) index decreased by -0.14 along the lower trail slope, indicating exposed reddish soil where fern cover previously dominated.",
    waterLandSummary:
      "Visible widening (~2.5 m) of compacted earth track along seasonal runoff ditch; nearby perennial canopy crowns remain intact.",
    confounderNote:
      "Mean frame brightness increased +18.4 luma units due to midday sun vs overcast baseline; shadow geometry accounts for ~15% of raw pixel difference.",
    limitations:
      "Sample pair uses ground-level handheld perspectives; orthorectified boundary verification by ranger required."
  },
  {
    id: "CHG-SL-02",
    siteContext: "Muthurajawela Northern Tidal Lagoon",
    beforeDate: "Sample Baseline · 10 Nov 2026",
    afterDate: "Sample Follow-Up · 02 Dec 2026",
    exgDelta: +0.06,
    brightnessDelta: -9.2,
    structuralDiffPercent: 28.5,
    significance: "MINIMAL",
    vegetationSummary:
      "Mangrove foliage ExG index rose slightly (+0.06), consistent with post-monsoon leaf flush along inner tidal channels.",
    waterLandSummary:
      "Surface water extent appears higher (+12 cm visible marker shift on jetty piling), consistent with high-tide cycle.",
    confounderNote:
      "Lower luma (-9.2) reflects dusk cloud cover in the follow-up capture rather than ecological darkening.",
    limitations:
      "Controlled sample comparison; tidal phase difference must be factored before interpreting water expansion."
  },
  {
    id: "CHG-SL-03",
    siteContext: "Knuckles Upper Mahaweli Ridge Slope",
    beforeDate: "Sample Baseline · 01 Nov 2026",
    afterDate: "Sample Follow-Up · 04 Dec 2026",
    exgDelta: -0.21,
    brightnessDelta: +6.1,
    structuralDiffPercent: 54.8,
    significance: "SIGNIFICANT_CHANGE",
    vegetationSummary:
      "Marked Excess-Green reduction (-0.21) concentrated along a steep 30 m gully segment where turf and shrub cover sheared downslope.",
    waterLandSummary:
      "Fresh granite scree and silt fan visible above tributary culvert; consistent with monsoon slope-slip activity.",
    confounderNote:
      "Camera pitch shifted ~8 degrees right in follow-up frame; lighting remained comparable (+6.1 luma).",
    limitations:
      "Sample visual comparison cannot distinguish natural monsoon landslip from earthworks without site check."
  }
];

interface ChangeDetectionPageProps {
  onComparePhotos?: (params: {
    siteContext: string;
    beforeFile: File;
    afterFile: File;
  }) => Promise<ChangeDetectionReport>;
}

export const ChangeDetectionPage: React.FC<ChangeDetectionPageProps> = ({
  onComparePhotos
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [selectedSampleId, setSelectedSampleId] = useState<string>(SAMPLE_CHANGE_SCENARIOS[0].id);
  const [siteContext, setSiteContext] = useState("Sinharaja Kudawa Trail");
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [customReport, setCustomReport] = useState<ChangeDetectionReport | null>(null);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);

  const activeSample =
    SAMPLE_CHANGE_SCENARIOS.find((s) => s.id === selectedSampleId) || SAMPLE_CHANGE_SCENARIOS[0];

  const handleRunComparison = async () => {
    if (!beforeFile || !afterFile) return;
    setIsComputing(true);
    setCompareNotice(null);
    try {
      if (onComparePhotos) {
        try {
          const live = await onComparePhotos({
            siteContext,
            beforeFile,
            afterFile
          });
          setCustomReport(live);
          return;
        } catch (err) {
          setCompareNotice(
            err instanceof Error
              ? `Live Gemini photo comparison unavailable (${err.message}); showing deterministic Excess-Green (ExG) pixel analysis.`
              : "Live Gemini comparison unavailable; showing deterministic ExG metrics."
          );
        }
      }
      const local = await computeClientChangeMetrics(beforeFile, afterFile);
      setCustomReport({
        siteContext,
        modelIdentifier: "deterministic-exg-local-only (backend offline)",
        schemaVersion: "echoearth-v2.0",
        vegetationChangeSummary:
          local.greenCanopyIndexDelta < -0.05
            ? `Excess-Green (ExG) canopy index shifted by ${local.greenCanopyIndexDelta}, indicating lower green foliage coverage in the follow-up photo.`
            : local.greenCanopyIndexDelta > 0.05
              ? `Excess-Green (ExG) index rose by +${local.greenCanopyIndexDelta}, suggesting denser green cover.`
              : `Minimal Excess-Green (ExG) canopy change (${local.greenCanopyIndexDelta}).`,
        waterOrLandCoverChange: `24×24 structural grid pixel delta: ${local.structuralChangePercent}%.`,
        lightingWeatherCameraConfounders: `Mean brightness shifted by ${local.brightnessDelta} luma units. Audit sunlight direction, cloud cover, and camera angle differences before attributing ecological change.`,
        changeSignificance:
          local.structuralChangePercent >= 50
            ? "SIGNIFICANT_CHANGE"
            : local.structuralChangePercent >= 25
              ? "MODERATE_VISUAL_SHIFT"
              : "MINIMAL",
        limitations:
          "Client-side Excess-Green (ExG) pixel delta only; connect FastAPI + GEMINI_API_KEY for multimodal visual reasoning.",
        beforeDimensions: local.beforeDimensions,
        afterDimensions: local.afterDimensions,
        greenCanopyIndexDelta: local.greenCanopyIndexDelta,
        brightnessDelta: local.brightnessDelta,
        structuralChangePercent: local.structuralChangePercent,
        latencyMs: 12,
        isLiveGemini: false,
        requiresHumanReview: true
      });
    } finally {
      setIsComputing(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ENVIRONMENTAL CHANGE DETECTION MODEL"
        title="Before & After Change Detection"
        description="Compare older baseline and newer follow-up site photographs to surface vegetation, water level, and land-cover changes while separating real change from lighting or camera angle shifts."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={GitCompare}
        emptyTitle="No before-and-after pairs selected"
        emptyDescription="Select a Sri Lanka controlled sample pair or upload two site photographs to generate an evidence report."
      >
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Left: Curated Sri Lanka Before/After Sample Scenarios */}
          <div className="space-y-4 xl:col-span-5">
            <h2 className="font-display text-base font-semibold text-white">
              Controlled Sample Comparison Pairs
            </h2>
            <div className="space-y-3">
              {SAMPLE_CHANGE_SCENARIOS.map((sc) => {
                const active = sc.id === activeSample.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setSelectedSampleId(sc.id)}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      active
                        ? "border-cyan-400 bg-[#16293E] shadow-md"
                        : "border-[#1E344B] bg-[#101E2E] hover:border-cyan-400/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-cyan-300">
                        {sc.id} · CONTROLLED SAMPLE
                      </span>
                      <span className="rounded border border-amber-400/40 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                        {sc.significance}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[#F1F5F9]">{sc.siteContext}</p>
                    <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-[#94A3B8]">
                      <span className={sc.exgDelta < 0 ? "text-rose-300" : "text-emerald-300"}>
                        ExG: {sc.exgDelta > 0 ? `+${sc.exgDelta}` : sc.exgDelta}
                      </span>
                      <span>Luma: {sc.brightnessDelta > 0 ? `+${sc.brightnessDelta}` : sc.brightnessDelta}</span>
                      <span className="text-amber-300">Grid Diff: {sc.structuralDiffPercent}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Sample Report Card */}
            <div className="rounded-xl border border-[#1E344B] bg-[#0B1522] p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-3">
                <span className="font-mono text-[11px] text-emerald-300">
                  {activeSample.beforeDate} → {activeSample.afterDate}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono">
                  <span className="text-[10px] text-[#94A3B8]">ExG Canopy</span>
                  <p className="mt-1 text-base font-bold text-emerald-300">
                    {activeSample.exgDelta > 0 ? `+${activeSample.exgDelta}` : activeSample.exgDelta}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono">
                  <span className="text-[10px] text-[#94A3B8]">Luma Shift</span>
                  <p className="mt-1 text-base font-bold text-cyan-300">
                    {activeSample.brightnessDelta}
                  </p>
                </div>
                <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono">
                  <span className="text-[10px] text-[#94A3B8]">Grid Diff</span>
                  <p className="mt-1 text-base font-bold text-amber-300">
                    {activeSample.structuralDiffPercent}%
                  </p>
                </div>
              </div>

              <p className="leading-relaxed text-[#F1F5F9]">
                <strong className="text-emerald-400">Vegetation Change:</strong>{" "}
                {activeSample.vegetationSummary}
              </p>
              <p className="leading-relaxed text-[#F1F5F9]">
                <strong className="text-cyan-400">Water / Land Cover:</strong>{" "}
                {activeSample.waterLandSummary}
              </p>
              <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-amber-300">
                <Sun className="mr-1.5 inline h-3.5 w-3.5" />
                <strong>Lighting & Camera Angle Audit:</strong> {activeSample.confounderNote}
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                <AlertTriangle className="mr-1 inline h-3.5 w-3.5 text-amber-400" />
                {activeSample.limitations}
              </p>
            </div>
          </div>

          {/* Right: Interactive Before / After Photo Pair Workbench (Local ExG Engine) */}
          <div className="space-y-5 xl:col-span-7">
            <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                    Interactive Pair Workbench · Gemini + ExG
                  </span>
                  <h3 className="font-display text-lg font-semibold text-white">
                    Upload Custom Before & After Photographs
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 font-mono text-[10px] text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  CONFOUNDER-AWARE
                </span>
              </div>

              <div className="flex flex-wrap items-end gap-4">
                <label className="flex-1 min-w-[240px] space-y-1.5 text-xs text-[#94A3B8]">
                  <span>Site Context</span>
                  <input
                    value={siteContext}
                    onChange={(e) => setSiteContext(e.target.value)}
                    className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3.5 py-2.5 text-xs text-[#F1F5F9] outline-none focus:border-cyan-400"
                  />
                </label>
                <button
                  type="button"
                  disabled={!beforeFile || !afterFile || isComputing}
                  onClick={handleRunComparison}
                  className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-bold text-[#041017] hover:brightness-110 disabled:opacity-50"
                >
                  {isComputing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                  Run Change Detection
                </button>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <EvidenceUploader
                  label="Baseline Photograph (Older)"
                  file={beforeFile}
                  onFileChange={(f) => setBeforeFile(f)}
                />
                <EvidenceUploader
                  label="Follow-Up Photograph (Newer)"
                  file={afterFile}
                  onFileChange={(f) => setAfterFile(f)}
                />
              </div>

              {compareNotice && (
                <p className="rounded-lg border border-amber-400/40 bg-amber-500/12 px-4 py-2.5 text-xs text-amber-300">
                  {compareNotice}
                </p>
              )}

              {customReport && (
                <div className="rounded-lg border border-cyan-400/35 bg-[#0B1522] p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-[#1E344B] pb-2.5">
                    <span className="font-mono text-[11px] text-cyan-300">
                      {customReport.modelIdentifier} · {customReport.beforeDimensions} →{" "}
                      {customReport.afterDimensions}
                    </span>
                    <span className="rounded border border-amber-400/40 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                      {customReport.changeSignificance}
                    </span>
                  </div>
                  <p className="text-[#F1F5F9]">{customReport.vegetationChangeSummary}</p>
                  <p className="text-[#94A3B8]">{customReport.waterOrLandCoverChange}</p>
                  <p className="text-amber-300">{customReport.lightingWeatherCameraConfounders}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </PageStateBoundary>
    </div>
  );
};
