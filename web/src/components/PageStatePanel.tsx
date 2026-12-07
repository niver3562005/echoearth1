import React from "react";
import { AlertTriangle, LucideIcon, RefreshCw } from "lucide-react";
import { EmptyState } from "./EmptyState";
import { SkeletonCards } from "./LoadingState";

export type ViewStateMode = "ready" | "loading" | "empty" | "error";

interface PageStateSwitcherProps {
  mode: ViewStateMode;
  onChange: (mode: ViewStateMode) => void;
  label?: string;
}

export const PageStateSwitcher: React.FC<PageStateSwitcherProps> = ({
  mode,
  onChange,
  label = "UI State"
}) => {
  const showDevSwitcher =
    typeof window !== "undefined" &&
    (new URLSearchParams(window.location.search).get("devStates") === "1" ||
      window.localStorage.getItem("echoearth_dev_ui_states") === "true" ||
      import.meta.env.VITE_SHOW_DEV_STATE_SWITCHER === "true");

  if (!showDevSwitcher) {
    return null;
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#1E344B] bg-[#0B1522] p-1">
      <span className="px-2 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
        {label}:
      </span>
      {(
        [
          ["ready", "Live Sample"],
          ["loading", "Loading"],
          ["empty", "Empty"],
          ["error", "Error"]
        ] as const
      ).map(([key, text]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          className={`rounded-md px-2.5 py-1 font-mono text-[10px] font-medium transition ${
            mode === key
              ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-[#041017] font-semibold"
              : "text-[#94A3B8] hover:text-white"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
};

interface PageStateBoundaryProps {
  mode: ViewStateMode;
  onReset: () => void;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  errorMessage?: string;
  children: React.ReactNode;
}

export const PageStateBoundary: React.FC<PageStateBoundaryProps> = ({
  mode,
  onReset,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  errorMessage = "Simulated network or telemetry retrieval timeout. Restore sample data or retry.",
  children
}) => {
  if (mode === "loading") {
    return (
      <div className="space-y-4">
        <SkeletonCards count={4} />
      </div>
    );
  }

  if (mode === "empty") {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        action={
          <button
            type="button"
            onClick={onReset}
            className="rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2 text-xs font-bold text-[#041017]"
          >
            Restore Sample Telemetry
          </button>
        }
      />
    );
  }

  if (mode === "error") {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/10 px-6 py-12 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-400/45 bg-[#101E2E] text-rose-300">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h3 className="mt-4 font-display text-base font-semibold text-white">
          Unable to Load Section Telemetry
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-rose-200/90">
          {errorMessage}
        </p>
        <button
          type="button"
          onClick={onReset}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-400/50 bg-[#101E2E] px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry & Restore Sample View
        </button>
      </div>
    );
  }

  return <>{children}</>;
};
