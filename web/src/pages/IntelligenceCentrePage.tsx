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

const PIPELINE_DIAGRAM = [
  { step: "INPUT", title: "Photo + Audio + Text + GPS", sub: "EN / SI / TA community capture" },
  { step: "STAGE 1", title: "Evidence Processing", sub: "Brightness, blur, GPS & audio bars" },
  { step: "STAGE 2", title: "Gemini Extraction", sub: "echoearth-v2.0 structured findings" },
  { step: "STAGE 3", title: "Conservation & Risk", sub: "8 SL reserves + 7d anomaly delta" },
  { step: "STAGE 4", title: "Fusion & Guardrails", sub: "Conflicts & confidence calibration" },
  { step: "STAGE 5", title: "Human Review Gate", sub: "Mandatory volunteer verification" }
];

export const IntelligenceCentrePage: React.FC<IntelligenceCentrePageProps> = ({
  observations,
  onComparePhotos
}) => {
  const [selectedObsId, setSelectedObsId] = useState<string>(observations[0]?.id || "");
  const activeObs = observations.find((o) => o.id === selectedObsId) || observations[0];

  // Before / After Change Detection Studio State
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
      // Fall back honestly to deterministic client-side ExG metrics only (clearly labelled offline!)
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="MODULAR AI ARCHITECTURE"
        title="Intelligence Centre"
        description="Inspect how photographs, acoustic recordings, multilingual descriptions, and Sri Lankan conservation geography fuse into calibrated environmental intelligence."
      />

      {/* Visual Analysis Flow Diagram */}
      <div className="rounded-lg border border-[#31433B] bg-[#172522] p-5">
        <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#78A88A]">
          EchoEarth Environmental Intelligence Pipeline (echoearth-v2.0)
        </p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          {PIPELINE_DIAGRAM.map((node, idx) => (
            <div
              key={node.step}
              className="relative flex flex-col justify-between rounded-md border border-[#31433B] bg-[#1D2C28] p-3"
            >
              <div>
                <span className="font-mono text-[9px] uppercase tracking-wider text-[#A6D6B5]">
                  {node.step}
                </span>
                <h4 className="mt-1 text-xs font-semibold text-[#F0F4EF]">{node.title}</h4>
                <p className="mt-1 text-[11px] leading-snug text-[#A0B1A7]">{node.sub}</p>
              </div>
              {idx < PIPELINE_DIAGRAM.length - 1 && (
                <ArrowRight className="mt-2 hidden h-3.5 w-3.5 self-end text-[#78A88A] lg:block" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Module 1: Multimodal Evidence Fusion */}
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
              <span className="font-mono text-[10px] uppercase text-[#A0B1A7]">
                Inspect Record:
              </span>
              {observations.slice(0, 6).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setSelectedObsId(o.id)}
                  className={`rounded border px-2.5 py-1 font-mono text-[11px] transition ${
                    activeObs.id === o.id
                      ? "border-[#A6D6B5] bg-[#253630] text-[#F0F4EF]"
                      : "border-[#31433B] bg-[#172522] text-[#A0B1A7]"
                  }`}
                >
                  {o.id}
                </button>
              ))}
            </div>

            <div className="rounded-md border border-[#31433B] bg-[#172522] p-4 space-y-3">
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

              <div className="grid gap-3 md:grid-cols-3 text-xs">
                <FindingList title="Visual Findings" items={activeObs.intelligence.imageFindings} />
                <FindingList title="Acoustic Findings" items={activeObs.intelligence.audioFindings} />
                <FindingList title="Text Findings" items={activeObs.intelligence.textFindings} />
              </div>

              {activeObs.intelligence.multimodalConflicts.length > 0 && (
                <div className="rounded border border-[#D9786C]/45 bg-[#D9786C]/10 p-3 text-xs text-[#D9786C]">
                  <strong>Cross-Modality Conflict Flagged:</strong>{" "}
                  {activeObs.intelligence.multimodalConflicts.join(" ")}
                </div>
              )}
            </div>
          </div>
        )}
      </IntelligenceModuleCard>

      {/* Module 2: Environmental Change Detection */}
      <IntelligenceModuleCard
        moduleNumber="MODULE 02"
        title="Environmental Change Detection"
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
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex-1 min-w-[220px] space-y-1 text-[11px] text-[#A0B1A7]">
              <span>Site Context</span>
              <input
                value={siteContext}
                onChange={(e) => setSiteContext(e.target.value)}
                className="w-full rounded-md border border-[#31433B] bg-[#101B19] px-3 py-2 text-xs text-[#F0F4EF]"
              />
            </label>
            <button
              type="button"
              disabled={!beforeFile || !afterFile || isComparing}
              onClick={handleRunChangeDetection}
              className="flex items-center gap-2 rounded-md bg-[#78A88A] px-4 py-2 text-xs font-semibold text-[#101B19] hover:bg-[#A6D6B5] disabled:opacity-50"
            >
              {isComparing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              Compare Before & After Photos
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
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
            <p className="rounded border border-[#D9A65A]/40 bg-[#D9A65A]/10 px-3 py-2 text-xs text-[#D9A65A]">
              {changeError}
            </p>
          )}

          {changeReport && (
            <div className="rounded-md border border-[#78A88A]/40 bg-[#172522] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#31433B] pb-2">
                <span className="font-mono text-[11px] text-[#A6D6B5]">
                  {changeReport.modelIdentifier} · {changeReport.beforeDimensions} -&gt;{" "}
                  {changeReport.afterDimensions}
                </span>
                <span className="rounded border border-[#D9A65A]/40 bg-[#D9A65A]/10 px-2 py-0.5 font-mono text-[10px] text-[#D9A65A]">
                  {changeReport.changeSignificance}
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="rounded border border-[#31433B] bg-[#101B19] p-2.5 font-mono">
                  <span className="text-[10px] text-[#A0B1A7]">Excess-Green (ExG) Delta</span>
                  <p className="mt-1 text-sm font-bold text-[#A6D6B5]">
                    {changeReport.greenCanopyIndexDelta > 0 ? "+" : ""}
                    {changeReport.greenCanopyIndexDelta}
                  </p>
                </div>
                <div className="rounded border border-[#31433B] bg-[#101B19] p-2.5 font-mono">
                  <span className="text-[10px] text-[#A0B1A7]">Brightness Delta</span>
                  <p className="mt-1 text-sm font-bold text-[#F0F4EF]">
                    {changeReport.brightnessDelta} luma
                  </p>
                </div>
                <div className="rounded border border-[#31433B] bg-[#101B19] p-2.5 font-mono">
                  <span className="text-[10px] text-[#A0B1A7]">Grid Pixel Diff</span>
                  <p className="mt-1 text-sm font-bold text-[#D9A65A]">
                    {changeReport.structuralChangePercent}%
                  </p>
                </div>
              </div>

              <p className="text-[#F0F4EF]">
                <strong className="text-[#78A88A]">Vegetation Signal:</strong>{" "}
                {changeReport.vegetationChangeSummary}
              </p>
              <p className="text-[#F0F4EF]">
                <strong className="text-[#78A88A]">Water / Soil Cover:</strong>{" "}
                {changeReport.waterOrLandCoverChange}
              </p>
              <p className="text-[#D9A65A]">
                <strong>Lighting / Weather / Framing Confounders:</strong>{" "}
                {changeReport.lightingWeatherCameraConfounders}
              </p>
            </div>
          )}
        </div>
      </IntelligenceModuleCard>

      {/* Module 3 & 4 Grid: Conservation Intelligence + Acoustic Intelligence */}
      <div className="grid gap-6 lg:grid-cols-2">
        <IntelligenceModuleCard
          moduleNumber="MODULE 03"
          title="Conservation Intelligence"
          description="Connects GPS points to a curated Sri Lankan protected-reserve registry, surfacing ecological sensitivities and buffer context without accusing violations."
          inputEvidence="GPS Coordinates + Curated 8-Reserve Knowledge Base"
          statusLabel="8 VERIFIED RESERVES LOADED"
          qualitySummary="Deterministic Haversine Buffer (5 km Core / 10 km Peripheral)"
          limitations="Approximate reserve centroids; authoritative park boundaries remain with Dept. of Wildlife Conservation & Forest Dept."
          supportingCount={SRI_LANKA_PROTECTED_ZONES.length}
          icon={Trees}
        >
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {SRI_LANKA_PROTECTED_ZONES.map((z) => (
              <div
                key={z.name}
                className="rounded-md border border-[#31433B] bg-[#172522] p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F0F4EF]">{z.name}</span>
                  <span className="font-mono text-[10px] text-[#A6D6B5]">{z.district}</span>
                </div>
                <p className="text-[11px] text-[#78A88A]">{z.designation}</p>
                <p className="text-[11px] text-[#A0B1A7]">{z.habitatSummary}</p>
                <p className="text-[10px] text-[#D9A65A]">Guidance: {z.reportingGuidance}</p>
              </div>
            ))}
          </div>
        </IntelligenceModuleCard>

        <IntelligenceModuleCard
          moduleNumber="MODULE 04"
          title="Acoustic Intelligence"
          description="Analyzes acoustic recordings for machinery, avian calls, or nocturnal impulses, displaying normalized energy envelopes and masking uncertainties."
          inputEvidence="Microphone / Uploaded Audio + Envelope Bar Telemetry"
          statusLabel={`${acousticObs.length} AUDIO RECORDS ANALYSED`}
          qualitySummary="16-Band Energy Envelope Visualization"
          limitations="Single-microphone field recordings cannot isolate wind or background insect chorus without human inspection."
          supportingCount={acousticObs.length}
          icon={AudioLines}
        >
          <div className="space-y-3">
            {acousticObs.slice(0, 3).map((obs) => (
              <div
                key={obs.id}
                className="rounded-md border border-[#31433B] bg-[#172522] p-3 text-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-[#A6D6B5]">
                    {obs.id} · {obs.audioDurationSec ?? 15}s
                  </span>
                  <span className="font-mono text-[10px] text-[#A0B1A7]">{obs.siteName}</span>
                </div>
                {obs.intelligence.acousticEnergyBars.length > 0 && (
                  <div className="flex h-10 items-end gap-1 rounded border border-[#31433B] bg-[#101B19] px-2 py-1.5">
                    {obs.intelligence.acousticEnergyBars.map((bar, idx) => (
                      <div
                        key={idx}
                        className="flex-1 rounded-sm bg-[#A6D6B5]"
                        style={{ height: `${bar}%` }}
                      />
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-[#F0F4EF]">
                  {obs.intelligence.audioFindings.join(" · ") || obs.evidenceSummary}
                </p>
              </div>
            ))}

            <div className="flex items-center gap-2 rounded border border-[#31433B] bg-[#101B19] px-3 py-2 text-[11px] text-[#A0B1A7]">
              <ShieldCheck className="h-4 w-4 flex-shrink-0 text-[#78A88A]" />
              <span>
                Audio records without visual corroboration are automatically held at moderate or
                low certainty until verified.
              </span>
            </div>
          </div>
        </IntelligenceModuleCard>
      </div>
    </div>
  );
};

const FindingList: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div className="rounded border border-[#31433B] bg-[#101B19] p-3">
    <span className="font-mono text-[10px] uppercase text-[#78A88A]">{title}</span>
    {items.length === 0 ? (
      <p className="mt-1.5 text-[11px] text-[#A0B1A7]">No specific signals logged.</p>
    ) : (
      <ul className="mt-1.5 space-y-1 text-[11px] text-[#F0F4EF]">
        {items.map((item, idx) => (
          <li key={idx}>• {item}</li>
        ))}
      </ul>
    )}
  </div>
);
