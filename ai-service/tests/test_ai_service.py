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
    portal_store.respond_to_invitation(inv["id"], "cg2@smartcare.health", "CAREGIVER", "ACCEPTED", db_path=test_db)

    connected = portal_store.list_connected_patients_for_caretaker("cg2@smartcare.health", db_path=test_db)
    assert len(connected) == 1
    assert connected[0]["patientPhone"] == "+91-9123456789"
    assert connected[0]["caretakerPhone"] == "+91-9880011223"
    assert connected[0]["chronicConditions"] == "Mild Asthma"

    # Revoke HEALTH_SUMMARY permission only -> medical summary restricted, SOS still permitted
    updated_inv = portal_store.update_invitation_permissions(inv["id"], "p2@smartcare.health", "PATIENT", ["SOS_ALERTS"], db_path=test_db)
    assert updated_inv is not None and updated_inv["permissions"] == ["SOS_ALERTS"]
    connected_after = portal_store.list_connected_patients_for_caretaker("cg2@smartcare.health", db_path=test_db)
    assert connected_after[0]["bloodGroup"] == "Restricted by consent"
    assert connected_after[0]["chronicConditions"] == "Restricted by consent"
