export type SupportedLanguageCode = "EN" | "SI" | "TA";

export interface NotificationPreferences {
  notifySubmissions: boolean;
  notifyAiAnalysis: boolean;
  notifyReviewChanges: boolean;
  notifySystemUpdates: boolean;
}

export type LocationMode = "GPS_AUTO" | "MANUAL_PIN";

export interface UserPreferences extends NotificationPreferences {
  preferredLanguage: SupportedLanguageCode;
  locationMode: LocationMode;
  defaultLatitude: number;
  defaultLongitude: number;
  defaultSiteName: string;
  defaultDistrict: string;
  includeSamplesInAnalytics: boolean;
  storeLocalPreferences: boolean;
  reviewerDisplayName: string;
}

export const PREFERENCES_STORAGE_KEY = "echoearth_user_preferences_v1";

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  preferredLanguage: "EN",
  notifySubmissions: true,
  notifyAiAnalysis: true,
  notifyReviewChanges: true,
  notifySystemUpdates: true,
  locationMode: "MANUAL_PIN",
  defaultLatitude: 6.4052,
  defaultLongitude: 80.4188,
  defaultSiteName: "Sinharaja Kudawa Trail",
  defaultDistrict: "Ratnapura",
  includeSamplesInAnalytics: true,
  storeLocalPreferences: true,
  reviewerDisplayName: "Field Reviewer (Sri Lanka)"
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LanguageCapabilityInfo {
  code: SupportedLanguageCode;
  nativeName: string;
  englishName: string;
  samplePlaceholder: string;
  inputAndSearchSupported: boolean;
  geminiAnalysisSupported: boolean;
  uiChromeTranslated: boolean;
  honestDisclosure: string;
}

export const LANGUAGE_SUPPORT_MATRIX: Record<SupportedLanguageCode, LanguageCapabilityInfo> = {
  EN: {
    code: "EN",
    nativeName: "English",
    englishName: "English",
    samplePlaceholder: "Describe canopy clearing, water turbidity, or machinery sound...",
    inputAndSearchSupported: true,
    geminiAnalysisSupported: true,
    uiChromeTranslated: true,
    honestDisclosure:
      "Full UI navigation, field submission, search, and Gemini output supported in English."
  },
  SI: {
    code: "SI",
    nativeName: "සිංහල",
    englishName: "Sinhala",
    samplePlaceholder: "වන මායිමේ හඬ, ජල මට්ටම හෝ ගස් කැපීමේ නිරීක්ෂණ සටහන් කරන්න...",
    inputAndSearchSupported: true,
    geminiAnalysisSupported: true,
    uiChromeTranslated: false,
    honestDisclosure:
      "Full Sinhala UTF-8 input, search, and Gemini Sinhala community briefs supported. Static UI navigation labels remain in English rather than fabricated auto-translations."
  },
  TA: {
    code: "TA",
    nativeName: "தமிழ்",
    englishName: "Tamil",
    samplePlaceholder: "காட்டு எல்லை ஒலி, நீர் மாசுபாடு அல்லது வனவிலங்கு தகவல்களை பதிவு செய்யுங்கள்...",
    inputAndSearchSupported: true,
    geminiAnalysisSupported: true,
    uiChromeTranslated: false,
    honestDisclosure:
      "Full Tamil UTF-8 input, search, and Gemini Tamil community briefs supported. Static UI navigation labels remain in English rather than fabricated auto-translations."
  }
};

export function sanitizePreferences(raw: Partial<UserPreferences> | null | undefined): UserPreferences {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_USER_PREFERENCES };

  const lang: SupportedLanguageCode =
    raw.preferredLanguage === "SI" || raw.preferredLanguage === "TA" || raw.preferredLanguage === "EN"
      ? raw.preferredLanguage
      : DEFAULT_USER_PREFERENCES.preferredLanguage;

  const locationMode: LocationMode =
    raw.locationMode === "GPS_AUTO" || raw.locationMode === "MANUAL_PIN"
      ? raw.locationMode
      : DEFAULT_USER_PREFERENCES.locationMode;

  const lat =
    typeof raw.defaultLatitude === "number" &&
    Number.isFinite(raw.defaultLatitude) &&
    raw.defaultLatitude >= -90 &&
    raw.defaultLatitude <= 90
      ? raw.defaultLatitude
      : DEFAULT_USER_PREFERENCES.defaultLatitude;

  const lon =
    typeof raw.defaultLongitude === "number" &&
    Number.isFinite(raw.defaultLongitude) &&
    raw.defaultLongitude >= -180 &&
    raw.defaultLongitude <= 180
      ? raw.defaultLongitude
      : DEFAULT_USER_PREFERENCES.defaultLongitude;

  return {
    preferredLanguage: lang,
    notifySubmissions:
      typeof raw.notifySubmissions === "boolean"
        ? raw.notifySubmissions
        : DEFAULT_USER_PREFERENCES.notifySubmissions,
    notifyAiAnalysis:
      typeof raw.notifyAiAnalysis === "boolean"
        ? raw.notifyAiAnalysis
        : DEFAULT_USER_PREFERENCES.notifyAiAnalysis,
    notifyReviewChanges:
      typeof raw.notifyReviewChanges === "boolean"
        ? raw.notifyReviewChanges
        : DEFAULT_USER_PREFERENCES.notifyReviewChanges,
    notifySystemUpdates:
      typeof raw.notifySystemUpdates === "boolean"
        ? raw.notifySystemUpdates
        : DEFAULT_USER_PREFERENCES.notifySystemUpdates,
    locationMode,
    defaultLatitude: lat,
    defaultLongitude: lon,
    defaultSiteName:
      typeof raw.defaultSiteName === "string" && raw.defaultSiteName.trim().length > 0
        ? raw.defaultSiteName.trim().slice(0, 80)
        : DEFAULT_USER_PREFERENCES.defaultSiteName,
    defaultDistrict:
      typeof raw.defaultDistrict === "string" && raw.defaultDistrict.trim().length > 0
        ? raw.defaultDistrict.trim().slice(0, 60)
        : DEFAULT_USER_PREFERENCES.defaultDistrict,
    includeSamplesInAnalytics:
      typeof raw.includeSamplesInAnalytics === "boolean"
        ? raw.includeSamplesInAnalytics
        : DEFAULT_USER_PREFERENCES.includeSamplesInAnalytics,
    storeLocalPreferences:
      typeof raw.storeLocalPreferences === "boolean"
        ? raw.storeLocalPreferences
        : DEFAULT_USER_PREFERENCES.storeLocalPreferences,
    reviewerDisplayName:
      typeof raw.reviewerDisplayName === "string" && raw.reviewerDisplayName.trim().length >= 2
        ? raw.reviewerDisplayName.trim().slice(0, 64)
        : DEFAULT_USER_PREFERENCES.reviewerDisplayName
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadUserPreferences(storage: StorageLike | null = getDefaultStorage()): UserPreferences {
  if (!storage) return { ...DEFAULT_USER_PREFERENCES };
  try {
    const raw = storage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return sanitizePreferences(parsed);
  } catch {
    return { ...DEFAULT_USER_PREFERENCES };
  }
}

export function saveUserPreferences(
  prefs: UserPreferences,
  storage: StorageLike | null = getDefaultStorage()
): UserPreferences {
  const sanitized = sanitizePreferences(prefs);
  if (storage) {
    try {
      if (sanitized.storeLocalPreferences) {
        storage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(sanitized));
      } else {
        storage.removeItem(PREFERENCES_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
  return sanitized;
}

export function resetUserPreferences(storage: StorageLike | null = getDefaultStorage()): UserPreferences {
  if (storage) {
    try {
      storage.removeItem(PREFERENCES_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return { ...DEFAULT_USER_PREFERENCES };
}
