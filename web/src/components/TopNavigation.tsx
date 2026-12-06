import React, { useEffect, useRef, useState } from "react";
import { Bell, Download, Menu, Plus, Search, ShieldCheck, X } from "lucide-react";
import { ActivityNotification } from "../data/insightsEngine";
import { ObservationRecord } from "../types";
import { NavRoute } from "./AppSidebar";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface TopNavigationProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingObservations: ObservationRecord[];
  activityFeed: ActivityNotification[];
  observations: ObservationRecord[];
  onOpenMenu: () => void;
  onNavigate: (route: NavRoute) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

export const TopNavigation: React.FC<TopNavigationProps> = ({
  searchQuery,
  onSearchChange,
  pendingObservations,
  activityFeed,
  observations,
  onOpenMenu,
  onNavigate,
  onInspectObservation
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen]);

  const badgeCount = pendingObservations.length > 0 ? pendingObservations.length : activityFeed.length;

  return (
    <header className="sticky top-0 z-20 border-b border-[#1E344B] bg-[#060D16]/88 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1680px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10 xl:px-12">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            onClick={onOpenMenu}
            className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg border border-[#1E344B] bg-[#101E2E] text-[#F1F5F9] hover:bg-[#16293E] lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="relative w-full max-w-lg">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400/80" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search site, ID, reserve, Sinhala / Tamil / English..."
              className="w-full rounded-lg border border-[#1E344B] bg-[#0B1522] py-2 pl-9 pr-8 text-xs text-[#F1F5F9] placeholder-[#94A3B8]/70 outline-none transition focus:border-cyan-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#94A3B8] hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2.5">
          {installPrompt && (
            <button
              type="button"
              onClick={async () => {
                await installPrompt.prompt();
                await installPrompt.userChoice;
                setInstallPrompt(null);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}

          <div className="hidden items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] text-emerald-300 sm:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>HUMAN-GATED AI</span>
          </div>

          <div className="relative" ref={popoverRef}>
            <button
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#1E344B] bg-[#101E2E] text-[#F1F5F9] transition hover:border-cyan-400/60"
              aria-label="Activity and notifications"
            >
              <Bell className="h-4 w-4 text-cyan-300" />
              {badgeCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[10px] font-bold text-[#041017]">
                  {badgeCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#1E344B] bg-[#101E2E] p-3.5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#1E344B] pb-2.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-white">
                    Activity &amp; Notifications
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate("insights");
                      }}
                      className="text-[11px] font-medium text-emerald-300 hover:underline"
                    >
                      All Activity
                    </button>
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate("review");
                      }}
                      className="text-[11px] font-medium text-cyan-300 hover:underline"
                    >
                      Queue ({pendingObservations.length})
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 max-h-72 space-y-2 overflow-y-auto">
                  {activityFeed.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#94A3B8]">
                      No notifications enabled or logged yet.
                    </p>
                  ) : (
                    activityFeed.slice(0, 6).map((item) => {
                      const linkedObs = item.observationId
                        ? observations.find((o) => o.id === item.observationId) || null
                        : null;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setNotifOpen(false);
                            if (linkedObs) {
                              onInspectObservation(linkedObs);
                            } else if (item.type === "AI_ANALYSIS") {
                              onNavigate("evidence");
                            } else {
                              onNavigate("insights");
                            }
                          }}
                          className="block w-full rounded-lg border border-[#1E344B] bg-[#0B1522] p-2.5 text-left transition hover:border-cyan-400/60"
                        >
                          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                            <span
                              className={
                                item.tone === "ok"
                                  ? "text-emerald-300"
                                  : item.tone === "warn"
                                    ? "text-amber-300"
                                    : "text-cyan-300"
                              }
                            >
                              {item.badgeLabel}
                            </span>
                            <span className="text-[#64748B]">
                              {item.timestampIso.slice(11, 16)}Z
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-1 text-xs font-medium text-[#F1F5F9]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-[#94A3B8]">
                            {item.detail}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => onNavigate("submit")}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 px-3.5 py-2 text-xs font-bold text-[#041017] shadow-md transition hover:brightness-110"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Submit Observation</span>
            <span className="sm:hidden">Submit</span>
          </button>
        </div>
      </div>
    </header>
  );
};
