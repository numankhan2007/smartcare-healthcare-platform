"""Voice command intent parser for hands-free navigation and symptom dictation."""

from __future__ import annotations

import re
from typing import Any

from app.gemini_client import enrich_with_gemini

VALID_VOICE_ROUTES = {
    "/dashboard",
    "/find-care",
    "/symptom-check",
    "/reports",
    "/health-tracking",
    "/caretakers",
    "/caretakers?sos=1",
    "/history",
    "/profile",
    "/settings",
    "/doctor/dashboard",
    "/doctor/consultations",
}

SOS_RULE = (
    re.compile(r"\b(sos|emergency|help me|alert caregiver|urgent rescue|call caregiver)\b", re.I),
    "NAVIGATE",
    "/caretakers?sos=1",
    "Opening Caregiver SOS assistance panel.",
)

INTENT_RULES: list[tuple[re.Pattern[str], str, str, str]] = [
    (
        re.compile(r"\b(caregiver|caretaker|guardian|family contact)\b", re.I),
        "NAVIGATE",
        "/caretakers",
        "Navigating to Caregiver & SOS Management.",
    ),
    (
        re.compile(r"\b(hospital|clinic|nearby doctor|find care|find doctor|specialist near|emergency room|pharmacy)\b", re.I),
        "NAVIGATE",
        "/find-care",
        "Opening Live Hospital & Specialist Discovery.",
    ),
    (
        re.compile(r"\b(report|lab result|blood test|upload report|cbc|cholesterol|hba1c)\b", re.I),
        "NAVIGATE",
        "/reports",
        "Opening Medical Report Analyzer.",
    ),
    (
        re.compile(r"\b(diet|calorie|food tracker|log meal|breakfast|lunch|dinner|nutrition)\b", re.I),
        "NAVIGATE",
        "/health-tracking",
        "Opening Diet & Nutrition Tracker.",
    ),
    (
        re.compile(r"\b(doctor desk|consultation queue|triage queue|doctor portal)\b", re.I),
        "NAVIGATE",
        "/doctor/dashboard",
        "Opening Clinician Workspace.",
    ),
    (
        re.compile(r"\b(history|past assessment)\b", re.I),
        "NAVIGATE",
        "/history",
        "Opening Symptom Assessment History.",
    ),
    (
        re.compile(r"\b(settings|preferences|password)\b", re.I),
        "NAVIGATE",
        "/settings",
        "Opening Account Settings.",
    ),
    (
        re.compile(r"\b(profile|allergy|blood group|medical profile)\b", re.I),
        "NAVIGATE",
        "/profile",
        "Opening Patient Health Profile.",
    ),
    (
        re.compile(r"\b(dashboard|home|overview|summary)\b", re.I),
        "NAVIGATE",
        "/dashboard",
        "Opening SmartCare Portal Home.",
    ),
]

SYMPTOM_SIGNAL_RE = re.compile(
    r"\b(pain|ache|headache|migraine|fever|cough|rash|dizzy|dizziness|nausea|fatigue|itch|chest|breath|shortness of breath|sore|swelling|vomiting|symptom|symptoms|feeling sick)\b",
    re.I,
)


def parse_voice_command(transcript: str) -> dict[str, Any]:
    """Deterministic fast-path parser returning canonical UI routes and symptom prefills."""
    cleaned = transcript.strip()
    if not cleaned:
        return {
            "intent": "UNKNOWN",
            "route": None,
            "extracted_symptoms": None,
            "spoken_feedback": "I did not catch that command. Try saying 'Check symptoms', 'Find care near me', or 'Open SOS'.",
        }

    # Immediate life-safety / SOS check always wins first
    sos_pat, sos_intent, sos_route, sos_msg = SOS_RULE
    if sos_pat.search(cleaned):
        return {
            "intent": sos_intent,
            "route": sos_route,
            "extracted_symptoms": None,
            "spoken_feedback": sos_msg,
        }

    # Check active symptom descriptions BEFORE secondary topic words ("chest pain after dinner")
    if SYMPTOM_SIGNAL_RE.search(cleaned):
        return {
            "intent": "ANALYZE_SYMPTOMS",
            "route": "/symptom-check",
            "extracted_symptoms": cleaned,
            "spoken_feedback": "Routing to AI Symptom Check with your spoken symptoms pre-filled.",
        }

    for pattern, intent, route, feedback in INTENT_RULES:
        if pattern.search(cleaned):
            return {
                "intent": intent,
                "route": route,
                "extracted_symptoms": None,
                "spoken_feedback": feedback,
            }

    return {
        "intent": "UNKNOWN",
        "route": None,
        "extracted_symptoms": None,
        "spoken_feedback": "Try saying 'I have a headache', 'Find nearby hospitals', 'Analyze lab report', or 'Track my diet'.",
    }


async def parse_voice_command_smart(transcript: str) -> dict[str, Any]:
    """Use fast deterministic SOS/clinical rules plus optional Gemini NLU for natural voice commands."""
    baseline = parse_voice_command(transcript)
    if baseline["intent"] in {"NAVIGATE", "ANALYZE_SYMPTOMS"} and baseline["route"] == "/caretakers?sos=1":
        return baseline

    cleaned = transcript.strip()
    if len(cleaned) < 4:
        return baseline

    prompt = (
        "Classify this SmartCare user voice transcript into one action. "
        f"Allowed routes: {sorted(VALID_VOICE_ROUTES)}. "
        "Return JSON ONLY with keys: intent ('NAVIGATE' | 'ANALYZE_SYMPTOMS' | 'UNKNOWN'), "
        "route (one allowed route or null), extracted_symptoms (string or null), spoken_feedback (1 concise sentence). "
        f"Transcript: {cleaned}"
    )
    enriched = await enrich_with_gemini(prompt, timeout_seconds=8.0)
    if not enriched:
        return baseline

    route = enriched.get("route")
    intent = str(enriched.get("intent") or "").upper()
    if intent == "ANALYZE_SYMPTOMS":
        return {
            "intent": "ANALYZE_SYMPTOMS",
            "route": "/symptom-check",
            "extracted_symptoms": str(enriched.get("extracted_symptoms") or cleaned),
            "spoken_feedback": str(enriched.get("spoken_feedback") or baseline["spoken_feedback"]),
        }
    if intent == "NAVIGATE" and route in VALID_VOICE_ROUTES:
        return {
            "intent": "NAVIGATE",
            "route": route,
            "extracted_symptoms": None,
            "spoken_feedback": str(enriched.get("spoken_feedback") or baseline["spoken_feedback"]),
        }
    return baseline
