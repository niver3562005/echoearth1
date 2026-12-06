import React, { useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Camera,
  GitCompare,
  Layers,
  Loader2,
  ShieldCheck,
  Trees
} from "lucide-react";
import { EvidenceUploader } from "../components/EvidenceUploader";
import { IntelligenceModuleCard } from "../components/IntelligenceModuleCard";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import {
  ConsistencyBadge,
  OriginBadge,
  QualityBadge
} from "../components/StatusIndicator";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import { computeClientChangeMetrics } from "../data/intelligence";
import { ChangeDetectionReport, ObservationRecord } from "../types";

interface IntelligenceCentrePageProps {
  observations: ObservationRecord[];
  onComparePhotos: (params: {
    siteContext: string;
    beforeFile: File;
    afterFile: File;
  }) => Promise<ChangeDetectionReport>;
}

type ModuleTab = "all" | "fusion" | "change" | "conservation" | "acoustics";

const PIPELINE_DIAGRAM = [
  { step: "INPUT", title: "Photo + Audio + Text + GPS", sub: "EN / SI / TA community capture", color: "text-sky-400" },
  { step: "STAGE 1", title: "Evidence Processing", sub: "Brightness, blur, GPS & audio bars", color: "text-cyan-400" },
  { step: "STAGE 2", title: "Gemini Extraction", sub: "echoearth-v2.0 structured findings", color: "text-emerald-400" },
  { step: "STAGE 3", title: "Conservation & Risk", sub: "8 SL reserves + 7d anomaly delta", color: "text-teal-300" },
  { step: "STAGE 4", title: "Fusion & Guardrails", sub: "Conflicts & confidence calibration", color: "text-violet-400" },
  { step: "STAGE 5", title: "Human Review Gate", sub: "Mandatory volunteer verification", color: "text-amber-400" }
];

export const IntelligenceCentrePage: React.FC<IntelligenceCentrePageProps> = ({
  observations,
  onComparePhotos
}) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const [activeTab, setActiveTab] = useState<ModuleTab>("all");
  const [selectedObsId, setSelectedObsId] = useState<string>(observations[0]?.id || "");
  const activeObs = observations.find((o) => o.id === selectedObsId) || observations[0];

  const [siteContext, setSiteContext] = useState("Sinharaja Kudawa Trail");
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [isComparing, setIsComparing] = useState(false);
  const [changeReport, setChangeReport] = useState<ChangeDetectionReport | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);

  const acousticObs = observations.filter((o) => o.hasAudio);

  const handleRunChangeDetection = async () => {
    if (!beforeFile || !afterFile) return;
    setIsComparing(true);
    setChangeError(null);
    try {
      const report = await onComparePhotos({
        siteContext,
        beforeFile,
        afterFile
      });
      setChangeReport(report);
    } catch (err) {
      const local = await computeClientChangeMetrics(beforeFile, afterFile);
      setChangeReport({
        siteContext,
        modelIdentifier: "deterministic-exg-local-only (backend offline)",
        schemaVersion: "echoearth-v2.0",
        vegetationChangeSummary:
          local.greenCanopyIndexDelta < -0.05
            ? `Deterministic Excess-Green (ExG) index shifted by ${local.greenCanopyIndexDelta}, indicating reduced green pixel prominence in the follow-up frame.`
            : local.greenCanopyIndexDelta > 0.05
              ? `Deterministic ExG index increased by +${local.greenCanopyIndexDelta}, showing higher green foliage prominence.`
              : `Minimal Excess-Green (ExG) index change (${local.greenCanopyIndexDelta}).`,
        waterOrLandCoverChange: `Structural pixel difference across 24x24 grid: ${local.structuralChangePercent}%.`,
        lightingWeatherCameraConfounders: `Mean brightness shifted by ${local.brightnessDelta} luma units. Verify whether sunlight, cloud cover, or camera framing accounts for pixel differences.`,
        changeSignificance:
          local.structuralChangePercent >= 45 ? "MODERATE_VISUAL_SHIFT" : "MINIMAL",
        limitations:
          "FastAPI + Gemini visual comparison was unavailable; showing deterministic ExG pixel metrics only.",
        beforeDimensions: local.beforeDimensions,
        afterDimensions: local.afterDimensions,
        greenCanopyIndexDelta: local.greenCanopyIndexDelta,
        brightnessDelta: local.brightnessDelta,
        structuralChangePercent: local.structuralChangePercent,
        latencyMs: 0,
        isLiveGemini: false,
        requiresHumanReview: true
      });
      setChangeError(
        err instanceof Error
          ? `Live Gemini comparison unavailable (${err.message}); showing deterministic pixel/ExG metrics only.`
          : null
      );
    } finally {
      setIsComparing(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="MODULAR AI ARCHITECTURE"
        title="Intelligence Centre"
        description="Inspect each specialized stage of the EchoEarth pipeline: multimodal fusion, before-and-after change detection, Sri Lanka conservation context, and acoustic envelopes."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={Layers}
        emptyTitle="No intelligence records available"
        emptyDescription="Restore sample records or clear your search filter to inspect the 6-stage EchoEarth pipeline."
      >
        <div className="space-y-8">

      {/* Visual Pipeline Architecture Diagram */}
      <div className="rounded-xl border border-[#1E344B] bg-[#0B1522] p-6">
        <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.14em] text-cyan-400">
          EchoEarth Environmental Intelligence Pipeline (echoearth-v2.0)
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {PIPELINE_DIAGRAM.map((node, idx) => (
            <div
              key={node.step}
              className="relative flex flex-col justify-between rounded-xl border border-[#1E344B] bg-[#101E2E] p-4"
            >
              <div>
                <span className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${node.color}`}>
                  {node.step}
                </span>
                <h4 className="mt-1.5 text-xs font-semibold text-[#F1F5F9]">{node.title}</h4>
                <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">{node.sub}</p>
              </div>
              {idx < PIPELINE_DIAGRAM.length - 1 && (
                <ArrowRight className="mt-3 hidden h-3.5 w-3.5 self-end text-cyan-400/70 xl:block" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Uncrowded Module Focus Filter */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", "All Intelligence Modules"],
            ["fusion", "01 · Multimodal Fusion"],
            ["change", "02 · Before / After Change Studio"],
            ["conservation", "03 · Sri Lanka Conservation Registry"],
            ["acoustics", "04 · Acoustic Intelligence"]
          ] as const
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg border px-4 py-2 text-xs font-medium transition ${
              activeTab === tab
                ? "border-cyan-400 bg-cyan-500/15 text-cyan-200"
                : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(activeTab === "all" || activeTab === "fusion") && (
        <IntelligenceModuleCard
          moduleNumber="MODULE 01"
          title="Multimodal Evidence Fusion"
          description="Evaluates photo, audio, text, and GPS together, flagging modality contradictions and separating classification confidence from objective evidence quality."
          inputEvidence="Photo exposure/resolution + Audio envelope + Multilingual text + GPS"
          statusLabel={
            activeObs
              ? activeObs.intelligence.multimodalConsistencyStatus
              : "AWAITING OBSERVATIONS"
          }
          statusTone={
            activeObs?.intelligence.multimodalConsistencyStatus === "CONTRADICTORY"
              ? "coral"
              : "forest"
          }
          qualitySummary={
            activeObs
              ? `${activeObs.intelligence.evidenceQualityScore}% (${activeObs.intelligence.evidenceQualityRating})`
              : "N/A"
          }
          limitations="AI calibration reduces confidence whenever visual or acoustic quality is degraded or missing."
          supportingCount={observations.length}
          icon={Layers}
        >
          {activeObs && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-[#94A3B8]">
                  Inspect Record:
                </span>
                {observations.slice(0, 6).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setSelectedObsId(o.id)}
                    className={`rounded-md border px-3 py-1 font-mono text-[11px] transition ${
                      activeObs.id === o.id
                        ? "border-cyan-400 bg-[#16293E] text-white"
                        : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8]"
                    }`}
                  >
                    {o.id}
                  </button>
                ))}
              </div>

              <div className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <OriginBadge origin={activeObs.dataOrigin} />
                    <ConsistencyBadge
                      status={activeObs.intelligence.multimodalConsistencyStatus}
                    />
                  </div>
                  <QualityBadge
                    rating={activeObs.intelligence.evidenceQualityRating}
                    score={activeObs.intelligence.evidenceQualityScore}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3 text-xs">
                  <FindingList title="Visual Findings" items={activeObs.intelligence.imageFindings} accent="text-emerald-400" />
                  <FindingList title="Acoustic Findings" items={activeObs.intelligence.audioFindings} accent="text-violet-400" />
                  <FindingList title="Text Findings" items={activeObs.intelligence.textFindings} accent="text-cyan-400" />
                </div>

                {activeObs.intelligence.multimodalConflicts.length > 0 && (
                  <div className="rounded-lg border border-rose-400/45 bg-rose-500/12 p-3.5 text-xs text-rose-300">
                    <strong>Cross-Modality Conflict Flagged:</strong>{" "}
                    {activeObs.intelligence.multimodalConflicts.join(" ")}
                  </div>
                )}
              </div>
            </div>
          )}
        </IntelligenceModuleCard>
      )}

      {(activeTab === "all" || activeTab === "change") && (
        <IntelligenceModuleCard
          moduleNumber="MODULE 02"
          title="Environmental Change Detection Studio"
          description="Compares older baseline and newer follow-up photographs to surface vegetation, water, or land-cover shifts while explicitly isolating lighting, weather, and angle confounders."
          inputEvidence="Before Photograph + After Photograph + Site Context"
          statusLabel={
            changeReport
              ? `${changeReport.changeSignificance} (${changeReport.isLiveGemini ? "LIVE GEMINI" : "LOCAL EXG"})`
              : "READY FOR PAIR COMPARISON"
          }
          statusTone={changeReport && !changeReport.isLiveGemini ? "amber" : "forest"}
          qualitySummary={
            changeReport
              ? `ExG Delta: ${changeReport.greenCanopyIndexDelta} · Structural Diff: ${changeReport.structuralChangePercent}%`
              : "Upload two field photographs to compute Excess-Green (ExG) & visual delta"
          }
          limitations="Ground-level smartphone pairs are not orthorectified satellite imagery; sun angle and framing must be audited."
          supportingCount={changeReport ? 1 : 0}
          icon={GitCompare}
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-end gap-4">
              <label className="flex-1 min-w-[240px] space-y-1.5 text-xs text-[#94A3B8]">
                <span>Site Context</span>
                <input
                  value={siteContext}
                  onChange={(e) => setSiteContext(e.target.value)}
                  className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3.5 py-2.5 text-xs text-[#F1F5F9]"
                />
              </label>
              <button
                type="button"
                disabled={!beforeFile || !afterFile || isComparing}
                onClick={handleRunChangeDetection}
                className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 py-2.5 text-xs font-bold text-[#041017] hover:brightness-110 disabled:opacity-50"
              >
                {isComparing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                Compare Before & After Photos
              </button>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <EvidenceUploader
                label="Baseline Photo (Older)"
                file={beforeFile}
                onFileChange={(f) => setBeforeFile(f)}
              />
              <EvidenceUploader
                label="Follow-Up Photo (Newer)"
                file={afterFile}
                onFileChange={(f) => setAfterFile(f)}
              />
            </div>

            {changeError && (
              <p className="rounded-lg border border-amber-400/40 bg-amber-500/12 px-4 py-2.5 text-xs text-amber-300">
                {changeError}
              </p>
            )}

            {changeReport && (
              <div className="rounded-lg border border-cyan-400/35 bg-[#0B1522] p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E344B] pb-3">
                  <span className="font-mono text-[11px] text-cyan-300">
                    {changeReport.modelIdentifier} · {changeReport.beforeDimensions} -&gt;{" "}
                    {changeReport.afterDimensions}
                  </span>
                  <span className="rounded border border-amber-400/40 bg-amber-500/12 px-2.5 py-0.5 font-mono text-[10px] text-amber-300">
                    {changeReport.changeSignificance}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono">
                    <span className="text-[10px] text-[#94A3B8]">Excess-Green (ExG) Delta</span>
                    <p className="mt-1 text-base font-bold text-emerald-300">
                      {changeReport.greenCanopyIndexDelta > 0 ? "+" : ""}
                      {changeReport.greenCanopyIndexDelta}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono">
                    <span className="text-[10px] text-[#94A3B8]">Brightness Delta</span>
                    <p className="mt-1 text-base font-bold text-cyan-300">
                      {changeReport.brightnessDelta} luma
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-3 font-mono">
                    <span className="text-[10px] text-[#94A3B8]">Grid Pixel Diff</span>
                    <p className="mt-1 text-base font-bold text-amber-300">
                      {changeReport.structuralChangePercent}%
                    </p>
                  </div>
                </div>

                <p className="leading-relaxed text-[#F1F5F9]">
                  <strong className="text-emerald-400">Vegetation Signal:</strong>{" "}
                  {changeReport.vegetationChangeSummary}
                </p>
                <p className="leading-relaxed text-[#F1F5F9]">
                  <strong className="text-cyan-400">Water / Soil Cover:</strong>{" "}
                  {changeReport.waterOrLandCoverChange}
                </p>
                <p className="leading-relaxed text-amber-300">
                  <strong>Lighting / Weather / Framing Confounders:</strong>{" "}
                  {changeReport.lightingWeatherCameraConfounders}
                </p>
              </div>
            )}
          </div>
        </IntelligenceModuleCard>
      )}

      {(activeTab === "all" || activeTab === "conservation" || activeTab === "acoustics") && (
        <div
          className={`grid gap-6 ${
            activeTab === "all" ? "xl:grid-cols-2" : "grid-cols-1"
          }`}
        >
          {(activeTab === "all" || activeTab === "conservation") && (
            <IntelligenceModuleCard
              moduleNumber="MODULE 03"
              title="Sri Lanka Conservation Registry"
              description="Connects GPS points to a curated 8-reserve conservation registry, surfacing ecological sensitivities and buffer context without accusing violations."
              inputEvidence="GPS Coordinates + Curated 8-Reserve Knowledge Base"
              statusLabel="8 VERIFIED RESERVES LOADED"
              qualitySummary="Deterministic Haversine Buffer (5 km Core / 10 km Peripheral)"
              limitations="Approximate reserve centroids; authoritative boundaries remain with Dept. of Wildlife Conservation & Forest Dept."
              supportingCount={SRI_LANKA_PROTECTED_ZONES.length}
              icon={Trees}
            >
              <div className="grid gap-3 md:grid-cols-2">
                {SRI_LANKA_PROTECTED_ZONES.map((z) => (
                  <div
                    key={z.name}
                    className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F1F5F9]">{z.name}</span>
                      <span className="font-mono text-[10px] text-cyan-300">{z.district}</span>
                    </div>
                    <p className="text-[11px] text-emerald-400">{z.designation}</p>
                    <p className="leading-relaxed text-[11px] text-[#94A3B8]">{z.habitatSummary}</p>
                    <p className="text-[11px] text-amber-300">Guidance: {z.reportingGuidance}</p>
                  </div>
                ))}
              </div>
            </IntelligenceModuleCard>
          )}

          {(activeTab === "all" || activeTab === "acoustics") && (
            <IntelligenceModuleCard
              moduleNumber="MODULE 04"
              title="Acoustic Intelligence"
              description="Analyzes acoustic recordings for machinery, avian calls, or nocturnal impulses, displaying normalized 16-band energy envelopes and masking uncertainties."
              inputEvidence="Microphone / Uploaded Audio + Envelope Bar Telemetry"
              statusLabel={`${acousticObs.length} AUDIO RECORDS ANALYSED`}
              qualitySummary="16-Band Energy Envelope Visualization"
              limitations="Single-microphone field recordings cannot isolate wind or background insect chorus without human inspection."
              supportingCount={acousticObs.length}
              icon={AudioLines}
            >
              <div className="space-y-4">
                {acousticObs.slice(0, 4).map((obs) => (
                  <div
                    key={obs.id}
                    className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-violet-300">
                        {obs.id} · {obs.audioDurationSec ?? 15}s
                      </span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">{obs.siteName}</span>
                    </div>
                    {obs.intelligence.acousticEnergyBars.length > 0 && (
                      <div className="flex h-12 items-end gap-1 rounded-md border border-[#1E344B] bg-[#060D16] px-2.5 py-2">
                        {obs.intelligence.acousticEnergyBars.map((bar, idx) => (
                          <div
                            key={idx}
                            className="flex-1 rounded-sm bg-gradient-to-t from-violet-500 to-cyan-400"
                            style={{ height: `${bar}%` }}
                          />
                        ))}
                      </div>
                    )}
                    <p className="leading-relaxed text-[#F1F5F9]">
                      {obs.intelligence.audioFindings.join(" · ") || obs.evidenceSummary}
                    </p>
                  </div>
                ))}

                <div className="flex items-center gap-2.5 rounded-lg border border-[#1E344B] bg-[#060D16] px-4 py-3 text-xs text-[#94A3B8]">
                  <ShieldCheck className="h-4 w-4 flex-shrink-0 text-emerald-400" />
                  <span>
                    Audio records without visual corroboration are automatically held at moderate or
                    low certainty until verified.
                  </span>
                </div>
              </div>
            </IntelligenceModuleCard>
          )}
        </div>
      )}
        </div>
      </PageStateBoundary>
    </div>
  );
};

const FindingList: React.FC<{ title: string; items: string[]; accent: string }> = ({
  title,
  items,
  accent
}) => (
  <div className="rounded-lg border border-[#1E344B] bg-[#060D16] p-4">
    <span className={`font-mono text-[10px] uppercase tracking-wider ${accent}`}>{title}</span>
    {items.length === 0 ? (
      <p className="mt-2 text-xs text-[#94A3B8]">No specific signals logged.</p>
    ) : (
      <ul className="mt-2 space-y-1.5 text-xs text-[#F1F5F9]">
        {items.map((item, idx) => (
          <li key={idx}>• {item}</li>
        ))}
      </ul>
    )}
  </div>
);
