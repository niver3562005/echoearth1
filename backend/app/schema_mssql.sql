IF OBJECT_ID(N'dbo.observations', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.observations (
        id NVARCHAR(128) NOT NULL PRIMARY KEY,
        title NVARCHAR(512) NOT NULL,
        description NVARCHAR(MAX) NOT NULL,
        language_code NVARCHAR(8) NOT NULL CHECK (language_code IN ('EN', 'SI', 'TA')),
        category NVARCHAR(128) NOT NULL,
        confidence_percent INT NOT NULL CHECK (confidence_percent BETWEEN 0 AND 100),
        evidence_summary NVARCHAR(MAX) NOT NULL,
        potential_concern NVARCHAR(MAX) NOT NULL,
        limitations NVARCHAR(MAX) NOT NULL,
        suggested_next_step NVARCHAR(MAX) NOT NULL,
        latitude FLOAT NOT NULL CHECK (latitude BETWEEN -90.0 AND 90.0),
        longitude FLOAT NOT NULL CHECK (longitude BETWEEN -180.0 AND 180.0),
        site_name NVARCHAR(256) NOT NULL,
        district NVARCHAR(256) NOT NULL,
        observed_at_label NVARCHAR(256) NOT NULL,
        created_epoch_ms BIGINT NOT NULL,
        review_status NVARCHAR(64) NOT NULL,
        data_origin NVARCHAR(64) NOT NULL,
        has_photo BIT NOT NULL DEFAULT 0,
        has_audio BIT NOT NULL DEFAULT 0,
        audio_duration_sec INT NULL,
        reviewer_note NVARCHAR(MAX) NULL,
        dismiss_reason NVARCHAR(MAX) NULL,
        intelligence_json NVARCHAR(MAX) NOT NULL,
        updated_at_iso NVARCHAR(64) NOT NULL
    );
    CREATE INDEX idx_observations_created ON dbo.observations(created_epoch_ms DESC);
    CREATE INDEX idx_observations_status ON dbo.observations(review_status);
END;
-- STATEMENT_SPLIT
IF OBJECT_ID(N'dbo.evidence_logs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.evidence_logs (
        report_id NVARCHAR(128) NOT NULL PRIMARY KEY,
        observation_id NVARCHAR(128) NOT NULL,
        model_identifier NVARCHAR(128) NOT NULL,
        schema_version NVARCHAR(64) NOT NULL,
        request_timestamp_iso NVARCHAR(64) NOT NULL,
        response_timestamp_iso NVARCHAR(64) NOT NULL,
        latency_ms INT NOT NULL,
        processing_status NVARCHAR(64) NOT NULL,
        structured_category NVARCHAR(128) NOT NULL,
        confidence_percent INT NOT NULL,
        evidence_quality_score INT NOT NULL DEFAULT 0,
        multimodal_status NVARCHAR(64) NOT NULL DEFAULT 'SINGLE_MODALITY',
        raw_json_response NVARCHAR(MAX) NOT NULL,
        rationale NVARCHAR(MAX) NOT NULL,
        limitations NVARCHAR(MAX) NOT NULL,
        has_photo_payload BIT NOT NULL DEFAULT 0,
        has_audio_payload BIT NOT NULL DEFAULT 0,
        error_message NVARCHAR(MAX) NULL,
        data_origin NVARCHAR(64) NOT NULL
    );
    CREATE INDEX idx_evidence_logs_obs ON dbo.evidence_logs(observation_id);
    CREATE INDEX idx_evidence_logs_time ON dbo.evidence_logs(request_timestamp_iso DESC);
END;
-- STATEMENT_SPLIT
IF OBJECT_ID(N'dbo.audit_history', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.audit_history (
        id NVARCHAR(128) NOT NULL PRIMARY KEY,
        observation_id NVARCHAR(128) NOT NULL,
        action NVARCHAR(64) NOT NULL,
        from_status NVARCHAR(64) NOT NULL,
        to_status NVARCHAR(64) NOT NULL,
        note NVARCHAR(MAX) NOT NULL,
        timestamp_iso NVARCHAR(64) NOT NULL
    );
    CREATE INDEX idx_audit_history_obs ON dbo.audit_history(observation_id);
END;
-- STATEMENT_SPLIT
IF OBJECT_ID(N'dbo.review_corrections', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.review_corrections (
        correction_id NVARCHAR(128) NOT NULL PRIMARY KEY,
        observation_id NVARCHAR(128) NOT NULL,
        original_category NVARCHAR(128) NOT NULL,
        corrected_category NVARCHAR(128) NOT NULL,
        review_status NVARCHAR(64) NOT NULL,
        reviewer_note NVARCHAR(MAX) NULL,
        evidence_quality_score INT NOT NULL,
        eligible_for_active_learning BIT NOT NULL,
        model_identifier NVARCHAR(128) NOT NULL,
        schema_version NVARCHAR(64) NOT NULL,
        recorded_at_iso NVARCHAR(64) NOT NULL
    );
    CREATE INDEX idx_review_corrections_obs ON dbo.review_corrections(observation_id);
END;
-- STATEMENT_SPLIT
IF OBJECT_ID(N'dbo.change_detections', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.change_detections (
        id NVARCHAR(128) NOT NULL PRIMARY KEY,
        site_context NVARCHAR(256) NOT NULL,
        model_identifier NVARCHAR(128) NOT NULL,
        schema_version NVARCHAR(64) NOT NULL,
        vegetation_change_summary NVARCHAR(MAX) NOT NULL,
        water_or_land_cover_change NVARCHAR(MAX) NOT NULL,
        lighting_weather_camera_confounders NVARCHAR(MAX) NOT NULL,
        change_significance NVARCHAR(128) NOT NULL,
        limitations NVARCHAR(MAX) NOT NULL,
        before_dimensions NVARCHAR(64) NOT NULL,
        after_dimensions NVARCHAR(64) NOT NULL,
        payload_delta_percent INT NOT NULL,
        latency_ms INT NOT NULL,
        recorded_at_iso NVARCHAR(64) NOT NULL
    );
END;
