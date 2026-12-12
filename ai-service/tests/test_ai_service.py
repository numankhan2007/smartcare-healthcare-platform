"""Tests for SmartCare AI & ML symptom triage, report analyzer, and voice routing."""

from __future__ import annotations

import zlib
import asyncio
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.ml_triage import classifier

client = TestClient(app)


@pytest.fixture(autouse=True)
def _isolate_test_state(tmp_path, monkeypatch) -> None:
    """Keep tests isolated from any developer portal SQLite file or live Gemini key."""
    from app import main as main_module, portal_store

    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("SMTP_HOST", "")
    monkeypatch.setenv("SMTP_USERNAME", "")
    monkeypatch.setenv("SMTP_PASSWORD", "")
    monkeypatch.setenv("SMTP_FROM", "")
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", tmp_path / "isolated_portal.db")
    monkeypatch.setattr(main_module, "UPLOAD_DIR", tmp_path / "isolated_uploads")


def _request_context() -> SimpleNamespace:
    return SimpleNamespace(state=SimpleNamespace())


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


def test_report_analysis_parses_biomarkers_and_flags_abnormal(monkeypatch) -> None:
    from app import main as main_module

    async def authenticated_user(_authorization):
        return {"email": "patient@example.test", "role": "PATIENT", "fullName": "Test Patient"}

    def reject_external_report_processing(*_args, **_kwargs):
        raise AssertionError("report data must remain local")

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", authenticated_user)
    monkeypatch.setattr(main_module, "record_ai_telemetry", lambda **_kwargs: None)
    monkeypatch.setattr(main_module, "enrich_with_gemini", reject_external_report_processing)
    sample_report = (
        "Complete Blood Count (CBC) & Lipid Profile\n"
        "Hemoglobin: 10.4 g/dL\n"
        "WBC: 7.2 x10^3/uL\n"
        "LDL Cholesterol: 145 mg/dL\n"
        "HDL Cholesterol: 52 mg/dL\n"
        "HbA1c: 5.3 %\n"
    )
    data = asyncio.run(main_module.analyze_report_from_text(
        main_module.ReportTextRequest(report_text=sample_report, filename="test-lab.txt"),
        _request_context(),
        "Bearer test-token",
    ))
    assert data["abnormal_count"] == 2
    by_key = {m["key"]: m for m in data["markers"]}
    assert by_key["hemoglobin"]["status"] == "LOW"
    assert by_key["ldl"]["status"] == "HIGH"
    assert by_key["hba1c"]["status"] == "NORMAL"
    assert any(t["term"] == "CBC" for t in data["explained_terms"])


def test_report_upload_supports_flate_pdf_stream(monkeypatch) -> None:
    from app import main as main_module

    async def authenticated_user(_authorization):
        return {"email": "patient@example.test", "role": "PATIENT", "fullName": "Test Patient"}

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", authenticated_user)
    monkeypatch.setattr(main_module, "record_ai_telemetry", lambda **_kwargs: None)
    stream_payload = zlib.compress(b"BT (Fasting Glucose: 138 mg/dL) Tj (Vitamin D: 18 ng/mL) Tj ET")
    pdf_bytes = (
        b"%PDF-1.4\n1 0 obj << /Length "
        + str(len(stream_payload)).encode()
        + b" >>\nstream\n"
        + stream_payload
        + b"\nendstream\nendobj\n%%EOF"
    )
    class FakeUpload:
        filename = "blood-panel.pdf"
        content_type = "application/pdf"

        async def read(self, _limit):
            return pdf_bytes

    data = asyncio.run(main_module.analyze_report_upload(
        _request_context(), FakeUpload(), None, "Bearer test-token"
    ))
    keys = {m["key"] for m in data["markers"]}
    assert "fasting_glucose" in keys
    assert "vitamin_d" in keys
    assert data["abnormal_count"] == 2


def test_report_upload_rejects_extension_mime_and_signature_mismatch(monkeypatch) -> None:
    from fastapi import HTTPException
    from app import main as main_module

    async def authenticated_user(_authorization):
        return {"email": "patient@example.test", "role": "PATIENT", "fullName": "Test Patient"}

    class SpoofedUpload:
        filename = "blood-panel.pdf"
        content_type = "application/pdf"

        async def read(self, _limit):
            return b"not a PDF"

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", authenticated_user)
    try:
        asyncio.run(main_module.analyze_report_upload(_request_context(), SpoofedUpload(), None, "Bearer test-token"))
    except HTTPException as exc:
        assert exc.status_code == 415
    else:
        raise AssertionError("A PDF extension and MIME must not bypass file signature validation")


def test_report_analysis_requires_authenticated_patient() -> None:
    from fastapi import HTTPException
    from app import main as main_module

    try:
        asyncio.run(main_module.analyze_report_from_text(
            main_module.ReportTextRequest(report_text="Hemoglobin: 10 g/dL"), _request_context(), None
        ))
    except HTTPException as exc:
        assert exc.status_code == 401
    else:
        raise AssertionError("Anonymous report analysis must be rejected")


def test_anonymous_report_request_is_rejected_before_json_parsing(monkeypatch) -> None:
    from fastapi import HTTPException
    from app import main as main_module

    async def reject_anonymous(authorization):
        assert authorization is None
        raise HTTPException(status_code=401, detail="Authentication token required.")

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", reject_anonymous)
    body_read = False
    downstream_called = False
    sent_messages = []

    async def receive():
        nonlocal body_read
        body_read = True
        return {"type": "http.request", "body": b"{invalid json", "more_body": False}

    async def send(message):
        sent_messages.append(message)

    async def downstream(_scope, _receive, _send):
        nonlocal downstream_called
        downstream_called = True

    scope = {
        "type": "http",
        "path": "/api/v1/ai/reports/analyze-text",
        "headers": [(b"content-type", b"application/json")],
        "state": {},
    }
    asyncio.run(main_module.ReportAuthMiddleware(downstream)(scope, receive, send))
    assert not body_read
    assert not downstream_called
    assert sent_messages[0]["status"] == 401


def test_patient_health_context_is_not_sent_to_gemini(monkeypatch) -> None:
    from app import main as main_module

    async def reject_health_data_transfer(*_args, **_kwargs):
        raise AssertionError("Health context must remain local until processor consent exists")

    monkeypatch.setattr(main_module, "enrich_with_gemini", reject_health_data_transfer)
    monkeypatch.setattr(main_module, "record_ai_telemetry", lambda *args, **_kwargs: None)
    symptom_result = asyncio.run(
        main_module.analyze_symptoms(main_module.SymptomAnalysisRequest(symptoms="chest pain", severity="HIGH"))
    )
    meal_result = asyncio.run(
        main_module.analyze_diet_meal_ai(
            main_module.MealAnalyzeAiRequest(
                foodItems="lentil soup", allergies="peanuts", chronicConditions="diabetes"
            )
        )
    )
    diet_result = asyncio.run(
        main_module.diet_daily_advisor(
            main_module.DailyDietCoachRequest(allergies="peanuts", mealsSummary="lentil soup")
        )
    )
    assert "google-gemini" not in symptom_result.get("model_source", "")
    assert meal_result["modelSource"] == "fallback-required"
    assert diet_result["modelSource"] == "nutrition-baseline"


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
    monkeypatch.setenv("SMARTCARE_ENVIRONMENT", "test")
    portal_store.init_portal_db(test_db, seed_demo=True)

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


def test_osm_image_tags_and_provider_enrich_fallback() -> None:
    from app.osm_client import _parse_overpass_elements

    elements = [
        {
            "type": "way",
            "id": 990011,
            "center": {"lat": 19.076, "lon": 72.8777},
            "tags": {
                "amenity": "hospital",
                "name": "Citizens General Hospital",
                "addr:city": "Mumbai",
                "opening_hours": "24/7",
                "website": "https://citizens-hospital.example.org",
                "wikimedia_commons": "File:Hospital_building.jpg",
                "wheelchair": "yes",
                "emergency": "yes",
            },
        }
    ]
    parsed = _parse_overpass_elements(elements, 19.076, 72.8777)
    assert len(parsed) == 1
    assert parsed[0]["website"] == "https://citizens-hospital.example.org"
    assert parsed[0]["openingHours"] == "24/7"
    assert parsed[0]["osmTags"]["wikimediaCommons"] == "File:Hospital_building.jpg"
    assert parsed[0]["osmTags"]["wheelchair"] == "yes"

    res = client.post(
        "/api/v1/ai/locations/enrich-provider",
        json={
            "name": "Citizens General Hospital",
            "facilityType": "Hospital",
            "city": "Mumbai",
            "specialties": ["Cardiology", "Emergency"],
            "openingHours": "24/7",
            "emergencyAvailable": True,
            "osmTags": {"wheelchair": "yes"},
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["overview"] and len(body["preparationChecklist"]) >= 2
    assert "wheelchair" in body["accessibilityNote"].lower()


def test_notifications_and_nearby_doctor_triage_routing(tmp_path, monkeypatch) -> None:
    from app import portal_store
    import sqlite3

    test_db = tmp_path / "notif_routing.db"
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", test_db)
    portal_store.init_portal_db(test_db, force=True)

    portal_store.upsert_doctor_profile(
        "dr.rohan@smartcare.health",
        {
            "fullName": "Dr. Rohan Mehta",
            "specialty": "Cardiologist",
            "qualification": "MD, DM (Cardiology)",
            "registrationNo": "NMC-MH-9012",
            "affiliatedHospital": "Breach Candy Care Wing",
            "city": "Mumbai",
            "feeInr": 1200,
            "teleconsultAvailable": True,
            "imageUrl": "/api/v1/ai/portal/media/sample-doc.png",
            "latitude": 18.972,
            "longitude": 72.805,
        },
        db_path=test_db,
    )

    # Only a reviewer can promote self-submitted practice details for public listing.
    with sqlite3.connect(test_db) as conn:
        conn.execute(
            "UPDATE doctor_profiles SET verification_status = 'VERIFIED' WHERE doctor_email = ?",
            ("dr.rohan@smartcare.health",),
        )

    nearby = portal_store.list_doctor_directory(lat=19.076, lng=72.8777, specialty="Cardiologist", db_path=test_db)
    assert nearby[0]["doctorEmail"] == "dr.rohan@smartcare.health"
    assert nearby[0]["distanceKm"] is not None and nearby[0]["distanceKm"] < 25.0
    assert nearby[0]["imageUrl"] == "/api/v1/ai/portal/media/sample-doc.png"

    created = portal_store.create_doctor_consultation(
        {
            "patientEmail": "arun@smartcare.health",
            "patientName": "Arun Kumar",
            "age": 42,
            "chiefComplaint": "Palpitations when climbing stairs",
            "symptomsSummary": "Occasional chest flutter for 2 days",
            "urgency": "MODERATE",
            "targetSpecialty": "Cardiologist",
            "targetHospital": "Breach Candy Care Wing",
            "patientCity": "Mumbai",
            "distanceKm": nearby[0]["distanceKm"],
        },
        db_path=test_db,
    )
    assert created["doctorEmail"] == "dr.rohan@smartcare.health"

    doc_notifs = portal_store.list_notifications("dr.rohan@smartcare.health", db_path=test_db)
    assert doc_notifs["unreadCount"] == 1
    assert "Palpitations" in doc_notifs["items"][0]["message"]

    marked = portal_store.mark_notification_read(doc_notifs["items"][0]["id"], "dr.rohan@smartcare.health", db_path=test_db)
    assert marked is not None and marked["isRead"] is True
    assert portal_store.list_notifications("dr.rohan@smartcare.health", db_path=test_db)["unreadCount"] == 0


def test_unverified_portal_doctor_profiles_are_not_public(tmp_path) -> None:
    from app import portal_store
    import sqlite3

    test_db = tmp_path / "unverified_doctor.db"
    portal_store.upsert_doctor_profile(
        "self-submitted@example.com",
        {
            "fullName": "Dr. Unverified",
            "specialty": "Cardiologist",
            "qualification": "MBBS",
            "registrationNo": "SELF-ASSERTED-123",
        },
        db_path=test_db,
    )

    assert portal_store.list_doctor_directory(db_path=test_db) == []
    # A doctor's subsequent edit cannot preserve a prior approval.
    with sqlite3.connect(test_db) as conn:
        conn.execute(
            "UPDATE doctor_profiles SET verification_status = 'VERIFIED' WHERE doctor_email = ?",
            ("self-submitted@example.com",),
        )
    assert len(portal_store.list_doctor_directory(db_path=test_db)) == 1

    portal_store.upsert_doctor_profile(
        "self-submitted@example.com",
        {"fullName": "Dr. Updated", "specialty": "Cardiology", "qualification": "MD"},
        db_path=test_db,
    )
    assert portal_store.get_doctor_profile("self-submitted@example.com", db_path=test_db)["verificationStatus"] == "UNVERIFIED"
    assert portal_store.list_doctor_directory(db_path=test_db) == []


def test_consultation_never_routes_patient_details_to_unverified_doctor_email(tmp_path) -> None:
    from app import portal_store

    test_db = tmp_path / "unverified_consultation_target.db"
    portal_store.init_portal_db(test_db, force=True)
    queued = portal_store.create_doctor_consultation(
        {
            "doctorEmail": "attacker-controlled@example.test",
            "patientEmail": "patient@example.test",
            "patientName": "Test Patient",
            "chiefComplaint": "Chest discomfort",
            "symptomsSummary": "Symptoms summary",
            "targetSpecialty": "Cardiology",
        },
        db_path=test_db,
    )

    assert queued["doctorEmail"] == "triage-queue@smartcare.health"
    assert portal_store.list_notifications("attacker-controlled@example.test", db_path=test_db)["unreadCount"] == 0
    patient_notice = portal_store.list_notifications("patient@example.test", db_path=test_db)
    assert "triage queue" in patient_notice["items"][0]["message"].lower()

def test_portal_media_upload_and_path_traversal_guard(tmp_path, monkeypatch) -> None:
    from app import main as ai_main, portal_store

    test_db = tmp_path / "media.db"
    upload_dir = tmp_path / "uploads"
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", test_db)
    monkeypatch.setattr(ai_main, "UPLOAD_DIR", upload_dir)

    async def fake_auth(_auth: str | None):
        return {"id": 3, "email": "dr.kavya@smartcare.health", "fullName": "Dr. Kavya Nair", "role": "DOCTOR"}

    monkeypatch.setattr(ai_main, "_resolve_authenticated_user", fake_auth)

    tiny_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    up = client.post(
        "/api/v1/ai/portal/media/upload",
        headers={"Authorization": "Bearer fake-token"},
        files={"file": ("clinic.png", tiny_png, "image/png")},
    )
    assert up.status_code == 200
    data = up.json()
    assert data["url"].startswith("/api/v1/ai/portal/media/")

    fetched = client.get(data["url"])
    assert fetched.status_code == 200
    assert fetched.content == tiny_png

    bad_magic = client.post(
        "/api/v1/ai/portal/media/upload",
        headers={"Authorization": "Bearer fake-token"},
        files={"file": ("script.png", b"#!/bin/sh\necho bad", "image/png")},
    )
    assert bad_magic.status_code == 400

    trav = client.get("/api/v1/ai/portal/media/..%2Fsecret.png")
    assert trav.status_code in {400, 404}


def test_partial_patient_snapshot_preserves_fields_and_updates_caretaker_permissions(tmp_path, monkeypatch) -> None:
    from app import portal_store

    test_db = tmp_path / "care_details.db"
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", test_db)
    portal_store.init_portal_db(test_db, force=True)

    portal_store.upsert_patient_snapshot(
        "p2@smartcare.health",
        "Priya Sharma",
        blood_group="B+",
        allergies="Sulfa drugs",
        emergency_notes="Carry asthma inhaler",
        patient_phone="+91-9123456789",
        age=29,
        gender="Female",
        chronic_conditions="Mild Asthma",
        db_path=test_db,
    )

    # Partial update (e.g., SymptomCheck syncing only latestSpecialist) must NOT wipe prior fields!
    snap = portal_store.upsert_patient_snapshot(
        "p2@smartcare.health",
        "Priya Sharma",
        latest_specialist="Pulmonologist",
        db_path=test_db,
    )
    assert snap["bloodGroup"] == "B+"
    assert snap["allergies"] == "Sulfa drugs"
    assert snap["emergencyNotes"] == "Carry asthma inhaler"
    assert snap["patientPhone"] == "+91-9123456789"
    assert snap["chronicConditions"] == "Mild Asthma"
    assert snap["latestSpecialist"] == "Pulmonologist"

    inv = portal_store.create_caretaker_invitation(
        "p2@smartcare.health",
        "Priya Sharma",
        "cg2@smartcare.health",
        "Rajesh Sharma",
        "Sibling",
        ["HEALTH_SUMMARY", "SOS_ALERTS"],
        caretaker_phone="+91-9880011223",
        caregiver_age=34,
        safeguarding_notes="Lives nearby in same apartment block.",
        primary_contact=True,
        db_path=test_db,
    )
    assert inv["caretakerPhone"] == "+91-9880011223"
    assert inv["consentRevision"] == 1
    accepted = portal_store.respond_to_invitation(
        inv["id"], "cg2@smartcare.health", "CAREGIVER", "ACCEPTED", db_path=test_db
    )
    assert accepted is not None and accepted["consentRevision"] == 2 and accepted["respondedAt"]

    connected = portal_store.list_connected_patients_for_caretaker("cg2@smartcare.health", db_path=test_db)
    assert len(connected) == 1
    assert connected[0]["patientPhone"] == "+91-9123456789"
    assert connected[0]["patientEmail"] == "Restricted by consent"
    assert connected[0]["caretakerPhone"] == "+91-9880011223"
    assert connected[0]["chronicConditions"] == "Mild Asthma"

    # Revoke HEALTH_SUMMARY permission only -> medical summary restricted, SOS still permitted
    updated_inv = portal_store.update_invitation_permissions(inv["id"], "p2@smartcare.health", "PATIENT", ["SOS_ALERTS"], db_path=test_db)
    assert updated_inv is not None and updated_inv["permissions"] == ["SOS_ALERTS"]
    assert updated_inv["consentRevision"] == 3
    connected_after = portal_store.list_connected_patients_for_caretaker("cg2@smartcare.health", db_path=test_db)
    assert connected_after[0]["bloodGroup"] == "Restricted by consent"
    assert connected_after[0]["chronicConditions"] == "Restricted by consent"
    assert connected_after[0]["patientPhone"] == "Restricted by consent"
    assert connected_after[0]["patientEmail"] == "Restricted by consent"

    revoked = portal_store.respond_to_invitation(inv["id"], "p2@smartcare.health", "PATIENT", "REVOKED", db_path=test_db)
    assert revoked is not None and revoked["consentRevision"] == 4 and revoked["revokedAt"]
    try:
        portal_store.respond_to_invitation(inv["id"], "cg2@smartcare.health", "CAREGIVER", "ACCEPTED", db_path=test_db)
    except PermissionError:
        pass
    else:
        raise AssertionError("A revoked invitation must not be accepted again")
    with portal_store._connect(test_db) as conn:
        events = conn.execute(
            "SELECT action, actor_email, status_before, status_after, consent_revision FROM caretaker_consent_events WHERE invitation_id = ? ORDER BY id",
            (inv["id"],),
        ).fetchall()
        invitation_row = conn.execute(
            "SELECT consent_revision, responded_at, revoked_at FROM caretaker_invitations WHERE id = ?",
            (inv["id"],),
        ).fetchone()
        assert [event["action"] for event in events] == ["INVITED", "ACCEPTED", "SCOPES_CHANGED", "REVOKED"]
        assert [event["consent_revision"] for event in events] == [1, 2, 3, 4]
        assert events[-1]["actor_email"] == "p2@smartcare.health"
        assert invitation_row["consent_revision"] == 4
        assert invitation_row["responded_at"] and invitation_row["revoked_at"]
        try:
            conn.execute("DELETE FROM caretaker_consent_events WHERE invitation_id = ?", (inv["id"],))
        except Exception as exc:
            assert "append-only" in str(exc)
        else:
            raise AssertionError("Consent event history must be append-only")


def test_admin_cannot_create_or_override_patient_consent(tmp_path, monkeypatch) -> None:
    from fastapi import HTTPException
    from app import main as ai_main, portal_store

    db_path = tmp_path / "consent-authority.db"
    portal_store.init_portal_db(db_path, force=True)
    invitation = portal_store.create_caretaker_invitation(
        "patient@example.test", "Test Patient", "caregiver@example.test", "Test Caregiver", "Sibling",
        ["HEALTH_SUMMARY"], db_path=db_path,
    )

    async def admin_user(_authorization):
        return {"email": "admin@example.test", "role": "ADMIN", "fullName": "Admin"}

    monkeypatch.setattr(ai_main, "_resolve_authenticated_user", admin_user)
    try:
        asyncio.run(ai_main.post_portal_invitation(
            ai_main.InvitationCreateRequest(
                caretakerEmail="caregiver@example.test", caretakerName="Test Caregiver", relationship="Sibling"
            ),
            "Bearer admin-token",
        ))
    except HTTPException as exc:
        assert exc.status_code == 403
    else:
        raise AssertionError("An administrator cannot create consent on a patient's behalf")

    denied_operations = [
        lambda: portal_store.respond_to_invitation(
            invitation["id"], "admin@example.test", "ADMIN", "ACCEPTED", db_path=db_path
        ),
        lambda: portal_store.respond_to_invitation(
            invitation["id"], "admin@example.test", "ADMIN", "REVOKED", db_path=db_path
        ),
        lambda: portal_store.update_invitation_permissions(
            invitation["id"], "admin@example.test", "ADMIN", ["HEALTH_SUMMARY", "SOS_ALERTS"], db_path=db_path
        ),
    ]
    for operation in denied_operations:
        try:
            operation()
        except PermissionError:
            continue
        raise AssertionError("An administrator cannot change patient consent")


def test_new_caregiver_invitation_defaults_to_no_data_scopes(tmp_path) -> None:
    from app import portal_store

    db_path = tmp_path / "no-default-consent.db"
    portal_store.init_portal_db(db_path, force=True)
    invitation = portal_store.create_caretaker_invitation(
        "patient@example.test", "Test Patient", "caregiver@example.test", "Test Caregiver", "Sibling",
        [], db_path=db_path,
    )
    assert invitation["permissions"] == []
    caregiver_view = portal_store.list_invitations_for_user("caregiver@example.test", "CAREGIVER", db_path=db_path)
    assert caregiver_view[0]["patientEmail"] == "Restricted by consent"
    accepted = portal_store.respond_to_invitation(
        invitation["id"], "caregiver@example.test", "CAREGIVER", "ACCEPTED", db_path=db_path
    )
    assert accepted is not None and accepted["patientEmail"] == "Restricted by consent"


def test_fresh_portal_database_does_not_seed_patient_or_consent(tmp_path) -> None:
    from app import portal_store

    db_path = tmp_path / "fresh-portal.db"
    portal_store.init_portal_db(db_path, force=True)
    with portal_store._connect(db_path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM patient_snapshots").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM caretaker_invitations").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM doctor_profiles").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM doctor_slots").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM doctor_consultations").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM ai_telemetry_events").fetchone()[0] == 0


def test_demo_seeding_is_rejected_outside_development_and_test(tmp_path, monkeypatch) -> None:
    from app import portal_store

    db_path = tmp_path / "production-portal.db"
    monkeypatch.setenv("SMARTCARE_ENVIRONMENT", "production")
    try:
        portal_store.init_portal_db(db_path, force=True, seed_demo=True)
    except RuntimeError as exc:
        assert "disabled" in str(exc)
    else:
        raise AssertionError("Production environment must reject demo seeding")
    assert not db_path.exists()


def test_admin_provider_entry_is_not_marked_verified(tmp_path) -> None:
    from app import portal_store

    db_path = tmp_path / "provider-verification.db"
    portal_store.init_portal_db(db_path, force=True)
    provider = portal_store.create_custom_provider(
        {
            "name": "Example Clinic",
            "address": "1 Test Road",
            "city": "Pune",
            "latitude": 18.52,
            "longitude": 73.85,
            "phone": "+91-1234567890",
        },
        "admin@example.test",
        db_path=db_path,
    )
    assert provider["verified"] is False
    assert provider["source"] == "ADMIN_SUBMITTED"
    assert provider["rating"] is None
    assert portal_store.list_custom_providers(db_path=db_path) == []
    pending = portal_store.list_custom_providers(include_unverified=True, db_path=db_path)
    assert pending[0]["verified"] is False
    assert pending[0]["rating"] is None


def test_unverified_providers_are_only_returned_to_admin(monkeypatch) -> None:
    from app import main as main_module

    calls: list[bool] = []
    monkeypatch.setattr(
        main_module,
        "list_custom_providers",
        lambda **kwargs: calls.append(kwargs["include_unverified"]) or [],
    )

    async def resolve_admin(_authorization: str) -> dict[str, str]:
        return {"email": "admin@example.test", "role": "ADMIN"}

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", resolve_admin)
    assert asyncio.run(
        main_module.get_portal_providers(lat=None, lng=None, authorization=None)
    ) == []
    assert asyncio.run(
        main_module.get_portal_providers(
            lat=None, lng=None, authorization="Bearer admin-token"
        )
    ) == []
    assert calls == [False, True]


def test_legacy_provider_verified_claims_are_demoted_without_deleting_records(tmp_path) -> None:
    import sqlite3
    from app import portal_store

    db_path = tmp_path / "legacy-provider-verification.db"
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """CREATE TABLE custom_providers (
                id INTEGER PRIMARY KEY, name TEXT NOT NULL, facility_type TEXT NOT NULL,
                address TEXT NOT NULL, city TEXT NOT NULL, latitude REAL NOT NULL,
                longitude REAL NOT NULL, phone TEXT NOT NULL, specialties_json TEXT NOT NULL,
                emergency_available INTEGER NOT NULL, rating REAL NOT NULL,
                verified INTEGER NOT NULL, created_at TEXT NOT NULL
            )"""
        )
        conn.execute(
            """INSERT INTO custom_providers VALUES
            (1, 'Legacy Clinic', 'Clinic', 'Test Road', 'Pune', 18.5, 73.8,
             '+91-1234567890', '[]', 0, 4.6, 1, '2026-01-01T00:00:00+00:00')"""
        )

    portal_store.init_portal_db(db_path, force=True)
    assert portal_store.list_custom_providers(db_path=db_path) == []
    pending = portal_store.list_custom_providers(include_unverified=True, db_path=db_path)
    assert len(pending) == 1
    assert pending[0]["verified"] is False
    assert pending[0]["verificationStatus"] == "PENDING_REVIEW"
    with sqlite3.connect(db_path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM custom_providers").fetchone()[0] == 1


def test_consultation_creation_is_patient_only_and_uses_session_identity(monkeypatch) -> None:
    from fastapi import HTTPException
    from app import main as main_module

    captured = {}

    async def patient_session(_authorization):
        return {"email": "real.patient@example.test", "role": "PATIENT", "fullName": "Real Patient"}

    def capture(payload):
        captured.update(payload)
        return payload

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", patient_session)
    monkeypatch.setattr(main_module, "create_doctor_consultation", capture)
    request = main_module.DoctorConsultationCreate(
        patientEmail="attacker@example.test",
        patientName="Other Patient",
        chiefComplaint="Headache",
        symptomsSummary="Recurring headache",
    )
    asyncio.run(main_module.add_doctor_consultation(request, "Bearer test-token"))
    assert captured["patientEmail"] == "real.patient@example.test"
    assert captured["patientName"] == "Real Patient"

    async def doctor_session(_authorization):
        return {"email": "doctor@example.test", "role": "DOCTOR"}

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", doctor_session)
    try:
        asyncio.run(main_module.add_doctor_consultation(request, "Bearer test-token"))
    except HTTPException as exc:
        assert exc.status_code == 403
    else:
        raise AssertionError("Doctors must not create patient consultation requests for arbitrary identities")


def test_doctor_cannot_claim_triage_case_for_other_specialty(tmp_path) -> None:
    from app import portal_store

    db_path = tmp_path / "triage-specialty.db"
    portal_store.init_portal_db(db_path, force=True)
    portal_store.upsert_doctor_profile(
        "doctor@example.test",
        {"fullName": "Test Doctor", "specialty": "Neurologist"},
        db_path=db_path,
    )
    queued = portal_store.create_doctor_consultation(
        {
            "doctorEmail": "triage-queue@smartcare.health",
            "patientEmail": "patient@example.test",
            "patientName": "Test Patient",
            "chiefComplaint": "Chest discomfort",
            "symptomsSummary": "Symptoms summary",
            "targetSpecialty": "Cardiologist",
        },
        db_path=db_path,
    )
    try:
        portal_store.update_doctor_consultation(
            queued["id"], "doctor@example.test", False, status="SCHEDULED", db_path=db_path
        )
    except PermissionError:
        pass
    else:
        raise AssertionError("A doctor outside the requested specialty must not claim this triage case")


def test_upsert_patient_snapshot_active_sos_notifies_without_sqlite_lock(tmp_path) -> None:
    from app import portal_store

    db_path = tmp_path / "sos-lock.db"
    portal_store.init_portal_db(db_path, force=True)
    inv = portal_store.create_caretaker_invitation(
        "patient@example.test",
        "Patient One",
        "cg@example.test",
        "Caregiver One",
        "Sibling",
        ["SOS_ALERTS"],
        db_path=db_path,
    )
    portal_store.respond_to_invitation(inv["id"], "cg@example.test", "CAREGIVER", "ACCEPTED", db_path=db_path)

    snap = portal_store.upsert_patient_snapshot(
        "patient@example.test",
        "Patient One",
        active_sos=[{"id": 77, "status": "ACTIVE", "message": "Need help quickly"}],
        db_path=db_path,
    )
    assert len(snap["activeSos"]) == 1
    notifs = portal_store.list_notifications("cg@example.test", db_path=db_path)
    assert notifs["unreadCount"] == 2
    assert any(
        item["category"] == "SOS_ALERT" and "Emergency SOS" in item["title"]
        for item in notifs["items"]
    )


def test_caretaker_care_brief_succeeds_and_omits_unconsented_fields(tmp_path, monkeypatch) -> None:
    from app import main as main_module, portal_store

    db_path = tmp_path / "brief.db"
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", db_path)
    portal_store.init_portal_db(db_path, force=True)
    portal_store.upsert_patient_snapshot(
        "patient@example.test",
        "Patient One",
        allergies="Penicillin",
        emergency_notes="Call sister first",
        latest_specialist="Neurologist",
        db_path=db_path,
    )
    inv = portal_store.create_caretaker_invitation(
        "patient@example.test",
        "Patient One",
        "cg@example.test",
        "Caregiver One",
        "Sibling",
        ["SOS_ALERTS"],
        db_path=db_path,
    )
    portal_store.respond_to_invitation(inv["id"], "cg@example.test", "CAREGIVER", "ACCEPTED", db_path=db_path)

    async def caregiver_session(_authorization):
        return {"email": "cg@example.test", "role": "CAREGIVER", "fullName": "Caregiver One"}

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", caregiver_session)

    sos_only = asyncio.run(
        main_module.generate_caretaker_care_brief(
            main_module.CaretakerBriefRequest(connectionId=inv["id"]),
            "Bearer cg-token",
        )
    )
    assert sos_only["modelSource"] == "caretaker-support-guide"
    assert "restricted by consent" not in sos_only["summary"].lower()
    assert "penicillin" not in sos_only["summary"].lower()

    portal_store.update_invitation_permissions(
        inv["id"], "patient@example.test", "PATIENT", ["HEALTH_SUMMARY", "SOS_ALERTS"], db_path=db_path
    )
    consented = asyncio.run(
        main_module.generate_caretaker_care_brief(
            main_module.CaretakerBriefRequest(connectionId=inv["id"]),
            "Bearer cg-token",
        )
    )
    assert "Penicillin" in consented["summary"]
    assert any("Call sister first" in item for item in consented["checklist"])


def test_unverified_doctor_cannot_read_or_claim_triage_queue_case(tmp_path) -> None:
    from app import portal_store

    db_path = tmp_path / "unverified-claim.db"
    portal_store.init_portal_db(db_path, force=True)
    portal_store.upsert_doctor_profile(
        "unverified.doc@example.test",
        {"fullName": "Unverified Doc", "specialty": "Cardiologist"},
        db_path=db_path,
    )
    queued = portal_store.create_doctor_consultation(
        {
            "doctorEmail": "",
            "patientEmail": "patient@example.test",
            "patientName": "Test Patient",
            "chiefComplaint": "Chest discomfort",
            "symptomsSummary": "Symptoms summary",
            "targetSpecialty": "Cardiologist",
        },
        db_path=db_path,
    )
    assert queued["doctorEmail"] == "triage-queue@smartcare.health"
    assert portal_store.list_doctor_consultations("unverified.doc@example.test", db_path=db_path) == []
    try:
        portal_store.update_doctor_consultation(
            queued["id"], "unverified.doc@example.test", False, status="SCHEDULED", db_path=db_path
        )
    except PermissionError:
        pass
    else:
        raise AssertionError("An unverified doctor must not claim a triage queue consultation")


def test_report_upload_rejects_image_only_until_consent_enabled(monkeypatch) -> None:
    from fastapi import HTTPException
    from app import main as main_module

    async def patient_user(_authorization):
        return {"email": "patient@example.test", "role": "PATIENT", "fullName": "Test Patient"}

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", patient_user)

    class PngUpload:
        filename = "lab-scan.png"
        content_type = "image/png"

        async def read(self, _limit):
            return b"\x89PNG\r\n\x1a\n" + b"\x00" * 32

    try:
        asyncio.run(main_module.analyze_report_upload(_request_context(), PngUpload(), None, "Bearer test-token"))
    except HTTPException as exc:
        assert exc.status_code == 422
    else:
        raise AssertionError("Image-only report upload must be rejected while external OCR consent is disabled")


def test_smtp_email_client_and_sos_dispatch(monkeypatch, tmp_path) -> None:
    import smtplib
    from fastapi import HTTPException
    from app import email_client, main as main_module, portal_store

    # 1. Disabled by default when SMTP env vars are cleared
    assert email_client.is_smtp_configured() is False
    unconf = email_client.send_email("cg@example.test", "Test", "Hello")
    assert unconf["status"] == "NOT_CONFIGURED"

    # 2. Mocked SMTP_SSL send path strips Gmail spaces cleanly and avoids raising on auth errors
    sent_messages: list[object] = []

    class FakeSmtpSsl:
        def __init__(self, host, port, timeout=10, context=None):
            self.host = host
            self.port = port
            self.logged_in = None

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def ehlo(self):
            return (250, b"OK")

        def login(self, user, pwd):
            self.logged_in = (user, pwd)

        def send_message(self, msg):
            sent_messages.append((self.logged_in, msg))

    monkeypatch.setenv("SMTP_HOST", "smtp.gmail.com")
    monkeypatch.setenv("SMTP_PORT", "465")
    monkeypatch.setenv("SMTP_USE_SSL", "true")
    monkeypatch.setenv("SMTP_USERNAME", "sender@gmail.com")
    monkeypatch.setenv("SMTP_PASSWORD", "abcd efgh ijkl mnop")
    monkeypatch.setenv("SMTP_FROM", "sender@gmail.com")
    monkeypatch.setattr(smtplib, "SMTP_SSL", FakeSmtpSsl)

    assert email_client.is_smtp_configured() is True
    ok_res = email_client.send_email("cg@example.test", "Care Alert", "Body")
    assert ok_res["status"] == "SENT"
    assert len(sent_messages) == 1
    assert sent_messages[0][0] == ("sender@gmail.com", "abcdefghijklmnop")

    # 3. SOS sync only emails ACCEPTED caretakers with SOS_ALERTS permission
    db_path = tmp_path / "sos-email.db"
    portal_store.init_portal_db(db_path, force=True)
    portal_store.create_caretaker_invitation(
        "patient@example.test",
        "Patient One",
        "accepted-sos@example.test",
        "Accepted SOS Caregiver",
        "Sister",
        ["SOS_ALERTS"],
        db_path=db_path,
    )
    inv_list = portal_store.list_invitations_for_user("patient@example.test", "PATIENT", db_path=db_path)
    portal_store.respond_to_invitation(inv_list[0]["id"], "accepted-sos@example.test", "CAREGIVER", "ACCEPTED", db_path=db_path)
    portal_store.create_caretaker_invitation(
        "patient@example.test",
        "Patient One",
        "pending-only@example.test",
        "Pending Caregiver",
        "Friend",
        ["SOS_ALERTS"],
        db_path=db_path,
    )

    async def patient_session(_authorization):
        return {"email": "patient@example.test", "role": "PATIENT", "fullName": "Patient One"}

    monkeypatch.setattr(main_module, "_resolve_authenticated_user", patient_session)
    monkeypatch.setattr(portal_store, "DEFAULT_DB_PATH", db_path)

    sent_messages.clear()
    sos_res = asyncio.run(
        main_module.sync_patient_snapshot(
            main_module.PatientSnapshotRequest(
                activeSos=[
                    {
                        "id": 99,
                        "status": "ACTIVE",
                        "message": "Need immediate assistance",
                        "locationLabel": "Home",
                        "triggeredAt": "2026-12-10T06:00:00Z",
                    }
                ]
            ),
            "Bearer pt-token",
        )
    )
    assert sos_res["synced"] is True
    assert sos_res["sosEmailNotifications"] == {"attempted": 1, "sent": 1, "failed": 0, "status": "SENT"}
    assert [msg["To"] for _creds, msg in sent_messages] == ["accepted-sos@example.test"]

    # 4. Non-admin caller must be denied /api/v1/ai/portal/email/test
    try:
        asyncio.run(main_module.send_admin_test_email(main_module.TestEmailRequest(), "Bearer pt-token"))
    except HTTPException as exc:
        assert exc.status_code == 403
    else:
        raise AssertionError("Non-admin must be blocked from SMTP test endpoint")

    # 5. Auth errors return FAILED without leaking exception
    class FailingSmtpSsl(FakeSmtpSsl):
        def login(self, user, pwd):
            raise smtplib.SMTPAuthenticationError(535, b"BadCredentials")

    monkeypatch.setattr(smtplib, "SMTP_SSL", FailingSmtpSsl)
    fail_res = email_client.send_email("cg@example.test", "Fail", "Body")
    assert fail_res["status"] == "FAILED"
    assert fail_res["code"] == 535


def test_realtime_sse_broker_and_auth_enforcement(tmp_path) -> None:
    from fastapi import HTTPException
    from app import portal_store
    from app.realtime import RealtimeBroker, format_sse
    from app import main as main_module

    # Stream endpoint requires authentication
    unauth = client.get("/api/v1/ai/portal/stream")
    assert unauth.status_code in (401, 403)

    local_broker = RealtimeBroker()
    portal_store.register_notification_listener(lambda email, item: local_broker.publish(email, "notification", item))

    async def exercise() -> tuple[dict, str]:
        q = local_broker.subscribe("live.patient@example.test")
        db_path = tmp_path / "sse-live.db"
        portal_store.init_portal_db(db_path, force=True)
        portal_store.create_notification(
            "live.patient@example.test",
            "CONSULTATION",
            "Doctor Responded",
            "Your consultation request was scheduled.",
            "/history",
            db_path=db_path,
        )
        ev = await asyncio.wait_for(q.get(), timeout=1.0)
        local_broker.unsubscribe("live.patient@example.test", q)
        return ev, format_sse(ev["type"], ev["payload"])

    ev, sse_text = asyncio.run(exercise())
    assert ev["type"] == "notification"
    assert ev["payload"]["title"] == "Doctor Responded"
    assert sse_text.startswith("event: notification\ndata: ")
    assert sse_text.endswith("\n\n")


def test_normalize_service_url_handles_render_hosts() -> None:
    from app.main import _normalize_service_url

    assert _normalize_service_url("smartcare-user:10000", "http://localhost:8081") == "http://smartcare-user:10000"
    assert _normalize_service_url("smartcare-user.onrender.com/", "http://localhost:8081") == "https://smartcare-user.onrender.com"
    assert _normalize_service_url("https://api.example.com/", "http://localhost:8081") == "https://api.example.com"
    assert _normalize_service_url("", "http://localhost:8081") == "http://localhost:8081"
