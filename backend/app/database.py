from __future__ import annotations

import importlib
import json
import os
import re
import sqlite3
import time
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional, Tuple

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_SQLITE_SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"
_MSSQL_SCHEMA_PATH = Path(__file__).resolve().parent / "schema_mssql.sql"
_SAFE_DB_NAME_RE = re.compile(r"^[A-Za-z0-9_]{1,64}$")


def _iso_utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def resolve_db_engine(explicit_path: Optional[str] = None) -> str:
    if explicit_path:
        return "sqlite"
    configured = os.getenv("DB_ENGINE", "").strip().lower()
    if configured in {"sqlite", "sqlite3"}:
        return "sqlite"
    if configured in {"mssql", "sqlserver", "sqlserver2022"}:
        return "mssql"
    if os.getenv("MSSQL_PASSWORD", "").strip():
        return "mssql"
    return "sqlite"


def resolve_db_path(explicit_path: Optional[str] = None) -> str:
    if explicit_path:
        return explicit_path
    env_path = os.getenv("ECHOEARTH_DB_PATH", "").strip()
    if env_path:
        return env_path
    db_url = os.getenv("DATABASE_URL", "").strip()
    if db_url.startswith("sqlite:///"):
        return db_url.removeprefix("sqlite:///")
    return str(_BACKEND_DIR / "echoearth.db")


def resolve_mssql_config() -> Dict[str, str]:
    default_host = "host.docker.internal" if Path("/.dockerenv").exists() else "127.0.0.1"
    server = os.getenv("MSSQL_SERVER", "").strip() or default_host
    port = os.getenv("MSSQL_PORT", "1433").strip() or "1433"
    database = os.getenv("MSSQL_DATABASE", "EchoEarth").strip() or "EchoEarth"
    if not _SAFE_DB_NAME_RE.match(database):
        raise ValueError(
            "MSSQL_DATABASE must contain only letters, digits, or underscores (1-64 chars)."
        )
    user = os.getenv("MSSQL_USER", "sa").strip() or "sa"
    password = os.getenv("MSSQL_PASSWORD", "").strip()
    if not password:
        raise ValueError(
            "MSSQL_PASSWORD is required when connecting to Microsoft SQL Server 2022."
        )
    trust_cert = os.getenv("MSSQL_TRUST_SERVER_CERTIFICATE", "yes").strip() or "yes"
    encrypt = os.getenv("MSSQL_ENCRYPT", "yes").strip() or "yes"
    return {
        "server": server,
        "port": port,
        "database": database,
        "user": user,
        "password": password,
        "encrypt": encrypt,
        "trust_cert": trust_cert,
    }


def build_mssql_connection_string(cfg: Dict[str, str], database_override: Optional[str] = None) -> str:
    db_name = database_override or cfg["database"]
    server_part = cfg["server"] if "," in cfg["server"] else f"{cfg['server']},{cfg['port']}"
    return (
        f"Server={server_part};"
        f"Database={db_name};"
        f"UID={cfg['user']};"
        f"PWD={cfg['password']};"
        f"Encrypt={cfg['encrypt']};"
        f"TrustServerCertificate={cfg['trust_cert']};"
    )


def _import_mssql_driver():
    try:
        return importlib.import_module("mssql_python")
    except ImportError as exc:
        raise RuntimeError(
            "mssql-python is not installed. Run 'pip install mssql-python' or rebuild Docker."
        ) from exc


@contextmanager
def get_connection(db_path: Optional[str] = None) -> Iterator[Tuple[str, Any]]:
    engine = resolve_db_engine(db_path)
    if engine == "mssql":
        cfg = resolve_mssql_config()
        driver = _import_mssql_driver()
        conn = driver.connect(build_mssql_connection_string(cfg))
        try:
            yield ("mssql", conn)
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
        return

    resolved = resolve_db_path(db_path)
    if resolved != ":memory:":
        Path(resolved).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(resolved, timeout=10.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA busy_timeout = 5000;")
        conn.execute("PRAGMA foreign_keys = ON;")
        yield ("sqlite", conn)
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _cursor_dicts(cursor: Any) -> List[Dict[str, Any]]:
    cols = [col[0] for col in (cursor.description or [])]
    rows = cursor.fetchall()
    return [dict(zip(cols, row)) for row in rows]


def _cursor_one_dict(cursor: Any) -> Optional[Dict[str, Any]]:
    row = cursor.fetchone()
    if row is None:
        return None
    cols = [col[0] for col in (cursor.description or [])]
    return dict(zip(cols, row))


def init_db(db_path: Optional[str] = None) -> str:
    engine = resolve_db_engine(db_path)
    if engine == "mssql":
        cfg = resolve_mssql_config()
        driver = _import_mssql_driver()
        last_exc: Optional[Exception] = None
        for attempt in range(3):
            try:
                master_conn = driver.connect(
                    build_mssql_connection_string(cfg, database_override="master"),
                    autocommit=True,
                )
                try:
                    cur = master_conn.cursor()
                    db_name = cfg["database"]
                    cur.execute(
                        f"IF DB_ID(N'{db_name}') IS NULL CREATE DATABASE [{db_name}];"
                    )
                finally:
                    master_conn.close()

                schema_sql = _MSSQL_SCHEMA_PATH.read_text(encoding="utf-8")
                db_conn = driver.connect(build_mssql_connection_string(cfg), autocommit=True)
                try:
                    cur = db_conn.cursor()
                    for batch in schema_sql.split("-- STATEMENT_SPLIT"):
                        stmt = batch.strip()
                        if stmt:
                            cur.execute(stmt)
                finally:
                    db_conn.close()
                return f"{cfg['server']}:{cfg['port']}/{cfg['database']}"
            except Exception as exc:
                last_exc = exc
                if attempt < 2:
                    time.sleep(2)
        raise RuntimeError(
            f"Failed connecting to SQL Server 2022 at {cfg['server']}:{cfg['port']}: {last_exc}"
        ) from last_exc

    schema_sql = _SQLITE_SCHEMA_PATH.read_text(encoding="utf-8")
    resolved = resolve_db_path(db_path)
    with get_connection(resolved) as (_, conn):
        conn.executescript(schema_sql)
    return resolved


def save_observation(obs: Dict[str, Any], db_path: Optional[str] = None) -> None:
    now_iso = _iso_utc_now()
    intel_json = json.dumps(obs.get("intelligence", {}), ensure_ascii=False)
    obs_id = obs["id"]
    title = obs["title"]
    description = obs["description"]
    language_code = obs.get("languageCode", obs.get("language_code", "EN"))
    category = obs["category"]
    confidence_percent = int(obs.get("confidencePercent", obs.get("confidence_percent", 0)))
    evidence_summary = obs.get("evidenceSummary", obs.get("evidence_summary", ""))
    potential_concern = obs.get("potentialConcern", obs.get("potential_concern", ""))
    limitations = obs.get("limitations", "")
    suggested_next_step = obs.get("suggestedNextStep", obs.get("suggested_next_step", ""))
    latitude = float(obs["latitude"])
    longitude = float(obs["longitude"])
    site_name = obs.get("siteName", obs.get("site_name", "Sri Lanka Field Site"))
    district = obs.get("district", "Colombo")
    observed_at_label = obs.get("observedAtLabel", obs.get("observed_at_label", "Saved in SQL"))
    created_epoch_ms = int(obs.get("createdEpochMs", obs.get("created_epoch_ms", 0)))
    review_status = obs.get("reviewStatus", obs.get("review_status", "PENDING_HUMAN_REVIEW"))
    data_origin = obs.get("dataOrigin", obs.get("data_origin", "LIVE_GEMINI"))
    has_photo = 1 if obs.get("hasPhoto", obs.get("has_photo", False)) else 0
    has_audio = 1 if obs.get("hasAudio", obs.get("has_audio", False)) else 0
    audio_duration_sec = obs.get("audioDurationSec", obs.get("audio_duration_sec"))
    reviewer_note = obs.get("reviewerNote", obs.get("reviewer_note"))
    dismiss_reason = obs.get("dismissReason", obs.get("dismiss_reason"))

    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM observations WHERE id = ?", (obs_id,))
        exists = cur.fetchone() is not None
        if exists:
            cur.execute(
                """
                UPDATE observations
                SET title = ?, category = ?, confidence_percent = ?, review_status = ?,
                    reviewer_note = COALESCE(?, reviewer_note),
                    dismiss_reason = COALESCE(?, dismiss_reason),
                    updated_at_iso = ?
                WHERE id = ?
                """,
                (
                    title,
                    category,
                    confidence_percent,
                    review_status,
                    reviewer_note,
                    dismiss_reason,
                    now_iso,
                    obs_id,
                ),
            )
        else:
            cur.execute(
                """
                INSERT INTO observations (
                    id, title, description, language_code, category, confidence_percent,
                    evidence_summary, potential_concern, limitations, suggested_next_step,
                    latitude, longitude, site_name, district, observed_at_label,
                    created_epoch_ms, review_status, data_origin, has_photo, has_audio,
                    audio_duration_sec, reviewer_note, dismiss_reason, intelligence_json, updated_at_iso
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    obs_id,
                    title,
                    description,
                    language_code,
                    category,
                    confidence_percent,
                    evidence_summary,
                    potential_concern,
                    limitations,
                    suggested_next_step,
                    latitude,
                    longitude,
                    site_name,
                    district,
                    observed_at_label,
                    created_epoch_ms,
                    review_status,
                    data_origin,
                    has_photo,
                    has_audio,
                    audio_duration_sec,
                    reviewer_note,
                    dismiss_reason,
                    intel_json,
                    now_iso,
                ),
            )


def _row_to_observation(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "languageCode": row["language_code"],
        "category": row["category"],
        "confidencePercent": row["confidence_percent"],
        "evidenceSummary": row["evidence_summary"],
        "potentialConcern": row["potential_concern"],
        "limitations": row["limitations"],
        "suggestedNextStep": row["suggested_next_step"],
        "latitude": float(row["latitude"]),
        "longitude": float(row["longitude"]),
        "siteName": row["site_name"],
        "district": row["district"],
        "observedAtLabel": row["observed_at_label"],
        "createdEpochMs": int(row["created_epoch_ms"]),
        "reviewStatus": row["review_status"],
        "dataOrigin": row["data_origin"],
        "hasPhoto": bool(row["has_photo"]),
        "hasAudio": bool(row["has_audio"]),
        "audioDurationSec": row["audio_duration_sec"],
        "reviewerNote": row["reviewer_note"],
        "dismissReason": row["dismiss_reason"],
        "intelligence": json.loads(row["intelligence_json"]),
        "storedInSql": True,
    }


def list_observations(db_path: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT * FROM observations ORDER BY created_epoch_ms DESC")
        return [_row_to_observation(r) for r in _cursor_dicts(cur)]


def get_observation(observation_id: str, db_path: Optional[str] = None) -> Optional[Dict[str, Any]]:
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT * FROM observations WHERE id = ?", (observation_id,))
        row = _cursor_one_dict(cur)
        return _row_to_observation(row) if row else None


def save_evidence_log(log: Dict[str, Any], db_path: Optional[str] = None) -> None:
    report_id = log["report_id"]
    params = (
        log["observation_id"],
        log["model_identifier"],
        log.get("schema_version", "echoearth-v2.0"),
        log["request_timestamp_iso"],
        log["response_timestamp_iso"],
        int(log["latency_ms"]),
        log["processing_status"],
        log["structured_category"],
        int(log["confidence_percent"]),
        int(log.get("evidence_quality_score", 0)),
        log.get("multimodal_status", "SINGLE_MODALITY"),
        log.get("raw_json_response", ""),
        log.get("rationale", ""),
        log.get("limitations", ""),
        1 if log.get("has_photo_payload") else 0,
        1 if log.get("has_audio_payload") else 0,
        log.get("error_message"),
        log.get("data_origin", "LIVE_GEMINI"),
    )

    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM evidence_logs WHERE report_id = ?", (report_id,))
        if cur.fetchone() is not None:
            cur.execute(
                """
                UPDATE evidence_logs
                SET observation_id = ?, model_identifier = ?, schema_version = ?,
                    request_timestamp_iso = ?, response_timestamp_iso = ?, latency_ms = ?,
                    processing_status = ?, structured_category = ?, confidence_percent = ?,
                    evidence_quality_score = ?, multimodal_status = ?, raw_json_response = ?,
                    rationale = ?, limitations = ?, has_photo_payload = ?,
                    has_audio_payload = ?, error_message = ?, data_origin = ?
                WHERE report_id = ?
                """,
                params + (report_id,),
            )
        else:
            cur.execute(
                """
                INSERT INTO evidence_logs (
                    report_id, observation_id, model_identifier, schema_version,
                    request_timestamp_iso, response_timestamp_iso, latency_ms,
                    processing_status, structured_category, confidence_percent,
                    evidence_quality_score, multimodal_status, raw_json_response,
                    rationale, limitations, has_photo_payload, has_audio_payload,
                    error_message, data_origin
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (report_id,) + params,
            )


def list_evidence_logs(db_path: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT * FROM evidence_logs ORDER BY request_timestamp_iso DESC")
        rows = _cursor_dicts(cur)
        return [
            {
                "reportId": r["report_id"],
                "observationId": r["observation_id"],
                "modelIdentifier": r["model_identifier"],
                "schemaVersion": r["schema_version"],
                "requestTimestampIso": r["request_timestamp_iso"],
                "responseTimestampIso": r["response_timestamp_iso"],
                "latencyMs": r["latency_ms"],
                "status": r["processing_status"],
                "category": r["structured_category"],
                "confidencePercent": r["confidence_percent"],
                "evidenceQualityScore": r["evidence_quality_score"],
                "multimodalStatus": r["multimodal_status"],
                "rawJsonResponse": r["raw_json_response"],
                "rationale": r["rationale"],
                "limitations": r["limitations"],
                "hasPhotoPayload": bool(r["has_photo_payload"]),
                "hasAudioPayload": bool(r["has_audio_payload"]),
                "validationResult": "PASSED_STAGE4_FUSION_GATE"
                if r["processing_status"] == "SUCCESS"
                else (
                    "PARTIAL_FALLBACK_VALIDATED"
                    if r["processing_status"] == "INCOMPLETE"
                    else "FAILED_API_OR_VALIDATION"
                ),
                "errorMessage": r["error_message"],
                "dataOrigin": r["data_origin"],
            }
            for r in rows
        ]


def record_review_transition(
    observation_id: str,
    new_status: str,
    corrected_category: Optional[str] = None,
    reviewer_note: Optional[str] = None,
    dismiss_reason: Optional[str] = None,
    snapshot: Optional[Dict[str, Any]] = None,
    db_path: Optional[str] = None,
    reviewer_name: Optional[str] = None,
    reviewer_id: Optional[str] = None,
) -> Dict[str, Any]:
    now_iso = _iso_utc_now()
    if new_status == "DISMISSED" and not (dismiss_reason or "").strip() and not (reviewer_note or "").strip():
        raise ValueError("Rejecting/dismissing an observation requires a reason or reviewer comment.")
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute(
            "SELECT review_status, category FROM observations WHERE id = ?",
            (observation_id,),
        )
        existing = _cursor_one_dict(cur)

        if existing and existing["review_status"] == "HUMAN_VERIFIED":
            raise ValueError(
                f"Observation {observation_id} is already HUMAN_VERIFIED and locked against modification."
            )

        from_status = existing["review_status"] if existing else (
            snapshot.get("reviewStatus", "PENDING_HUMAN_REVIEW") if snapshot else "PENDING_HUMAN_REVIEW"
        )
        effective_category = corrected_category or (
            existing["category"] if existing else (snapshot.get("category") if snapshot else "other_environmental_observation")
        )

        if existing:
            cur.execute(
                """
                UPDATE observations
                SET review_status = ?, category = ?,
                    reviewer_note = COALESCE(?, reviewer_note),
                    dismiss_reason = COALESCE(?, dismiss_reason),
                    updated_at_iso = ?
                WHERE id = ?
                """,
                (
                    new_status,
                    effective_category,
                    reviewer_note,
                    dismiss_reason,
                    now_iso,
                    observation_id,
                ),
            )
        elif snapshot is not None:
            merged = dict(snapshot)
            intel_json = json.dumps(merged.get("intelligence", {}), ensure_ascii=False)
            cur.execute(
                """
                INSERT INTO observations (
                    id, title, description, language_code, category, confidence_percent,
                    evidence_summary, potential_concern, limitations, suggested_next_step,
                    latitude, longitude, site_name, district, observed_at_label,
                    created_epoch_ms, review_status, data_origin, has_photo, has_audio,
                    audio_duration_sec, reviewer_note, dismiss_reason, intelligence_json, updated_at_iso
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    observation_id,
                    merged.get("title", observation_id),
                    merged.get("description", ""),
                    merged.get("languageCode", "EN"),
                    effective_category,
                    int(merged.get("confidencePercent", 0)),
                    merged.get("evidenceSummary", ""),
                    merged.get("potentialConcern", ""),
                    merged.get("limitations", ""),
                    merged.get("suggestedNextStep", ""),
                    float(merged.get("latitude", 7.45)),
                    float(merged.get("longitude", 80.55)),
                    merged.get("siteName", "Sri Lanka Field Site"),
                    merged.get("district", "Colombo"),
                    merged.get("observedAtLabel", "Synced Snapshot"),
                    int(merged.get("createdEpochMs", 0)),
                    new_status,
                    merged.get("dataOrigin", "CONTROLLED_SAMPLE"),
                    1 if merged.get("hasPhoto") else 0,
                    1 if merged.get("hasAudio") else 0,
                    merged.get("audioDurationSec"),
                    reviewer_note,
                    dismiss_reason,
                    intel_json,
                    now_iso,
                ),
            )

        action = (
            "HUMAN_VERIFIED"
            if new_status == "HUMAN_VERIFIED"
            else (
                "DISMISSED"
                if new_status == "DISMISSED"
                else ("IN_REVIEW" if new_status == "IN_REVIEW" else "EVIDENCE_REQUESTED")
            )
        )
        audit_id = f"AUD-{uuid.uuid4().hex[:8].upper()}"
        base_note = (dismiss_reason or reviewer_note or "Reviewer decision recorded").strip()
        actor = (reviewer_name or reviewer_id or "").strip()
        audit_note = f"[Reviewer: {actor}] {base_note}" if actor else base_note
        audit_note = audit_note[:500]
        cur.execute(
            """
            INSERT INTO audit_history (id, observation_id, action, from_status, to_status, note, timestamp_iso)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (audit_id, observation_id, action, from_status, new_status, audit_note, now_iso),
        )
        return {
            "id": audit_id,
            "observationId": observation_id,
            "action": action,
            "fromStatus": from_status,
            "toStatus": new_status,
            "note": audit_note,
            "reviewerName": actor or None,
            "timestampIso": now_iso,
        }


def list_audit_history(db_path: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT * FROM audit_history ORDER BY timestamp_iso DESC")
        rows = _cursor_dicts(cur)
        return [
            {
                "id": r["id"],
                "observationId": r["observation_id"],
                "action": r["action"],
                "fromStatus": r["from_status"],
                "toStatus": r["to_status"],
                "note": r["note"],
                "timestampIso": r["timestamp_iso"],
            }
            for r in rows
        ]


def save_review_correction(corr: Dict[str, Any], db_path: Optional[str] = None) -> None:
    eligible = 1 if corr.get("review_status") == "HUMAN_VERIFIED" else 0
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO review_corrections (
                correction_id, observation_id, original_category, corrected_category,
                review_status, reviewer_note, evidence_quality_score,
                eligible_for_active_learning, model_identifier, schema_version, recorded_at_iso
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                corr["correction_id"],
                corr["observation_id"],
                corr["original_category"],
                corr["corrected_category"],
                corr["review_status"],
                corr.get("reviewer_note"),
                int(corr.get("evidence_quality_score", 70)),
                eligible,
                corr.get("model_identifier", "gemini-2.5-flash"),
                corr.get("schema_version", "echoearth-v2.0"),
                corr["recorded_at_iso"],
            ),
        )


def list_review_corrections(db_path: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT * FROM review_corrections ORDER BY recorded_at_iso DESC")
        rows = _cursor_dicts(cur)
        return [
            {
                "id": r["correction_id"],
                "observationId": r["observation_id"],
                "originalCategory": r["original_category"],
                "correctedCategory": r["corrected_category"],
                "reviewStatus": r["review_status"],
                "reviewerNote": r["reviewer_note"] or "",
                "evidenceQualityScore": r["evidence_quality_score"],
                "eligibleForActiveLearning": bool(r["eligible_for_active_learning"]),
                "modelIdentifier": r["model_identifier"],
                "schemaVersion": r["schema_version"],
                "recordedAtIso": r["recorded_at_iso"],
            }
            for r in rows
        ]


def save_change_detection(report: Dict[str, Any], db_path: Optional[str] = None) -> None:
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO change_detections (
                id, site_context, model_identifier, schema_version,
                vegetation_change_summary, water_or_land_cover_change,
                lighting_weather_camera_confounders, change_significance,
                limitations, before_dimensions, after_dimensions,
                payload_delta_percent, latency_ms, recorded_at_iso
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                f"CHG-{uuid.uuid4().hex[:8].upper()}",
                report["site_context"],
                report["model_identifier"],
                report.get("schema_version", "echoearth-v2.0"),
                report["vegetation_change_summary"],
                report["water_or_land_cover_change"],
                report["lighting_weather_camera_confounders"],
                report["change_significance"],
                report["limitations"],
                report["before_dimensions"],
                report["after_dimensions"],
                int(report["payload_delta_percent"]),
                int(report["latency_ms"]),
                _iso_utc_now(),
            ),
        )


def list_change_detections(db_path: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        cur.execute("SELECT * FROM change_detections ORDER BY recorded_at_iso DESC")
        return _cursor_dicts(cur)


def get_sql_summary(db_path: Optional[str] = None) -> Dict[str, Any]:
    engine = resolve_db_engine(db_path)
    counts = {}
    with get_connection(db_path) as (_, conn):
        cur = conn.cursor()
        for table in (
            "observations",
            "evidence_logs",
            "audit_history",
            "review_corrections",
            "change_detections",
        ):
            cur.execute(f"SELECT COUNT(*) AS c FROM {table}")
            row = cur.fetchone()
            counts[table] = int(row[0]) if row else 0

    if engine == "mssql":
        cfg = resolve_mssql_config()
        return {
            "sql_connected": True,
            "sql_engine": "mssql-server-2022",
            "sqlite_version": f"{cfg['server']}:{cfg['port']}/{cfg['database']}",
            "db_path": f"mssql://{cfg['user']}@{cfg['server']}:{cfg['port']}/{cfg['database']}",
            "counts": counts,
        }

    resolved = resolve_db_path(db_path)
    return {
        "sql_connected": True,
        "sql_engine": "sqlite3",
        "sqlite_version": sqlite3.sqlite_version,
        "db_path": resolved,
        "counts": counts,
    }
