PRAGMA busy_timeout = 5000;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS observations (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    language_code TEXT NOT NULL CHECK (language_code IN ('EN', 'SI', 'TA')),
    category TEXT NOT NULL,
    confidence_percent INTEGER NOT NULL CHECK (confidence_percent BETWEEN 0 AND 100),
    evidence_summary TEXT NOT NULL,
    potential_concern TEXT NOT NULL,
    limitations TEXT NOT NULL,
    suggested_next_step TEXT NOT NULL,
    latitude REAL NOT NULL CHECK (latitude BETWEEN -90.0 AND 90.0),
    longitude REAL NOT NULL CHECK (longitude BETWEEN -180.0 AND 180.0),
    site_name TEXT NOT NULL,
    district TEXT NOT NULL,
    observed_at_label TEXT NOT NULL,
    created_epoch_ms INTEGER NOT NULL,
    review_status TEXT NOT NULL,
    data_origin TEXT NOT NULL,
    has_photo INTEGER NOT NULL DEFAULT 0 CHECK (has_photo IN (0, 1)),
    has_audio INTEGER NOT NULL DEFAULT 0 CHECK (has_audio IN (0, 1)),
    audio_duration_sec INTEGER,
    reviewer_note TEXT,
    dismiss_reason TEXT,
    intelligence_json TEXT NOT NULL,
    updated_at_iso TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_observations_created ON observations(created_epoch_ms DESC);
CREATE INDEX IF NOT EXISTS idx_observations_status ON observations(review_status);

CREATE TABLE IF NOT EXISTS evidence_logs (
    report_id TEXT PRIMARY KEY,
    observation_id TEXT NOT NULL,
    model_identifier TEXT NOT NULL,
    schema_version TEXT NOT NULL,
    request_timestamp_iso TEXT NOT NULL,
    response_timestamp_iso TEXT NOT NULL,
    latency_ms INTEGER NOT NULL,
    processing_status TEXT NOT NULL,
    structured_category TEXT NOT NULL,
    confidence_percent INTEGER NOT NULL,
    evidence_quality_score INTEGER NOT NULL DEFAULT 0,
    multimodal_status TEXT NOT NULL DEFAULT 'SINGLE_MODALITY',
    raw_json_response TEXT NOT NULL,
    rationale TEXT NOT NULL,
    limitations TEXT NOT NULL,
    has_photo_payload INTEGER NOT NULL DEFAULT 0 CHECK (has_photo_payload IN (0, 1)),
    has_audio_payload INTEGER NOT NULL DEFAULT 0 CHECK (has_audio_payload IN (0, 1)),
    error_message TEXT,
    data_origin TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_evidence_logs_obs ON evidence_logs(observation_id);
CREATE INDEX IF NOT EXISTS idx_evidence_logs_time ON evidence_logs(request_timestamp_iso DESC);

CREATE TABLE IF NOT EXISTS audit_history (
    id TEXT PRIMARY KEY,
    observation_id TEXT NOT NULL,
    action TEXT NOT NULL,
    from_status TEXT NOT NULL,
    to_status TEXT NOT NULL,
    note TEXT NOT NULL,
    timestamp_iso TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_history_obs ON audit_history(observation_id);

CREATE TABLE IF NOT EXISTS review_corrections (
    correction_id TEXT PRIMARY KEY,
    observation_id TEXT NOT NULL,
    original_category TEXT NOT NULL,
    corrected_category TEXT NOT NULL,
    review_status TEXT NOT NULL,
    reviewer_note TEXT,
    evidence_quality_score INTEGER NOT NULL,
    eligible_for_active_learning INTEGER NOT NULL CHECK (eligible_for_active_learning IN (0, 1)),
    model_identifier TEXT NOT NULL,
    schema_version TEXT NOT NULL,
    recorded_at_iso TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_review_corrections_obs ON review_corrections(observation_id);

CREATE TABLE IF NOT EXISTS change_detections (
    id TEXT PRIMARY KEY,
    site_context TEXT NOT NULL,
    model_identifier TEXT NOT NULL,
    schema_version TEXT NOT NULL,
    vegetation_change_summary TEXT NOT NULL,
    water_or_land_cover_change TEXT NOT NULL,
    lighting_weather_camera_confounders TEXT NOT NULL,
    change_significance TEXT NOT NULL,
    limitations TEXT NOT NULL,
    before_dimensions TEXT NOT NULL,
    after_dimensions TEXT NOT NULL,
    payload_delta_percent INTEGER NOT NULL,
    latency_ms INTEGER NOT NULL,
    recorded_at_iso TEXT NOT NULL
);
