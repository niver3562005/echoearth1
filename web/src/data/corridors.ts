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
  coreBufferKm: number;
  peripheralBufferKm: number;
  habitatSummary: string;
  ecologicalSensitivities: string[];
  reportingGuidance: string;
}

export const SRI_LANKA_PROTECTED_ZONES: ProtectedZone[] = [
  {
    name: "Sinharaja Forest Reserve",
    designation: "UNESCO World Heritage Rainforest",
    latitude: 6.4052,
    longitude: 80.4188,
    siteName: "Sinharaja Kudawa",
    district: "Ratnapura",
    coreBufferKm: 5.0,
    peripheralBufferKm: 10.0,
    habitatSummary:
      "Lowland wet evergreen dipterocarp rainforest with high endemic bird and amphibian richness.",
    ecologicalSensitivities: [
      "Headwater stream catchments",
      "Endemic understory flora",
      "Canopy edge disturbance"
    ],
    reportingGuidance:
      "Confirm whether trail-edge acoustics reflect permitted agricultural maintenance before escalating."
  },
  {
    name: "Muthurajawela Sanctuary",
    designation: "Coastal Peatland & Mangrove Corridor",
    latitude: 7.0684,
    longitude: 79.8542,
    siteName: "Muthurajawela",
    district: "Gampaha",
    coreBufferKm: 5.0,
    peripheralBufferKm: 10.0,
    habitatSummary:
      "Estuarine mangrove and peat-swamp wetland critical for flood attenuation and migratory waders.",
    ecologicalSensitivities: [
      "Mangrove root buffers",
      "Brackish tidal flow",
      "Foraging wading bird roosts"
    ],
    reportingGuidance:
      "Cross-check shoreline or reed compression against municipal drainage schedules."
  },
  {
    name: "Knuckles Conservation Forest",
    designation: "UNESCO Cloud Forest Biosphere",
    latitude: 7.4621,
    longitude: 80.785,
    siteName: "Knuckles Ridge",
    district: "Matale",
    coreBufferKm: 5.0,
    peripheralBufferKm: 10.0,
    habitatSummary:
      "Montane cloud forest massif regulating Mahaweli tributaries and cardamom-agroforestry boundaries.",
    ecologicalSensitivities: [
      "Steep ridge erosion gullies",
      "Cloud-forest bryophyte cover",
      "Stream headwaters"
    ],
    reportingGuidance:
      "Check baseline land-use permits along ridge estate margins during volunteer review."
  },
  {
    name: "Bundala National Park",
    designation: "Ramsar Coastal Lagoon Wetland",
    latitude: 6.1972,
    longitude: 81.2094,
    siteName: "Bundala",
    district: "Hambantota",
    coreBufferKm: 5.0,
    peripheralBufferKm: 10.0,
    habitatSummary:
      "Coastal lagoons, dunes, and scrub supporting wintering shorebirds and estuarine fisheries.",
    ecologicalSensitivities: [
      "Lagoon salinity balance",
      "Nocturnal shorebird nesting zones",
      "Coastal bund integrity"
    ],
    reportingGuidance:
      "Account for wind and nocturnal insect chorus when inspecting coastal acoustic recordings."
  },
  {
    name: "Horton Plains National Park",
    designation: "Montane Watershed Catchment",
    latitude: 6.8096,
    longitude: 80.8024,
    siteName: "Horton Plains",
    district: "Nuwara Eliya",
    coreBufferKm: 5.0,
    peripheralBufferKm: 10.0,
    habitatSummary:
      "High-altitude montane grassland and cloud-forest plateau feeding major island river basins.",
    ecologicalSensitivities: [
      "Stream turbidity & silt load",
      "Montane turf regeneration",
      "Frost-tolerant endemic flora"
    ],
    reportingGuidance:
      "Pair dry-weather stream turbidity reports with upstream rainfall and bank-slip checks."
  },
  {
    name: "Udawalawe Elephant Corridor",
    designation: "Dry-Zone Savanna & Reservoir Basin",
    latitude: 6.4389,
    longitude: 80.8886,
    siteName: "Udawalawe",
    district: "Monaragala / Ratnapura",
    coreBufferKm: 5.0,
    peripheralBufferKm: 10.0,
    habitatSummary:
      "Dry-zone grassland and reservoir catchment sustaining seasonal elephant movement corridors.",
    ecologicalSensitivities: [
      "Corridor transit visibility",
      "Reservoir shoreline scrub",
      "Human-wildlife boundary alerts"
    ],
    reportingGuidance:
      "Share verified wildlife corridor notes calmly without disclosing exact sensitive nesting points publicly."
  },
  {
    name: "Wilpattu Forest Complex",
    designation: "Villus Wetland & Dry Evergreen Forest",
    latitude: 8.4567,
    longitude: 80.0253,
    siteName: "Wilpattu",
    district: "Anuradhapura",
    coreBufferKm: 5.0,
    peripheralBufferKm: 10.0,
    habitatSummary:
      "Natural sand-rimmed villu lakes embedded in dry-zone monsoon forest.",
    ecologicalSensitivities: [
      "Villu seasonal water levels",
      "Dry-forest clearing edges",
      "Perimeter road acoustics"
    ],
    reportingGuidance:
      "Separate public road transit acoustics from off-trail boundary sound reports during review."
  },
  {
    name: "Colombo Urban Canal Basin",
    designation: "Metropolitan Flood-Mitigation Wetland",
    latitude: 6.9271,
    longitude: 79.8612,
    siteName: "Colombo Wetlands",
    district: "Colombo",
    coreBufferKm: 4.0,
    peripheralBufferKm: 8.0,
    habitatSummary:
      "Ramsar-recognized urban marsh and canal network protecting Colombo from monsoon flooding.",
    ecologicalSensitivities: [
      "Stormwater canal turbidity",
      "Urban wetland reedbeds",
      "Fill and drainage flow"
    ],
    reportingGuidance:
      "Compare canal visual turbidity against recent upstream storm surges or authorized dredging."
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

export function detectLivePatterns(
  observations: ObservationRecord[],
  includeControlledFallback = false
): RecurringPattern[] {
  const pool = includeControlledFallback
    ? observations
    : observations.filter((o) => o.dataOrigin !== "CONTROLLED_SAMPLE");
  if (pool.length < 2) return [];
  const visited = new Set<string>();
  const patterns: RecurringPattern[] = [];
  const windowMs = 14 * 86_400_000;

  for (let i = 0; i < pool.length; i++) {
    const seed = pool[i];
    if (visited.has(seed.id)) continue;
    const cluster = [seed];
    for (let j = 0; j < pool.length; j++) {
      if (i === j) continue;
      const cand = pool[j];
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
        reviewStatus: "PENDING_HUMAN_REVIEW",
        dataOrigin: "LIVE_GEMINI"
      });
    }
  }
  return patterns;
}

const nowMs = Date.now();
const DAY = 86_400_000;

export const CONTROLLED_SAMPLE_OBSERVATIONS: ObservationRecord[] = [
  {
    id: "OBS-SL-001",
    title: "Controlled Sample: Diesel machinery acoustic signature near Kudawa trail",
    description:
      "Intermittent diesel engine sound recorded along eastern perimeter road near Sinharaja Kudawa buffer at dawn.",
    languageCode: "EN",
    category: "possible_construction_machinery",
    confidencePercent: 78,
    evidenceSummary:
      "18s audio clip indicates intermittent 90–140 Hz mechanical harmonics; no visual clearance confirmed.",
    potentialConcern: "Potential unpermitted heavy machinery activity near forest buffer zone.",
    limitations:
      "Controlled baseline sample; cannot distinguish permitted road maintenance from audio alone.",
    suggestedNextStep: "Schedule daytime visual verification by local ranger.",
    latitude: 6.4052,
    longitude: 80.4188,
    siteName: "Sinharaja Kudawa Trail",
    district: "Ratnapura",
    observedAtLabel: "Sample · Today 06:42 LKT",
    createdEpochMs: nowMs - 0.5 * DAY,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: true,
    hasAudio: true,
    audioDurationSec: 18,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 82,
      evidenceQualityRating: "HIGH",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: [
        "Disturbed topsoil strip along shaded buffer trail",
        "Adjacent dipterocarp canopy intact"
      ],
      audioFindings: [
        "Periodic 90–140 Hz diesel harmonic pulses across 18s sample"
      ],
      textFindings: [
        "Field observer notes dawn engine cadence along eastern approach"
      ],
      acousticEnergyBars: [22, 35, 68, 74, 81, 63, 45, 72, 86, 79, 54, 41, 69, 77, 58, 36],
      hotspotRiskLevel: "HIGH_REVIEW_PRIORITY",
      nearestReserveName: "Sinharaja Forest Reserve",
      nearestReserveDistanceKm: 0.0,
      pipelineStagesExecuted: [
        "Stage 1: Image & Acoustic Envelope Pre-check",
        "Stage 2: Controlled Reference Baseline",
        "Stage 3A: Sinharaja Buffer Context",
        "Stage 4: Evidence Fusion Gate"
      ]
    }
  },
  {
    id: "OBS-SL-002",
    title: "Controlled Sample: Canopy gap & cut understory ferns along ridge",
    description:
      "වන මායිම අසල අලුතින් කපන ලද ගස් කඳන් කිහිපයක් සහ පඳුරු හෙළි කිරීමක් නිරීක්ෂණය විය.",
    languageCode: "SI",
    category: "possible_vegetation_disturbance",
    confidencePercent: 74,
    evidenceSummary:
      "Sinhala observer report and trail-edge frame note fresh cut marks along a 15-meter perimeter strip.",
    potentialConcern: "Possible localized canopy disturbance adjacent to trail.",
    limitations:
      "Controlled baseline sample; natural windfall or authorized boundary clearing cannot be ruled out.",
    suggestedNextStep: "Cross-check forestry permit registry during human review.",
    latitude: 6.4105,
    longitude: 80.4215,
    siteName: "Sinharaja Buffer North",
    district: "Ratnapura",
    observedAtLabel: "Sample · Yesterday 16:20 LKT",
    createdEpochMs: nowMs - 1.5 * DAY,
    reviewStatus: "IN_REVIEW",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: true,
    hasAudio: false,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 66,
      evidenceQualityRating: "MODERATE",
      multimodalConsistencyStatus: "PARTIALLY_SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["Visible understory shrub break near perimeter marker"],
      audioFindings: ["No field audio clip attached"],
      textFindings: ["Sinhala field report describes fresh cut stems and exposed earth"],
      acousticEnergyBars: [],
      hotspotRiskLevel: "HIGH_REVIEW_PRIORITY",
      nearestReserveName: "Sinharaja Forest Reserve",
      nearestReserveDistanceKm: 0.7,
      pipelineStagesExecuted: [
        "Stage 1: Photo Resolution & Exposure Check",
        "Stage 2: Controlled Reference Baseline",
        "Stage 3A: Sinharaja Buffer Context",
        "Stage 4: Evidence Fusion Gate"
      ]
    }
  },
  {
    id: "OBS-SL-003",
    title: "Controlled Sample: Wading birds foraging in mangrove lagoon",
    description:
      "Multiple white egrets/herons spotted foraging along calm mangrove roots with distinct dawn calls.",
    languageCode: "EN",
    category: "wildlife_bird_observation",
    confidencePercent: 84,
    evidenceSummary:
      "Visual silhouette consistent with wetland ardeids; 24s audio captures multi-bird morning chorus.",
    potentialConcern: "Healthy foraging habitat indicator; monitor tidal runoff.",
    limitations:
      "Backlit dawn silhouette prevents reliable species-level confirmation (genus/species unconfirmed).",
    suggestedNextStep: "Log in Muthurajawela seasonal bird count.",
    latitude: 7.0684,
    longitude: 79.8542,
    siteName: "Muthurajawela Sanctuary",
    district: "Gampaha",
    observedAtLabel: "Sample · 2 days ago",
    createdEpochMs: nowMs - 2 * DAY,
    reviewStatus: "HUMAN_VERIFIED",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: true,
    hasAudio: true,
    audioDurationSec: 24,
    reviewerNote: "Verified by Western Province wetland volunteer.",
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 79,
      evidenceQualityRating: "HIGH",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["At least 3 white wading birds in shallow estuarine lagoon"],
      audioFindings: ["Dawn avian vocalizations without mechanical hum"],
      textFindings: ["Observed feeding along intact mangrove prop roots"],
      acousticEnergyBars: [18, 28, 44, 31, 62, 55, 29, 48, 71, 37, 25, 52, 40, 22, 19, 14],
      hotspotRiskLevel: "ELEVATED",
      nearestReserveName: "Muthurajawela Sanctuary",
      nearestReserveDistanceKm: 0.0,
      pipelineStagesExecuted: [
        "Stage 1: Photo & Audio Pre-check",
        "Stage 2: Controlled Reference Baseline",
        "Stage 3A: Muthurajawela Context",
        "Stage 4: Evidence Fusion Gate"
      ]
    }
  },
  {
    id: "OBS-SL-004",
    title: "Controlled Sample: Nocturnal metallic percussion near lagoon bund",
    description:
      "கடற்கரை சதுப்பு நிலத்திற்கு அருகில் இரவு நேரத்தில் தொடர்ச்சியான உலோக சத்தம் கேட்டது. Repeated clanging heard 21:00–22:00.",
    languageCode: "TA",
    category: "unusual_environmental_noise",
    confidencePercent: 61,
    evidenceSummary:
      "32s nocturnal audio exhibits impulse spikes every 3–5s masked by heavy coastal insect chorus.",
    potentialConcern: "Unidentified nocturnal acoustic disturbance near coastal sanctuary buffer.",
    limitations:
      "High cricket background and missing night photograph reduce attribution confidence.",
    suggestedNextStep: "Request daytime ground inspection along northern bund track.",
    latitude: 6.1972,
    longitude: 81.2094,
    siteName: "Bundala Lagoon Buffer",
    district: "Hambantota",
    observedAtLabel: "Sample · 3 days ago",
    createdEpochMs: nowMs - 3 * DAY,
    reviewStatus: "PENDING_HUMAN_REVIEW",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: false,
    hasAudio: true,
    audioDurationSec: 32,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 51,
      evidenceQualityRating: "LOW",
      multimodalConsistencyStatus: "CONTRADICTORY",
      multimodalConflicts: [
        "Ambient nocturnal insect chorus partially masks impulse spikes; no visual frame available."
      ],
      imageFindings: ["No photograph attached (nocturnal darkness)"],
      audioFindings: ["Impulse bursts detected amid 3–5 kHz insect/amphibian band"],
      textFindings: ["Tamil field report describes repeated metallic clanging"],
      acousticEnergyBars: [30, 88, 25, 29, 92, 34, 28, 31, 85, 27, 33, 90, 26, 24, 79, 32],
      hotspotRiskLevel: "BASELINE",
      nearestReserveName: "Bundala National Park",
      nearestReserveDistanceKm: 0.0,
      pipelineStagesExecuted: [
        "Stage 1: Audio Envelope & Quality Check",
        "Stage 2: Controlled Reference Baseline",
        "Stage 3A: Bundala Ramsar Context",
        "Stage 4: Conflict & Calibration Gate"
      ]
    }
  },
  {
    id: "OBS-SL-005",
    title: "Controlled Sample: Canal drainage turbidity after dry spell",
    description: "சாலையோர கால்வாயில் மழை இல்லாதபோதும் கலங்கிய நீர் காணப்பட்டது.",
    languageCode: "TA",
    category: "other_environmental_observation",
    confidencePercent: 56,
    evidenceSummary: "Tamil observer notes sudden ochre sediment shift in urban flood-mitigation canal.",
    potentialConcern: "Possible upstream sediment discharge or culvert disturbance.",
    limitations: "Single-modality report without turbidity meter reading; storm runoff not excluded.",
    suggestedNextStep: "Request municipal drainage inspector check.",
    latitude: 6.9271,
    longitude: 79.8612,
    siteName: "Colombo Urban Canal",
    district: "Colombo",
    observedAtLabel: "Sample · 4 days ago",
    createdEpochMs: nowMs - 4 * DAY,
    reviewStatus: "NEEDS_MORE_EVIDENCE",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: true,
    hasAudio: false,
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 44,
      evidenceQualityRating: "LOW",
      multimodalConsistencyStatus: "SINGLE_MODALITY",
      multimodalConflicts: [],
      imageFindings: ["Ochre-tinted surface water along concrete canal wall"],
      audioFindings: ["Not applicable for turbidity observation"],
      textFindings: ["Tamil text confirms absence of local rainfall for 24h"],
      acousticEnergyBars: [],
      hotspotRiskLevel: "BASELINE",
      nearestReserveName: "Colombo Urban Canal Basin",
      nearestReserveDistanceKm: 0.0,
      pipelineStagesExecuted: [
        "Stage 1: Low-Detail Image Flag",
        "Stage 2: Controlled Reference Baseline",
        "Stage 3A: Colombo Urban Basin Context",
        "Stage 4: Evidence Fusion Gate"
      ]
    }
  },
  {
    id: "OBS-SL-006",
    title: "Controlled Sample: Follow-up hydraulic hum near Kudawa West",
    description:
      "Second morning report of hydraulic and tracked machinery sound along western Kudawa approach road.",
    languageCode: "EN",
    category: "possible_construction_machinery",
    confidencePercent: 75,
    evidenceSummary: "14s audio snippet matches 85–130 Hz spectral band noted in OBS-SL-001.",
    potentialConcern: "Repeated dawn mechanical acoustics within 1.2 km of Kudawa trail.",
    limitations: "Recorded inside shelter; vehicle could be travelling on a public access road.",
    suggestedNextStep: "Link with OBS-SL-001 in Environmental Memory review.",
    latitude: 6.4128,
    longitude: 80.4109,
    siteName: "Sinharaja Kudawa West",
    district: "Ratnapura",
    observedAtLabel: "Sample · 5 days ago",
    createdEpochMs: nowMs - 5 * DAY,
    reviewStatus: "HUMAN_VERIFIED",
    dataOrigin: "CONTROLLED_SAMPLE",
    hasPhoto: false,
    hasAudio: true,
    audioDurationSec: 14,
    reviewerNote: "Confirmed routine estate track grading by ranger.",
    intelligence: {
      schemaVersion: "echoearth-v2.0",
      evidenceQualityScore: 69,
      evidenceQualityRating: "MODERATE",
      multimodalConsistencyStatus: "SUPPORTED",
      multimodalConflicts: [],
      imageFindings: ["No photo attached"],
      audioFindings: ["Sustained 85–130 Hz mechanical band across 14s"],
      textFindings: ["Logged on western approach corridor"],
      acousticEnergyBars: [45, 58, 64, 62, 69, 71, 66, 63, 74, 70, 61, 59, 65, 68, 57, 52],
      hotspotRiskLevel: "HIGH_REVIEW_PRIORITY",
      nearestReserveName: "Sinharaja Forest Reserve",
      nearestReserveDistanceKm: 1.2,
      pipelineStagesExecuted: [
        "Stage 1: Audio Envelope Pre-check",
        "Stage 2: Controlled Reference Baseline",
        "Stage 3A: Sinharaja Buffer Context",
        "Stage 4: Evidence Fusion Gate"
      ]
    }
  }
];

export const CONTROLLED_SAMPLE_PATTERNS: RecurringPattern[] = [
  {
    id: "PAT-SL-SAMPLE-01",
    title: "Controlled Sample: Sinharaja Kudawa Corridor Overlap",
    category: "possible_construction_machinery",
    region: "Sinharaja Kudawa, Ratnapura",
    radiusKm: 1.2,
    dateWindow: "Within 5-day window",
    confidenceLabel: "Controlled sample correlation · Requires human review",
    summary:
      "Links baseline reports OBS-SL-001, OBS-SL-002, and OBS-SL-006 within 1.2 km to demonstrate spatial-temporal correlation without asserting single-cause harm.",
    supportingObservationIds: ["OBS-SL-001", "OBS-SL-002", "OBS-SL-006"],
    reviewStatus: "IN_REVIEW",
    dataOrigin: "CONTROLLED_SAMPLE"
  }
];

export const CONTROLLED_SAMPLE_EVIDENCE: EvidenceLogRecord[] = [
  {
    reportId: "EVD-SL-BASE-01",
    observationId: "OBS-SL-001",
    modelIdentifier: "controlled-baseline-dataset",
    schemaVersion: "echoearth-v2.0",
    requestTimestampIso: "2026-12-03T06:42:00Z",
    responseTimestampIso: "2026-12-03T06:42:00Z",
    latencyMs: 0,
    status: "CONTROLLED_BASELINE",
    category: "possible_construction_machinery",
    confidencePercent: 78,
    evidenceQualityScore: 82,
    multimodalStatus: "SUPPORTED",
    rawJsonResponse: JSON.stringify(
      {
        schema_version: "echoearth-v2.0",
        category: "possible_construction_machinery",
        confidence: 78,
        evidence_quality_score: 82,
        evidence_quality_rating: "HIGH",
        multimodal_consistency_status: "SUPPORTED",
        requires_human_review: true,
        note: "Controlled reference baseline — not a live Gemini API call."
      },
      null,
      2
    ),
    rationale: "Controlled reference scenario separating baseline fixtures from live Gemini API logs.",
    limitations: "Pre-seeded baseline fixture; not a live Gemini API call.",
    hasPhotoPayload: true,
    hasAudioPayload: true,
    validationResult: "PASSED_SCHEMA_INVARIANT (CONTROLLED FIXTURE)",
    dataOrigin: "CONTROLLED_SAMPLE"
  },
  {
    reportId: "EVD-SL-BASE-04",
    observationId: "OBS-SL-004",
    modelIdentifier: "controlled-baseline-dataset",
    schemaVersion: "echoearth-v2.0",
    requestTimestampIso: "2026-12-01T21:38:00Z",
    responseTimestampIso: "2026-12-01T21:38:00Z",
    latencyMs: 0,
    status: "CONTROLLED_BASELINE",
    category: "unusual_environmental_noise",
    confidencePercent: 61,
    evidenceQualityScore: 51,
    multimodalStatus: "CONTRADICTORY",
    rawJsonResponse: JSON.stringify(
      {
        schema_version: "echoearth-v2.0",
        category: "unusual_environmental_noise",
        confidence: 61,
        evidence_quality_score: 51,
        evidence_quality_rating: "LOW",
        multimodal_consistency_status: "CONTRADICTORY",
        multimodal_conflicts: [
          "Ambient nocturnal insect chorus partially masks impulse spikes; no visual frame available."
        ],
        requires_human_review: true
      },
      null,
      2
    ),
    rationale: "Demonstrates calibrated uncertainty when audio is masked and visual proof is missing.",
    limitations: "Pre-seeded baseline fixture; not a live Gemini API call.",
    hasPhotoPayload: false,
    hasAudioPayload: true,
    validationResult: "FLAGGED_CONTRADICTION_FOR_HUMAN_REVIEW",
    dataOrigin: "CONTROLLED_SAMPLE"
  }
];
