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
    assert sym.json()["route"] == "/symptoms"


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
