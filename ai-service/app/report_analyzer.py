"""Medical report parser and plain-language explanation engine.

Supports plain-text, CSV, JSON, and basic PDF stream extraction for common lab
panels (CBC, Lipid Profile, Glycemic, Thyroid, Kidney, Liver, Vitamins).
"""

from __future__ import annotations

import re
import zlib
from dataclasses import dataclass
from typing import Any

from app.ml_triage import MEDICAL_DISCLAIMER

PDF_STREAM_RE = re.compile(rb"stream\r?\n(.*?)\r?\nendstream", re.S)
PDF_TEXT_LITERAL_RE = re.compile(r"\(([^()\\]*(?:\\.[^()\\]*)*)\)")


@dataclass(frozen=True)
class BiomarkerSpec:
    key: str
    display_name: str
    unit: str
    low: float | None
    high: float | None
    plain_meaning: str
    specialist: str
    patterns: tuple[re.Pattern[str], ...]


NUM_PART = r"(\d[\d,]*(?:\.\d+)?)(?:\s*(mmol/l|umol/l|µmol/l|mg/dl|g/dl|u/l|ng/ml|pg/ml|miu/l|%|x10\^3/ul))?"


def _parse_numeric_and_convert(match: re.Match[str], target_key: str) -> float | None:
    raw_num = match.group(1).replace(",", "")
    try:
        val = float(raw_num)
    except ValueError:
        return None
    unit = (match.group(2) or "").lower() if len(match.groups()) >= 2 and match.group(2) else ""
    if unit == "mmol/l":
        if target_key == "fasting_glucose":
            return round(val * 18.0182, 2)
        if target_key in {"total_cholesterol", "ldl", "hdl"}:
            return round(val * 38.67, 2)
        if target_key == "triglycerides":
            return round(val * 88.57, 2)
    if unit in {"umol/l", "µmol/l"} and target_key == "creatinine":
        return round(val / 88.4, 2)
    return val


BIOMARKER_SPECS: tuple[BiomarkerSpec, ...] = (
    BiomarkerSpec(
        key="hemoglobin",
        display_name="Hemoglobin (Hb)",
        unit="g/dL",
        low=12.0,
        high=17.5,
        plain_meaning="Measures oxygen-carrying protein in red blood cells. Low values can suggest anemia.",
        specialist="General Physician",
        patterns=(re.compile(rf"(?:hemoglobin|haemoglobin|\bhb\b)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="wbc",
        display_name="White Blood Cell Count (WBC)",
        unit="x10^3/uL",
        low=4.0,
        high=11.0,
        plain_meaning="Reflects immune cell levels; elevated values often appear during infection or inflammation.",
        specialist="General Physician",
        patterns=(re.compile(rf"(?:white blood cell\s*count|white blood cells?|\bwbc\b|leukocytes?)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="platelets",
        display_name="Platelet Count",
        unit="x10^3/uL",
        low=150.0,
        high=450.0,
        plain_meaning="Platelets help blood clot properly.",
        specialist="General Physician",
        patterns=(re.compile(rf"(?:platelet\s*count|platelets?|\bplt\b)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="fasting_glucose",
        display_name="Fasting Blood Glucose",
        unit="mg/dL",
        low=70.0,
        high=99.0,
        plain_meaning="Shows blood sugar level after fasting. Values 100-125 may be prediabetic; >=126 warrants follow-up.",
        specialist="Endocrinologist",
        patterns=(re.compile(rf"(?:fasting\s+(?:blood\s+)?glucose|fbs|fasting\s+sugar)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="hba1c",
        display_name="HbA1c (Glycated Hemoglobin)",
        unit="%",
        low=4.0,
        high=5.6,
        plain_meaning="Represents average blood sugar levels over the past 2 to 3 months.",
        specialist="Endocrinologist",
        patterns=(re.compile(rf"(?:hba1c|\ba1c\b|glycated\s+hemoglobin)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="total_cholesterol",
        display_name="Total Cholesterol",
        unit="mg/dL",
        low=None,
        high=199.0,
        plain_meaning="Combined measure of HDL, LDL, and blood lipids related to cardiovascular health.",
        specialist="Cardiologist",
        patterns=(re.compile(rf"(?:total\s+cholesterol|cholesterol\s+total)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="ldl",
        display_name="LDL Cholesterol",
        unit="mg/dL",
        low=None,
        high=99.0,
        plain_meaning="Often called 'bad' cholesterol because excess levels can build up in blood vessels.",
        specialist="Cardiologist",
        patterns=(re.compile(rf"(?:\bldl(?:\s+cholesterol)?)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="hdl",
        display_name="HDL Cholesterol",
        unit="mg/dL",
        low=40.0,
        high=None,
        plain_meaning="Often called 'good' cholesterol because it helps clear excess cholesterol from blood.",
        specialist="Cardiologist",
        patterns=(re.compile(rf"(?:\bhdl(?:\s+cholesterol)?)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="triglycerides",
        display_name="Triglycerides",
        unit="mg/dL",
        low=None,
        high=149.0,
        plain_meaning="Blood fats influenced by diet, sugars, and metabolic health.",
        specialist="Cardiologist",
        patterns=(re.compile(rf"(?:triglycerides?|\btg\b)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="tsh",
        display_name="Thyroid Stimulating Hormone (TSH)",
        unit="mIU/L",
        low=0.4,
        high=4.0,
        plain_meaning="Regulates thyroid gland activity; out-of-range values can indicate hypo- or hyperthyroidism.",
        specialist="Endocrinologist",
        patterns=(re.compile(rf"(?:thyroid\s+stimulating\s+hormone(?:\s*\(tsh\))?|\btsh\b)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="creatinine",
        display_name="Serum Creatinine",
        unit="mg/dL",
        low=0.6,
        high=1.3,
        plain_meaning="Waste marker filtered by the kidneys, used to assess kidney filtration.",
        specialist="General Physician",
        patterns=(re.compile(rf"(?:serum\s+creatinine|creatinine)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="alt",
        display_name="ALT / SGPT",
        unit="U/L",
        low=None,
        high=45.0,
        plain_meaning="Liver enzyme that can rise when liver cells experience stress or inflammation.",
        specialist="Gastroenterologist",
        patterns=(re.compile(rf"(?:\balt\b(?:\s*/\s*sgpt)?|\bsgpt\b)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="vitamin_d",
        display_name="Vitamin D (25-OH)",
        unit="ng/mL",
        low=30.0,
        high=100.0,
        plain_meaning="Supports bone strength, muscle function, and immune regulation.",
        specialist="General Physician",
        patterns=(re.compile(rf"(?:vitamin\s*d\s*3?(?:\s*\(?25-?oh\)?)?|25-?oh\s+vitamin\s*d)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
    BiomarkerSpec(
        key="vitamin_b12",
        display_name="Vitamin B12",
        unit="pg/mL",
        low=200.0,
        high=900.0,
        plain_meaning="Essential for nerve health, red blood cell production, and energy metabolism.",
        specialist="Neurologist",
        patterns=(re.compile(rf"(?:vitamin\s*b12|\bb12\b)\s*(?:\([^)]*\))?\s*[:\-=]?\s*{NUM_PART}", re.I),),
    ),
)

GLOSSARY: dict[str, str] = {
    "cbc": "Complete Blood Count — evaluates red blood cells, white blood cells, and platelets.",
    "lipid profile": "Blood panel measuring cholesterol fractions (Total, LDL, HDL) and triglycerides.",
    "anemia": "Condition with lower-than-expected hemoglobin or red blood cells carrying oxygen.",
    "hyperlipidemia": "Elevated blood lipid or cholesterol levels.",
    "tachycardia": "Resting heart rate above the typical adult range (>100 beats per minute).",
    "bradycardia": "Resting heart rate below the typical adult range (<60 beats per minute).",
    "normocytic": "Red blood cells of standard average size.",
    "euthyroid": "Thyroid function falling within expected reference ranges.",
    "benign": "Non-cancerous or non-progressive finding in the stated clinical context.",
}


def extract_text_from_upload(filename: str, raw_bytes: bytes) -> str:
    """Extract readable text from TXT, CSV, JSON, or PDF bytes."""
    lower = filename.lower()
    if lower.endswith(".pdf") or raw_bytes.startswith(b"%PDF"):
        chunks: list[str] = []
        for match in PDF_STREAM_RE.finditer(raw_bytes):
            stream_data = match.group(1)
            decoded_stream = stream_data
            try:
                decoded_stream = zlib.decompress(stream_data)
            except zlib.error:
                pass
            text_piece = decoded_stream.decode("latin-1", errors="ignore")
            literals = PDF_TEXT_LITERAL_RE.findall(text_piece)
            if literals:
                cleaned = " ".join(lit.replace(r"\(", "(").replace(r"\)", ")") for lit in literals)
                chunks.append(cleaned)
            elif any(ch.isalpha() for ch in text_piece):
                chunks.append(text_piece)
        extracted = "\n".join(chunks).strip()
        if extracted:
            return extracted
    return raw_bytes.decode("utf-8", errors="ignore")


def analyze_report_text(text: str, filename: str | None = None) -> dict[str, Any]:
    """Parse biomarkers, explain terms, and summarize medical report contents."""
    cleaned_text = text.strip()
    findings: list[dict[str, Any]] = []
    out_of_range_specialists: list[str] = []

    for spec in BIOMARKER_SPECS:
        matched_value: float | None = None
        for pat in spec.patterns:
            match = pat.search(cleaned_text)
            if match:
                matched_value = _parse_numeric_and_convert(match, spec.key)
                if matched_value is not None:
                    break
        if matched_value is None:
            continue

        status = "NORMAL"
        if spec.low is not None and matched_value < spec.low:
            status = "LOW"
            out_of_range_specialists.append(spec.specialist)
        elif spec.high is not None and matched_value > spec.high:
            status = "HIGH"
            out_of_range_specialists.append(spec.specialist)

        ref_range = (
            f"{spec.low} – {spec.high} {spec.unit}"
            if spec.low is not None and spec.high is not None
            else (f"<= {spec.high} {spec.unit}" if spec.high is not None else f">= {spec.low} {spec.unit}")
        )

        findings.append(
            {
                "key": spec.key,
                "name": spec.display_name,
                "value": matched_value,
                "unit": spec.unit,
                "reference_range": ref_range,
                "status": status,
                "plain_explanation": spec.plain_meaning,
            }
        )

    explained_terms = [
        {"term": term.upper() if len(term) <= 4 else term.title(), "explanation": desc}
        for term, desc in GLOSSARY.items()
        if re.search(rf"\b{re.escape(term)}\b", cleaned_text, re.I)
    ]

    abnormal = [f for f in findings if f["status"] != "NORMAL"]
    if findings:
        if abnormal:
            flagged_names = ", ".join(f"{f['name']} ({f['status']})" for f in abnormal)
            summary = (
                f"Detected {len(findings)} clinical marker(s). "
                f"Outside typical reference range: {flagged_names}. "
                "Discuss these highlighted values with a clinician alongside your lab's exact reference range."
            )
            questions = [
                f"How do my highlighted markers ({', '.join(f['name'] for f in abnormal[:3])}) relate to my current symptoms?",
                "Should any of these blood tests be repeated fasting or paired with additional follow-up panels?",
                "What nutrition or daily habit adjustments are safest before my next check?",
            ]
        else:
            summary = (
                f"Detected {len(findings)} clinical marker(s), all within standard adult reference thresholds. "
                "Review with your physician in the context of your symptoms and medical history."
            )
            questions = [
                "Even with markers in standard range, could symptoms reflect something not covered by this panel?",
                "When should I schedule my next routine screening interval?",
            ]
    else:
        summary = (
            "No standard numeric lab values matched automatic rules, or the uploaded file is narrative/scanned. "
            "Share the image or pasted text with Gemini AI enabled or discuss directly with your clinician."
        )
        questions = [
            "Which biomarkers from this document matter most for my follow-up visit?",
        ]

    specialty_priority = [s for s in out_of_range_specialists if s != "General Physician"]
    recommended_specialist = (
        specialty_priority[0]
        if specialty_priority
        else (out_of_range_specialists[0] if out_of_range_specialists else "General Physician")
    )

    return {
        "filename": filename or "pasted-report.txt",
        "summary": summary,
        "markers": findings,
        "abnormal_count": len(abnormal),
        "explained_terms": explained_terms,
        "questions_for_doctor": questions,
        "recommended_specialist": recommended_specialist,
        "model_source": "smartcare-clinical-parser",
        "disclaimer": MEDICAL_DISCLAIMER,
    }
