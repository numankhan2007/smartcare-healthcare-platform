"""Voice command intent parser for hands-free navigation and symptom dictation."""

from __future__ import annotations

import re
from typing import Any

INTENT_RULES: list[tuple[re.Pattern[str], str, str, str]] = [
    (
        re.compile(r"\b(sos|emergency|help me|alert caregiver|panic)\b", re.I),
        "NAVIGATE",
        "/caretakers?sos=1",
        "Opening Caregiver SOS assistance panel.",
    ),
    (
        re.compile(r"\b(caregiver|caretaker|guardian|family contact)\b", re.I),
        "NAVIGATE",
        "/caretakers",
        "Navigating to Caregiver & SOS Management.",
    ),
    (
        re.compile(r"\b(hospital|clinic|nearby doctor|find doctor|specialist near|emergency room)\b", re.I),
        "NAVIGATE",
        "/hospitals",
        "Opening Nearby Hospital & Doctor Discovery.",
    ),
    (
        re.compile(r"\b(report|lab|blood test|upload report|scan|cbc|cholesterol)\b", re.I),
        "NAVIGATE",
        "/reports",
        "Opening Medical Report Analyzer.",
    ),
    (
        re.compile(r"\b(diet|calorie|food|breakfast|lunch|dinner|meal|nutrition)\b", re.I),
        "NAVIGATE",
        "/diet",
        "Opening Diet & Calorie Tracker.",
    ),
    (
        re.compile(r"\b(profile|account|allerg|blood group|medical history)\b", re.I),
        "NAVIGATE",
        "/profile",
        "Opening Patient Health Profile.",
    ),
    (
        re.compile(r"\b(dashboard|home|overview|summary)\b", re.I),
        "NAVIGATE",
        "/",
        "Returning to SmartCare Dashboard.",
    ),
]

SYMPTOM_SIGNAL_RE = re.compile(
    r"\b(pain|ache|headache|fever|cough|rash|dizzy|dizziness|nausea|fatigue|itch|chest|breath|sore|swelling|feeling)\b",
    re.I,
)


def parse_voice_command(transcript: str) -> dict[str, Any]:
    """Classify a voice transcript into a UI route command or symptom-analysis prefill."""
    cleaned = transcript.strip()
    if not cleaned:
        return {
            "intent": "UNKNOWN",
            "route": None,
            "extracted_symptoms": None,
            "spoken_feedback": "I did not catch that command. Try saying 'Check symptoms', 'Find hospitals', or 'Open SOS'.",
        }

    for pattern, intent, route, feedback in INTENT_RULES:
        if pattern.search(cleaned):
            return {
                "intent": intent,
                "route": route,
                "extracted_symptoms": None,
                "spoken_feedback": feedback,
            }

    if SYMPTOM_SIGNAL_RE.search(cleaned) or "symptom" in cleaned.lower():
        return {
            "intent": "ANALYZE_SYMPTOMS",
            "route": "/symptoms",
            "extracted_symptoms": cleaned,
            "spoken_feedback": "Routing to AI Symptom Assessment with your spoken symptoms pre-filled.",
        }

    return {
        "intent": "NAVIGATE",
        "route": "/symptoms",
        "extracted_symptoms": cleaned,
        "spoken_feedback": "Opening Symptom Assessment so you can review or analyze your query.",
    }
