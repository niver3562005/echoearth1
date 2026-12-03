import React from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

const PIPELINE_STEPS = [
  { key: "processing", label: "Evidence Processing", detail: "Inspecting photo dimensions, audio envelope & GPS bounds" },
  { key: "analysis", label: "Gemini AI Analysis", detail: "Sending multimodal payload to FastAPI + Gemini backend" },
  { key: "validation", label: "Evidence Fusion & Validation", detail: "Checking modality conflicts, confidence calibration & conservation proximity" },
  { key: "result", label: "Result Preparation", detail: "Generating audit record and queuing mandatory human review" }
];

export const PipelineLoadingState: React.FC<{ activeStepIndex: number }> = ({
  activeStepIndex
}) => {
  return (
    <div className="rounded-lg border border-[#78A88A]/40 bg-[#172522] p-5">
      <div className="flex items-center justify-between border-b border-[#31433B] pb-3">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-4 w-4 animate-spin text-[#A6D6B5]" />
          <span className="font-mono text-xs uppercase tracking-wider text-[#F0F4EF]">
            Running EchoEarth Intelligence Pipeline
          </span>
        </div>
        <span className="font-mono text-[11px] text-[#78A88A]">LIVE BACKEND REQUEST</span>
      </div>

      <div className="mt-4 space-y-3">
        {PIPELINE_STEPS.map((step, idx) => {
          const isDone = idx < activeStepIndex;
          const isCurrent = idx === activeStepIndex;
          return (
            <div key={step.key} className="flex items-start gap-3">
              <div className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center">
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 text-[#78A88A]" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#D9A65A]" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-[#31433B]" />
                )}
              </div>
              <div>
                <p
                  className={`text-xs font-medium ${
                    isCurrent
                      ? "text-[#F0F4EF]"
                      : isDone
                        ? "text-[#A6D6B5]"
                        : "text-[#A0B1A7]/70"
                  }`}
                >
                  {step.label}
                </p>
                <p className="text-[11px] text-[#A0B1A7]">{step.detail}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SkeletonCards: React.FC<{ count?: number }> = ({ count = 2 }) => (
  <div className="grid gap-3 md:grid-cols-2">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="animate-pulse rounded-lg border border-[#31433B] bg-[#1D2C28] p-4 space-y-3"
      >
        <div className="h-3 w-24 rounded bg-[#253630]" />
        <div className="h-4 w-3/4 rounded bg-[#253630]" />
        <div className="h-3 w-full rounded bg-[#253630]" />
      </div>
    ))}
  </div>
);
