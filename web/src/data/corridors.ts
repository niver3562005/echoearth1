import {
  EvidenceLogRecord,
  ObservationCategory,
  ObservationRecord,
  RecurringPattern
} from "../types";

export interface ProtectedZone {
  name: string;
  designation: string;
  latitude: number;
  longitude: number;
  siteName: string;
  district: string;
}

export const SRI_LANKA_PROTECTED_ZONES: ProtectedZone[] = [
  {
    name: "Sinharaja Forest Reserve",
    designation: "UNESCO World Heritage Rainforest",
    latitude: 6.4052,
    longitude: 80.4188,
    siteName: "Sinharaja Kudawa",
    district: "Ratnapura"
  },
  {
    name: "Muthurajawela Sanctuary",
    designation: "Coastal Peatland & Mangrove Corridor",
    latitude: 7.0684,
    longitude: 79.8542,
    siteName: "Muthurajawela",
    district: "Gampaha"
  },
  {
    name: "Knuckles Conservation Forest",
    designation: "UNESCO Cloud Forest Biosphere",
    latitude: 7.4621,
    longitude: 80.785,
    siteName: "Knuckles Ridge",
    district: "Matale"
  },
  {
    name: "Bundala National Park",
    designation: "Ramsar Coastal Lagoon Wetland",
    latitude: 6.1972,
    longitude: 81.2094,
    siteName: "Bundala",
    district: "Hambantota"
  },
  {
    name: "Horton Plains National Park",
    designation: "Montane Watershed Catchment",
    latitude: 6.8096,
    longitude: 80.8024,
    siteName: "Horton Plains",
    district: "Nuwara Eliya"
  },
  {
    name: "Udawalawe Elephant Corridor",
    designation: "Dry-Zone Savanna & Reservoir Basin",
    latitude: 6.4389,
    longitude: 80.8886,
    siteName: "Udawalawe",
    district: "Monaragala / Ratnapura"
  },
  {
    name: "Wilpattu Forest Complex",
    designation: "Villus Wetland & Dry Evergreen Forest",
    latitude: 8.4567,
    longitude: 80.0253,
    siteName: "Wilpattu",
    district: "Anuradhapura"
  },
  {
    name: "Colombo Urban Canal Basin",
    designation: "Metropolitan Flood-Mitigation Wetland",
    latitude: 6.9271,
    longitude: 79.8612,
    siteName: "Colombo Wetlands",
    district: "Colombo"
  }
];

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6371.0;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

export function nearestReserve(lat: number, lon: number): { zone: ProtectedZone; distanceKm: number } {
  let best = SRI_LANKA_PROTECTED_ZONES[0];
  let bestDist = Infinity;
  for (const zone of SRI_LANKA_PROTECTED_ZONES) {
    const dist = haversineKm(lat, lon, zone.latitude, zone.longitude);
    if (dist < bestDist) {
      bestDist = dist;
      best = zone;
    }
  }
  return { zone: best, distanceKm: Math.round(bestDist * 10) / 10 };
}

function categoriesRelated(a: ObservationCategory, b: ObservationCategory): boolean {
  if (a === b) return true;
  const pair: ObservationCategory[] = [
    "possible_construction_machinery",
    "possible_vegetation_disturbance",
    "unusual_environmental_noise"
  ];
  return pair.includes(a) && pair.includes(b);
}

export function detectLivePatterns(observations: ObservationRecord[]): RecurringPattern[] {
  const live = observations.filter((o) => o.dataOrigin !== "CONTROLLED_SAMPLE");
  if (live.length < 2) return [];
  const visited = new Set<string>();
  const patterns: RecurringPattern[] = [];
  const windowMs = 14 * 86_400_000;

  for (let i = 0; i < live.length; i++) {
    const seed = live[i];
    if (visited.has(seed.id)) continue;
    const cluster = [seed];
    for (let j = 0; j < live.length; j++) {
      if (i === j) continue;
      const cand = live[j];
      if (visited.has(cand.id)) continue;
      const dist = haversineKm(seed.latitude, seed.longitude, cand.latitude, cand.longitude);
      const dt = Math.abs(seed.createdEpochMs - cand.createdEpochMs);
      if (dist <= 5.0 && dt <= windowMs && categoriesRelated(seed.category, cand.category)) {
        cluster.push(cand);
      }
    }
    if (cluster.length >= 2) {
      cluster.forEach((c) => visited.add(c.id));
      const maxD = Math.max(
        0.2,
        ...cluster.slice(1).map((c) => haversineKm(seed.latitude, seed.longitude, c.latitude, c.longitude))
      );
      patterns.push({
        id: `PAT-LIVE-${cluster.map((c) => c.id).join("-").slice(0, 12)}`,
        title: `Recurring signals near ${seed.siteName}`,
        category: seed.category,
        region: `${seed.siteName}, ${seed.district}`,
        radiusKm: Math.round(maxD * 10) / 10,
        dateWindow: "Within 14-day window",
        confidenceLabel:
          cluster.length >= 3
            ? "High spatial-temporal link · Requires human verification"
            : "Moderate spatial-temporal link · Requires human verification",
        summary: `${cluster.length} nearby observations within ${Math.round(maxD * 10) / 10} km. AI-assisted correlation only; human confirmation required.`,
        supportingObservationIds: cluster.map((c) => c.id),
        dataOrigin: "LIVE_GEMINI"
      });
    }
  }
  return patterns;
}

const nowMs = Date.now();

export const CONTROLLED_SAMPLE_OBSERVATIONS: ObservationRecord[] = [
  {
    id: "OBS-SL-001",
    title: "Controlled Sample: Diesel machinery noise near Kudawa buffer",
    description:
      "Intermittent diesel engine sound recorded along perimeter road near Sinharaja Kudawa corridor.",
    languageCode: "EN",
    category: "possible_construction_machinery",
    confidencePercent: 78,
    evidenceSummary: "Low-frequency engine harmonics present; no visual clearance confirmed.",
    potentialConcern: "Potential unpermitted heavy machinery activity near buffer zone.",
    limitations: "Controlled baseline sample; cannot distinguish permitted road maintenance from audio alone.",
    suggestedNextStep: "Schedule daytime visual verification by local ranger.",
    latitude: 6.4052,
    longitude: 80.4188,
    siteName: "Sinharaja Kudawa Trail",
    district: "Ratnapura",
    observedAtLabel: "Sample Baseline · Day 0",
    createdEpochMs: nowMs - 86_400_000,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: false,
    hasAudio: true
  },
  {
    id: "OBS-SL-002",
    title: "Controlled Sample: Canopy clearing & stump edge report",
    description:
      "වන මායිම අසල අලුතින් කපන ලද ගස් කඳන් කිහිපයක් නිරීක්ෂණය විය.",
    languageCode: "SI",
    category: "possible_vegetation_disturbance",
    confidencePercent: 74,
    evidenceSummary: "Freshly cut timber cross-section observed in controlled test photo.",
    potentialConcern: "Possible localized canopy disturbance adjacent to trail.",
    limitations: "Controlled baseline sample; could reflect authorized hazard-tree felling.",
    suggestedNextStep: "Cross-check forestry permit registry during human review.",
    latitude: 6.4105,
    longitude: 80.4215,
    siteName: "Sinharaja Buffer North",
    district: "Ratnapura",
    observedAtLabel: "Sample Baseline · Day 2",
    createdEpochMs: nowMs - 2 * 86_400_000,
    reviewStatus: "HUMAN_VERIFIED",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: true,
    hasAudio: false
  },
  {
    id: "OBS-SL-003",
    title: "Controlled Sample: Wading birds foraging in mangrove lagoon",
    description: "Several white egrets/herons spotted along shallow mangrove mudflats at dawn.",
    languageCode: "EN",
    category: "wildlife_bird_observation",
    confidencePercent: 84,
    evidenceSummary: "Visual silhouette consistent with wetland ardeids; species uncertain at distance.",
    potentialConcern: "Healthy foraging habitat indicator; monitor tidal runoff.",
    limitations: "Exact species cannot be confirmed solely from wide-angle image.",
    suggestedNextStep: "Log in Muthurajawela seasonal bird count.",
    latitude: 7.0684,
    longitude: 79.8542,
    siteName: "Muthurajawela Sanctuary",
    district: "Gampaha",
    observedAtLabel: "Sample Baseline · Day 4",
    createdEpochMs: nowMs - 4 * 86_400_000,
    reviewStatus: "HUMAN_VERIFIED",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: true,
    hasAudio: false
  },
  {
    id: "OBS-SL-004",
    title: "Controlled Sample: Canal drainage turbidity after dry spell",
    description: "சாலையோர கால்வாயில் மழை இல்லாதபோதும் கலங்கிய நீர் காணப்பட்டது.",
    languageCode: "TA",
    category: "other_environmental_observation",
    confidencePercent: 69,
    evidenceSummary: "Elevated surface turbidity observed in drainage channel.",
    potentialConcern: "Possible upstream sediment discharge or runoff.",
    limitations: "Requires water-quality test strip or physical sampling.",
    suggestedNextStep: "Request municipal drainage inspector check.",
    latitude: 6.9271,
    longitude: 79.8612,
    siteName: "Colombo Urban Canal",
    district: "Colombo",
    observedAtLabel: "Sample Baseline · Day 5",
    createdEpochMs: nowMs - 5 * 86_400_000,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: true,
    hasAudio: false
  }
];

export const CONTROLLED_SAMPLE_PATTERNS: RecurringPattern[] = [
  {
    id: "PAT-SL-SAMPLE-01",
    title: "Controlled Sample: Sinharaja Kudawa Corridor Overlap",
    category: "possible_construction_machinery",
    region: "Sinharaja Kudawa, Ratnapura",
    radiusKm: 0.7,
    dateWindow: "Within 3-day window",
    confidenceLabel: "Controlled sample correlation · Requires human review",
    summary:
      "Links baseline reports OBS-SL-001 and OBS-SL-002 within 0.7 km to demonstrate spatial-temporal correlation without asserting identical cause.",
    supportingObservationIds: ["OBS-SL-001", "OBS-SL-002"],
    dataOrigin: "CONTROLLED_SAMPLE"
  }
];

export const CONTROLLED_SAMPLE_EVIDENCE: EvidenceLogRecord[] = [
  {
    reportId: "EVD-SL-BASE-01",
    observationId: "OBS-SL-001",
    modelIdentifier: "controlled-baseline-dataset",
    requestTimestampIso: "Baseline Fixture",
    responseTimestampIso: "Baseline Fixture",
    latencyMs: 0,
    status: "CONTROLLED_BASELINE",
    category: "possible_construction_machinery",
    confidencePercent: 78,
    rawJsonResponse: "",
    rationale: "Controlled reference scenario separating baseline fixtures from live Gemini API logs.",
    limitations: "Pre-seeded baseline fixture; not a live Gemini API call.",
    hasPhotoPayload: false,
    hasAudioPayload: true,
    dataOrigin: "CONTROLLED_SAMPLE"
  }
];
