"""SQLite persistence backing SmartCare operational portal workflows (caretaker links, health library, providers, audit logs, preferences, support tickets)."""

from __future__ import annotations

import json
import math
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterator

_initialized_dbs: set[str] = set()
_notification_listeners: list[Callable[[str, dict[str, Any]], None]] = []


def register_notification_listener(callback: Callable[[str, dict[str, Any]], None]) -> None:
    if callback not in _notification_listeners:
        _notification_listeners.append(callback)

DEFAULT_DB_PATH = Path(
    os.getenv(
        "SMARTCARE_PORTAL_DB",
        str(Path(__file__).resolve().parent.parent / "data" / "smartcare_portal.db"),
    )
)

DEFAULT_ARTICLES = [
    {
        "title": "Recognizing Urgent vs. Routine Symptoms",
        "category": "Emergency Preparedness",
        "summary": "Learn clear warning signs that require immediate emergency hospital care instead of a scheduled outpatient clinic visit.",
        "body": "Chest pressure, difficulty breathing, sudden confusion, weakness on one side, seizures, and severe uncontrolled bleeding require immediate emergency medical attention. For mild persistent fever, skin rashes, or gradual joint discomfort, booking a timely primary-care or specialist consultation is generally appropriate.",
        "reviewer": "Clinical Advisory Board",
        "status": "PUBLISHED",
    },
    {
        "title": "How to Prepare for a Specialist Appointment",
        "category": "Symptom Awareness",
        "summary": "A practical checklist for organizing your timeline, medications, and lab results before seeing a doctor.",
        "body": "Bring a concise note covering when symptoms started, how often they occur, what makes them better or worse, known allergies, and current daily medications. Having recent blood panels organized helps clinicians evaluate concerns faster.",
        "reviewer": "Primary Care Review",
        "status": "PUBLISHED",
    },
    {
        "title": "Understanding Common Blood Panel Measurements",
        "category": "Preventive Care",
        "summary": "Overview of hemoglobin, fasting glucose, lipid cholesterol ratios, and why reference ranges vary by lab.",
        "body": "Laboratory reference intervals can differ slightly depending on the analyzer and fasting state. Borderline hemoglobin, vitamin D, or cholesterol numbers should always be interpreted alongside your full medical history by a physician.",
        "reviewer": "Diagnostics Editorial Team",
        "status": "PUBLISHED",
    },
    {
        "title": "Everyday Hydration and Balanced Meal Planning",
        "category": "Nutrition",
        "summary": "Practical principles for balancing fiber, protein, complex carbohydrates, and hydration throughout the week.",
        "body": "Pair whole grains with lentils, eggs, yogurt, or leafy vegetables to maintain steadier daily energy. Individuals managing diabetes, kidney conditions, or hypertension should follow individualized nutrition plans from their clinician.",
        "reviewer": "Nutrition Guidance Panel",
        "status": "PUBLISHED",
    },
]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _safe_json_list(raw: str | None) -> list[Any]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a))), 2)


def _record_consent_event(
    conn: sqlite3.Connection,
    invitation_id: int,
    actor_email: str,
    actor_role: str,
    action: str,
    status_before: str | None,
    status_after: str,
    permissions: list[str],
    revision: int,
    created_at: str,
) -> None:
    conn.execute(
        """INSERT INTO caretaker_consent_events
        (invitation_id, actor_email, actor_role, action, status_before, status_after,
         permissions_json, consent_revision, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            invitation_id,
            actor_email.strip().lower(),
            actor_role.strip().upper(),
            action.upper(),
            status_before,
            status_after.upper(),
            json.dumps(permissions),
            revision,
            created_at,
        ),
    )


def _resolve_db_path(db_path: Path | None = None) -> Path:
    return db_path if db_path is not None else DEFAULT_DB_PATH


@contextmanager
def _connect(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    target = _resolve_db_path(db_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), timeout=10.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA busy_timeout = 5000")
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute("PRAGMA foreign_keys = ON")
        with conn:
            yield conn
    finally:
        conn.close()


def init_portal_db(db_path: Path | None = None, force: bool = False, seed_demo: bool = False) -> None:
    target = _resolve_db_path(db_path)
    if seed_demo and os.getenv("SMARTCARE_ENVIRONMENT", "production").strip().lower() not in {
        "dev",
        "development",
        "test",
    }:
        raise RuntimeError("Demo data seeding is disabled outside development and test environments")
    resolved = str(Path(target).resolve())
    if not force and resolved in _initialized_dbs and Path(target).exists():
        return
    with _connect(target) as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS caretaker_invitations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                patient_email TEXT NOT NULL,
                patient_name TEXT NOT NULL,
                caretaker_email TEXT NOT NULL,
                caretaker_name TEXT NOT NULL,
                relationship TEXT NOT NULL,
                permissions_json TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'PENDING',
                consent_revision INTEGER NOT NULL DEFAULT 1,
                responded_at TEXT,
                revoked_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS caretaker_consent_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                invitation_id INTEGER NOT NULL,
                actor_email TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                action TEXT NOT NULL,
                status_before TEXT,
                status_after TEXT NOT NULL,
                permissions_json TEXT NOT NULL,
                consent_revision INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TRIGGER IF NOT EXISTS caretaker_consent_events_no_update
            BEFORE UPDATE ON caretaker_consent_events
            BEGIN SELECT RAISE(ABORT, 'Consent events are append-only'); END;

            CREATE TRIGGER IF NOT EXISTS caretaker_consent_events_no_delete
            BEFORE DELETE ON caretaker_consent_events
            BEGIN SELECT RAISE(ABORT, 'Consent events are append-only'); END;

            CREATE TABLE IF NOT EXISTS patient_snapshots (
                patient_email TEXT PRIMARY KEY,
                patient_name TEXT NOT NULL,
                blood_group TEXT DEFAULT '',
                allergies TEXT DEFAULT '',
                emergency_notes TEXT DEFAULT '',
                latest_specialist TEXT DEFAULT '',
                active_sos_json TEXT DEFAULT '[]',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS health_articles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                summary TEXT NOT NULL,
                body TEXT NOT NULL,
                reviewer TEXT NOT NULL DEFAULT 'Editorial Team',
                status TEXT NOT NULL DEFAULT 'PUBLISHED',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS custom_providers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                facility_type TEXT NOT NULL DEFAULT 'Hospital',
                address TEXT NOT NULL,
                city TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                phone TEXT NOT NULL,
                specialties_json TEXT NOT NULL,
                emergency_available INTEGER NOT NULL DEFAULT 0,
                rating REAL NOT NULL DEFAULT 4.5,
                verified INTEGER NOT NULL DEFAULT 1,
                verification_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                actor_email TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                action TEXT NOT NULL,
                target TEXT NOT NULL,
                details TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS user_preferences (
                user_email TEXT PRIMARY KEY,
                email_reminders INTEGER NOT NULL DEFAULT 1,
                sos_notifications INTEGER NOT NULL DEFAULT 1,
                weekly_digest INTEGER NOT NULL DEFAULT 0,
                preferred_radius_km INTEGER NOT NULL DEFAULT 25,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS support_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                reference_code TEXT NOT NULL UNIQUE,
                request_type TEXT NOT NULL,
                email TEXT NOT NULL,
                full_name TEXT DEFAULT '',
                notes TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'OPEN',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS role_onboarding (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL,
                full_name TEXT NOT NULL,
                requested_role TEXT NOT NULL,
                details_json TEXT NOT NULL,
                reference_code TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'RECORDED',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS doctor_profiles (
                doctor_email TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                specialty TEXT NOT NULL DEFAULT 'General Physician',
                qualification TEXT NOT NULL DEFAULT 'MBBS, MD',
                registration_no TEXT NOT NULL DEFAULT 'MCI-verified',
                affiliated_hospital TEXT NOT NULL DEFAULT 'SmartCare Affiliated Clinic',
                city TEXT NOT NULL DEFAULT '',
                fee_inr INTEGER NOT NULL DEFAULT 600,
                teleconsult_available INTEGER NOT NULL DEFAULT 1,
                bio TEXT DEFAULT '',
                verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS doctor_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                doctor_email TEXT NOT NULL,
                day_label TEXT NOT NULL,
                time_window TEXT NOT NULL,
                mode TEXT NOT NULL DEFAULT 'In-Person',
                facility_name TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'OPEN',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS doctor_consultations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                doctor_email TEXT NOT NULL,
                patient_email TEXT NOT NULL,
                patient_name TEXT NOT NULL,
                age INTEGER,
                chief_complaint TEXT NOT NULL,
                symptoms_summary TEXT NOT NULL,
                lab_flags_summary TEXT DEFAULT '',
                urgency TEXT NOT NULL DEFAULT 'MODERATE',
                status TEXT NOT NULL DEFAULT 'AWAITING_REVIEW',
                doctor_notes TEXT DEFAULT '',
                ai_brief TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS ai_telemetry_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                module TEXT NOT NULL,
                category TEXT NOT NULL,
                urgency TEXT NOT NULL DEFAULT 'NONE',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                recipient_email TEXT NOT NULL,
                category TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                link_to TEXT DEFAULT '',
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )

        def _ensure_column(table: str, col: str, ddl: str) -> None:
            existing = {r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()}
            if col not in existing:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}")

        provider_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(custom_providers)").fetchall()
        }
        legacy_provider_verification = "verification_status" not in provider_columns
        _ensure_column("custom_providers", "verification_status", "TEXT NOT NULL DEFAULT 'PENDING_REVIEW'")
        if legacy_provider_verification:
            # The old boolean was set true by the admin entry route without verification evidence.
            # Preserve provider records while removing that unsupported public trust claim.
            conn.execute(
                "UPDATE custom_providers SET verified = 0, verification_status = 'PENDING_REVIEW'"
            )
        _ensure_column("custom_providers", "image_url", "TEXT DEFAULT ''")
        _ensure_column("custom_providers", "website", "TEXT DEFAULT ''")
        _ensure_column("custom_providers", "opening_hours", "TEXT DEFAULT ''")
        _ensure_column("doctor_profiles", "image_url", "TEXT DEFAULT ''")
        _ensure_column("doctor_profiles", "latitude", "REAL")
        _ensure_column("doctor_profiles", "longitude", "REAL")
        _ensure_column("doctor_profiles", "verification_status", "TEXT NOT NULL DEFAULT 'UNVERIFIED'")
        _ensure_column("doctor_consultations", "target_specialty", "TEXT DEFAULT ''")
        _ensure_column("doctor_consultations", "target_hospital", "TEXT DEFAULT ''")
        _ensure_column("doctor_consultations", "patient_city", "TEXT DEFAULT ''")
        _ensure_column("doctor_consultations", "distance_km", "REAL")
        _ensure_column("caretaker_invitations", "caretaker_phone", "TEXT DEFAULT ''")
        _ensure_column("caretaker_invitations", "caregiver_age", "INTEGER")
        _ensure_column("caretaker_invitations", "safeguarding_notes", "TEXT DEFAULT ''")
        _ensure_column("caretaker_invitations", "primary_contact", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column("caretaker_invitations", "consent_revision", "INTEGER NOT NULL DEFAULT 1")
        _ensure_column("caretaker_invitations", "responded_at", "TEXT")
        _ensure_column("caretaker_invitations", "revoked_at", "TEXT")
        _ensure_column("patient_snapshots", "patient_phone", "TEXT DEFAULT ''")
        _ensure_column("patient_snapshots", "age", "INTEGER")
        _ensure_column("patient_snapshots", "gender", "TEXT DEFAULT ''")
        _ensure_column("patient_snapshots", "chronic_conditions", "TEXT DEFAULT ''")

        article_count = conn.execute("SELECT COUNT(*) FROM health_articles").fetchone()[0]
        if article_count == 0:
            now = _now_iso()
            for item in DEFAULT_ARTICLES:
                conn.execute(
                    "INSERT INTO health_articles (title, category, summary, body, reviewer, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (item["title"], item["category"], item["summary"], item["body"], item["reviewer"], item["status"], now),
                )

        audit_count = conn.execute("SELECT COUNT(*) FROM audit_logs").fetchone()[0]
        if audit_count == 0:
            conn.execute(
                "INSERT INTO audit_logs (actor_email, actor_role, action, target, details, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    "system@smartcare.health",
                    "ADMIN",
                    "PORTAL_INITIALIZED",
                    "Clinical Guides & Consent Registry",
                    "Default health guides and consent tracking initialized.",
                    _now_iso(),
                ),
            )

        doc_count = conn.execute("SELECT COUNT(*) FROM doctor_profiles").fetchone()[0]
        if seed_demo and doc_count == 0:
            now = _now_iso()
            conn.execute(
                """INSERT INTO doctor_profiles
                (doctor_email, full_name, specialty, qualification, registration_no, affiliated_hospital, city, fee_inr, teleconsult_available, bio, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    "dr.kavya@smartcare.health",
                    "Dr. Kavya Nair",
                    "Neurologist",
                    "MD, DM (Neurology)",
                    "NMC-KA-44812",
                    "ClearView Multispecialty Hospital",
                    "Multi-City Telehealth & OPD",
                    800,
                    1,
                    "12+ years managing migraine disorders, neuropathy, dizziness evaluation, and post-stroke preventive follow-ups.",
                    now,
                ),
            )
            sample_slots = [
                ("dr.kavya@smartcare.health", "Mon - Wed", "09:30 AM - 01:00 PM", "In-Person", "ClearView Multispecialty OPD", "OPEN", now),
                ("dr.kavya@smartcare.health", "Thu - Sat", "03:00 PM - 06:00 PM", "Teleconsult", "SmartCare Video Desk", "OPEN", now),
                ("dr.kavya@smartcare.health", "Saturday", "10:00 AM - 12:30 PM", "In-Person", "ClearView Neurology Wing", "OPEN", now),
            ]
            conn.executemany(
                "INSERT INTO doctor_slots (doctor_email, day_label, time_window, mode, facility_name, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                sample_slots,
            )
            sample_consults = [
                (
                    "dr.kavya@smartcare.health",
                    "arun@smartcare.health",
                    "Arun Kumar",
                    34,
                    "Recurring throbbing left-sided headache with visual aura",
                    "Duration: 3 days, severity MODERATE, mild nausea and light sensitivity.",
                    "Hemoglobin: 10.4 g/dL (LOW); Vitamin D: 18 ng/mL (LOW)",
                    "MODERATE",
                    "AWAITING_REVIEW",
                    "",
                    "",
                    now,
                    now,
                ),
                (
                    "dr.kavya@smartcare.health",
                    "meera.patient@smartcare.health",
                    "Meera Deshpande",
                    48,
                    "Morning postural dizziness and transient tinnitus",
                    "Symptoms worse on standing quickly over the past 5 days.",
                    "Fasting Glucose: 108 mg/dL (BORDERLINE); BP log normal",
                    "MODERATE",
                    "SCHEDULED",
                    "Orthostatic vitals check & vestibular screening planned.",
                    "Pre-visit focus: Evaluate postural BP drop, hydration status, and vestibular vs cervical triggers.",
                    now,
                    now,
                ),
                (
                    "dr.kavya@smartcare.health",
                    "rohit.sharma@smartcare.health",
                    "Rohit Sharma",
                    56,
                    "Follow-up on tingling in bilateral fingertips",
                    "Gradual numbness over 3 weeks; B12 supplementation started previously.",
                    "HbA1c: 6.8% (HIGH); Vitamin B12: 190 pg/mL (LOW)",
                    "HIGH",
                    "FOLLOW_UP",
                    "Order nerve conduction check if sensory deficit persists.",
                    "Pre-visit focus: Correlate peripheral paresthesia with elevated HbA1c and low B12.",
                    now,
                    now,
                ),
            ]
            conn.executemany(
                """INSERT INTO doctor_consultations
                (doctor_email, patient_email, patient_name, age, chief_complaint, symptoms_summary, lab_flags_summary, urgency, status, doctor_notes, ai_brief, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                sample_consults,
            )

        if seed_demo:
            tele_count = conn.execute("SELECT COUNT(*) FROM ai_telemetry_events").fetchone()[0]
            if tele_count == 0:
                now = _now_iso()
                seed_events = [
                    ("SYMPTOM_TRIAGE", "Neurologist", "MODERATE", now),
                    ("SYMPTOM_TRIAGE", "General Physician", "LOW", now),
                    ("SYMPTOM_TRIAGE", "Cardiologist", "URGENT", now),
                    ("LAB_REPORT", "CBC & Metabolic", "MODERATE", now),
                    ("DOCTOR_BRIEF", "Neurologist", "MODERATE", now),
                ]
                conn.executemany(
                    "INSERT INTO ai_telemetry_events (module, category, urgency, created_at) VALUES (?, ?, ?, ?)",
                    seed_events,
                )
    _initialized_dbs.add(resolved)


def log_audit(
    actor_email: str,
    actor_role: str,
    action: str,
    target: str,
    details: str,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_portal_db(db_path)
    now = _now_iso()
    with _connect(db_path) as conn:
        cur = conn.execute(
            "INSERT INTO audit_logs (actor_email, actor_role, action, target, details, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (actor_email, actor_role, action, target, details, now),
        )
        return {
            "id": cur.lastrowid,
            "actorEmail": actor_email,
            "actorRole": actor_role,
            "action": action,
            "target": target,
            "details": details,
            "createdAt": now,
        }


def list_audit_logs(limit: int = 100, db_path: Path | None = None) -> list[dict[str, Any]]:
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [
        {
            "id": r["id"],
            "actorEmail": r["actor_email"],
            "actorRole": r["actor_role"],
            "action": r["action"],
            "target": r["target"],
            "details": r["details"],
            "createdAt": r["created_at"],
        }
        for r in rows
    ]


def upsert_patient_snapshot(
    patient_email: str,
    patient_name: str,
    blood_group: str | None = None,
    allergies: str | None = None,
    emergency_notes: str | None = None,
    latest_specialist: str | None = None,
    active_sos: list[dict[str, Any]] | None = None,
    patient_phone: str | None = None,
    age: int | None = None,
    gender: str | None = None,
    chronic_conditions: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_portal_db(db_path)
    now = _now_iso()
    norm = patient_email.strip().lower()
    with _connect(db_path) as conn:
        existing = conn.execute(
            "SELECT * FROM patient_snapshots WHERE patient_email = ?",
            (norm,),
        ).fetchone()
        keys = set(existing.keys()) if existing else set()
        next_blood = blood_group if blood_group is not None else (existing["blood_group"] if existing else "")
        next_allergies = allergies if allergies is not None else (existing["allergies"] if existing else "")
        next_notes = emergency_notes if emergency_notes is not None else (existing["emergency_notes"] if existing else "")
        next_spec = latest_specialist if latest_specialist is not None else (existing["latest_specialist"] if existing else "")
        sos_json = json.dumps(active_sos) if active_sos is not None else (existing["active_sos_json"] if existing else "[]")
        next_phone = patient_phone if patient_phone is not None else (existing["patient_phone"] if ("patient_phone" in keys) else "")
        next_age = age if age is not None else (existing["age"] if ("age" in keys) else None)
        next_gender = gender if gender is not None else (existing["gender"] if ("gender" in keys) else "")
        next_chronic = chronic_conditions if chronic_conditions is not None else (existing["chronic_conditions"] if ("chronic_conditions" in keys) else "")
        conn.execute(
            """INSERT INTO patient_snapshots
            (patient_email, patient_name, blood_group, allergies, emergency_notes, latest_specialist, active_sos_json, patient_phone, age, gender, chronic_conditions, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(patient_email) DO UPDATE SET
              patient_name = excluded.patient_name,
              blood_group = excluded.blood_group,
              allergies = excluded.allergies,
              emergency_notes = excluded.emergency_notes,
              latest_specialist = excluded.latest_specialist,
              active_sos_json = excluded.active_sos_json,
              patient_phone = excluded.patient_phone,
              age = excluded.age,
              gender = excluded.gender,
              chronic_conditions = excluded.chronic_conditions,
              updated_at = excluded.updated_at""",
            (
                norm,
                patient_name,
                next_blood,
                next_allergies,
                next_notes,
                next_spec,
                sos_json,
                next_phone,
                next_age,
                next_gender,
                next_chronic,
                now,
            ),
        )
        prev_active_ids = {
            item.get("id")
            for item in _safe_json_list(existing["active_sos_json"] if existing else "[]")
            if isinstance(item, dict) and str(item.get("status", "")).upper() == "ACTIVE"
        }
        new_actives = [
            item
            for item in (active_sos or [])
            if isinstance(item, dict)
            and str(item.get("status", "")).upper() == "ACTIVE"
            and item.get("id") not in prev_active_ids
        ]
        sos_notifications: list[tuple[str, str, str, str, str]] = []
        if new_actives:
            links = conn.execute(
                "SELECT caretaker_email, permissions_json FROM caretaker_invitations WHERE patient_email = ? AND status = 'ACCEPTED'",
                (norm,),
            ).fetchall()
            latest_msg = str(new_actives[0].get("message") or "Emergency assistance requested.").strip()
            for link in links:
                perms = [str(p) for p in _safe_json_list(link["permissions_json"])]
                if "SOS_ALERTS" in perms:
                    sos_notifications.append(
                        (
                            link["caretaker_email"],
                            "SOS_ALERT",
                            f"Emergency SOS from {patient_name}",
                            latest_msg[:180],
                            "/caretaker/dashboard",
                        )
                    )
    for recipient, category, title, message, link_to in sos_notifications:
        create_notification(recipient, category, title, message, link_to, db_path)
    return get_patient_snapshot(norm, patient_name, db_path)


def get_patient_snapshot(
    patient_email: str,
    patient_name: str = "",
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_portal_db(db_path)
    norm = patient_email.strip().lower()
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM patient_snapshots WHERE patient_email = ?", (norm,)).fetchone()
    if not row:
        return {
            "patientEmail": norm,
            "patientName": patient_name or norm,
            "bloodGroup": "",
            "allergies": "",
            "emergencyNotes": "",
            "latestSpecialist": "",
            "patientPhone": "",
            "age": None,
            "gender": "",
            "chronicConditions": "",
            "activeSos": [],
            "updatedAt": _now_iso(),
        }
    keys = set(row.keys())
    return {
        "patientEmail": row["patient_email"],
        "patientName": row["patient_name"],
        "bloodGroup": row["blood_group"] or "",
        "allergies": row["allergies"] or "",
        "emergencyNotes": row["emergency_notes"] or "",
        "latestSpecialist": row["latest_specialist"] or "",
        "patientPhone": row["patient_phone"] if "patient_phone" in keys else "",
        "age": row["age"] if "age" in keys else None,
        "gender": row["gender"] if "gender" in keys else "",
        "chronicConditions": row["chronic_conditions"] if "chronic_conditions" in keys else "",
        "activeSos": _safe_json_list(row["active_sos_json"]),
        "updatedAt": row["updated_at"],
    }


def create_caretaker_invitation(
    patient_email: str,
    patient_name: str,
    caretaker_email: str,
    caretaker_name: str,
    relationship: str,
    permissions: list[str],
    caretaker_phone: str = "",
    caregiver_age: int | None = None,
    safeguarding_notes: str = "",
    primary_contact: bool = False,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_portal_db(db_path)
    p_email = patient_email.strip().lower()
    c_email = caretaker_email.strip().lower()
    if p_email == c_email:
        raise ValueError("You cannot invite your own account email as a caretaker.")
    now = _now_iso()
    allowed_permissions = {"HEALTH_SUMMARY", "SOS_ALERTS"}
    clean_perms = [
        permission
        for permission in dict.fromkeys(str(p).strip().upper() for p in permissions)
        if permission in allowed_permissions
    ]
    with _connect(db_path) as conn:
        dup = conn.execute(
            "SELECT id FROM caretaker_invitations WHERE patient_email = ? AND caretaker_email = ? AND status IN ('PENDING', 'ACCEPTED')",
            (p_email, c_email),
        ).fetchone()
        if dup:
            raise ValueError("An active or pending invitation already exists for this caretaker email.")
        if primary_contact:
            conn.execute("UPDATE caretaker_invitations SET primary_contact = 0 WHERE patient_email = ?", (p_email,))
        cur = conn.execute(
            """INSERT INTO caretaker_invitations
            (patient_email, patient_name, caretaker_email, caretaker_name, relationship, permissions_json, status, caretaker_phone, caregiver_age, safeguarding_notes, primary_contact, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?)""",
            (
                p_email,
                patient_name,
                c_email,
                caretaker_name.strip(),
                relationship.strip(),
                json.dumps(clean_perms),
                caretaker_phone.strip(),
                caregiver_age,
                safeguarding_notes.strip(),
                1 if primary_contact else 0,
                now,
                now,
            ),
        )
        inv_id = cur.lastrowid
        _record_consent_event(
            conn, inv_id, p_email, "PATIENT", "INVITED", None, "PENDING", clean_perms, 1, now
        )
    log_audit(p_email, "PATIENT", "CARETAKER_INVITED", c_email, f"Permissions: {', '.join(clean_perms)}", db_path)
    create_notification(
        c_email,
        "CARETAKER_INVITE",
        "New Caretaker Invitation",
        f"{patient_name} invited you as their caretaker ({relationship.strip()}).",
        "/caretaker/invitations",
        db_path,
    )
    return {
        "id": inv_id,
        "patientEmail": p_email,
        "patientName": patient_name,
        "caretakerEmail": c_email,
        "caretakerName": caretaker_name.strip(),
        "relationship": relationship.strip(),
        "permissions": clean_perms,
        "status": "PENDING",
        "consentRevision": 1,
        "respondedAt": None,
        "revokedAt": None,
        "caretakerPhone": caretaker_phone.strip(),
        "caregiverAge": caregiver_age,
        "safeguardingNotes": safeguarding_notes.strip(),
        "primaryContact": bool(primary_contact),
        "createdAt": now,
    }


def _serialize_invitation(r: sqlite3.Row, viewer_role: str | None = None) -> dict[str, Any]:
    keys = set(r.keys())
    hide_patient_email = (viewer_role or "").strip().upper() == "CAREGIVER"
    return {
        "id": r["id"],
        "patientEmail": "Restricted by consent" if hide_patient_email else r["patient_email"],
        "patientName": r["patient_name"],
        "caretakerEmail": r["caretaker_email"],
        "caretakerName": r["caretaker_name"],
        "relationship": r["relationship"],
        "permissions": json.loads(r["permissions_json"]),
        "status": r["status"],
        "consentRevision": r["consent_revision"] if "consent_revision" in keys else 1,
        "respondedAt": r["responded_at"] if "responded_at" in keys else None,
        "revokedAt": r["revoked_at"] if "revoked_at" in keys else None,
        "caretakerPhone": r["caretaker_phone"] if "caretaker_phone" in keys else "",
        "caregiverAge": r["caregiver_age"] if "caregiver_age" in keys else None,
        "safeguardingNotes": r["safeguarding_notes"] if "safeguarding_notes" in keys else "",
        "primaryContact": bool(r["primary_contact"]) if "primary_contact" in keys else False,
        "createdAt": r["created_at"],
        "updatedAt": r["updated_at"],
    }


def list_invitations_for_user(email: str, role: str, db_path: Path | None = None) -> list[dict[str, Any]]:
    init_portal_db(db_path)
    norm = email.lower()
    with _connect(db_path) as conn:
        if role == "ADMIN":
            rows = conn.execute("SELECT * FROM caretaker_invitations ORDER BY id DESC").fetchall()
        elif role == "CAREGIVER":
            rows = conn.execute(
                "SELECT * FROM caretaker_invitations WHERE caretaker_email = ? ORDER BY id DESC",
                (norm,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM caretaker_invitations WHERE patient_email = ? ORDER BY id DESC",
                (norm,),
            ).fetchall()
    return [_serialize_invitation(r, role) for r in rows]


def update_invitation_permissions(
    invitation_id: int,
    actor_email: str,
    actor_role: str,
    permissions: list[str],
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    """Allow only the patient who granted access to change its consent scopes."""
    init_portal_db(db_path)
    allowed = {"HEALTH_SUMMARY", "SOS_ALERTS"}
    clean_perms = [p for p in dict.fromkeys(str(p).upper() for p in permissions) if p in allowed]
    now = _now_iso()
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM caretaker_invitations WHERE id = ?", (invitation_id,)).fetchone()
        if not row:
            return None
        if actor_role.strip().upper() != "PATIENT" or row["patient_email"] != actor_email.strip().lower():
            raise PermissionError("Only the patient can update caretaker access permissions.")
        if str(row["status"]).upper() in {"DECLINED", "REVOKED", "EXPIRED"}:
            raise PermissionError("Consent scopes cannot be changed on an inactive invitation.")
        current_status = str(row["status"]).upper()
        revision = int(row["consent_revision"]) + 1
        cursor = conn.execute(
            """UPDATE caretaker_invitations SET permissions_json = ?, updated_at = ?, consent_revision = ?
            WHERE id = ? AND status = ? AND consent_revision = ?""",
            (json.dumps(clean_perms), now, revision, invitation_id, current_status, int(row["consent_revision"])),
        )
        if cursor.rowcount != 1:
            raise PermissionError("Invitation consent changed; reload and try again.")
        _record_consent_event(
            conn, invitation_id, actor_email, actor_role, "SCOPES_CHANGED", current_status,
            current_status, clean_perms, revision, now,
        )
        updated = conn.execute("SELECT * FROM caretaker_invitations WHERE id = ?", (invitation_id,)).fetchone()
    log_audit(actor_email, actor_role, "CARETAKER_PERMISSIONS_UPDATED", row["caretaker_email"], f"Permissions: {', '.join(clean_perms) or 'NONE'}", db_path)
    create_notification(
        row["caretaker_email"],
        "CARETAKER_INVITE",
        "Shared Care Permissions Updated",
        f"{row['patient_name']} updated your shared access: {', '.join(p.replace('_', ' ').title() for p in clean_perms) or 'View restricted'}.",
        "/caretaker/dashboard",
        db_path,
    )
    return _serialize_invitation(updated, actor_role)


def respond_to_invitation(
    invitation_id: int,
    actor_email: str,
    actor_role: str,
    status: str,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    init_portal_db(db_path)
    norm_status = status.upper()
    if norm_status not in {"ACCEPTED", "DECLINED", "REVOKED"}:
        return None
    now = _now_iso()
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM caretaker_invitations WHERE id = ?", (invitation_id,)).fetchone()
        if not row:
            return None
        current_status = str(row["status"]).upper()
        role = actor_role.strip().upper()
        email = actor_email.strip().lower()
        if norm_status in {"ACCEPTED", "DECLINED"} and (role != "CAREGIVER" or row["caretaker_email"] != email):
            raise PermissionError("Only the invited caretaker can accept or decline this invitation.")
        if norm_status == "REVOKED" and (role != "PATIENT" or row["patient_email"] != email):
            raise PermissionError("Only the patient can revoke this invitation.")
        allowed = {
            "PENDING": {"ACCEPTED", "DECLINED", "REVOKED"},
            "ACCEPTED": {"REVOKED"},
            "DECLINED": set(),
            "REVOKED": set(),
            "EXPIRED": set(),
        }
        if norm_status not in allowed.get(current_status, set()):
            raise PermissionError(f"Invitation cannot transition from {current_status} to {norm_status}.")
        revision = int(row["consent_revision"]) + 1
        responded_at = now if norm_status in {"ACCEPTED", "DECLINED"} else row["responded_at"]
        revoked_at = now if norm_status == "REVOKED" else row["revoked_at"]
        cursor = conn.execute(
            """UPDATE caretaker_invitations SET status = ?, updated_at = ?, responded_at = ?,
            revoked_at = ?, consent_revision = ? WHERE id = ? AND status = ? AND consent_revision = ?""",
            (
                norm_status, now, responded_at, revoked_at, revision, invitation_id,
                current_status, int(row["consent_revision"]),
            ),
        )
        if cursor.rowcount != 1:
            raise PermissionError("Invitation status changed; reload and try again.")
        _record_consent_event(
            conn, invitation_id, email, role, norm_status, current_status, norm_status,
            _safe_json_list(row["permissions_json"]), revision, now,
        )
        updated = conn.execute("SELECT * FROM caretaker_invitations WHERE id = ?", (invitation_id,)).fetchone()
    log_audit(actor_email, actor_role, f"INVITATION_{norm_status}", row["patient_email"], f"Invitation #{invitation_id} -> {norm_status}", db_path)
    if norm_status in {"ACCEPTED", "DECLINED"}:
        create_notification(
            row["patient_email"],
            "CARETAKER_INVITE",
            f"Invitation {norm_status.title()}",
            f"{row['caretaker_name']} {norm_status.lower()} your caretaker invitation.",
            "/caretakers",
            db_path,
        )
    elif norm_status == "REVOKED":
        create_notification(
            row["caretaker_email"],
            "CARETAKER_INVITE",
            "Caretaker Access Revoked",
            f"{row['patient_name']} revoked shared caretaker access.",
            "/caretaker/dashboard",
            db_path,
        )
    return _serialize_invitation(updated, actor_role)


def list_connected_patients_for_caretaker(
    caretaker_email: str,
    is_admin: bool = False,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        if is_admin:
            links = conn.execute("SELECT * FROM caretaker_invitations WHERE status = 'ACCEPTED'").fetchall()
        else:
            links = conn.execute(
                "SELECT * FROM caretaker_invitations WHERE caretaker_email = ? AND status = 'ACCEPTED'",
                (caretaker_email.lower(),),
            ).fetchall()

        emails = list({link["patient_email"] for link in links})
        snap_by_email: dict[str, sqlite3.Row] = {}
        if emails:
            placeholders = ",".join("?" for _ in emails)
            snaps = conn.execute(
                f"SELECT * FROM patient_snapshots WHERE patient_email IN ({placeholders})",
                tuple(emails),
            ).fetchall()
            snap_by_email = {s["patient_email"]: s for s in snaps}

        results = []
        for link in links:
            snap = snap_by_email.get(link["patient_email"])
            skeys = set(snap.keys()) if snap else set()
            lkeys = set(link.keys())
            perms = [str(p) for p in _safe_json_list(link["permissions_json"])]
            allow_health = is_admin or "HEALTH_SUMMARY" in perms
            allow_sos = is_admin or "SOS_ALERTS" in perms
            sos_list = _safe_json_list(snap["active_sos_json"]) if (snap and allow_sos) else []
            results.append(
                {
                    "connectionId": link["id"],
                    "patientEmail": link["patient_email"] if is_admin else "Restricted by consent",
                    "patientName": snap["patient_name"] if snap else link["patient_name"],
                    "patientPhone": ((snap["patient_phone"] if "patient_phone" in skeys else "") or "Not shared") if allow_health else "Restricted by consent",
                    "age": snap["age"] if ("age" in skeys and allow_health) else None,
                    "gender": ((snap["gender"] if "gender" in skeys else "") or "Not specified") if allow_health else "Restricted by consent",
                    "chronicConditions": ((snap["chronic_conditions"] if "chronic_conditions" in skeys else "") or "None recorded") if allow_health else "Restricted by consent",
                    "relationship": link["relationship"],
                    "caretakerName": link["caretaker_name"],
                    "caretakerEmail": link["caretaker_email"],
                    "caretakerPhone": link["caretaker_phone"] if "caretaker_phone" in lkeys else "",
                    "safeguardingNotes": link["safeguarding_notes"] if "safeguarding_notes" in lkeys else "",
                    "primaryContact": bool(link["primary_contact"]) if "primary_contact" in lkeys else False,
                    "permissions": perms,
                    "bloodGroup": ((snap["blood_group"] if snap else "") or "Not shared") if allow_health else "Restricted by consent",
                    "allergies": ((snap["allergies"] if snap else "") or "None shared") if allow_health else "Restricted by consent",
                    "emergencyNotes": ((snap["emergency_notes"] if snap else "") or "No special notes provided") if allow_health else "Restricted by consent",
                    "latestSpecialist": ((snap["latest_specialist"] if snap else "") or "No recent assessments") if allow_health else "Restricted by consent",
                    "activeSos": sos_list,
                    "updatedAt": (snap["updated_at"] if snap else link["updated_at"]),
                }
            )
    return results


def list_health_articles(only_published: bool = True, db_path: Path | None = None) -> list[dict[str, Any]]:
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        if only_published:
            rows = conn.execute("SELECT * FROM health_articles WHERE status = 'PUBLISHED' ORDER BY id DESC").fetchall()
        else:
            rows = conn.execute("SELECT * FROM health_articles ORDER BY id DESC").fetchall()
    return [dict(r) for r in rows]


def save_health_article(
    title: str,
    category: str,
    summary: str,
    body: str,
    reviewer: str,
    status: str,
    actor_email: str,
    article_id: int | None = None,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    init_portal_db(db_path)
    now = _now_iso()
    norm_status = status.upper() if status.upper() in {"PUBLISHED", "DRAFT", "ARCHIVED"} else "DRAFT"
    with _connect(db_path) as conn:
        if article_id:
            conn.execute(
                """UPDATE health_articles
                SET title = ?, category = ?, summary = ?, body = ?, reviewer = ?, status = ?, updated_at = ?
                WHERE id = ?""",
                (title, category, summary, body, reviewer, norm_status, now, article_id),
            )
            row = conn.execute("SELECT * FROM health_articles WHERE id = ?", (article_id,)).fetchone()
            if not row:
                return None
        else:
            cur = conn.execute(
                """INSERT INTO health_articles (title, category, summary, body, reviewer, status, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (title, category, summary, body, reviewer, norm_status, now),
            )
            row = conn.execute("SELECT * FROM health_articles WHERE id = ?", (cur.lastrowid,)).fetchone()
    log_audit(actor_email, "ADMIN", "HEALTH_CONTENT_SAVED", title, f"Category: {category}, Status: {norm_status}", db_path)
    return dict(row)


def delete_health_article(article_id: int, actor_email: str, db_path: Path | None = None) -> bool:
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        cur = conn.execute("DELETE FROM health_articles WHERE id = ?", (article_id,))
        deleted = cur.rowcount > 0
    if deleted:
        log_audit(actor_email, "ADMIN", "HEALTH_CONTENT_DELETED", f"Article #{article_id}", "Article removed from library.", db_path)
    return deleted


def list_custom_providers(
    lat: float | None = None,
    lng: float | None = None,
    include_unverified: bool = False,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        query = "SELECT * FROM custom_providers"
        if not include_unverified:
            query += " WHERE verified = 1 AND verification_status = 'VERIFIED'"
        rows = conn.execute(query + " ORDER BY id DESC").fetchall()
    return [
        {
            "id": 9000 + int(r["id"]),
            "dbId": int(r["id"]),
            "name": r["name"],
            "facilityType": r["facility_type"],
            "address": r["address"],
            "city": r["city"],
            "latitude": float(r["latitude"]),
            "longitude": float(r["longitude"]),
            "phone": r["phone"],
            "website": r["website"] if "website" in r.keys() else "",
            "openingHours": r["opening_hours"] if "opening_hours" in r.keys() else "",
            "imageUrl": r["image_url"] if "image_url" in r.keys() else "",
            "specialties": _safe_json_list(r["specialties_json"]),
            "emergencyAvailable": bool(r["emergency_available"]),
            "rating": float(r["rating"])
            if bool(r["verified"]) and r["verification_status"] == "VERIFIED"
            else None,
            "distanceKm": _haversine_km(lat, lng, float(r["latitude"]), float(r["longitude"])) if (lat is not None and lng is not None) else None,
            "verified": bool(r["verified"]) and r["verification_status"] == "VERIFIED",
            "verificationStatus": r["verification_status"],
            "source": "VERIFIED"
            if bool(r["verified"]) and r["verification_status"] == "VERIFIED"
            else "ADMIN_SUBMITTED",
        }
        for r in rows
    ]


def create_custom_provider(
    payload: dict[str, Any],
    actor_email: str,
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_portal_db(db_path)
    now = _now_iso()
    specs = payload.get("specialties") or ["General Physician"]
    image_url = str(payload.get("imageUrl") or "").strip()
    website = str(payload.get("website") or "").strip()
    opening_hours = str(payload.get("openingHours") or "").strip()
    with _connect(db_path) as conn:
        cur = conn.execute(
            """INSERT INTO custom_providers
            (name, facility_type, address, city, latitude, longitude, phone, specialties_json, emergency_available, rating, verified, image_url, website, opening_hours, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                payload["name"],
                payload.get("facilityType", "Hospital"),
                payload["address"],
                payload["city"],
                float(payload["latitude"]),
                float(payload["longitude"]),
                payload["phone"],
                json.dumps(specs),
                1 if payload.get("emergencyAvailable") else 0,
                float(payload["rating"]) if payload.get("rating") is not None else 0.0,
                0,
                image_url,
                website,
                opening_hours,
                now,
            ),
        )
        new_id = cur.lastrowid
    log_audit(actor_email, "ADMIN", "PROVIDER_ADDED", payload["name"], f"City: {payload['city']}", db_path)
    return {
        "id": 9000 + int(new_id),
        "dbId": int(new_id),
        "name": payload["name"],
        "facilityType": payload.get("facilityType", "Hospital"),
        "address": payload["address"],
        "city": payload["city"],
        "latitude": float(payload["latitude"]),
        "longitude": float(payload["longitude"]),
        "phone": payload["phone"],
        "website": website,
        "openingHours": opening_hours,
        "imageUrl": image_url,
        "specialties": specs,
        "emergencyAvailable": bool(payload.get("emergencyAvailable")),
        "rating": float(payload["rating"]) if payload.get("rating") is not None else None,
        "verified": False,
        "verificationStatus": "PENDING_REVIEW",
        "source": "ADMIN_SUBMITTED",
    }


def delete_custom_provider(db_id: int, actor_email: str, db_path: Path | None = None) -> bool:
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        cur = conn.execute("DELETE FROM custom_providers WHERE id = ?", (db_id,))
        ok = cur.rowcount > 0
    if ok:
        log_audit(actor_email, "ADMIN", "PROVIDER_REMOVED", f"Provider #{db_id}", "Facility removed from custom directory.", db_path)
    return ok


def get_preferences(email: str, db_path: Path | None = None) -> dict[str, Any]:
    init_portal_db(db_path)
    norm = email.lower()
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM user_preferences WHERE user_email = ?", (norm,)).fetchone()
    if not row:
        return {
            "emailReminders": True,
            "sosNotifications": True,
            "weeklyDigest": False,
            "preferredRadiusKm": 25,
        }
    return {
        "emailReminders": bool(row["email_reminders"]),
        "sosNotifications": bool(row["sos_notifications"]),
        "weeklyDigest": bool(row["weekly_digest"]),
        "preferredRadiusKm": int(row["preferred_radius_km"]),
    }


def save_preferences(email: str, prefs: dict[str, Any], db_path: Path | None = None) -> dict[str, Any]:
    init_portal_db(db_path)
    norm = email.lower()
    now = _now_iso()
    email_r = 1 if prefs.get("emailReminders", True) else 0
    sos_n = 1 if prefs.get("sosNotifications", True) else 0
    weekly = 1 if prefs.get("weeklyDigest", False) else 0
    rad = max(5, min(200, int(prefs.get("preferredRadiusKm", 25))))
    with _connect(db_path) as conn:
        conn.execute(
            """INSERT INTO user_preferences (user_email, email_reminders, sos_notifications, weekly_digest, preferred_radius_km, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_email) DO UPDATE SET
              email_reminders = excluded.email_reminders,
              sos_notifications = excluded.sos_notifications,
              weekly_digest = excluded.weekly_digest,
              preferred_radius_km = excluded.preferred_radius_km,
              updated_at = excluded.updated_at""",
            (norm, email_r, sos_n, weekly, rad, now),
        )
    return {
        "emailReminders": bool(email_r),
        "sosNotifications": bool(sos_n),
        "weeklyDigest": bool(weekly),
        "preferredRadiusKm": rad,
    }


def create_support_request(
    request_type: str,
    email: str,
    full_name: str = "",
    notes: str = "",
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_portal_db(db_path)
    now = _now_iso()
    ref = f"SC-{uuid.uuid4().hex[:8].upper()}"
    clean_type = request_type.upper()
    with _connect(db_path) as conn:
        conn.execute(
            "INSERT INTO support_requests (reference_code, request_type, email, full_name, notes, status, created_at) VALUES (?, ?, ?, ?, ?, 'OPEN', ?)",
            (ref, clean_type, email.strip().lower(), full_name.strip(), notes.strip(), now),
        )
    log_audit(email.strip().lower(), "PUBLIC", f"SUPPORT_{clean_type}", ref, notes.strip() or clean_type, db_path)
    return {
        "referenceCode": ref,
        "requestType": clean_type,
        "email": email.strip().lower(),
        "status": "OPEN",
        "createdAt": now,
    }


def list_support_requests(db_path: Path | None = None) -> list[dict[str, Any]]:
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        rows = conn.execute("SELECT * FROM support_requests ORDER BY id DESC LIMIT 100").fetchall()
    return [
        {
            "id": r["id"],
            "referenceCode": r["reference_code"],
            "requestType": r["request_type"],
            "email": r["email"],
            "fullName": r["full_name"],
            "notes": r["notes"],
            "status": r["status"],
            "createdAt": r["created_at"],
        }
        for r in rows
    ]


def resolve_support_request(
    reference_code: str,
    actor_email: str,
    status: str = "RESOLVED",
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    """Update status on an OPEN support or onboarding ticket (e.g. RESOLVED)."""
    init_portal_db(db_path)
    clean_status = status.strip().upper()
    if clean_status not in {"OPEN", "IN_REVIEW", "RESOLVED"}:
        return None
    ref = reference_code.strip().upper()
    with _connect(db_path) as conn:
        conn.execute("UPDATE support_requests SET status = ? WHERE reference_code = ?", (clean_status, ref))
        row = conn.execute("SELECT * FROM support_requests WHERE reference_code = ?", (ref,)).fetchone()
    if not row:
        return None
    log_audit(actor_email, "ADMIN", "SUPPORT_UPDATED", ref, f"Ticket status -> {clean_status}", db_path)
    create_notification(
        row["email"],
        "SUPPORT",
        f"Support Request {clean_status.replace('_', ' ').title()}",
        f"Reference {ref} was updated to {clean_status.replace('_', ' ')}.",
        "/help",
        db_path,
    )
    return {
        "id": row["id"],
        "referenceCode": row["reference_code"],
        "requestType": row["request_type"],
        "email": row["email"],
        "fullName": row["full_name"],
        "notes": row["notes"],
        "status": row["status"],
        "createdAt": row["created_at"],
    }



def save_role_onboarding(
    email: str,
    full_name: str,
    requested_role: str,
    details: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any]:
    init_portal_db(db_path)
    now = _now_iso()
    role_upper = requested_role.strip().upper()
    ref = f"REG-{uuid.uuid4().hex[:6].upper()}"
    status = "RECORDED" if role_upper == "PATIENT" else "PENDING_ROLE_REVIEW"
    with _connect(db_path) as conn:
        conn.execute(
            "INSERT INTO role_onboarding (email, full_name, requested_role, details_json, reference_code, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (email.strip().lower(), full_name.strip(), role_upper, json.dumps(details), ref, status, now),
        )
        if role_upper in {"CAREGIVER", "DOCTOR", "ADMIN"}:
            note_summary = ", ".join(f"{k}: {v}" for k, v in details.items() if v)
            conn.execute(
                "INSERT INTO support_requests (reference_code, request_type, email, full_name, notes, status, created_at) VALUES (?, ?, ?, ?, ?, 'OPEN', ?)",
                (ref, f"ROLE_{role_upper}", email.strip().lower(), full_name.strip(), note_summary or role_upper, now),
            )
    log_audit(email.strip().lower(), role_upper, "ACCOUNT_ONBOARDED", ref, f"Role requested: {role_upper}", db_path)
    return {
        "referenceCode": ref,
        "requestedRole": role_upper,
        "status": status,
        "email": email.strip().lower(),
        "createdAt": now,
    }


def list_role_onboarding(limit: int = 100, db_path: Path | None = None) -> list[dict[str, Any]]:
    """Return submitted registration onboarding applications for administrator review."""
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        rows = conn.execute("SELECT * FROM role_onboarding ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    return [
        {
            "id": r["id"],
            "email": r["email"],
            "fullName": r["full_name"],
            "requestedRole": r["requested_role"],
            "details": json.loads(r["details_json"]),
            "referenceCode": r["reference_code"],
            "status": r["status"],
            "createdAt": r["created_at"],
        }
        for r in rows
    ]


def get_doctor_profile(doctor_email: str, full_name: str = "", db_path: Path | None = None) -> dict[str, Any]:
    """Fetch or initialize a doctor's clinical practice profile."""
    init_portal_db(db_path)
    norm = doctor_email.strip().lower()
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM doctor_profiles WHERE doctor_email = ?", (norm,)).fetchone()
    if row:
        keys = set(row.keys())
        return {
            "doctorEmail": row["doctor_email"],
            "fullName": row["full_name"],
            "specialty": row["specialty"],
            "qualification": row["qualification"],
            "registrationNo": row["registration_no"],
            "affiliatedHospital": row["affiliated_hospital"],
            "city": row["city"],
            "feeInr": int(row["fee_inr"]),
            "teleconsultAvailable": bool(row["teleconsult_available"]),
            "bio": row["bio"],
            "imageUrl": row["image_url"] if "image_url" in keys else "",
            "latitude": float(row["latitude"]) if ("latitude" in keys and row["latitude"] is not None) else None,
            "longitude": float(row["longitude"]) if ("longitude" in keys and row["longitude"] is not None) else None,
            "verificationStatus": row["verification_status"] if "verification_status" in keys else "UNVERIFIED",
            "updatedAt": row["updated_at"],
        }
    return {
        "doctorEmail": norm,
        "fullName": full_name or "Attending Physician",
        "specialty": "General Physician",
        "qualification": "MBBS, MD",
        "registrationNo": "Pending verification",
        "affiliatedHospital": "SmartCare Network Clinic",
        "city": "",
        "feeInr": 600,
        "teleconsultAvailable": True,
        "bio": "",
        "imageUrl": "",
        "latitude": None,
        "longitude": None,
        "verificationStatus": "UNVERIFIED",
        "updatedAt": _now_iso(),
    }


def upsert_doctor_profile(
    doctor_email: str,
    payload: dict[str, Any],
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Create or update a doctor's self-submitted practice details for review."""
    init_portal_db(db_path)
    norm = doctor_email.strip().lower()
    now = _now_iso()
    image_url = str(payload.get("imageUrl") or "").strip()
    lat_val = payload.get("latitude")
    lng_val = payload.get("longitude")
    lat = float(lat_val) if lat_val is not None and str(lat_val).strip() != "" else None
    lng = float(lng_val) if lng_val is not None and str(lng_val).strip() != "" else None
    with _connect(db_path) as conn:
        conn.execute(
            """INSERT INTO doctor_profiles
            (doctor_email, full_name, specialty, qualification, registration_no, affiliated_hospital, city, fee_inr, teleconsult_available, bio, image_url, latitude, longitude, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(doctor_email) DO UPDATE SET
              full_name = excluded.full_name,
              specialty = excluded.specialty,
              qualification = excluded.qualification,
              registration_no = excluded.registration_no,
              affiliated_hospital = excluded.affiliated_hospital,
              city = excluded.city,
              fee_inr = excluded.fee_inr,
              teleconsult_available = excluded.teleconsult_available,
              bio = excluded.bio,
              image_url = excluded.image_url,
              latitude = excluded.latitude,
              longitude = excluded.longitude,
              verification_status = 'UNVERIFIED',
              updated_at = excluded.updated_at""",
            (
                norm,
                payload.get("fullName", "Doctor").strip(),
                payload.get("specialty", "General Physician").strip(),
                payload.get("qualification", "MBBS").strip(),
                payload.get("registrationNo", "Verified").strip(),
                payload.get("affiliatedHospital", "Clinic").strip(),
                payload.get("city", "").strip(),
                int(payload.get("feeInr", 600)),
                1 if payload.get("teleconsultAvailable", True) else 0,
                payload.get("bio", "").strip(),
                image_url,
                lat,
                lng,
                now,
            ),
        )
    log_audit(norm, "DOCTOR", "DOCTOR_PROFILE_UPDATED", norm, f"Specialty: {payload.get('specialty', '')}", db_path)
    return get_doctor_profile(norm, db_path=db_path)


def list_doctor_directory(
    lat: float | None = None,
    lng: float | None = None,
    specialty: str = "",
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """List only reviewed portal physicians ordered by proximity and specialty relevance."""
    init_portal_db(db_path)
    spec_q = specialty.strip().lower()
    with _connect(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM doctor_profiles WHERE verification_status = 'VERIFIED' ORDER BY updated_at DESC"
        ).fetchall()
    items: list[dict[str, Any]] = []
    for row in rows:
        keys = set(row.keys())
        d_lat = float(row["latitude"]) if ("latitude" in keys and row["latitude"] is not None) else None
        d_lng = float(row["longitude"]) if ("longitude" in keys and row["longitude"] is not None) else None
        dist = _haversine_km(lat, lng, d_lat, d_lng) if (lat is not None and lng is not None and d_lat is not None and d_lng is not None) else None
        spec_val = str(row["specialty"] or "").lower()
        spec_match = (not spec_q) or (spec_q in spec_val) or (spec_val in spec_q)
        items.append(
            {
                "doctorEmail": row["doctor_email"],
                "fullName": row["full_name"],
                "specialty": row["specialty"],
                "qualification": row["qualification"],
                "affiliatedHospital": row["affiliated_hospital"],
                "city": row["city"],
                "feeInr": int(row["fee_inr"]),
                "teleconsultAvailable": bool(row["teleconsult_available"]),
                "imageUrl": row["image_url"] if "image_url" in keys else "",
                "latitude": d_lat,
                "longitude": d_lng,
                "distanceKm": dist,
                "specialtyMatch": spec_match,
                "source": "PORTAL_DOCTOR",
            }
        )
    items.sort(key=lambda d: (0 if d["specialtyMatch"] else 1, d["distanceKm"] if d["distanceKm"] is not None else 99999.0))
    return items


def list_doctor_slots(doctor_email: str, is_admin: bool = False, db_path: Path | None = None) -> list[dict[str, Any]]:
    """List scheduled clinic and teleconsult availability slots."""
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        if is_admin:
            rows = conn.execute("SELECT * FROM doctor_slots ORDER BY id DESC").fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM doctor_slots WHERE doctor_email = ? ORDER BY id DESC",
                (doctor_email.strip().lower(),),
            ).fetchall()
    return [
        {
            "id": r["id"],
            "doctorEmail": r["doctor_email"],
            "dayLabel": r["day_label"],
            "timeWindow": r["time_window"],
            "mode": r["mode"],
            "facilityName": r["facility_name"],
            "status": r["status"],
            "updatedAt": r["updated_at"],
        }
        for r in rows
    ]


def create_doctor_slot(doctor_email: str, payload: dict[str, Any], db_path: Path | None = None) -> dict[str, Any]:
    """Create a new clinic or teleconsult schedule slot."""
    init_portal_db(db_path)
    now = _now_iso()
    norm = doctor_email.strip().lower()
    with _connect(db_path) as conn:
        cur = conn.execute(
            "INSERT INTO doctor_slots (doctor_email, day_label, time_window, mode, facility_name, status, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                norm,
                payload["dayLabel"].strip(),
                payload["timeWindow"].strip(),
                payload.get("mode", "In-Person").strip(),
                payload["facilityName"].strip(),
                payload.get("status", "OPEN").upper(),
                now,
            ),
        )
        row = conn.execute("SELECT * FROM doctor_slots WHERE id = ?", (cur.lastrowid,)).fetchone()
    return {
        "id": row["id"],
        "doctorEmail": row["doctor_email"],
        "dayLabel": row["day_label"],
        "timeWindow": row["time_window"],
        "mode": row["mode"],
        "facilityName": row["facility_name"],
        "status": row["status"],
        "updatedAt": row["updated_at"],
    }


def update_doctor_slot_status(slot_id: int, doctor_email: str, is_admin: bool, status: str, db_path: Path | None = None) -> dict[str, Any] | None:
    """Update slot status (OPEN, FULL, ON_LEAVE)."""
    init_portal_db(db_path)
    norm_status = status.strip().upper()
    if norm_status not in {"OPEN", "FULL", "ON_LEAVE"}:
        return None
    now = _now_iso()
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM doctor_slots WHERE id = ?", (slot_id,)).fetchone()
        if not row:
            return None
        if not is_admin and row["doctor_email"] != doctor_email.strip().lower():
            raise PermissionError("Cannot modify another physician's schedule slot.")
        conn.execute("UPDATE doctor_slots SET status = ?, updated_at = ? WHERE id = ?", (norm_status, now, slot_id))
        updated = conn.execute("SELECT * FROM doctor_slots WHERE id = ?", (slot_id,)).fetchone()
    return {
        "id": updated["id"],
        "doctorEmail": updated["doctor_email"],
        "dayLabel": updated["day_label"],
        "timeWindow": updated["time_window"],
        "mode": updated["mode"],
        "facilityName": updated["facility_name"],
        "status": updated["status"],
        "updatedAt": updated["updated_at"],
    }


def delete_doctor_slot(slot_id: int, doctor_email: str, is_admin: bool, db_path: Path | None = None) -> bool:
    """Delete a doctor availability slot."""
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM doctor_slots WHERE id = ?", (slot_id,)).fetchone()
        if not row:
            return False
        if not is_admin and row["doctor_email"] != doctor_email.strip().lower():
            raise PermissionError("Cannot remove another physician's schedule slot.")
        cur = conn.execute("DELETE FROM doctor_slots WHERE id = ?", (slot_id,))
        return cur.rowcount > 0


def _serialize_consultation(r: sqlite3.Row) -> dict[str, Any]:
    keys = set(r.keys())
    return {
        "id": r["id"],
        "doctorEmail": r["doctor_email"],
        "patientEmail": r["patient_email"],
        "patientName": r["patient_name"],
        "age": r["age"],
        "chiefComplaint": r["chief_complaint"],
        "symptomsSummary": r["symptoms_summary"],
        "labFlagsSummary": r["lab_flags_summary"],
        "urgency": r["urgency"],
        "status": r["status"],
        "doctorNotes": r["doctor_notes"],
        "aiBrief": r["ai_brief"],
        "targetSpecialty": r["target_specialty"] if "target_specialty" in keys else "",
        "targetHospital": r["target_hospital"] if "target_hospital" in keys else "",
        "patientCity": r["patient_city"] if "patient_city" in keys else "",
        "distanceKm": float(r["distance_km"]) if ("distance_km" in keys and r["distance_km"] is not None) else None,
        "createdAt": r["created_at"],
        "updatedAt": r["updated_at"],
    }


def list_doctor_consultations(doctor_email: str, is_admin: bool = False, db_path: Path | None = None) -> list[dict[str, Any]]:
    """Return clinical triage consultations assigned to the doctor or matching nearby open triage."""
    init_portal_db(db_path)
    norm = doctor_email.strip().lower()
    with _connect(db_path) as conn:
        if is_admin:
            rows = conn.execute("SELECT * FROM doctor_consultations ORDER BY id DESC").fetchall()
        else:
            prof = conn.execute(
                "SELECT specialty FROM doctor_profiles WHERE doctor_email = ? AND verification_status = 'VERIFIED'",
                (norm,),
            ).fetchone()
            doc_spec = str(prof["specialty"] or "").strip().lower() if prof else ""
            if doc_spec:
                rows = conn.execute(
                    """SELECT * FROM doctor_consultations
                    WHERE doctor_email = ?
                       OR (doctor_email = 'triage-queue@smartcare.health' AND (target_specialty = '' OR LOWER(target_specialty) LIKE ? OR ? LIKE '%' || LOWER(target_specialty) || '%'))
                    ORDER BY id DESC""",
                    (norm, f"%{doc_spec}%", doc_spec),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM doctor_consultations WHERE doctor_email = ? ORDER BY id DESC",
                    (norm,),
                ).fetchall()
    return [_serialize_consultation(r) for r in rows]


def create_doctor_consultation(payload: dict[str, Any], db_path: Path | None = None) -> dict[str, Any]:
    """Create a consultation triage entry routed to a nearby matching physician."""
    init_portal_db(db_path)
    now = _now_iso()
    target_email = str(payload.get("doctorEmail") or "").strip().lower()
    target_spec = str(payload.get("targetSpecialty") or "").strip()
    target_hospital = str(payload.get("targetHospital") or "").strip()
    patient_city = str(payload.get("patientCity") or "").strip()
    dist_val = payload.get("distanceKm")
    distance_km = float(dist_val) if dist_val is not None else None

    # A client-supplied address is not proof that a physician is verified or
    # enrolled in the portal. Only route patient details to reviewed profiles;
    # otherwise keep the request in the internal triage queue.
    matches = list_doctor_directory(specialty=target_spec, db_path=db_path)
    verified_matching = [
        match for match in matches if (not target_spec) or match.get("specialtyMatch")
    ]
    verified_emails = {str(match["doctorEmail"]).strip().lower() for match in verified_matching}
    if target_email not in verified_emails:
        target_email = (
            verified_matching[0]["doctorEmail"]
            if verified_matching and not target_email
            else "triage-queue@smartcare.health"
        )

    with _connect(db_path) as conn:
        cur = conn.execute(
            """INSERT INTO doctor_consultations
            (doctor_email, patient_email, patient_name, age, chief_complaint, symptoms_summary, lab_flags_summary, urgency, status, doctor_notes, ai_brief, target_specialty, target_hospital, patient_city, distance_km, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?, ?)""",
            (
                target_email,
                payload["patientEmail"].strip().lower(),
                payload["patientName"].strip(),
                payload.get("age"),
                payload["chiefComplaint"].strip(),
                payload["symptomsSummary"].strip(),
                payload.get("labFlagsSummary", "").strip(),
                payload.get("urgency", "MODERATE").upper(),
                "AWAITING_REVIEW",
                target_spec,
                target_hospital,
                patient_city,
                distance_km,
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM doctor_consultations WHERE id = ?", (cur.lastrowid,)).fetchone()
    dist_note = f" (~{distance_km:.1f} km away)" if distance_km is not None else ""
    if target_email and target_email != "triage-queue@smartcare.health":
        create_notification(
            target_email,
            "CONSULTATION",
            "New Nearby Patient Triage Brief",
            f"{payload['patientName'].strip()}{dist_note}: {payload['chiefComplaint'].strip()[:110]}",
            "/doctor/consultations",
            db_path,
        )
    recipient_label = target_hospital or target_email
    if target_email == "triage-queue@smartcare.health":
        recipient_label = "the SmartCare triage queue"
    create_notification(
        payload["patientEmail"].strip().lower(),
        "CONSULTATION",
        "Symptom Brief Dispatched",
        f"Shared with {recipient_label} ({target_spec or 'Attending Physician'}).",
        "/history",
        db_path,
    )
    return _serialize_consultation(row)


def update_doctor_consultation(
    consult_id: int,
    actor_email: str,
    is_admin: bool,
    status: str | None = None,
    doctor_notes: str | None = None,
    ai_brief: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    """Update consultation workflow state, clinician notes, or stored AI prep brief."""
    init_portal_db(db_path)
    now = _now_iso()
    norm_actor = actor_email.strip().lower()
    with _connect(db_path) as conn:
        row = conn.execute("SELECT * FROM doctor_consultations WHERE id = ?", (consult_id,)).fetchone()
        if not row:
            return None
        if not is_admin and row["doctor_email"] not in {norm_actor, "triage-queue@smartcare.health"}:
            raise PermissionError("Only the assigned doctor can update this consultation.")
        claiming_queue_case = not is_admin and row["doctor_email"] == "triage-queue@smartcare.health"
        if claiming_queue_case:
            profile = conn.execute(
                "SELECT specialty FROM doctor_profiles WHERE doctor_email = ? AND verification_status = 'VERIFIED'",
                (norm_actor,),
            ).fetchone()
            doctor_specialty = str(profile["specialty"] or "").strip().casefold() if profile else ""
            target_specialty = str(row["target_specialty"] or "").strip().casefold()
            if not doctor_specialty or (
                target_specialty
                and target_specialty not in doctor_specialty
                and doctor_specialty not in target_specialty
            ):
                raise PermissionError("Doctor specialty is not authorized for this triage consultation.")
        next_status = status.strip().upper() if status else row["status"]
        if next_status not in {"AWAITING_REVIEW", "SCHEDULED", "FOLLOW_UP", "COMPLETED"}:
            next_status = row["status"]
        next_notes = doctor_notes.strip() if doctor_notes is not None else row["doctor_notes"]
        next_brief = ai_brief.strip() if ai_brief is not None else row["ai_brief"]
        next_owner = norm_actor if (row["doctor_email"] == "triage-queue@smartcare.health" and not is_admin) else row["doctor_email"]
        cursor = conn.execute(
            "UPDATE doctor_consultations SET doctor_email = ?, status = ?, doctor_notes = ?, ai_brief = ?, updated_at = ? WHERE id = ? AND doctor_email = ?",
            (next_owner, next_status, next_notes, next_brief, now, consult_id, row["doctor_email"]),
        )
        if cursor.rowcount != 1:
            raise PermissionError("Consultation assignment changed; reload and try again.")
        updated = conn.execute("SELECT * FROM doctor_consultations WHERE id = ?", (consult_id,)).fetchone()
    log_audit(actor_email, "DOCTOR" if not is_admin else "ADMIN", "CONSULTATION_UPDATED", f"Consultation #{consult_id}", f"Status: {next_status}", db_path)
    create_notification(
        row["patient_email"],
        "CONSULTATION",
        f"Doctor Update: {next_status.replace('_', ' ').title()}",
        next_notes[:130] if next_notes else f"Your triage brief for '{row['chief_complaint'][:70]}' was updated by the physician.",
        "/dashboard",
        db_path,
    )
    return _serialize_consultation(updated)


def create_notification(
    recipient_email: str,
    category: str,
    title: str,
    message: str,
    link_to: str = "",
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Persist an in-app notification for a specific authenticated account email."""
    init_portal_db(db_path)
    now = _now_iso()
    norm = recipient_email.strip().lower()
    with _connect(db_path) as conn:
        cur = conn.execute(
            """INSERT INTO notifications
            (recipient_email, category, title, message, link_to, is_read, created_at)
            VALUES (?, ?, ?, ?, ?, 0, ?)""",
            (norm, category.strip().upper() or "SYSTEM", title.strip()[:160], message.strip()[:500], link_to.strip()[:200], now),
        )
        nid = cur.lastrowid
    notif = {
        "id": nid,
        "recipientEmail": norm,
        "category": category.strip().upper() or "SYSTEM",
        "title": title.strip()[:160],
        "message": message.strip()[:500],
        "linkTo": link_to.strip()[:200],
        "isRead": False,
        "createdAt": now,
    }
    for listener in list(_notification_listeners):
        try:
            listener(norm, notif)
        except Exception:
            pass
    return notif


def list_notifications(
    recipient_email: str,
    unread_only: bool = False,
    limit: int = 40,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Fetch user notifications and total unread count."""
    init_portal_db(db_path)
    norm = recipient_email.strip().lower()
    with _connect(db_path) as conn:
        unread_cnt = conn.execute(
            "SELECT COUNT(*) FROM notifications WHERE recipient_email = ? AND is_read = 0",
            (norm,),
        ).fetchone()[0]
        if unread_only:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE recipient_email = ? AND is_read = 0 ORDER BY id DESC LIMIT ?",
                (norm, max(1, min(100, limit))),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE recipient_email = ? ORDER BY id DESC LIMIT ?",
                (norm, max(1, min(100, limit))),
            ).fetchall()
    return {
        "unreadCount": int(unread_cnt),
        "items": [
            {
                "id": r["id"],
                "recipientEmail": r["recipient_email"],
                "category": r["category"],
                "title": r["title"],
                "message": r["message"],
                "linkTo": r["link_to"],
                "isRead": bool(r["is_read"]),
                "createdAt": r["created_at"],
            }
            for r in rows
        ],
    }


def mark_notification_read(
    notif_id: int,
    recipient_email: str,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    """Mark a single notification as read if owned by the recipient."""
    init_portal_db(db_path)
    norm = recipient_email.strip().lower()
    with _connect(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM notifications WHERE id = ? AND recipient_email = ?",
            (notif_id, norm),
        ).fetchone()
        if not row:
            return None
        conn.execute("UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_email = ?", (notif_id, norm))
        updated = conn.execute("SELECT * FROM notifications WHERE id = ?", (notif_id,)).fetchone()
    return {
        "id": updated["id"],
        "recipientEmail": updated["recipient_email"],
        "category": updated["category"],
        "title": updated["title"],
        "message": updated["message"],
        "linkTo": updated["link_to"],
        "isRead": bool(updated["is_read"]),
        "createdAt": updated["created_at"],
    }


def mark_all_notifications_read(recipient_email: str, db_path: Path | None = None) -> int:
    """Mark all notifications for the given account as read."""
    init_portal_db(db_path)
    norm = recipient_email.strip().lower()
    with _connect(db_path) as conn:
        cur = conn.execute("UPDATE notifications SET is_read = 1 WHERE recipient_email = ? AND is_read = 0", (norm,))
        return int(cur.rowcount)


def record_ai_telemetry(module: str, category: str, urgency: str = "NONE", db_path: Path | None = None) -> None:
    """Record anonymized AI module invocation telemetry without storing patient PII."""
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        conn.execute(
            "INSERT INTO ai_telemetry_events (module, category, urgency, created_at) VALUES (?, ?, ?, ?)",
            (module.strip().upper(), category.strip() or "General", urgency.strip().upper() or "NONE", _now_iso()),
        )


def get_admin_report_summary(db_path: Path | None = None) -> dict[str, Any]:
    """Aggregate operational, clinical triage telemetry, onboarding, and safety reports for admins."""
    init_portal_db(db_path)
    with _connect(db_path) as conn:
        tele_rows = conn.execute(
            "SELECT module, category, urgency, COUNT(*) as cnt FROM ai_telemetry_events GROUP BY module, category, urgency"
        ).fetchall()
        total_ai_calls = sum(int(r["cnt"]) for r in tele_rows)
        ai_by_module: dict[str, int] = {}
        ai_by_urgency: dict[str, int] = {}
        top_categories: dict[str, int] = {}
        for r in tele_rows:
            cnt = int(r["cnt"])
            ai_by_module[r["module"]] = ai_by_module.get(r["module"], 0) + cnt
            if r["urgency"] != "NONE":
                ai_by_urgency[r["urgency"]] = ai_by_urgency.get(r["urgency"], 0) + cnt
            top_categories[r["category"]] = top_categories.get(r["category"], 0) + cnt

        inv_rows = conn.execute("SELECT status, COUNT(*) as cnt FROM caretaker_invitations GROUP BY status").fetchall()
        invitations_by_status = {r["status"]: int(r["cnt"]) for r in inv_rows}

        consult_rows = conn.execute("SELECT status, COUNT(*) as cnt FROM doctor_consultations GROUP BY status").fetchall()
        consultations_by_status = {r["status"]: int(r["cnt"]) for r in consult_rows}

        ticket_rows = conn.execute("SELECT status, COUNT(*) as cnt FROM support_requests GROUP BY status").fetchall()
        support_by_status = {r["status"]: int(r["cnt"]) for r in ticket_rows}

        article_rows = conn.execute("SELECT status, COUNT(*) as cnt FROM health_articles GROUP BY status").fetchall()
        articles_by_status = {r["status"]: int(r["cnt"]) for r in article_rows}

        audit_rows = conn.execute(
            "SELECT action, COUNT(*) as cnt FROM audit_logs GROUP BY action ORDER BY cnt DESC LIMIT 10"
        ).fetchall()
        audit_by_action = {r["action"]: int(r["cnt"]) for r in audit_rows}

        custom_provider_count = conn.execute("SELECT COUNT(*) FROM custom_providers").fetchone()[0]
        doctor_profile_count = conn.execute("SELECT COUNT(*) FROM doctor_profiles").fetchone()[0]
        doctor_slot_count = conn.execute("SELECT COUNT(*) FROM doctor_slots WHERE status = 'OPEN'").fetchone()[0]
        onboarding = list_role_onboarding(50, db_path)

    return {
        "generatedAt": _now_iso(),
        "aiTelemetry": {
            "totalRuns": total_ai_calls,
            "byModule": ai_by_module,
            "byUrgency": ai_by_urgency,
            "topCategories": dict(sorted(top_categories.items(), key=lambda kv: kv[1], reverse=True)[:8]),
        },
        "caretakerOperations": {
            "invitationsByStatus": invitations_by_status,
            "activeConnections": invitations_by_status.get("ACCEPTED", 0),
        },
        "doctorOperations": {
            "activeProfiles": int(doctor_profile_count),
            "openScheduleSlots": int(doctor_slot_count),
            "consultationsByStatus": consultations_by_status,
        },
        "governance": {
            "customProvidersCount": int(custom_provider_count),
            "articlesByStatus": articles_by_status,
            "supportByStatus": support_by_status,
            "auditByAction": audit_by_action,
            "onboardingRequests": onboarding,
        },
    }
