import React from "react";
import {
  Activity,
  AudioLines,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Cpu,
  FileSearch,
  FileSpreadsheet,
  GitBranch,
  GitCompare,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  PlusCircle,
  Settings,
  Trees,
  UserCircle2,
  X
} from "lucide-react";
import { ApiHealthStatus } from "../services/api";
import { FirebaseRuntimeStatus } from "../services/firebase";

export type NavRoute =
  | "overview"
  | "map"
  | "submit"
  | "change"
  | "acoustics"
  | "memory"
  | "intelligence"
  | "conservation"
  | "insights"
  | "reports"
  | "evidence"
  | "review"
  | "settings";

interface AppSidebarProps {
  activeRoute: NavRoute;
  onSelectRoute: (route: NavRoute) => void;
  pendingReviewCount: number;
  apiHealth: ApiHealthStatus;
  firebaseStatus: FirebaseRuntimeStatus;
  firebaseBusy: boolean;
  onFirebaseSignIn: () => void;
  onFirebaseSignOut: () => void;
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
    <defs>
      <linearGradient id="eeLogoGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#10B981" />
        <stop offset="55%" stopColor="#06B6D4" />
        <stop offset="100%" stopColor="#8B5CF6" />
      </linearGradient>
    </defs>
    <rect width="36" height="36" rx="9" fill="#0B1522" stroke="#1E344B" />
    <circle cx="18" cy="18" r="10.5" stroke="url(#eeLogoGrad)" strokeWidth="1.8" />
    <ellipse cx="18" cy="18" rx="5" ry="10.5" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1.2" />
    <path d="M8 18H28" stroke="#34D399" strokeOpacity="0.45" strokeWidth="1.2" />
    <path
      d="M18.5 21.5C23.5 21.5 27 17.8 27 13C22.2 13 18.5 16.8 18.5 21.5Z"
      fill="#34D399"
      fillOpacity="0.95"
    />
    <circle cx="13.5" cy="13.5" r="2" fill="#22D3EE" />
  </svg>
);

const NAV_SECTIONS: {
  heading: string;
  items: {
    key: NavRoute;
    label: string;
    icon: React.FC<{ className?: string }>;
    accent: string;
  }[];
}[] = [
  {
    heading: "Core Monitoring",
    items: [
      { key: "overview", label: "Overview Dashboard", icon: LayoutDashboard, accent: "text-cyan-400" },
      { key: "map", label: "Environmental Map", icon: MapIcon, accent: "text-emerald-400" },
      { key: "submit", label: "Submit Observation", icon: PlusCircle, accent: "text-sky-400" }
    ]
  },
  {
    heading: "Intelligence Engines",
    items: [
      { key: "change", label: "Change Detection", icon: GitCompare, accent: "text-emerald-300" },
      { key: "acoustics", label: "Acoustic Intelligence", icon: AudioLines, accent: "text-violet-400" },
      { key: "memory", label: "Environmental Memory", icon: GitBranch, accent: "text-teal-300" },
      { key: "intelligence", label: "Intelligence Centre", icon: Cpu, accent: "text-indigo-300" },
      { key: "conservation", label: "Conservation Knowledge", icon: Trees, accent: "text-emerald-400" }
    ]
  },
  {
    heading: "Governance & Audit",
    items: [
      { key: "insights", label: "Insights & Activity", icon: BarChart3, accent: "text-emerald-300" },
      { key: "reports", label: "Compare & Reports", icon: FileSpreadsheet, accent: "text-cyan-400" },
      { key: "evidence", label: "AI Evidence Centre", icon: FileSearch, accent: "text-cyan-300" },
      { key: "review", label: "Human Review Centre", icon: ClipboardCheck, accent: "text-amber-400" },
      { key: "settings", label: "Profile & Settings", icon: Settings, accent: "text-sky-300" }
    ]
  }
];

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeRoute,
  onSelectRoute,
  pendingReviewCount,
  apiHealth,
  firebaseStatus,
  firebaseBusy,
  onFirebaseSignIn,
  onFirebaseSignOut,
  onOpenDocs,
  onOpenSettings,
  mobileOpen,
  onCloseMobile
}) => {
  const sidebarBody = (
    <div className="flex h-full flex-col justify-between overflow-y-auto border-r border-[#1E344B] bg-[#0B1522]/98">
      <div>
        <div className="flex items-center justify-between border-b border-[#1E344B] px-4 py-4">
          <div className="flex items-center gap-3">
            <EchoEarthLogo className="h-9 w-9 flex-shrink-0" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-extrabold tracking-wider text-white">
                  ECHO<span className="text-cyan-400">EARTH</span>
                </span>
                <span className="rounded border border-cyan-400/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-cyan-300">
                  v2.0
                </span>
              </div>
              <p className="text-[11px] text-[#94A3B8]">Sri Lanka Geo-AI</p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#16293E] lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-3 pt-4">
          {NAV_SECTIONS.map((section) => (
            <div key={section.heading}>
              <p className="px-2.5 pb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-cyan-400/80">
                {section.heading}
              </p>
              <nav className="space-y-1">
                {section.items.map(({ key, label, icon: Icon, accent }) => {
                  const active = activeRoute === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onSelectRoute(key);
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-all ${
                        active
                          ? "border border-cyan-400/40 bg-gradient-to-r from-emerald-500/15 via-cyan-500/12 to-transparent text-white shadow-sm"
                          : "border border-transparent text-[#94A3B8] hover:bg-[#101E2E] hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className={`h-4 w-4 flex-shrink-0 ${active ? accent : "text-[#64748B]"}`} />
                        <span className="truncate">{label}</span>
                      </span>
                      {key === "review" && pendingReviewCount > 0 && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                          {pendingReviewCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-2.5 border-t border-[#1E344B] p-3">
        <div className="rounded-lg border border-[#1E344B] bg-[#101E2E] px-3 py-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
              <Activity className="h-3 w-3 text-cyan-400" />
              System &amp; AI Status
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                apiHealth.online && apiHealth.geminiConfigured
                  ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  : apiHealth.online
                    ? "bg-amber-400"
                    : "bg-rose-400"
              }`}
            />
          </div>
          <p className="mt-1 text-[11px] font-medium text-[#F1F5F9]">
            {apiHealth.online
              ? apiHealth.geminiConfigured
                ? "FastAPI + Gemini Live"
                : "FastAPI Online (Key Unset)"
              : "Dev Standalone Mode"}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-cyan-300">
            {firebaseStatus.configured
              ? firebaseStatus.user
                ? "Firestore + Storage Synced"
                : "Firebase Ready (Sign in)"
              : "Firebase Env Unset"}
            {apiHealth.sqlConnected ? ` · SQL ${apiHealth.sqlCounts?.observations ?? 0}r` : ""}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenDocs}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#1E344B] bg-[#101E2E] px-2.5 py-2 text-xs text-[#94A3B8] transition hover:border-cyan-400/50 hover:text-white"
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-400" />
            Docs
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectRoute("settings");
              onCloseMobile();
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#1E344B] bg-[#101E2E] px-2.5 py-2 text-xs text-[#94A3B8] transition hover:border-cyan-400/50 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5 text-emerald-400" />
            Settings
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {firebaseStatus.user?.photoURL ? (
              <img
                src={firebaseStatus.user.photoURL}
                alt={firebaseStatus.user.displayName || "Reviewer"}
                className="h-6 w-6 rounded-full border border-cyan-400/50"
              />
            ) : (
              <UserCircle2 className="h-5 w-5 flex-shrink-0 text-cyan-400" />
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#F1F5F9]">
                {firebaseStatus.user?.displayName || "Field Reviewer"}
              </p>
              <p className="truncate font-mono text-[10px] text-[#94A3B8]">
                {firebaseStatus.user?.email ||
                  (firebaseStatus.configured ? "Sign in for cloud sync" : "Local / SQL Mode")}
              </p>
            </div>
          </div>

          {firebaseStatus.user ? (
            <button
              type="button"
              disabled={firebaseBusy}
              onClick={onFirebaseSignOut}
              title="Sign out"
              className="rounded-md border border-[#1E344B] bg-[#101E2E] p-1.5 text-[#94A3B8] hover:border-rose-400/50 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={firebaseBusy}
              onClick={firebaseStatus.configured ? onFirebaseSignIn : onOpenSettings}
              title={
                firebaseStatus.configured
                  ? "Sign in with Google for Firebase Firestore & Storage"
                  : "View Firebase setup instructions"
              }
              className="flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50"
            >
              <LogIn className="h-3 w-3" />
              {firebaseStatus.configured ? "Sign In" : "Setup"}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[250px]">
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[268px] max-w-[85vw]">{sidebarBody}</div>
        </div>
      )}
    </>
  );
};
