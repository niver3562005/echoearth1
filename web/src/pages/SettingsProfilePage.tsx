import React, { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Compass,
  Globe,
  Info,
  Lock,
  LogIn,
  LogOut,
  RotateCcw,
  Server,
  ShieldCheck,
  Unlock,
  UserCircle2
} from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { SRI_LANKA_PROTECTED_ZONES } from "../data/corridors";
import {
  LANGUAGE_SUPPORT_MATRIX,
  SupportedLanguageCode,
  UserPreferences
} from "../data/preferences";
import { ReviewerIdentity } from "../data/reviewFilter";
import { ApiHealthStatus } from "../services/api";
import { FirebaseRuntimeStatus } from "../services/firebase";

interface SettingsProfilePageProps {
  preferences: UserPreferences;
  onUpdatePreferences: (next: UserPreferences) => void;
  onResetPreferences: () => void;
  firebaseStatus: FirebaseRuntimeStatus;
  firebaseBusy: boolean;
  onFirebaseSignIn: () => Promise<void>;
  onFirebaseSignOut: () => Promise<void>;
  reviewer: ReviewerIdentity;
  onAuthorizeLocalReviewer: (name: string) => void;
  onRevokeLocalReviewer: () => void;
  apiHealth: ApiHealthStatus;
  apiBaseUrl: string;
  onSaveAndTestBackend: (url: string) => Promise<void>;
}

type GeoPermissionStatus = "granted" | "prompt" | "denied" | "unavailable" | "unknown";

export const SettingsProfilePage: React.FC<SettingsProfilePageProps> = ({
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  firebaseStatus,
  firebaseBusy,
  onFirebaseSignIn,
  onFirebaseSignOut,
  reviewer,
  onAuthorizeLocalReviewer,
  onRevokeLocalReviewer,
  apiHealth,
  apiBaseUrl,
  onSaveAndTestBackend
}) => {
  const [geoPerm, setGeoPerm] = useState<GeoPermissionStatus>("unknown");
  const [gpsCheckMsg, setGpsCheckMsg] = useState<string | null>(null);
  const [multilingualTestNote, setMultilingualTestNote] = useState("");
  const [backendInput, setBackendInput] = useState(apiBaseUrl);
  const [testingBackend, setTestingBackend] = useState(false);

  useEffect(() => {
    setBackendInput(apiBaseUrl);
  }, [apiBaseUrl]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoPerm("unavailable");
      return;
    }
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((res) => {
          setGeoPerm(res.state as GeoPermissionStatus);
          res.onchange = () => setGeoPerm(res.state as GeoPermissionStatus);
        })
        .catch(() => setGeoPerm("prompt"));
    } else {
      setGeoPerm("prompt");
    }
  }, []);

  const handleRequestGps = () => {
    setGpsCheckMsg(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoPerm("unavailable");
      setGpsCheckMsg("Browser geolocation is unavailable; Manual Pin fallback remains active.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setGeoPerm("granted");
        setGpsCheckMsg(`GPS permission granted (${lat}, ${lon}).`);
        onUpdatePreferences({
          ...preferences,
          locationMode: "GPS_AUTO",
          defaultLatitude: lat,
          defaultLongitude: lon
        });
      },
      () => {
        setGeoPerm("denied");
        setGpsCheckMsg(
          "GPS permission denied or blocked; EchoEarth switched cleanly to Manual Pin fallback."
        );
        onUpdatePreferences({
          ...preferences,
          locationMode: "MANUAL_PIN"
        });
      }
    );
  };

  const activeLangInfo = LANGUAGE_SUPPORT_MATRIX[preferences.preferredLanguage];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="STAGE 10 · IDENTITY, PREFERENCES & ACCESS CONTROL"
        title="Profile & Settings"
        description="Manage reviewer profile, English / Sinhala / Tamil input preferences, activity notification filters, GPS permissions, privacy controls, and cloud persistence."
        actions={
          <button
            type="button"
            onClick={onResetPreferences}
            className="flex items-center gap-1.5 rounded-lg border border-[#1E344B] bg-[#101E2E] px-3.5 py-2 text-xs text-[#94A3B8] hover:border-cyan-400/50 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-12">
        {/* 1. Profile & Account Settings */}
        <section className="space-y-5 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <UserCircle2 className="h-5 w-5 text-cyan-400" />
              Profile &amp; Account Settings
            </h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                reviewer.authorized
                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-400/40 bg-rose-500/10 text-rose-300"
              }`}
            >
              {reviewer.authorized ? "AUTHORIZED REVIEWER" : "READ-ONLY VISITOR"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1E344B] bg-[#0B1522] p-4">
            <div className="flex min-w-0 items-center gap-3">
              {firebaseStatus.user?.photoURL ? (
                <img
                  src={firebaseStatus.user.photoURL}
                  alt={firebaseStatus.user.displayName || "Profile"}
                  className="h-12 w-12 rounded-full border border-cyan-400/50"
                />
              ) : (
                <UserCircle2 className="h-11 w-11 shrink-0 text-cyan-400" />
              )}
              <div className="min-w-0 space-y-0.5">
                <p className="truncate text-sm font-semibold text-white">
                  {firebaseStatus.user?.displayName || reviewer.reviewerName}
                </p>
                <p className="truncate font-mono text-[11px] text-[#94A3B8]">
                  {firebaseStatus.user?.email ||
                    (firebaseStatus.configured
                      ? "Google Sign-In available for Firestore sync"
                      : "Local / SQL Reviewer Session")}
                </p>
                {firebaseStatus.user?.uid && (
                  <p className="truncate font-mono text-[10px] text-cyan-300">
                    UID: {firebaseStatus.user.uid}
                  </p>
                )}
              </div>
            </div>

            {firebaseStatus.configured && (
              <div>
                {firebaseStatus.user ? (
                  <button
                    type="button"
                    disabled={firebaseBusy}
                    onClick={() => void onFirebaseSignOut()}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-400/45 bg-[#101E2E] px-3.5 py-2 font-mono text-xs font-semibold text-rose-200 hover:bg-rose-500/15"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={firebaseBusy}
                    onClick={() => void onFirebaseSignIn()}
                    className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-3.5 py-2 font-mono text-xs font-bold text-[#041017] hover:brightness-110"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign in with Google
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1.5 text-[#94A3B8]">
              <span>Local Reviewer Display Name</span>
              <input
                value={preferences.reviewerDisplayName}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    reviewerDisplayName: e.target.value
                  })
                }
                placeholder="Enter reviewer name..."
                className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3.5 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
              />
            </label>

            {!firebaseStatus.configured && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3">
                <span className="text-[#94A3B8]">
                  Role Gate (when Firebase Web Auth keys are unset):
                </span>
                {reviewer.authorized ? (
                  <button
                    type="button"
                    onClick={onRevokeLocalReviewer}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-400/45 bg-[#101E2E] px-3 py-1.5 font-mono text-[11px] text-rose-200 hover:bg-rose-500/15"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Switch to Read-Only Visitor
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onAuthorizeLocalReviewer(preferences.reviewerDisplayName)}
                    className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-3 py-1.5 font-mono text-[11px] font-bold text-[#041017]"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    Authorize Local Reviewer
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* 2. Language Preferences (EN / SI / TA) */}
        <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <Globe className="h-5 w-5 text-emerald-400" />
              Language Preferences (EN · සිංහල · தமிழ்)
            </h2>
            <span className="font-mono text-[11px] text-cyan-300">
              Default: {activeLangInfo.nativeName}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(["EN", "SI", "TA"] as SupportedLanguageCode[]).map((code) => {
              const info = LANGUAGE_SUPPORT_MATRIX[code];
              const active = preferences.preferredLanguage === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({
                      ...preferences,
                      preferredLanguage: code
                    })
                  }
                  className={`rounded-xl border px-3 py-3 text-left transition ${
                    active
                      ? "border-cyan-400 bg-cyan-500/15 text-white"
                      : "border-[#1E344B] bg-[#0B1522] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <p className="font-mono text-[10px] text-cyan-300">{info.code}</p>
                  <p className="mt-0.5 text-xs font-semibold">{info.nativeName}</p>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
            <Info className="mr-1.5 inline h-3.5 w-3.5" />
            <strong>Honest Language Coverage:</strong> {activeLangInfo.honestDisclosure}
          </div>

          <label className="block space-y-1.5 text-xs text-[#94A3B8]">
            <span>Multilingual Input Verification Scratchpad ({activeLangInfo.nativeName})</span>
            <input
              value={multilingualTestNote}
              onChange={(e) => setMultilingualTestNote(e.target.value)}
              placeholder={activeLangInfo.samplePlaceholder}
              className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3.5 py-2.5 text-xs text-white placeholder-[#94A3B8]/60 outline-none focus:border-cyan-400"
            />
          </label>
        </section>

        {/* 3. Notification Preferences */}
        <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <Bell className="h-5 w-5 text-amber-400" />
              Activity &amp; Notification Preferences
            </h2>
          </div>

          <div className="space-y-2.5 text-xs">
            {(
              [
                {
                  key: "notifySubmissions",
                  title: "New Report Submissions",
                  desc: "Show new observation reports in the header bell and Activity Feed."
                },
                {
                  key: "notifyAiAnalysis",
                  title: "AI Analysis Completions & Failures",
                  desc: "Track live Gemini validations, latencies, and failed/incomplete errors."
                },
                {
                  key: "notifyReviewChanges",
                  title: "Human Review Status Changes",
                  desc: "Alert when observations are Verified, Rejected, or flagged for info."
                },
                {
                  key: "notifySystemUpdates",
                  title: "System & Sync Status Updates",
                  desc: "Track FastAPI health checks, SQL updates, and Firestore sync messages."
                }
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 hover:border-cyan-400/50"
              >
                <div>
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences[item.key]}
                  onChange={(e) =>
                    onUpdatePreferences({
                      ...preferences,
                      [item.key]: e.target.checked
                    })
                  }
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            ))}
          </div>
        </section>

        {/* 4. Location Permissions & Default Pin */}
        <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <Compass className="h-5 w-5 text-sky-400" />
              Location Permissions &amp; Fallback Coordinates
            </h2>
            <span className="rounded border border-[#1E344B] bg-[#060D16] px-2.5 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
              GPS: {geoPerm}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-white">Browser Geolocation Access</p>
              <p className="text-[11px] text-[#94A3B8]">
                {gpsCheckMsg ||
                  "EchoEarth never requires background location; manual map pinning works offline."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRequestGps}
              className="rounded-lg border border-cyan-400/45 bg-cyan-500/12 px-3.5 py-2 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              Test / Request GPS
            </button>
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <label className="space-y-1 text-[#94A3B8]">
              <span>Default Fallback Corridor</span>
              <select
                value={preferences.defaultSiteName}
                onChange={(e) => {
                  const zone = SRI_LANKA_PROTECTED_ZONES.find(
                    (z) => z.siteName === e.target.value
                  );
                  if (zone) {
                    onUpdatePreferences({
                      ...preferences,
                      defaultSiteName: zone.siteName,
                      defaultDistrict: zone.district,
                      defaultLatitude: zone.latitude,
                      defaultLongitude: zone.longitude
                    });
                  }
                }}
                className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2 text-xs text-white"
              >
                {SRI_LANKA_PROTECTED_ZONES.map((z) => (
                  <option key={z.name} value={z.siteName}>
                    {z.siteName} ({z.district})
                  </option>
                ))}
              </select>
            </label>
            <div className="rounded-lg border border-[#1E344B] bg-[#060D16] px-3 py-2 font-mono text-[11px]">
              <span className="text-[10px] text-[#94A3B8]">Fallback Coordinates</span>
              <p className="mt-1 text-emerald-300">
                {preferences.defaultLatitude.toFixed(4)}, {preferences.defaultLongitude.toFixed(4)}
              </p>
            </div>
          </div>
        </section>

        {/* 5. Privacy Settings */}
        <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              Privacy &amp; Data Governance
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5">
              <div>
                <p className="font-semibold text-white">
                  Include Controlled Samples in Insights by Default
                </p>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                  When off, Environmental Insights defaults strictly to Real Saved Observations only.
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.includeSamplesInAnalytics}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    includeSamplesInAnalytics: e.target.checked
                  })
                }
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-[#1E344B] bg-[#0B1522] p-3.5">
              <div>
                <p className="font-semibold text-white">Persist Preferences in Local Browser</p>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                  Disable for shared terminals so language and notification preferences clear on exit.
                </p>
              </div>
              <input
                type="checkbox"
                checked={preferences.storeLocalPreferences}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    storeLocalPreferences: e.target.checked
                  })
                }
                className="h-4 w-4 accent-cyan-400"
              />
            </label>

            <div className="rounded-lg border border-emerald-400/30 bg-[#060D16] p-3.5 text-[11px] text-[#94A3B8]">
              <p className="flex items-center gap-1.5 font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Zero-Trust Security Architecture
              </p>
              <p className="mt-1 leading-relaxed">
                Firestore documents are scoped per signed-in user (<code>users/&#123;uid&#125;/...</code>).
                <code>GEMINI_API_KEY</code> remains server-side inside FastAPI and is redacted from
                all Evidence Centre logs.
              </p>
            </div>
          </div>
        </section>

        {/* 6. Backend API & Persistence Diagnostics */}
        <section className="space-y-4 rounded-xl border border-[#1E344B] bg-[#101E2E] p-5 xl:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E344B] pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <Server className="h-5 w-5 text-violet-400" />
              Backend API, SQL &amp; Firebase Diagnostics
            </h2>
          </div>

          <div className="space-y-1.5 rounded-lg border border-[#1E344B] bg-[#060D16] p-3.5 font-mono text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">FastAPI Server</span>
              <span className={apiHealth.online ? "text-emerald-300" : "text-rose-300"}>
                {apiHealth.online ? "ONLINE" : "OFFLINE"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Server Gemini Key</span>
              <span className={apiHealth.geminiConfigured ? "text-emerald-300" : "text-amber-300"}>
                {apiHealth.geminiConfigured ? "CONFIGURED" : "UNSET"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">SQL Engine</span>
              <span className={apiHealth.sqlConnected ? "text-emerald-300" : "text-amber-300"}>
                {apiHealth.sqlConnected ? `${apiHealth.sqlEngine}` : "DISCONNECTED"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Firebase Web Config</span>
              <span className={firebaseStatus.configured ? "text-emerald-300" : "text-amber-300"}>
                {firebaseStatus.configured ? firebaseStatus.projectId : "UNCONFIGURED"}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 space-y-1.5 text-xs text-[#94A3B8]">
              <span>FastAPI + Gemini Backend Base URL</span>
              <input
                value={backendInput}
                onChange={(e) => setBackendInput(e.target.value)}
                className="w-full rounded-lg border border-[#1E344B] bg-[#060D16] px-3.5 py-2 font-mono text-xs text-white outline-none focus:border-cyan-400"
              />
            </label>
            <button
              type="button"
              disabled={testingBackend}
              onClick={async () => {
                setTestingBackend(true);
                try {
                  await onSaveAndTestBackend(backendInput);
                } finally {
                  setTestingBackend(false);
                }
              }}
              className="rounded-lg bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-2.5 text-xs font-bold text-[#041017] hover:brightness-110 disabled:opacity-50"
            >
              {testingBackend ? "Testing..." : "Save & Test API"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
