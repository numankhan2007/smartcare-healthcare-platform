"""FastAPI service exposing SmartCare AI symptom triage, medical report analysis, and voice intent routing."""

from __future__ import annotations

import os
from dataclasses import asdict
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.gemini_client import enrich_with_gemini
from app.ml_triage import MEDICAL_DISCLAIMER, classifier
from app.osm_client import fetch_nearby_osm_hospitals, geocode_location
from app.report_analyzer import analyze_report_text, extract_text_from_upload
from app.voice_router import parse_voice_command

app = FastAPI(
    title="SmartCare AI & ML Service",
    version="1.0.0",
    description="AI-assisted symptom triage, specialist recommendation, report explanation, and voice intent routing.",
)

origins = [
    origin.strip()
    for origin in os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SymptomAnalysisRequest(BaseModel):
    symptoms: str = Field(..., min_length=3, max_length=2000)
    age: int | None = Field(default=None, ge=0, le=120)
    duration: str | None = Field(default=None, max_length=100)
    severity: str = Field(default="MODERATE", max_length=32)


class VoiceCommandRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=1000)


class ReportTextRequest(BaseModel):
    report_text: str = Field(..., min_length=5, max_length=30000)
    filename: str | None = Field(default="pasted-report.txt", max_length=255)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "UP",
        "service": "ai-service",
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "ml_benchmark": classifier.evaluate_leave_one_out(),
    }


@app.get("/api/v1/ai/metrics")
def ml_metrics() -> dict[str, float]:
    return classifier.evaluate_leave_one_out()


@app.post("/api/v1/ai/symptoms/analyze")
async def analyze_symptoms(payload: SymptomAnalysisRequest) -> dict[str, Any]:
    baseline = asdict(
        classifier.analyze(
            symptoms=payload.symptoms,
            age=payload.age,
            duration=payload.duration,
            severity=payload.severity,
        )
    )

    gemini_prompt = (
        "You are SmartCare, a non-diagnostic healthcare navigation assistant. "
        "Return JSON ONLY with keys: possible_categories (array of up to 3 strings), "
        "recommended_specialist (string), guidance_steps (array of 2-4 concise patient steps). "
        "Never give a confirmed medical diagnosis.\n"
        f"Patient age: {payload.age or 'unspecified'}, duration: {payload.duration or 'unspecified'}, "
        f"severity: {payload.severity}, symptoms: {payload.symptoms}"
    )
    enriched = await enrich_with_gemini(gemini_prompt)
    if enriched:
        if isinstance(enriched.get("possible_categories"), list) and enriched["possible_categories"]:
            baseline["possible_categories"] = [str(c) for c in enriched["possible_categories"][:3]]
        if isinstance(enriched.get("guidance_steps"), list) and enriched["guidance_steps"]:
            baseline["guidance_steps"] = [str(s) for s in enriched["guidance_steps"][:5]]
        if isinstance(enriched.get("recommended_specialist"), str) and enriched["recommended_specialist"].strip():
            # Preserve ML red-flag override when urgent safety rule fired
            if not baseline["red_flag_warning"]:
                baseline["recommended_specialist"] = enriched["recommended_specialist"].strip()
        baseline["model_source"] = "google-gemini+ml-triage"

    baseline["disclaimer"] = MEDICAL_DISCLAIMER
    return baseline


@app.post("/api/v1/ai/reports/analyze-text")
async def analyze_report_from_text(payload: ReportTextRequest) -> dict[str, Any]:
    result = analyze_report_text(payload.report_text, filename=payload.filename)
    gemini_prompt = (
        "You are SmartCare, simplifying lab results for a patient without diagnosing. "
        "Return JSON ONLY with keys: summary (2-3 plain-language sentences), "
        "recommended_specialist (string). Report:\n"
        f"{payload.report_text[:6000]}"
    )
    enriched = await enrich_with_gemini(gemini_prompt)
    if enriched and isinstance(enriched.get("summary"), str) and enriched["summary"].strip():
        result["summary"] = enriched["summary"].strip()
        if isinstance(enriched.get("recommended_specialist"), str) and enriched["recommended_specialist"].strip():
            result["recommended_specialist"] = enriched["recommended_specialist"].strip()
        result["model_source"] = "google-gemini+clinical-parser"
    return result


@app.post("/api/v1/ai/reports/analyze")
async def analyze_report_upload(
    file: UploadFile | None = File(default=None),
    report_text: str | None = Form(default=None),
) -> dict[str, Any]:
    extracted = ""
    filename = "pasted-report.txt"
    if file is not None:
        raw_bytes = await file.read()
        if len(raw_bytes) > 5 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Uploaded report exceeds 5 MB limit.")
        filename = file.filename or "uploaded-report.txt"
        extracted = extract_text_from_upload(filename, raw_bytes)

    combined = "\n".join(part for part in (extracted, (report_text or "").strip()) if part).strip()
    if len(combined) < 5:
        raise HTTPException(
            status_code=400,
            detail="Please upload a readable report file (.txt, .csv, .pdf) or paste report text.",
        )

    result = analyze_report_text(combined, filename=filename)
    enriched = await enrich_with_gemini(
        "Simplify this medical report for a layperson in 2-3 clear non-diagnostic sentences. "
        f"Return JSON with key 'summary'. Text:\n{combined[:6000]}"
    )
    if enriched and isinstance(enriched.get("summary"), str) and enriched["summary"].strip():
        result["summary"] = enriched["summary"].strip()
        result["model_source"] = "google-gemini+clinical-parser"
    return result


@app.post("/api/v1/ai/voice/intent")
def route_voice_intent(payload: VoiceCommandRequest) -> dict[str, Any]:
    return parse_voice_command(payload.transcript)


@app.get("/api/v1/ai/locations/geocode")
async def osm_geocode(
    q: str = Query(..., min_length=2, max_length=160),
    limit: int = Query(default=5, ge=1, le=8),
) -> list[dict[str, Any]]:
    return await geocode_location(q, limit=limit)


@app.get("/api/v1/ai/locations/nearby-hospitals")
async def osm_nearby_hospitals(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
    radiusKm: float = Query(default=15.0, ge=1.0, le=100.0),
) -> list[dict[str, Any]]:
    return await fetch_nearby_osm_hospitals(lat, lng, radius_km=radiusKm)
