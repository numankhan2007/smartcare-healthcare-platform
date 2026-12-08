"""Tests for SmartCare AI & ML symptom triage, report analyzer, and voice routing."""

from __future__ import annotations

import zlib

from fastapi.testclient import TestClient

from app.main import app
from app.ml_triage import classifier

client = TestClient(app)


def test_health_and_ml_leave_one_out_accuracy() -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "UP"
    assert body["ml_benchmark"]["top2_accuracy"] >= 0.80


def test_symptom_analysis_headache_recommends_neurologist() -> None:
    resp = client.post(
        "/api/v1/ai/symptoms/analyze",
        json={
            "symptoms": "I have been experiencing a throbbing migraine headache and nausea for three days",
            "age": 34,
            "duration": "3 days",
            "severity": "MODERATE",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["recommended_specialist"] == "Neurologist"
    assert data["urgency"] == "MODERATE"
    assert data["red_flag_warning"] is None
    assert "not a confirmed medical diagnosis" in data["disclaimer"].lower()


def test_symptom_analysis_red_flag_chest_pain_triggers_urgent() -> None:
    resp = client.post(
        "/api/v1/ai/symptoms/analyze",
        json={
            "symptoms": "Sharp chest pain radiating to left arm and shortness of breath",
            "age": 58,
            "duration": "30 minutes",
            "severity": "SEVERE",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["recommended_specialist"] == "Cardiologist"
    assert data["urgency"] == "URGENT"
    assert data["red_flag_warning"] is not None


def test_report_analysis_parses_biomarkers_and_flags_abnormal() -> None:
    sample_report = (
        "Complete Blood Count (CBC) & Lipid Profile\n"
        "Hemoglobin: 10.4 g/dL\n"
        "WBC: 7.2 x10^3/uL\n"
        "LDL Cholesterol: 145 mg/dL\n"
        "HDL Cholesterol: 52 mg/dL\n"
        "HbA1c: 5.3 %\n"
    )
    resp = client.post(
        "/api/v1/ai/reports/analyze-text",
        json={"report_text": sample_report, "filename": "arun-lab.txt"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["abnormal_count"] == 2
    by_key = {m["key"]: m for m in data["markers"]}
    assert by_key["hemoglobin"]["status"] == "LOW"
    assert by_key["ldl"]["status"] == "HIGH"
    assert by_key["hba1c"]["status"] == "NORMAL"
    assert any(t["term"] == "CBC" for t in data["explained_terms"])


def test_report_upload_supports_flate_pdf_stream() -> None:
    stream_payload = zlib.compress(b"BT (Fasting Glucose: 138 mg/dL) Tj (Vitamin D: 18 ng/mL) Tj ET")
    pdf_bytes = (
        b"%PDF-1.4\n1 0 obj << /Length "
        + str(len(stream_payload)).encode()
        + b" >>\nstream\n"
        + stream_payload
        + b"\nendstream\nendobj\n%%EOF"
    )
    resp = client.post(
        "/api/v1/ai/reports/analyze",
        files={"file": ("blood-panel.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 200
    data = resp.json()
    keys = {m["key"] for m in data["markers"]}
    assert "fasting_glucose" in keys
    assert "vitamin_d" in keys
    assert data["abnormal_count"] == 2


def test_voice_intent_navigation_and_symptom_extraction() -> None:
    sos = client.post("/api/v1/ai/voice/intent", json={"transcript": "Trigger emergency SOS caregiver alert"})
    assert sos.status_code == 200
    assert sos.json()["route"] == "/caretakers?sos=1"

    sym = client.post(
        "/api/v1/ai/voice/intent",
        json={"transcript": "I have been feeling dizzy with a headache since morning"},
    )
    assert sym.status_code == 200
    assert sym.json()["intent"] == "ANALYZE_SYMPTOMS"
    assert sym.json()["route"] == "/symptom-check"


def test_classifier_top1_and_top2_benchmark() -> None:
    metrics = classifier.evaluate_leave_one_out()
    assert metrics["samples"] >= 20
    assert metrics["top1_accuracy"] >= 0.75


def test_osm_overpass_element_parser_normalizes_hospitals() -> None:
    from app.osm_client import _parse_overpass_elements

    elements = [
        {
            "type": "node",
            "id": 1001,
            "lat": 12.975,
            "lon": 77.601,
            "tags": {
                "name": "St. Martha Hospital",
                "amenity": "hospital",
                "emergency": "yes",
                "addr:street": "Nrupathunga Road",
                "addr:city": "Bengaluru",
                "healthcare:speciality": "cardiology;neurology",
            },
        },
        {
            "type": "way",
            "id": 2002,
            "center": {"lat": 12.98, "lon": 77.62},
            "tags": {"name": "Neighborhood Clinic", "amenity": "clinic"},
        },
    ]
    parsed = _parse_overpass_elements(elements, 12.9716, 77.5946)
    assert len(parsed) == 2
    assert parsed[0]["source"] == "OSM"
    assert parsed[0]["emergencyAvailable"] is True
    assert "Cardiology" in parsed[0]["specialties"]
    assert parsed[0]["distanceKm"] < parsed[1]["distanceKm"]


def test_osm_geocode_endpoint_fallback_when_offline(monkeypatch) -> None:
    from app import osm_client

    osm_client._geocode_cache.clear()

    class FailingClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, *args, **kwargs):
            raise RuntimeError("offline")

    monkeypatch.setattr(osm_client.httpx, "AsyncClient", FailingClient)
    resp = client.get("/api/v1/ai/locations/geocode", params={"q": "Mumbai"})
    assert resp.status_code == 200
    body = resp.json()
    assert len(body) == 1
    assert body[0]["lat"] == 19.0760
    assert body[0]["source"] == "FALLBACK"



def test_portal_health_articles_and_support_requests(tmp_path, monkeypatch) -> None:
    from app import portal_store

    test_db = tmp_path / "portal.db"
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", test_db)
    portal_store.init_portal_db(test_db)

    articles = client.get("/api/v1/ai/portal/health-content")
    assert articles.status_code == 200
    assert len(articles.json()) >= 4

    support = client.post(
        "/api/v1/ai/portal/support-requests",
        json={
            "requestType": "PASSWORD_RECOVERY",
            "email": "patient@smartcare.health",
            "fullName": "Test Patient",
            "notes": "Forgot password",
        },
    )
    assert support.status_code == 200
    assert support.json()["referenceCode"].startswith("SC-")


def test_geolocate_fallback_and_unauthenticated_portal_rejection(monkeypatch) -> None:
    from app import osm_client

    class FailingClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, *args, **kwargs):
            raise RuntimeError("offline")

    monkeypatch.setattr(osm_client.httpx, "AsyncClient", FailingClient)
    geo = client.get("/api/v1/ai/locations/geolocate")
    assert geo.status_code == 200
    body = geo.json()
    assert "lat" in body and "lng" in body
    assert body.get("needsManualLocation") is True
    assert "bengaluru" not in body.get("label", "").lower()

    denied = client.get("/api/v1/ai/portal/caretaker/patients")
    assert denied.status_code == 401


def test_doctor_portal_and_admin_report_store(tmp_path, monkeypatch) -> None:
    from app import portal_store

    test_db = tmp_path / "doctor_admin.db"
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", test_db)
    portal_store.init_portal_db(test_db)

    profile = portal_store.get_doctor_profile("dr.kavya@smartcare.health", db_path=test_db)
    assert profile["specialty"] == "Neurologist"

    slots = portal_store.list_doctor_slots("dr.kavya@smartcare.health", db_path=test_db)
    assert len(slots) >= 2
    new_slot = portal_store.create_doctor_slot(
        "dr.kavya@smartcare.health",
        {"dayLabel": "Sunday", "timeWindow": "11:00 AM - 01:00 PM", "mode": "Teleconsult", "facilityName": "Video Desk"},
        db_path=test_db,
    )
    assert new_slot["status"] == "OPEN"

    consults = portal_store.list_doctor_consultations("dr.kavya@smartcare.health", db_path=test_db)
    assert len(consults) >= 2
    updated = portal_store.update_doctor_consultation(
        consults[0]["id"],
        "dr.kavya@smartcare.health",
        is_admin=False,
        status="SCHEDULED",
        doctor_notes="MRI review scheduled",
        db_path=test_db,
    )
    assert updated is not None and updated["status"] == "SCHEDULED"

    portal_store.record_ai_telemetry("DOCTOR_BRIEF", "Neurologist", "MODERATE", db_path=test_db)
    summary = portal_store.get_admin_report_summary(db_path=test_db)
    assert summary["aiTelemetry"]["totalRuns"] >= 1
    assert summary["doctorOperations"]["activeProfiles"] >= 1
    assert summary["doctorOperations"]["openScheduleSlots"] >= 3


def test_negation_guard_parenthetical_labs_and_caretaker_permissions(tmp_path, monkeypatch) -> None:
    from app import portal_store
    from app.ml_triage import classifier
    from app.report_analyzer import analyze_report_text

    # 1. Negated chest pain must not falsely fire emergency red-flag warning
    res = classifier.analyze("Mild skin rash on forearm, no chest pain and without difficulty breathing", severity="MILD")
    assert res.red_flag_warning is None
    assert res.urgency == "LOW"

    # 2. Parenthetical marker names & comma-formatted numbers parse properly
    lab = analyze_report_text(
        "White Blood Cell Count (WBC): 7,200 x10^3/uL\nVitamin D (25-OH): 22 ng/mL\nHbA1c (Glycated Hemoglobin): 7.1 %",
        filename="panel.txt",
    )
    keys = {m["key"]: m for m in lab["markers"]}
    assert "vitamin_d" in keys and keys["vitamin_d"]["status"] == "LOW"
    assert "hba1c" in keys and keys["hba1c"]["status"] == "HIGH"
    assert lab["recommended_specialist"] == "Endocrinologist"

    # 3. Caretaker permission enforcement hides unpermitted medical info
    test_db = tmp_path / "perm.db"
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", test_db)
    portal_store.init_portal_db(test_db, force=True)
    portal_store.upsert_patient_snapshot(
        "p1@smartcare.health",
        "Patient One",
        blood_group="A+",
        allergies="Peanuts",
        active_sos=[{"message": "Need call"}],
        db_path=test_db,
    )
    inv = portal_store.create_caretaker_invitation(
        "p1@smartcare.health",
        "Patient One",
        "cg1@smartcare.health",
        "Caregiver One",
        "Sibling",
        ["SOS_ALERTS"],
        db_path=test_db,
    )
    portal_store.respond_to_invitation(inv["id"], "cg1@smartcare.health", "CAREGIVER", "ACCEPTED", db_path=test_db)
    connected = portal_store.list_connected_patients_for_caretaker("cg1@smartcare.health", db_path=test_db)
    assert len(connected) == 1
    assert connected[0]["allergies"] == "Restricted by consent"
    assert len(connected[0]["activeSos"]) == 1


def test_nominatim_poi_parser_handles_ways_and_clinics() -> None:
    from app.osm_client import _parse_nominatim_pois

    sample = [
        {
            "osm_id": 123456,
            "osm_type": "way",
            "lat": "19.076",
            "lon": "72.8777",
            "type": "hospital",
            "display_name": "KEM Hospital, Parel, Mumbai, Maharashtra",
            "address": {"road": "Acharya Donde Marg", "city": "Mumbai"},
        },
        {
            "osm_id": 123456,
            "osm_type": "node",
            "lat": "19.082",
            "lon": "72.881",
            "type": "clinic",
            "display_name": "Parel Community Clinic, Mumbai, Maharashtra",
            "address": {"road": "Dr Ambedkar Road", "city": "Mumbai"},
        },
    ]
    parsed = _parse_nominatim_pois(sample, 19.076, 72.8777)
    assert len(parsed) == 2
    ids = {p["name"]: p["id"] for p in parsed}
    assert ids["KEM Hospital"] != ids["Parel Community Clinic"]
    assert parsed[0]["source"] == "OSM"


def test_global_validation_and_http_exception_shape() -> None:
    res = client.post("/api/v1/ai/symptoms/analyze", json={"symptoms": "a", "severity": "LOW"})
    assert res.status_code == 422
    body = res.json()
    assert body["status"] == 422
    assert "fieldErrors" in body and "symptoms" in body["fieldErrors"]
    assert body["message"]

    res_401 = client.get("/api/v1/ai/portal/caretaker/patients")
    assert res_401.status_code == 401
    body_401 = res_401.json()
    assert body_401["status"] == 401
    assert body_401["message"] and body_401["detail"]
