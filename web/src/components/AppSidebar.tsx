import React from "react";
import {
  Activity,
  BookOpen,
  ClipboardCheck,
  Cpu,
  FileSearch,
  GitBranch,
  LayoutDashboard,
  Map as MapIcon,
  PlusCircle,
  Settings,
  UserCircle2,
  X
} from "lucide-react";
import { ApiHealthStatus } from "../services/api";

export type NavRoute =
  | "overview"
  | "map"
  | "submit"
  | "memory"
  | "intelligence"
  | "evidence"
  | "review";

interface AppSidebarProps {
  activeRoute: NavRoute;
  onSelectRoute: (route: NavRoute) => void;
  pendingReviewCount: number;
  apiHealth: ApiHealthStatus;
  onOpenDocs: () => void;
  onOpenSettings: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const EchoEarthLogo: React.FC<{ className?: string }> = ({ className = "h-8 w-8" }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="EchoEarth Logo"
  >
    <rect width="36" height="36" rx="8" fill="#1D2C28" stroke="#31433B" />
    <circle cx="18" cy="18" r="10.5" stroke="#78A88A" strokeWidth="1.5" />
    <ellipse cx="18" cy="18" rx="5" ry="10.5" stroke="#78A88A" strokeOpacity="0.45" strokeWidth="1.2" />
    <path d="M8 18H28" stroke="#78A88A" strokeOpacity="0.45" strokeWidth="1.2" />
    <path
      d="M19 21.5C23.5 21.5 27 18 27 13.5C22.5 13.5 19 17 19 21.5Z"
      fill="#A6D6B5"
      fillOpacity="0.9"
    />
    <path
      d="M19 21.5C19 18 21.8 15.5 24.8 14.8"
      stroke="#101B19"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

const NAV_ITEMS: { key: NavRoute; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "map", label: "Environmental Map", icon: MapIcon },
  { key: "submit", label: "Submit Observation", icon: PlusCircle },
  { key: "memory", label: "Environmental Memory", icon: GitBranch },
  { key: "intelligence", label: "Intelligence Centre", icon: Cpu },
  { key: "evidence", label: "Evidence Centre", icon: FileSearch },
  { key: "review", label: "Review Queue", icon: ClipboardCheck }
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeRoute,
  onSelectRoute,
  pendingReviewCount,
  apiHealth,
  onOpenDocs,
  onOpenSettings,
  mobileOpen,
  onCloseMobile
}) => {
  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#172522] border-r border-[#31433B]">
      <div>
        <div className="flex items-center justify-between border-b border-[#31433B] px-4 py-4">
          <div className="flex items-center gap-3">
            <EchoEarthLogo className="h-9 w-9 flex-shrink-0" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-bold tracking-wider text-[#F0F4EF]">
                  ECHOEARTH
                </span>
                <span className="rounded border border-[#31433B] bg-[#1D2C28] px-1.5 py-0.5 font-mono text-[9px] text-[#A6D6B5]">
                  v2.0
                </span>
              </div>
              <p className="text-[11px] text-[#A0B1A7]">Sri Lanka Geo-AI</p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-[#A0B1A7] hover:bg-[#253630] lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 pt-4">
          <p className="px-2.5 pb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A0B1A7]">
            Intelligence Modules
          </p>
          <nav className="space-y-1">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = activeRoute === key;
              return (
                <button
                  key={key}
                  onClick={() => {
                    onSelectRoute(key);
                    onCloseMobile();
                  }}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-2.5 text-left text-[13px] font-medium transition-colors ${
                    active
                      ? "border border-[#78A88A]/40 bg-[#253630] text-[#F0F4EF]"
                      : "border border-transparent text-[#A0B1A7] hover:bg-[#1D2C28] hover:text-[#F0F4EF]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`h-4 w-4 ${active ? "text-[#A6D6B5]" : "text-[#A0B1A7]"}`} />
                    <span>{label}</span>
                  </span>
                  {key === "review" && pendingReviewCount > 0 && (
                    <span className="rounded-full bg-[#D9A65A]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#D9A65A]">
                      {pendingReviewCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-[#31433B] p-3 space-y-2">
        <div className="rounded-md border border-[#31433B] bg-[#1D2C28] px-3 py-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#A0B1A7]">
              <Activity className="h-3 w-3 text-[#78A88A]" />
              System Status
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                apiHealth.online ? "bg-[#78A88A]" : "bg-[#D9A65A]"
              }`}
            />
          </div>
          <p className="mt-1 text-[11px] text-[#F0F4EF]">
            {apiHealth.online
              ? apiHealth.geminiConfigured
                ? "FastAPI + Gemini Live"
                : "FastAPI Online (Key Unset)"
              : "Client Standalone Mode"}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onOpenDocs}
            className="flex items-center justify-center gap-1.5 rounded-md border border-[#31433B] bg-[#1D2C28] px-2.5 py-2 text-xs text-[#A0B1A7] transition hover:bg-[#253630] hover:text-[#F0F4EF]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Docs
          </button>
          <button
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-1.5 rounded-md border border-[#31433B] bg-[#1D2C28] px-2.5 py-2 text-xs text-[#A0B1A7] transition hover:bg-[#253630] hover:text-[#F0F4EF]"
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </button>
        </div>

        <div className="flex items-center gap-2.5 rounded-md border border-[#31433B] bg-[#101B19] px-3 py-2">
          <UserCircle2 className="h-5 w-5 text-[#78A88A]" />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-[#F0F4EF]">Field Reviewer</p>
            <p className="truncate font-mono text-[10px] text-[#A0B1A7]">Sri Lanka Network</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar (~250px) */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[250px]">
        {sidebarBody}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[264px] max-w-[85vw]">{sidebarBody}</div>
        </div>
      )}
    </>
  );
};
