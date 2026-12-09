"""FastAPI service exposing SmartCare AI symptom triage, medical report analysis, and voice intent routing."""

from __future__ import annotations

import logging
import os
import uuid
from contextlib import asynccontextmanager
from dataclasses import asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

import httpx
from fastapi import FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from app.gemini_client import enrich_with_gemini, enrich_with_gemini_media
from app.ml_triage import MEDICAL_DISCLAIMER, SPECIALIST_GUIDANCE, classifier
from app.osm_client import fetch_nearby_osm_hospitals, geocode_location, geolocate_ip, resolve_osm_facility_images, reverse_geocode
from app.portal_store import (
    _haversine_km,
    create_caretaker_invitation,
    create_custom_provider,
    create_doctor_consultation,
    create_doctor_slot,
    create_notification,
    create_support_request,
    delete_custom_provider,
    delete_doctor_slot,
    delete_health_article,
    get_admin_report_summary,
    get_doctor_profile,
    get_patient_snapshot,
    get_preferences,
    init_portal_db,
    list_audit_logs,
    list_connected_patients_for_caretaker,
    list_custom_providers,
    list_doctor_consultations,
    list_doctor_directory,
    list_doctor_slots,
    list_health_articles,
    list_invitations_for_user,
    list_notifications,
    list_role_onboarding,
    list_support_requests,
    log_audit,
    mark_all_notifications_read,
    mark_notification_read,
    record_ai_telemetry,
    resolve_support_request,
    respond_to_invitation,
    save_health_article,
    save_preferences,
    save_role_onboarding,
    update_doctor_consultation,
    update_doctor_slot_status,
    update_invitation_permissions,
    upsert_doctor_profile,
    upsert_patient_snapshot,
)
from app.report_analyzer import analyze_report_text, extract_text_from_upload
from app.voice_router import parse_voice_command_smart

USER_SERVICE_URL = os.getenv("USER_SERVICE_URL", "http://localhost:8081").rstrip("/")
HOSPITAL_SERVICE_URL = os.getenv("HOSPITAL_SERVICE_URL", "http://localhost:8083").rstrip("/")
CARETAKER_SERVICE_URL = os.getenv("CARETAKER_SERVICE_URL", "http://localhost:8084").rstrip("/")
UPLOAD_DIR = Path(os.getenv("SMARTCARE_UPLOAD_DIR", str(Path(__file__).resolve().parents[1] / "data" / "uploads")))
MAX_IMAGE_BYTES = 5 * 1024 * 1024

CANONICAL_SPECIALISTS = sorted(SPECIALIST_GUIDANCE.keys())
IMAGE_EXTENSIONS: dict[str, str] = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
}


def _normalize_specialist(raw: str | None) -> str | None:
    if not raw or not isinstance(raw, str):
        return None
    val = raw.strip()
    lower_map = {s.lower(): s for s in CANONICAL_SPECIALISTS}
    if val.lower() in lower_map:
        return lower_map[val.lower()]
    alias = {
        "cardiology": "Cardiologist",
        "neurology": "Neurologist",
        "dermatology": "Dermatologist",
        "orthopedics": "Orthopedist",
        "gastroenterology": "Gastroenterologist",
        "pulmonology": "Pulmonologist",
        "ent": "ENT Specialist",
        "ophthalmology": "Ophthalmologist",
        "general medicine": "General Physician",
        "internal medicine": "General Physician",
        "primary care": "General Physician",
        "endocrinology": "Endocrinologist",
        "psychiatry": "Psychiatrist",
    }
    return alias.get(val.lower())


@asynccontextmanager
async def _lifespan(_: FastAPI):
    init_portal_db()
    yield


app = FastAPI(
    title="SmartCare AI & ML Service",
    version="1.0.0",
    description="AI-assisted symptom triage, specialist recommendation, report explanation, diet coach, and clinician brief service.",
    lifespan=_lifespan,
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

api_logger = logging.getLogger("smartcare.api")


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    field_errors: dict[str, str] = {}
    for err in exc.errors():
        loc = [str(part) for part in err.get("loc", ()) if part not in {"body", "query", "path"}]
        field = ".".join(loc) if loc else "request"
        field_errors.setdefault(field, str(err.get("msg") or "Invalid value"))
    first_msg = next(iter(field_errors.values()), "Validation failed for one or more fields.")
    return JSONResponse(
        status_code=422,
        content={
            "status": 422,
            "error": "Validation Error",
            "message": first_msg,
            "detail": exc.errors(),
            "fieldErrors": field_errors,
            "path": str(request.url.path),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    detail = exc.detail if exc.detail is not None else "Request failed"
    message = detail if isinstance(detail, str) else "Request failed"
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "status": exc.status_code,
            "error": "HTTP Error",
            "message": message,
            "detail": detail,
            "path": str(request.url.path),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
        headers=exc.headers or None,
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    api_logger.exception("Unhandled exception on %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={
            "status": 500,
            "error": "Internal Server Error",
            "message": "An unexpected server error occurred. Please try again.",
            "detail": "An unexpected server error occurred.",
            "path": str(request.url.path),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


class SymptomAnalysisRequest(BaseModel):
    symptoms: str = Field(..., min_length=3, max_length=2000)
    age: int | None = Field(default=None, ge=0, le=120)
    duration: str | None = Field(default=None, max_length=100)
    severity: str = Field(default="MODERATE", max_length=32)


class SymptomClarifyRequest(BaseModel):
    symptoms: str = Field(..., min_length=3, max_length=2000)
    age: int | None = Field(default=None, ge=0, le=120)


class MealAnalyzeAiRequest(BaseModel):
    foodItems: str = Field(..., min_length=2, max_length=500)
    mealType: str = Field(default="LUNCH", max_length=24)
    allergies: str = Field(default="", max_length=500)
    chronicConditions: str = Field(default="", max_length=500)


class DailyDietCoachRequest(BaseModel):
    targetCalories: int = Field(default=2000, ge=500, le=6000)
    totalCalories: int = Field(default=0, ge=0, le=10000)
    proteinG: float = Field(default=0, ge=0, le=500)
    carbsG: float = Field(default=0, ge=0, le=1000)
    fatG: float = Field(default=0, ge=0, le=500)
    allergies: str = Field(default="", max_length=500)
    mealsSummary: str = Field(default="", max_length=1000)


class VoiceCommandRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=1000)


class ReportTextRequest(BaseModel):
    report_text: str = Field(..., min_length=5, max_length=30000)
    filename: str | None = Field(default="pasted-report.txt", max_length=255)


@app.get("/health")
@app.get("/api/v1/ai/health")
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


def _merge_symptom_gemini(baseline: dict[str, Any], enriched: dict[str, Any] | None) -> None:
    if not enriched:
        return
    if not baseline.get("red_flag_warning"):
        canon = _normalize_specialist(enriched.get("recommended_specialist"))
        if canon:
            baseline["recommended_specialist"] = canon
        if isinstance(enriched.get("possible_categories"), list) and enriched["possible_categories"]:
            baseline["possible_categories"] = [str(c)[:120] for c in enriched["possible_categories"][:3]]
        if isinstance(enriched.get("guidance_steps"), list) and enriched["guidance_steps"]:
            baseline["guidance_steps"] = [str(s)[:220] for s in enriched["guidance_steps"][:5]]
    else:
        # Never dilute red-flag emergency guidance; prepend urgent framing if Gemini adds safe reminders
        if isinstance(enriched.get("guidance_steps"), list) and enriched["guidance_steps"]:
            extra = [str(s)[:220] for s in enriched["guidance_steps"][:2]]
            baseline["guidance_steps"] = list(dict.fromkeys([*baseline["guidance_steps"], *extra]))[:5]
    baseline["model_source"] = "google-gemini+ml-triage"


@app.post("/api/v1/ai/symptoms/clarify")
async def clarify_symptoms(payload: SymptomClarifyRequest) -> dict[str, Any]:
    """Generate 3 targeted pre-triage clarifying questions (Gemini when active, clinical fallback otherwise)."""
    fallback = [
        "Did the symptoms start suddenly or build up gradually?",
        "Are there associated symptoms such as fever, dizziness, nausea, or shortness of breath?",
        "Do symptoms worsen with activity, eating, or lying flat?",
    ]
    age_text = str(payload.age) if payload.age is not None else "unspecified"
    enriched = await enrich_with_gemini(
        "Return JSON ONLY with key 'questions' (array of exactly 3 brief yes/no or short-answer safety screening questions for patient triage; no diagnosis).\n"
        f"Age: {age_text}, Symptoms: {payload.symptoms}"
    )
    if enriched and isinstance(enriched.get("questions"), list):
        qs = [str(q).strip() for q in enriched["questions"] if str(q).strip()][:3]
        if qs:
            return {"questions": qs, "model_source": "google-gemini"}
    return {"questions": fallback, "model_source": "clinical-baseline"}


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

    age_text = str(payload.age) if payload.age is not None else "unspecified"
    gemini_prompt = (
        "You are SmartCare, a clinically conservative healthcare navigation assistant. Never give a confirmed diagnosis. "
        f"recommended_specialist MUST be one of: {', '.join(CANONICAL_SPECIALISTS)}. "
        "Return JSON ONLY with keys: possible_categories (array of up to 3 strings), "
        "recommended_specialist (exact choice from list), guidance_steps (array of 2-4 concise practical preparation steps).\n"
        f"Patient age: {age_text}, duration: {payload.duration or 'unspecified'}, "
        f"severity: {payload.severity}, symptoms: {payload.symptoms}"
    )
    enriched = await enrich_with_gemini(gemini_prompt)
    _merge_symptom_gemini(baseline, enriched)

    baseline["disclaimer"] = MEDICAL_DISCLAIMER
    record_ai_telemetry(
        module="SYMPTOM_TRIAGE",
        category=str(baseline.get("recommended_specialist") or "General Physician"),
        urgency=str(baseline.get("urgency") or "MODERATE"),
    )
    return baseline


async def _enrich_report_result(result: dict[str, Any], content_text: str) -> dict[str, Any]:
    gemini_prompt = (
        "You are SmartCare, simplifying lab results clearly for a patient without giving a medical diagnosis. "
        f"recommended_specialist MUST be one of: {', '.join(CANONICAL_SPECIALISTS)}. "
        "Return JSON ONLY with keys: summary (2-3 plain-language sentences), "
        "recommended_specialist (one exact item from allowed list), "
        "questions_for_doctor (array of 3 brief practical questions the patient can ask their doctor).\n"
        f"Report excerpt:\n{content_text[:6000]}"
    )
    enriched = await enrich_with_gemini(gemini_prompt)
    if enriched:
        if isinstance(enriched.get("summary"), str) and enriched["summary"].strip():
            result["summary"] = enriched["summary"].strip()
        canon = _normalize_specialist(enriched.get("recommended_specialist"))
        if canon:
            result["recommended_specialist"] = canon
        if isinstance(enriched.get("questions_for_doctor"), list) and enriched["questions_for_doctor"]:
            result["questions_for_doctor"] = [str(q)[:220] for q in enriched["questions_for_doctor"][:4]]
        result["model_source"] = "google-gemini+clinical-parser"
    return result


@app.post("/api/v1/ai/reports/analyze-text")
async def analyze_report_from_text(payload: ReportTextRequest) -> dict[str, Any]:
    result = analyze_report_text(payload.report_text, filename=payload.filename)
    result = await _enrich_report_result(result, payload.report_text)
    record_ai_telemetry(
        module="LAB_REPORT",
        category=str(result.get("recommended_specialist") or "Diagnostics"),
        urgency="HIGH" if result.get("abnormal_count", 0) > 1 else "MODERATE",
    )
    return result


@app.post("/api/v1/ai/reports/analyze")
async def analyze_report_upload(
    file: UploadFile | None = File(default=None),
    report_text: str | None = Form(default=None),
) -> dict[str, Any]:
    extracted = ""
    filename = "pasted-report.txt"
    image_mime: str | None = None
    image_bytes: bytes | None = None

    if file is not None:
        raw_bytes = await file.read(5 * 1024 * 1024 + 1)
        if len(raw_bytes) > 5 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Uploaded report exceeds 5 MB limit.")
        filename = file.filename or "uploaded-report.txt"
        lower_name = filename.lower()
        for ext, mime in IMAGE_EXTENSIONS.items():
            if lower_name.endswith(ext):
                image_mime = mime
                image_bytes = raw_bytes
                break
        if image_mime is None:
            extracted = extract_text_from_upload(filename, raw_bytes)

    combined = "\n".join(part for part in (extracted, (report_text or "").strip()) if part).strip()
    if image_mime and image_bytes:
        img_prompt = (
            "Read all visible clinical lab biomarkers from this medical report image without diagnosing. "
            f"recommended_specialist MUST be one of: {', '.join(CANONICAL_SPECIALISTS)}. "
            "Return JSON ONLY with keys: extracted_text (plain-text transcript of visible markers & numbers), "
            "summary (2-3 plain-language sentences), recommended_specialist, questions_for_doctor (array of 3 questions)."
        )
        img_enriched = await enrich_with_gemini_media(img_prompt, image_mime, image_bytes)
        transcript = str((img_enriched or {}).get("extracted_text") or "").strip()
        full_text = "\n".join(p for p in (transcript, combined) if p).strip() or "Scanned lab report image uploaded"
        result = analyze_report_text(full_text, filename=filename)
        if img_enriched:
            if isinstance(img_enriched.get("summary"), str) and img_enriched["summary"].strip():
                result["summary"] = img_enriched["summary"].strip()
            canon = _normalize_specialist(img_enriched.get("recommended_specialist"))
            if canon:
                result["recommended_specialist"] = canon
            if isinstance(img_enriched.get("questions_for_doctor"), list) and img_enriched["questions_for_doctor"]:
                result["questions_for_doctor"] = [str(q)[:220] for q in img_enriched["questions_for_doctor"][:4]]
            result["model_source"] = "google-gemini-vision+clinical-parser"
        else:
            result["summary"] = "Image uploaded successfully, but text extraction requires Gemini Vision connectivity."
    else:
        if len(combined) < 5:
            raise HTTPException(
                status_code=400,
                detail="Please upload a readable report file (.txt, .csv, .pdf, .png, .jpg) or paste report text.",
            )
        result = analyze_report_text(combined, filename=filename)
        result = await _enrich_report_result(result, combined)

    record_ai_telemetry(
        module="LAB_REPORT",
        category=str(result.get("recommended_specialist") or "Diagnostics"),
        urgency="HIGH" if result.get("abnormal_count", 0) > 1 else "MODERATE",
    )
    return result


@app.post("/api/v1/ai/diet/analyze-meal")
async def analyze_diet_meal_ai(payload: MealAnalyzeAiRequest) -> dict[str, Any]:
    """Estimate calories/macros for natural-language meals with Gemini + dietary allergen check."""
    prompt = (
        "Estimate nutrition for this meal realistically for health tracking (non-prescriptive). "
        "Return JSON ONLY with keys: calories (integer), proteinG (number), carbsG (number), fatG (number), fiberG (number), "
        "guidanceNote (1 short sentence mentioning balanced moderation), allergenAlert (string or null if any food in foodItems conflicts with allergies).\n"
        f"Meal Type: {payload.mealType}\nFood Items: {payload.foodItems}\n"
        f"Patient Allergies: {payload.allergies or 'None reported'}\n"
        f"Chronic Conditions: {payload.chronicConditions or 'None reported'}"
    )
    enriched = await enrich_with_gemini(prompt)
    if enriched and isinstance(enriched.get("calories"), (int, float)):
        record_ai_telemetry("DIET_COACH", payload.mealType.upper(), "LOW")
        return {
            "calories": max(0, min(5000, int(round(float(enriched["calories"]))))),
            "proteinG": round(max(0.0, float(enriched.get("proteinG", 0))), 1),
            "carbsG": round(max(0.0, float(enriched.get("carbsG", 0))), 1),
            "fatG": round(max(0.0, float(enriched.get("fatG", 0))), 1),
            "fiberG": round(max(0.0, float(enriched.get("fiberG", 0))), 1),
            "guidanceNote": str(enriched.get("guidanceNote") or ""),
            "allergenAlert": enriched.get("allergenAlert"),
            "modelSource": "google-gemini-nutrition",
        }
    return {
        "calories": 0,
        "proteinG": 0.0,
        "carbsG": 0.0,
        "fatG": 0.0,
        "fiberG": 0.0,
        "guidanceNote": "Estimated via standard pantry dictionary fallback.",
        "allergenAlert": None,
        "modelSource": "fallback-required",
    }


@app.post("/api/v1/ai/diet/daily-advisor")
async def diet_daily_advisor(payload: DailyDietCoachRequest) -> dict[str, Any]:
    """Generate personalized non-prescriptive daily nutrition coaching using Gemini."""
    remaining = payload.targetCalories - payload.totalCalories
    fallback_tips = [
        f"You have {remaining} kcal remaining today relative to your {payload.targetCalories} kcal target."
        if remaining >= 0
        else f"Today's intake is {abs(remaining)} kcal above your {payload.targetCalories} kcal goal; keep dinner light with vegetables and water.",
        f"Logged macros: {payload.proteinG:.0f}g protein, {payload.carbsG:.0f}g carbs, {payload.fatG:.0f}g fat.",
    ]
    prompt = (
        "Provide brief, supportive nutrition coaching (non-prescriptive wellness support only). "
        "Return JSON ONLY with keys: summary (2 sentences), tips (array of 2 short suggestions respecting allergies).\n"
        f"Goal: {payload.targetCalories} kcal, Consumed: {payload.totalCalories} kcal, "
        f"Macros P:{payload.proteinG}g C:{payload.carbsG}g F:{payload.fatG}g, "
        f"Allergies: {payload.allergies or 'None'}, Meals: {payload.mealsSummary or 'Not specified'}"
    )
    enriched = await enrich_with_gemini(prompt)
    if enriched and isinstance(enriched.get("summary"), str) and enriched["summary"].strip():
        record_ai_telemetry("DIET_COACH", "DailyAdvisor", "NONE")
        return {
            "summary": enriched["summary"].strip(),
            "tips": [str(t)[:200] for t in (enriched.get("tips") or fallback_tips)[:3]],
            "modelSource": "google-gemini-nutrition",
        }
    return {
        "summary": " ".join(fallback_tips),
        "tips": fallback_tips,
        "modelSource": "nutrition-baseline",
    }


@app.post("/api/v1/ai/voice/intent")
async def route_voice_intent(payload: VoiceCommandRequest) -> dict[str, Any]:
    return await parse_voice_command_smart(payload.transcript)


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
    facilities = await fetch_nearby_osm_hospitals(lat, lng, radius_km=radiusKm)
    try:
        return await resolve_osm_facility_images(facilities, max_lookups=8)
    except Exception:
        return facilities


class ProviderEnrichRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    facilityType: str = Field(default="Hospital", max_length=60)
    address: str = Field(default="", max_length=300)
    city: str = Field(default="", max_length=120)
    specialties: list[str] = Field(default_factory=list)
    openingHours: str = Field(default="", max_length=250)
    website: str = Field(default="", max_length=250)
    emergencyAvailable: bool = False
    osmTags: dict[str, Any] = Field(default_factory=dict)


@app.post("/api/v1/ai/locations/enrich-provider")
async def enrich_provider_details(payload: ProviderEnrichRequest) -> dict[str, Any]:
    """Use Gemini + verified OSM/registry attributes to organize facility preparation guidance without inventing facts."""
    wiki_summary = str((payload.osmTags or {}).get("wikiSummary") or "").strip()
    wheelchair_tag = str((payload.osmTags or {}).get("wheelchair") or "").strip()
    operator_tag = str((payload.osmTags or {}).get("operator") or "").strip()
    beds_tag = str((payload.osmTags or {}).get("beds") or "").strip()
    specs_text = ", ".join(payload.specialties) if payload.specialties else payload.facilityType

    accessibility_fallback = (
        f"OpenStreetMap lists wheelchair access as '{wheelchair_tag}'. Confirm ramp and elevator access at the desk before arrival."
        if wheelchair_tag
        else "Wheelchair accessibility is not explicitly recorded in OpenStreetMap for this listing; confirm entrance access by phone."
    )
    hours_fallback = (
        f"Recorded hours: {payload.openingHours}."
        if payload.openingHours
        else "Operating hours were not published in the public listing; verify OPD timings by phone prior to travel."
    )
    fallback_response = {
        "overview": (
            wiki_summary
            or f"{payload.name} is listed as a {payload.facilityType.lower()} in {payload.city or 'your selected area'} "
               f"covering {specs_text}."
        ),
        "servicesSummary": [
            f"Listed care focus: {specs_text}",
            "Emergency care availability indicated in directory." if payload.emergencyAvailable else "Contact facility desk to verify emergency intake capacity.",
            *( [f"Operated by: {operator_tag}"] if operator_tag else [] ),
            *( [f"Listed capacity: {beds_tag} beds (directory tag)"] if beds_tag else [] ),
        ],
        "preparationChecklist": [
            "Carry valid photo ID and prior lab reports or imaging summaries.",
            "Bring an updated list of current medications and known allergies.",
            "Verify doctor OPD hours and accepted payment/insurance plans before departing.",
        ],
        "questionsForDesk": [
            f"Is a {payload.specialties[0] if payload.specialties else 'relevant specialist'} available for walk-in or scheduled consultation today?",
            "What identification, referral, or prior report copies are needed at registration?",
            "Can accessibility or wheelchair assistance be arranged at the main entrance?",
        ],
        "accessibilityNote": accessibility_fallback,
        "openingHoursSummary": hours_fallback,
        "modelSource": "verified-metadata-fallback",
    }

    prompt = (
        "You are a careful healthcare navigation assistant. Summarize ONLY the provided verified metadata for a hospital/clinic listing. "
        "NEVER invent phone numbers, opening hours, doctor names, bed counts, ratings, or medical claims not present in the facts. "
        "Return valid JSON ONLY with exact keys: "
        "overview (string, 2 concise sentences), "
        "servicesSummary (array of 2-4 short strings strictly grounded in provided specialties/tags), "
        "preparationChecklist (array of 3 practical items a patient should bring), "
        "questionsForDesk (array of 3 helpful questions to verify by phone), "
        "accessibilityNote (short string reflecting provided wheelchair tag or stating unverified), "
        "openingHoursSummary (short string reflecting provided hours or stating to confirm).\n"
        f"Facts: Name={payload.name}; Type={payload.facilityType}; City={payload.city}; Address={payload.address}; "
        f"Specialties={specs_text}; Emergency={payload.emergencyAvailable}; OpeningHours={payload.openingHours or 'Not listed'}; "
        f"Website={payload.website or 'None'}; Tags={payload.osmTags}"
    )
    enriched = await enrich_with_gemini(prompt)
    if enriched and isinstance(enriched.get("overview"), str) and enriched["overview"].strip():
        record_ai_telemetry("PROVIDER_GUIDE", payload.facilityType.upper(), "NONE")
        return {
            "overview": enriched["overview"].strip()[:500],
            "servicesSummary": [str(x)[:180] for x in (enriched.get("servicesSummary") or fallback_response["servicesSummary"])[:4]],
            "preparationChecklist": [str(x)[:180] for x in (enriched.get("preparationChecklist") or fallback_response["preparationChecklist"])[:4]],
            "questionsForDesk": [str(x)[:180] for x in (enriched.get("questionsForDesk") or fallback_response["questionsForDesk"])[:4]],
            "accessibilityNote": str(enriched.get("accessibilityNote") or accessibility_fallback)[:240],
            "openingHoursSummary": str(enriched.get("openingHoursSummary") or hours_fallback)[:240],
            "modelSource": "google-gemini-provider-guide",
        }
    return fallback_response



class InvitationCreateRequest(BaseModel):
    caretakerEmail: str = Field(..., min_length=4, max_length=160)
    caretakerName: str = Field(..., min_length=2, max_length=120)
    relationship: str = Field(..., min_length=2, max_length=80)
    permissions: list[str] = Field(default_factory=lambda: ["HEALTH_SUMMARY", "SOS_ALERTS"])
    caretakerPhone: str = Field(default="", max_length=40)
    caregiverAge: int | None = Field(default=None, ge=15, le=75)
    safeguardingNotes: str = Field(default="", max_length=400)
    primaryContact: bool = False


class InvitationRespondRequest(BaseModel):
    status: str = Field(..., min_length=4, max_length=20)


class InvitationPermissionsUpdate(BaseModel):
    permissions: list[str] = Field(default_factory=list)


class PatientSnapshotRequest(BaseModel):
    bloodGroup: str | None = None
    allergies: str | None = None
    emergencyNotes: str | None = None
    latestSpecialist: str | None = None
    patientPhone: str | None = None
    age: int | None = Field(default=None, ge=0, le=120)
    gender: str | None = None
    chronicConditions: str | None = None
    activeSos: list[dict[str, Any]] | None = None


class HealthArticleRequest(BaseModel):
    id: int | None = None
    title: str = Field(..., min_length=4, max_length=200)
    category: str = Field(..., min_length=2, max_length=80)
    summary: str = Field(..., min_length=8, max_length=500)
    body: str = Field(..., min_length=12, max_length=8000)
    reviewer: str = Field(default="Clinical Advisory Board", max_length=120)
    status: str = Field(default="PUBLISHED", max_length=20)


class CustomProviderRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=160)
    facilityType: str = Field(default="Hospital", max_length=40)
    address: str = Field(..., min_length=3, max_length=250)
    city: str = Field(..., min_length=2, max_length=100)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    phone: str = Field(..., min_length=5, max_length=40)
    website: str = Field(default="", max_length=250)
    openingHours: str = Field(default="", max_length=200)
    imageUrl: str = Field(default="", max_length=400)
    specialties: list[str] = Field(default_factory=lambda: ["General Physician"])
    emergencyAvailable: bool = False
    rating: float = Field(default=4.6, ge=0.0, le=5.0)


class PreferencesRequest(BaseModel):
    emailReminders: bool = True
    sosNotifications: bool = True
    weeklyDigest: bool = False
    preferredRadiusKm: int = Field(default=25, ge=5, le=200)


class SupportRequestPayload(BaseModel):
    requestType: str = Field(..., min_length=4, max_length=40)
    email: str = Field(..., min_length=4, max_length=160)
    fullName: str = Field(default="", max_length=120)
    notes: str = Field(default="", max_length=1000)


class AuditEventPayload(BaseModel):
    action: str = Field(..., min_length=2, max_length=80)
    target: str = Field(..., min_length=1, max_length=160)
    details: str = Field(..., min_length=1, max_length=400)


async def _resolve_authenticated_user(authorization: str | None) -> dict[str, Any]:
    """Validate Bearer token directly with user-service so RBAC identities cannot be forged."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication token required.")
    normalized_header = f"Bearer {authorization[7:].strip()}"
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.get(
                f"{USER_SERVICE_URL}/api/v1/users/me",
                headers={"Authorization": normalized_header},
            )
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Unable to verify session token.") from exc

    if resp.status_code == 200:
        data = resp.json()
        if isinstance(data, dict) and data.get("email") and data.get("role"):
            return data
    if resp.status_code >= 500:
        raise HTTPException(status_code=503, detail="Identity service temporarily unavailable.")
    raise HTTPException(status_code=401, detail="Invalid or expired session token.")


def _require_admin(user: dict[str, Any]) -> None:
    if str(user.get("role", "")).upper() != "ADMIN":
        raise HTTPException(status_code=403, detail="Administrator permission required.")


@app.get("/api/v1/ai/locations/geolocate")
async def osm_geolocate_ip(request: Request) -> dict[str, Any]:
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    client_ip = forwarded or (request.client.host if request.client else None)
    return await geolocate_ip(client_ip)


@app.get("/api/v1/ai/locations/reverse")
async def osm_reverse_geocode(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
) -> dict[str, Any]:
    return await reverse_geocode(lat, lng)


@app.get("/api/v1/ai/portal/health-content")
async def get_portal_health_content(
    all: bool = False,
    authorization: str | None = Header(default=None),
) -> list[dict[str, Any]]:
    if all:
        user = await _resolve_authenticated_user(authorization)
        _require_admin(user)
    return list_health_articles(only_published=not all)


@app.post("/api/v1/ai/portal/health-content")
async def save_portal_health_content(
    payload: HealthArticleRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    saved = save_health_article(
        title=payload.title,
        category=payload.category,
        summary=payload.summary,
        body=payload.body,
        reviewer=payload.reviewer,
        status=payload.status,
        actor_email=str(user["email"]),
        article_id=payload.id,
    )
    if not saved:
        raise HTTPException(status_code=404, detail="Health guide not found.")
    return saved


@app.delete("/api/v1/ai/portal/health-content/{article_id}")
async def remove_portal_health_content(
    article_id: int,
    authorization: str | None = Header(default=None),
) -> dict[str, bool]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    ok = delete_health_article(article_id, str(user["email"]))
    if not ok:
        raise HTTPException(status_code=404, detail="Health guide not found.")
    return {"deleted": True}


@app.get("/api/v1/ai/portal/providers")
def get_portal_providers(
    lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    lng: float | None = Query(default=None, ge=-180.0, le=180.0),
) -> list[dict[str, Any]]:
    return list_custom_providers(lat=lat, lng=lng)


@app.post("/api/v1/ai/portal/providers")
async def add_portal_provider(
    payload: CustomProviderRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    return create_custom_provider(payload.model_dump(), str(user["email"]))


@app.delete("/api/v1/ai/portal/providers/{db_id}")
async def remove_portal_provider(
    db_id: int,
    authorization: str | None = Header(default=None),
) -> dict[str, bool]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    ok = delete_custom_provider(db_id, str(user["email"]))
    if not ok:
        raise HTTPException(status_code=404, detail="Facility record not found.")
    return {"deleted": True}


@app.get("/api/v1/ai/portal/invitations")
async def get_portal_invitations(authorization: str | None = Header(default=None)) -> list[dict[str, Any]]:
    user = await _resolve_authenticated_user(authorization)
    return list_invitations_for_user(str(user["email"]), str(user["role"]).upper())


@app.post("/api/v1/ai/portal/invitations")
async def post_portal_invitation(
    payload: InvitationCreateRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    role = str(user.get("role", "")).upper()
    if role not in {"PATIENT", "ADMIN"}:
        raise HTTPException(status_code=403, detail="Only patient or administrator accounts can invite caretakers.")
    try:
        return create_caretaker_invitation(
            patient_email=str(user["email"]),
            patient_name=str(user.get("fullName") or user["email"]),
            caretaker_email=payload.caretakerEmail,
            caretaker_name=payload.caretakerName,
            relationship=payload.relationship,
            permissions=payload.permissions,
            caretaker_phone=payload.caretakerPhone,
            caregiver_age=payload.caregiverAge,
            safeguarding_notes=payload.safeguardingNotes,
            primary_contact=payload.primaryContact,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.put("/api/v1/ai/portal/invitations/{inv_id}")
async def put_portal_invitation(
    inv_id: int,
    payload: InvitationRespondRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    try:
        updated = respond_to_invitation(
            inv_id,
            str(user["email"]),
            str(user["role"]).upper(),
            payload.status,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail="Invitation not found or invalid status.")
    return updated


@app.put("/api/v1/ai/portal/invitations/{inv_id}/permissions")
async def put_portal_invitation_permissions(
    inv_id: int,
    payload: InvitationPermissionsUpdate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    try:
        updated = update_invitation_permissions(
            inv_id,
            str(user["email"]),
            str(user["role"]).upper(),
            payload.permissions,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail="Invitation not found.")
    return updated


@app.get("/api/v1/ai/portal/caretaker/patients")
async def get_caretaker_patients(authorization: str | None = Header(default=None)) -> list[dict[str, Any]]:
    user = await _resolve_authenticated_user(authorization)
    role = str(user.get("role", "")).upper()
    if role not in {"CAREGIVER", "ADMIN"}:
        raise HTTPException(status_code=403, detail="Caretaker or administrator permission required.")
    return list_connected_patients_for_caretaker(str(user["email"]), is_admin=(role == "ADMIN"))


class CaretakerBriefRequest(BaseModel):
    connectionId: int


@app.post("/api/v1/ai/portal/caretaker/care-brief")
async def generate_caretaker_care_brief(
    payload: CaretakerBriefRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    role = str(user.get("role", "")).upper()
    if role not in {"CAREGIVER", "ADMIN"}:
        raise HTTPException(status_code=403, detail="Caretaker or administrator permission required.")
    patients = list_connected_patients_for_caretaker(str(user["email"]), is_admin=(role == "ADMIN"))
    target = next((p for p in patients if p["connectionId"] == payload.connectionId), None)
    if not target:
        raise HTTPException(status_code=404, detail="Authorized patient connection not found.")

    active_sos = target.get("activeSos") or []
    summary_text = (
        f"Check in calmly with {target['patientName']}. "
        f"Shared allergies: {target['allergies']}. Latest noted specialty: {target['latestSpecialist']}."
    )
    checklist = [
        f"Keep allergy note accessible: {target['allergies']}",
        f"Review shared emergency guidance: {target['emergencyNotes']}",
    ]
    if active_sos:
        summary_text = f"Urgent check-in requested for {target['patientName']} — verify safety immediately by phone and review local emergency contacts."
        checklist.insert(0, "Call the patient directly and confirm whether emergency services (112 / 911) are needed.")

    prompt = (
        "Write a calm, non-technical daily check-in brief for an authorized family caretaker (non-diagnostic). "
        "Return JSON ONLY with keys: summary (2 brief sentences), checklist (array of 3 practical steps).\n"
        f"Patient: {target['patientName']}, Allergies: {target['allergies']}, "
        f"Notes: {target['emergencyNotes']}, Specialist: {target['latestSpecialist']}, Active SOS count: {len(active_sos)}"
    )
    enriched = await enrich_with_gemini(prompt)
    model_source = "caretaker-baseline"
    if enriched and isinstance(enriched.get("summary"), str) and enriched["summary"].strip():
        summary_text = enriched["summary"].strip()
        if isinstance(enriched.get("checklist"), list) and enriched["checklist"]:
            checklist = [str(c)[:200] for c in enriched["checklist"][:4]]
        model_source = "google-gemini+caretaker-brief"

    record_ai_telemetry("CARETAKER_BRIEF", target["relationship"], "HIGH" if active_sos else "LOW")
    return {
        "summary": summary_text,
        "checklist": checklist,
        "modelSource": model_source,
        "disclaimer": "Authorized caregiver support guide only; contact emergency services (112 / 911) for acute medical emergencies.",
    }


@app.get("/api/v1/ai/portal/patient-snapshot")
async def read_patient_snapshot(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    return get_patient_snapshot(str(user["email"]), str(user.get("fullName") or user["email"]))


@app.post("/api/v1/ai/portal/patient-snapshot")
async def sync_patient_snapshot(
    payload: PatientSnapshotRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, bool]:
    user = await _resolve_authenticated_user(authorization)
    role = str(user.get("role", "")).upper()
    if role not in {"PATIENT", "ADMIN"}:
        raise HTTPException(status_code=403, detail="Only patient or administrator accounts can update patient snapshots.")
    resolved_phone = payload.patientPhone if payload.patientPhone is not None else (user.get("phoneNumber") or None)
    upsert_patient_snapshot(
        patient_email=str(user["email"]),
        patient_name=str(user.get("fullName") or user["email"]),
        blood_group=payload.bloodGroup,
        allergies=payload.allergies,
        emergency_notes=payload.emergencyNotes,
        latest_specialist=payload.latestSpecialist,
        active_sos=payload.activeSos,
        patient_phone=resolved_phone,
        age=payload.age,
        gender=payload.gender,
        chronic_conditions=payload.chronicConditions,
    )
    return {"synced": True}


@app.get("/api/v1/ai/portal/preferences")
async def read_user_preferences(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    return get_preferences(str(user["email"]))


@app.put("/api/v1/ai/portal/preferences")
async def update_user_preferences(
    payload: PreferencesRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    return save_preferences(str(user["email"]), payload.model_dump())


@app.post("/api/v1/ai/portal/support-requests")
def submit_support_request(payload: SupportRequestPayload) -> dict[str, Any]:
    return create_support_request(
        request_type=payload.requestType,
        email=payload.email,
        full_name=payload.fullName,
        notes=payload.notes,
    )


@app.get("/api/v1/ai/portal/support-requests")
async def read_support_requests(authorization: str | None = Header(default=None)) -> list[dict[str, Any]]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    return list_support_requests()


@app.get("/api/v1/ai/portal/audit-logs")
async def read_audit_logs(authorization: str | None = Header(default=None)) -> list[dict[str, Any]]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    return list_audit_logs()


@app.post("/api/v1/ai/portal/audit-logs")
async def append_audit_log(
    payload: AuditEventPayload,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    return log_audit(
        actor_email=str(user["email"]),
        actor_role=str(user.get("role", "ADMIN")),
        action=payload.action,
        target=payload.target,
        details=payload.details,
    )



class OnboardingPayload(BaseModel):
    fullName: str = Field(..., min_length=2, max_length=120)
    requestedRole: str = Field(..., min_length=4, max_length=30)
    details: dict[str, Any] = Field(default_factory=dict)


@app.post("/api/v1/ai/portal/onboarding")
async def record_portal_onboarding(
    payload: OnboardingPayload,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    return save_role_onboarding(
        email=str(user["email"]),
        full_name=payload.fullName,
        requested_role=payload.requestedRole,
        details=payload.details,
    )


def _require_doctor_or_admin(user: dict[str, Any]) -> None:
    if str(user.get("role", "")).upper() not in {"DOCTOR", "ADMIN"}:
        raise HTTPException(status_code=403, detail="Physician or administrator permission required.")


class DoctorProfileUpdate(BaseModel):
    fullName: str = Field(..., min_length=2, max_length=120)
    specialty: str = Field(..., min_length=2, max_length=80)
    qualification: str = Field(default="MBBS, MD", max_length=120)
    registrationNo: str = Field(default="", max_length=80)
    affiliatedHospital: str = Field(..., min_length=2, max_length=160)
    city: str = Field(default="", max_length=100)
    feeInr: int = Field(default=600, ge=0, le=20000)
    teleconsultAvailable: bool = True
    bio: str = Field(default="", max_length=1000)
    imageUrl: str = Field(default="", max_length=400)
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)


class DoctorSlotCreate(BaseModel):
    dayLabel: str = Field(..., min_length=2, max_length=60)
    timeWindow: str = Field(..., min_length=3, max_length=80)
    mode: str = Field(default="In-Person", max_length=30)
    facilityName: str = Field(..., min_length=2, max_length=160)
    status: str = Field(default="OPEN", max_length=20)


class DoctorSlotStatusUpdate(BaseModel):
    status: str = Field(..., min_length=3, max_length=20)


class DoctorConsultationCreate(BaseModel):
    doctorEmail: str = Field(default="", max_length=160)
    patientEmail: str = Field(..., min_length=4, max_length=160)
    patientName: str = Field(..., min_length=2, max_length=120)
    age: int | None = Field(default=None, ge=0, le=120)
    chiefComplaint: str = Field(..., min_length=3, max_length=300)
    symptomsSummary: str = Field(..., min_length=3, max_length=1500)
    labFlagsSummary: str = Field(default="", max_length=1000)
    urgency: str = Field(default="MODERATE", max_length=24)
    targetSpecialty: str = Field(default="", max_length=100)
    targetHospital: str = Field(default="", max_length=180)
    patientCity: str = Field(default="", max_length=120)
    distanceKm: float | None = Field(default=None, ge=0.0, le=20000.0)


class DoctorConsultationUpdate(BaseModel):
    status: str | None = Field(default=None, max_length=30)
    doctorNotes: str | None = Field(default=None, max_length=2000)


class DoctorTriageBriefRequest(BaseModel):
    consultationId: int | None = None
    chiefComplaint: str = Field(..., min_length=3, max_length=300)
    symptomsSummary: str = Field(..., min_length=3, max_length=1500)
    labFlagsSummary: str = Field(default="", max_length=1000)
    age: int | None = Field(default=None, ge=0, le=120)


@app.get("/api/v1/ai/portal/doctor/profile")
async def read_doctor_profile(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    return get_doctor_profile(str(user["email"]), str(user.get("fullName") or ""))


@app.put("/api/v1/ai/portal/doctor/profile")
async def save_doctor_profile(
    payload: DoctorProfileUpdate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    return upsert_doctor_profile(str(user["email"]), payload.model_dump())


@app.get("/api/v1/ai/portal/doctor/slots")
async def get_doctor_slots(authorization: str | None = Header(default=None)) -> list[dict[str, Any]]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    is_admin = str(user.get("role", "")).upper() == "ADMIN"
    return list_doctor_slots(str(user["email"]), is_admin=is_admin)


@app.post("/api/v1/ai/portal/doctor/slots")
async def add_doctor_slot(
    payload: DoctorSlotCreate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    return create_doctor_slot(str(user["email"]), payload.model_dump())


@app.put("/api/v1/ai/portal/doctor/slots/{slot_id}")
async def patch_doctor_slot(
    slot_id: int,
    payload: DoctorSlotStatusUpdate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    is_admin = str(user.get("role", "")).upper() == "ADMIN"
    try:
        updated = update_doctor_slot_status(slot_id, str(user["email"]), is_admin, payload.status)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail="Schedule slot not found or invalid status.")
    return updated


@app.delete("/api/v1/ai/portal/doctor/slots/{slot_id}")
async def remove_doctor_slot(
    slot_id: int,
    authorization: str | None = Header(default=None),
) -> dict[str, bool]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    is_admin = str(user.get("role", "")).upper() == "ADMIN"
    try:
        deleted = delete_doctor_slot(slot_id, str(user["email"]), is_admin)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not deleted:
        raise HTTPException(status_code=404, detail="Schedule slot not found.")
    return {"deleted": True}


@app.get("/api/v1/ai/portal/doctor/consultations")
async def read_doctor_consultations(authorization: str | None = Header(default=None)) -> list[dict[str, Any]]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    is_admin = str(user.get("role", "")).upper() == "ADMIN"
    return list_doctor_consultations(str(user["email"]), is_admin=is_admin)


@app.post("/api/v1/ai/portal/doctor/consultations")
async def add_doctor_consultation(
    payload: DoctorConsultationCreate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    role = str(user.get("role", "")).upper()
    safe_payload = payload.model_dump()
    if role == "PATIENT":
        safe_payload["patientEmail"] = str(user["email"])
        safe_payload["patientName"] = str(user.get("fullName") or payload.patientName)
    return create_doctor_consultation(safe_payload)


@app.put("/api/v1/ai/portal/doctor/consultations/{consult_id}")
async def patch_doctor_consultation(
    consult_id: int,
    payload: DoctorConsultationUpdate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    is_admin = str(user.get("role", "")).upper() == "ADMIN"
    try:
        updated = update_doctor_consultation(
            consult_id=consult_id,
            actor_email=str(user["email"]),
            is_admin=is_admin,
            status=payload.status,
            doctor_notes=payload.doctorNotes,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if not updated:
        raise HTTPException(status_code=404, detail="Consultation record not found.")
    return updated


@app.post("/api/v1/ai/portal/doctor/triage-brief")
async def generate_doctor_triage_brief(
    payload: DoctorTriageBriefRequest,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_doctor_or_admin(user)
    is_admin = str(user.get("role", "")).upper() == "ADMIN"

    # Verify consultation ownership strictly BEFORE invoking Gemini or recording telemetry
    if payload.consultationId is not None:
        all_consults = list_doctor_consultations(str(user["email"]), is_admin=True)
        match = next((c for c in all_consults if c["id"] == payload.consultationId), None)
        if not match:
            raise HTTPException(status_code=404, detail="Consultation record not found.")
        if not is_admin and match["doctorEmail"] != str(user["email"]).lower():
            raise HTTPException(status_code=403, detail="Only the assigned doctor can generate a brief for this case.")

    triage = classifier.analyze(
        symptoms=f"{payload.chiefComplaint}. {payload.symptomsSummary}",
        age=payload.age,
        severity="MODERATE",
    )
    lab_summary = payload.labFlagsSummary.strip() or "No abnormal lab flags attached."
    brief = (
        f"Pre-visit focus ({triage.recommended_specialist}, urgency {triage.urgency}): "
        f"Verify primary presentation ({payload.chiefComplaint}), screen red-flag triggers, "
        f"and correlate with biomarkers ({lab_summary})."
    )
    key_risks: list[str] = [f"Urgency signal: {triage.urgency}"]
    focused_questions: list[str] = [
        "Timeline of symptom onset and aggravating factors?",
        "Medication allergies or recent OTC self-treatment?",
    ]
    model_source = "clinical-triage-brief"

    age_str = str(payload.age) if payload.age is not None else "unspecified"
    enriched = await enrich_with_gemini(
        "Prepare a concise objective pre-visit clinician prep brief (do NOT state a definitive diagnosis). "
        "Return JSON ONLY with keys: brief (2 clear clinical preparation sentences), "
        "keyRisks (array of up to 3 focused clinical risks to screen), focusedQuestions (array of up to 3 history questions).\n"
        f"Age: {age_str}\nChief complaint: {payload.chiefComplaint}\n"
        f"Symptoms: {payload.symptomsSummary}\nLab flags: {lab_summary}"
    )
    if enriched and isinstance(enriched.get("brief"), str) and enriched["brief"].strip():
        brief = enriched["brief"].strip()
        if isinstance(enriched.get("keyRisks"), list) and enriched["keyRisks"]:
            key_risks = [str(r)[:180] for r in enriched["keyRisks"][:3]]
        if isinstance(enriched.get("focusedQuestions"), list) and enriched["focusedQuestions"]:
            focused_questions = [str(q)[:180] for q in enriched["focusedQuestions"][:3]]
        model_source = "google-gemini+clinical-brief"

    record_ai_telemetry("DOCTOR_BRIEF", triage.recommended_specialist, triage.urgency)

    if payload.consultationId is not None:
        update_doctor_consultation(
            consult_id=payload.consultationId,
            actor_email=str(user["email"]),
            is_admin=is_admin,
            ai_brief=brief,
        )

    return {
        "brief": brief,
        "keyRisks": key_risks,
        "focusedQuestions": focused_questions,
        "suggestedFocus": triage.recommended_specialist,
        "urgencySignal": triage.urgency,
        "modelSource": model_source,
        "disclaimer": "Advisory clinician preparation summary only; verify findings during examination.",
    }


@app.post("/api/v1/ai/portal/sos/{sos_id}/status")
async def proxy_sos_status_update(
    sos_id: int,
    status: Literal["ACTIVE", "ACKNOWLEDGED", "RESOLVED"] = Query(...),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Forward SOS PATCH status update to caretaker-service (bypasses SimpleClientHttpRequestFactory PATCH bug)."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Authentication token required.")
    normalized_header = f"Bearer {authorization[7:].strip()}"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.patch(
                f"{CARETAKER_SERVICE_URL}/api/v1/sos/{sos_id}/status",
                params={"status": status},
                headers={"Authorization": normalized_header},
            )
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Caretaker service unavailable.") from exc
    if resp.status_code >= 400:
        detail = resp.text or f"Failed to update SOS status ({resp.status_code})."
        raise HTTPException(status_code=resp.status_code, detail=detail)
    return resp.json()


class SupportTicketResolvePayload(BaseModel):
    status: Literal["OPEN", "IN_REVIEW", "RESOLVED"] = "RESOLVED"


@app.patch("/api/v1/ai/portal/support-requests/{ref_code}")
@app.post("/api/v1/ai/portal/support-requests/{ref_code}/status")
async def update_support_ticket_status(
    ref_code: str,
    payload: SupportTicketResolvePayload,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    updated = resolve_support_request(ref_code, str(user["email"]), payload.status)
    if not updated:
        raise HTTPException(status_code=404, detail="Support request not found.")
    return updated


@app.get("/api/v1/ai/portal/onboarding")
async def read_portal_onboarding(authorization: str | None = Header(default=None)) -> list[dict[str, Any]]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    return list_role_onboarding()


@app.get("/api/v1/ai/portal/admin/reports")
async def read_admin_reports(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    _require_admin(user)
    return get_admin_report_summary()


def _is_valid_image_magic(raw: bytes, ext: str) -> bool:
    if ext == ".png":
        return raw.startswith(b"\x89PNG\r\n\x1a\n")
    if ext in {".jpg", ".jpeg"}:
        return raw.startswith(b"\xff\xd8")
    if ext == ".webp":
        return raw.startswith(b"RIFF") and b"WEBP" in raw[:16]
    return False


@app.post("/api/v1/ai/portal/media/upload")
async def upload_portal_media(
    file: UploadFile = File(...),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Upload a verified clinic, hospital, or physician photo for public discovery pages."""
    user = await _resolve_authenticated_user(authorization)
    ext = Path(file.filename or "").suffix.lower()
    if ext not in IMAGE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported image format. Please upload PNG, JPG, JPEG, or WEBP.")
    raw = await file.read(MAX_IMAGE_BYTES + 1)
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(raw) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds the 5 MB upload limit.")
    if not _is_valid_image_magic(raw, ext):
        raise HTTPException(status_code=400, detail="File header does not match a valid PNG, JPEG, or WEBP image.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    saved_name = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / saved_name).write_bytes(raw)
    log_audit(str(user["email"]), str(user.get("role", "USER")), "MEDIA_UPLOADED", saved_name, f"Size: {len(raw)} bytes")
    return {
        "url": f"/api/v1/ai/portal/media/{saved_name}",
        "filename": saved_name,
        "sizeBytes": len(raw),
    }


@app.get("/api/v1/ai/portal/media/{filename}")
def get_portal_media(filename: str) -> FileResponse:
    """Safely serve uploaded hospital, clinic, and physician images."""
    if not filename or Path(filename).name != filename or ".." in filename:
        raise HTTPException(status_code=400, detail="Invalid media filename.")
    ext = Path(filename).suffix.lower()
    if ext not in IMAGE_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported media extension.")
    upload_root = UPLOAD_DIR.resolve()
    target = (upload_root / filename).resolve()
    if target.parent != upload_root or not target.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(target, media_type=IMAGE_EXTENSIONS[ext], headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/v1/ai/portal/doctors/nearby")
async def get_nearby_doctors(
    lat: float | None = Query(default=None, ge=-90.0, le=90.0),
    lng: float | None = Query(default=None, ge=-180.0, le=180.0),
    specialty: str = Query(default="", max_length=100),
    city: str = Query(default="", max_length=100),
    radiusKm: float = Query(default=35.0, ge=1.0, le=200.0),
) -> list[dict[str, Any]]:
    """Combine portal physicians and nearby hospital directory doctors ordered by proximity and specialty match."""
    portal_docs = list_doctor_directory(lat=lat, lng=lng, specialty=specialty)
    for item in portal_docs:
        item["isPortalDoctor"] = True

    combined: list[dict[str, Any]] = list(portal_docs)
    seen_names = {str(d.get("fullName") or "").strip().lower() for d in combined}

    # Include matching doctors from hospital-service when reachable so nearby searches show local specialists too
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
            params: dict[str, str] = {}
            if specialty.strip():
                params["specialty"] = specialty.strip()
            if city.strip():
                params["city"] = city.strip()
            resp = await client.get(f"{HOSPITAL_SERVICE_URL}/api/v1/doctors", params=params)
            hosp_resp = None
            if lat is not None and lng is not None:
                hosp_resp = await client.get(
                    f"{HOSPITAL_SERVICE_URL}/api/v1/hospitals",
                    params={"lat": str(lat), "lng": str(lng), "radiusKm": str(radiusKm)},
                )
            hosp_by_id: dict[int, dict[str, Any]] = {}
            if hosp_resp is not None and hosp_resp.status_code == 200 and isinstance(hosp_resp.json(), list):
                for h in hosp_resp.json():
                    if isinstance(h, dict) and h.get("id") is not None:
                        hosp_by_id[int(h["id"])] = h
            if resp.status_code == 200 and isinstance(resp.json(), list):
                for hd in resp.json():
                    if not isinstance(hd, dict):
                        continue
                    d_name = str(hd.get("fullName") or hd.get("name") or "").strip()
                    if not d_name or d_name.lower() in seen_names:
                        continue
                    hosp = hosp_by_id.get(int(hd["hospitalId"])) if hd.get("hospitalId") is not None else None
                    raw_dist = hd.get("distanceKm")
                    dist = (
                        float(raw_dist)
                        if raw_dist is not None
                        else (float(hosp["distanceKm"]) if hosp and hosp.get("distanceKm") is not None else None)
                    )
                    if dist is None and lat is not None and lng is not None and hosp and hosp.get("latitude") and hosp.get("longitude"):
                        dist = _haversine_km(lat, lng, float(hosp["latitude"]), float(hosp["longitude"]))
                    spec_q = specialty.strip().lower()
                    raw_spec = str(hd.get("specialization") or hd.get("specialty") or "General Physician")
                    spec_val = raw_spec.lower()
                    spec_match = (not spec_q) or (spec_q in spec_val) or (spec_val in spec_q)
                    combined.append(
                        {
                            "doctorEmail": "triage-queue@smartcare.health",
                            "fullName": d_name,
                            "specialty": raw_spec,
                            "qualification": hd.get("qualification") or "MBBS",
                            "affiliatedHospital": hd.get("hospitalName") or (hosp.get("name") if hosp else "Affiliated Facility"),
                            "city": hd.get("hospitalCity") or (hosp.get("city") if hosp else city) or "",
                            "feeInr": int(hd.get("consultationFee") or 600),
                            "teleconsultAvailable": bool(hd.get("teleconsultAvailable", False)),
                            "imageUrl": "",
                            "latitude": hosp.get("latitude") if hosp else None,
                            "longitude": hosp.get("longitude") if hosp else None,
                            "distanceKm": dist,
                            "specialtyMatch": spec_match,
                            "isPortalDoctor": False,
                            "hospitalId": hd.get("hospitalId"),
                            "source": "HOSPITAL_DIRECTORY",
                        }
                    )
                    seen_names.add(d_name.lower())
    except Exception:
        pass

    combined.sort(
        key=lambda d: (
            0 if d.get("specialtyMatch") else 1,
            0 if d.get("isPortalDoctor") else 1,
            d["distanceKm"] if d.get("distanceKm") is not None else 99999.0,
        )
    )
    return combined[:20]


@app.get("/api/v1/ai/portal/notifications")
async def read_user_notifications(
    unreadOnly: bool = False,
    limit: int = Query(default=40, ge=1, le=100),
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    return list_notifications(str(user["email"]), unread_only=unreadOnly, limit=limit)


@app.post("/api/v1/ai/portal/notifications/{notif_id}/read")
async def mark_single_notification_read(
    notif_id: int,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    user = await _resolve_authenticated_user(authorization)
    updated = mark_notification_read(notif_id, str(user["email"]))
    if not updated:
        raise HTTPException(status_code=404, detail="Notification not found.")
    return updated


@app.post("/api/v1/ai/portal/notifications/read-all")
async def mark_user_notifications_read_all(authorization: str | None = Header(default=None)) -> dict[str, int]:
    user = await _resolve_authenticated_user(authorization)
    updated = mark_all_notifications_read(str(user["email"]))
    return {"updated": updated}
