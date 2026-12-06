import React, { useMemo, useState } from "react";
import { AudioLines, Clock, ShieldCheck, Volume2 } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import {
  PageStateBoundary,
  PageStateSwitcher,
  ViewStateMode
} from "../components/PageStatePanel";
import { CategoryPill, OriginBadge } from "../components/StatusIndicator";
import { ObservationRecord } from "../types";

interface AcousticEventTimestamp {
  windowLabel: string;
  sourceGuess: string;
  frequencyBand: string;
  confidenceNote: string;
}

const SAMPLE_TIMESTAMPS_BY_ID: Record<string, AcousticEventTimestamp[]> = {
  "OBS-SL-001": [
    {
      windowLabel: "00:02 – 00:07",
      sourceGuess: "Intermittent low-RPM diesel harmonic pulse",
      frequencyBand: "90 – 140 Hz",
      confidenceNote: "Repeated engine idle signature"
    },
    {
      windowLabel: "00:08 – 00:13",
      sourceGuess: "Hydraulic throttle ramp + distant road echo",
      frequencyBand: "110 – 260 Hz",
      confidenceNote: "Masking wind rustle present"
    },
    {
      windowLabel: "00:14 – 00:18",
      sourceGuess: "Canopy bird alarm call overlay",
      frequencyBand: "2.4 – 4.1 kHz",
      confidenceNote: "Natural forest edge soundscape"
    }
  ],
  "OBS-SL-003": [
    {
      windowLabel: "00:01 – 00:09",
      sourceGuess: "Waterbird dawn vocalizations & wing splash",
      frequencyBand: "1.8 – 4.6 kHz",
      confidenceNote: "Consistent with coastal lagoon colony"
    },
    {
      windowLabel: "00:10 – 00:22",
      sourceGuess: "Calm brackish tidal lap against mangrove roots",
      frequencyBand: "180 – 650 Hz",
      confidenceNote: "No mechanical motor detected"
    }
  ],
  "OBS-SL-004": [
    {
      windowLabel: "00:03 – 00:15",
      sourceGuess: "Sharp metallic percussive strikes (every 4s)",
      frequencyBand: "750 Hz – 2.2 kHz",
      confidenceNote: "Masked by 3–5 kHz insect chorus"
    },
    {
      windowLabel: "00:16 – 00:30",
      sourceGuess: "Dense nocturnal cricket & frog chorus",
      frequencyBand: "3.2 – 5.8 kHz",
      confidenceNote: "Requires daytime ground verification"
    }
  ],
  "OBS-SL-006": [
    {
      windowLabel: "00:00 – 00:14",
      sourceGuess: "Sustained hydraulic pump & tracked transit hum",
      frequencyBand: "85 – 130 Hz",
      confidenceNote: "Matches OBS-SL-001 Kudawa spectral profile"
    }
  ]
};

export const AcousticIntelligencePage: React.FC<{
  observations: ObservationRecord[];
  onInspectObservation: (obs: ObservationRecord) => void;
}> = ({ observations, onInspectObservation }) => {
  const [viewMode, setViewMode] = useState<ViewStateMode>("ready");
  const audioRecords = useMemo(() => observations.filter((o) => o.hasAudio), [observations]);
  const [selectedId, setSelectedId] = useState<string>(audioRecords[0]?.id || "");
  const activeObs = audioRecords.find((o) => o.id === selectedId) || audioRecords[0];

  const events = activeObs
    ? SAMPLE_TIMESTAMPS_BY_ID[activeObs.id] || [
        {
          windowLabel: `00:00 – 00:${String(activeObs.audioDurationSec ?? 12).padStart(2, "0")}`,
          sourceGuess: activeObs.intelligence.audioFindings[0] || "Field ambient acoustic envelope",
          frequencyBand: "120 Hz – 3.5 kHz",
          confidenceNote: "Stage 1 normalized 16-band energy profile"
        }
      ]
    : [];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ENVIRONMENTAL ACOUSTIC INTELLIGENCE"
        title="Acoustic Spectrogram & Sound Events"
        description="Inspect extracted environmental sound-event timestamps, multi-band spectrogram visualizers, and recurring corridor acoustic signatures across Sri Lanka."
        actions={<PageStateSwitcher mode={viewMode} onChange={setViewMode} />}
      />

      <PageStateBoundary
        mode={viewMode}
        onReset={() => setViewMode("ready")}
        emptyIcon={AudioLines}
        emptyTitle="No acoustic recordings in active filter"
        emptyDescription="Submit an observation with microphone or uploaded audio to inspect spectrograms and event timestamps."
      >
        {activeObs && (
          <div className="grid gap-6 xl:grid-cols-12">
            {/* Left: Audio Sample List */}
            <aside className="space-y-3 xl:col-span-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-violet-400">
                Recorded Audio Streams ({audioRecords.length})
              </p>
              <div className="space-y-2.5">
                {audioRecords.map((obs) => {
                  const active = obs.id === activeObs.id;
                  return (
                    <button
                      key={obs.id}
                      type="button"
                      onClick={() => setSelectedId(obs.id)}
                      className={`w-full rounded-xl border p-4 text-left transition ${
                        active
                          ? "border-violet-400 bg-[#16293E] shadow-md"
                          : "border-[#1E344B] bg-[#101E2E] hover:border-violet-400/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-violet-300">
                          {obs.id} · {obs.audioDurationSec ?? 15}s
                        </span>
                        <OriginBadge origin={obs.dataOrigin} />
                      </div>
                      <p className="mt-1.5 line-clamp-1 text-xs font-semibold text-[#F1F5F9]">
                        {obs.title}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <CategoryPill category={obs.category} compact />
                        <span className="font-mono text-[10px] text-[#94A3B8]">{obs.siteName}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right: Spectrogram Matrix + Timestamp Segments */}
            <div className="space-y-6 xl:col-span-8">
              <div className="rounded-xl border border-[#1E344B] bg-[#101E2E] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E344B] pb-4">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-violet-400">
                      Spectral Intensity Matrix · {activeObs.id}
                    </span>
                    <h2 className="mt-1 font-display text-lg font-semibold text-white">
                      {activeObs.siteName} ({activeObs.district})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectObservation(activeObs)}
                    className="rounded-lg border border-cyan-400/40 bg-cyan-500/12 px-3.5 py-2 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                  >
                    Open in Review Queue →
                  </button>
                </div>

                {/* Multi-Band Spectrogram Grid (Derived deterministically from acousticEnergyBars) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#94A3B8]">
                    <span>HIGH BAND (2–6 kHz · Avian / Insects)</span>
                    <span>LOW BAND (60–250 Hz · Machinery / Water)</span>
                  </div>
                  <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1 rounded-xl border border-[#1E344B] bg-[#060D16] p-4">
                    {(activeObs.intelligence.acousticEnergyBars.length > 0
                      ? activeObs.intelligence.acousticEnergyBars
                      : [28, 42, 54, 60, 48, 39, 63, 70, 52, 44, 61, 68, 49, 36, 30, 22]
                    ).map((val, colIdx) => (
                      <div key={colIdx} className="flex flex-col gap-1">
                        {[0.35, 0.55, 0.78, 0.95, 1.0].map((bandWeight, rowIdx) => {
                          const intensity = Math.min(100, Math.round(val * bandWeight));
                          const bg =
                            intensity > 72
                              ? "bg-amber-400"
                              : intensity > 52
                                ? "bg-violet-400"
                                : intensity > 32
                                  ? "bg-cyan-400"
                                  : "bg-[#16293E]";
                          return (
                            <div
                              key={rowIdx}
                              title={`Segment ${colIdx + 1} · Band ${5 - rowIdx} · ${intensity}% energy`}
                              className={`h-5 rounded-sm transition-opacity ${bg}`}
                              style={{ opacity: Math.max(0.22, intensity / 100) }}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Extracted Sound-Event Timestamps */}
                <div className="space-y-3">
                  <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                    <Clock className="h-3.5 w-3.5" />
                    Extracted Sound-Event Timestamps
                  </span>
                  <div className="grid gap-3 md:grid-cols-2">
                    {events.map((ev, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[#1E344B] bg-[#0B1522] p-4 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="font-semibold text-violet-300">{ev.windowLabel}</span>
                          <span className="text-cyan-300">{ev.frequencyBand}</span>
                        </div>
                        <p className="font-medium text-white">
                          <Volume2 className="mr-1.5 inline h-3.5 w-3.5 text-emerald-400" />
                          {ev.sourceGuess}
                        </p>
                        <p className="text-[11px] text-[#94A3B8]">{ev.confidenceNote}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
                  <ShieldCheck className="h-4 w-4 flex-shrink-0" />
                  <span>{activeObs.limitations}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </PageStateBoundary>
    </div>
  );
};
