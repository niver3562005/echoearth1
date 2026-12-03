import React, { useEffect, useRef, useState } from "react";
import { Bell, Menu, Plus, Search, ShieldCheck, X } from "lucide-react";
import { ObservationRecord } from "../types";
import { NavRoute } from "./AppSidebar";

interface TopNavigationProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  pendingObservations: ObservationRecord[];
  onOpenMenu: () => void;
  onNavigate: (route: NavRoute) => void;
  onInspectObservation: (obs: ObservationRecord) => void;
}

export const TopNavigation: React.FC<TopNavigationProps> = ({
  searchQuery,
  onSearchChange,
  pendingObservations,
  onOpenMenu,
  onNavigate,
  onInspectObservation
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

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

  return (
    <header className="sticky top-0 z-20 border-b border-[#31433B] bg-[#101B19]/92 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            onClick={onOpenMenu}
            className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md border border-[#31433B] bg-[#1D2C28] text-[#F0F4EF] hover:bg-[#253630] lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A0B1A7]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search site, ID, reserve, Sinhala / Tamil / English..."
              className="w-full rounded-md border border-[#31433B] bg-[#172522] py-2 pl-9 pr-8 text-xs text-[#F0F4EF] placeholder-[#A0B1A7]/70 outline-none transition focus:border-[#78A88A]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#A0B1A7] hover:text-[#F0F4EF]"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2.5">
          <div className="hidden items-center gap-1.5 rounded-md border border-[#31433B] bg-[#172522] px-2.5 py-1.5 font-mono text-[11px] text-[#A6D6B5] sm:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-[#78A88A]" />
            <span>HUMAN-GATED AI</span>
          </div>

          <div className="relative" ref={popoverRef}>
            <button
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex h-9 w-9 items-center justify-center rounded-md border border-[#31433B] bg-[#1D2C28] text-[#F0F4EF] transition hover:border-[#78A88A]"
              aria-label="Pending review notifications"
            >
              <Bell className="h-4 w-4" />
              {pendingObservations.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D9A65A] px-1 font-mono text-[10px] font-bold text-[#101B19]">
                  {pendingObservations.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-[#31433B] bg-[#1D2C28] p-3 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#31433B] pb-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#F0F4EF]">
                    Pending Human Reviews
                  </span>
                  <button
                    onClick={() => {
                      setNotifOpen(false);
                      onNavigate("review");
                    }}
                    className="text-[11px] font-medium text-[#A6D6B5] hover:underline"
                  >
                    Open Queue
                  </button>
                </div>
                <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
                  {pendingObservations.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#A0B1A7]">
                      All observations reviewed.
                    </p>
                  ) : (
                    pendingObservations.slice(0, 5).map((obs) => (
                      <button
                        key={obs.id}
                        onClick={() => {
                          setNotifOpen(false);
                          onInspectObservation(obs);
                        }}
                        className="block w-full rounded-md border border-[#31433B] bg-[#172522] p-2.5 text-left transition hover:border-[#78A88A]"
                      >
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#D9A65A]">
                          <span>{obs.id}</span>
                          <span>{obs.siteName}</span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs font-medium text-[#F0F4EF]">
                          {obs.title}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => onNavigate("submit")}
            className="flex items-center gap-1.5 rounded-md bg-[#78A88A] px-3.5 py-2 text-xs font-semibold text-[#101B19] transition hover:bg-[#A6D6B5]"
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
