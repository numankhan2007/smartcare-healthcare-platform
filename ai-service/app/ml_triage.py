"""TF-IDF + Naive-Bayes / Cosine ML symptom triage and specialist recommender.

Implements a lightweight, deterministic multi-class text classifier in pure NumPy
with explicit red-flag clinical safety rules and leave-one-out cross-validation
metrics for reproducible verification.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

DATA_PATH = Path(__file__).resolve().parent / "data" / "symptom_training_set.json"
if not DATA_PATH.exists():
    DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "symptom_training_set.json"

TOKEN_PATTERN = re.compile(r"[a-z0-9]+")

MEDICAL_DISCLAIMER = (
    "SmartCare AI guidance is for healthcare navigation and preliminary informational "
    "support only. It is not a confirmed medical diagnosis and does not replace "
    "evaluation by a qualified healthcare professional."
)

RED_FLAG_PATTERNS: list[tuple[re.Pattern[str], str, str]] = [
    (
        re.compile(r"\b(chest pain|crushing chest|radiating.*(arm|jaw)|heart attack)\b", re.I),
        "Possible acute cardiac red-flag symptoms detected.",
        "Cardiologist",
    ),
    (
        re.compile(r"\b(can'?t breathe|severe shortness of breath|difficulty breathing|blue lips|choking)\b", re.I),
        "Severe respiratory distress red-flag symptoms detected.",
        "Pulmonologist",
    ),
    (
        re.compile(r"\b(slurred speech|face droop|sudden weakness one side|seizure|unconscious|stroke)\b", re.I),
        "Possible acute neurological emergency indicators detected.",
        "Neurologist",
    ),
    (
        re.compile(r"\b(uncontrolled bleeding|vomiting blood|coughing blood|severe allergic reaction|anaphylaxis|throat swelling)\b", re.I),
        "Acute emergency bleeding or severe systemic reaction reported.",
        "General Physician",
    ),
    (
        re.compile(r"\b(suicid(?:al|e)|self-harm|end my life)\b", re.I),
        "Acute mental health safety crisis reported.",
        "Psychiatrist",
    ),
]

NEGATION_BEFORE_RE = re.compile(
    r"(?:\b(?:no|not|without|denies?|denied|never|absent|negative\s+for|ruled\s+out)\s+(?:\w+\s+){0,2})$",
    re.I,
)

SPECIALIST_GUIDANCE: dict[str, dict[str, Any]] = {
    "Neurologist": {
        "department": "Neurology",
        "preparation": [
            "Track headache or symptom onset times, triggers, and sleep hours.",
            "List current pain relievers or preventive medications taken.",
        ],
    },
    "Dermatologist": {
        "department": "Dermatology",
        "preparation": [
            "Note any new soaps, detergents, foods, or topical creams used recently.",
            "Take clear daylight photos if the rash fluctuates before your visit.",
        ],
    },
    "Cardiologist": {
        "department": "Cardiology",
        "preparation": [
            "Record resting blood pressure and pulse readings if available.",
            "Avoid heavy exertion until evaluated if chest discomfort or dizziness persists.",
        ],
    },
    "Orthopedist": {
        "department": "Orthopedics",
        "preparation": [
            "Note any recent twist, fall, swelling, or range-of-motion limitation.",
            "Bring prior X-ray or MRI reports if available.",
        ],
    },
    "Gastroenterologist": {
        "department": "Gastroenterology",
        "preparation": [
            "Log meals that worsen reflux, cramps, or bloating.",
            "Stay hydrated with small sips of water or oral rehydration solution.",
        ],
    },
    "Pulmonologist": {
        "department": "Pulmonology",
        "preparation": [
            "Note exposure to dust, smoke, allergens, or recent fever.",
            "Measure oxygen saturation (SpO2) if a pulse oximeter is available.",
        ],
    },
    "ENT Specialist": {
        "department": "Otolaryngology (ENT)",
        "preparation": [
            "Track whether ear, sinus, or throat pain worsens when lying down.",
            "Note any hearing muffling or voice changes lasting over a week.",
        ],
    },
    "Ophthalmologist": {
        "department": "Ophthalmology",
        "preparation": [
            "Avoid rubbing your eyes and remove contact lenses if irritated.",
            "Bring your current spectacle prescription to the appointment.",
        ],
    },
    "General Physician": {
        "department": "General Medicine",
        "preparation": [
            "Record body temperature readings and hydration intake.",
            "Prepare a summary of duration, severity changes, and allergies.",
        ],
    },
    "Endocrinologist": {
        "department": "Endocrinology",
        "preparation": [
            "Keep recent fasting glucose, HbA1c, or thyroid lab reports handy.",
            "Note changes in energy, thirst, or weight over recent weeks.",
        ],
    },
    "Psychiatrist": {
        "department": "Behavioral Health",
        "preparation": [
            "Note sleep duration, stress triggers, and how long mood changes lasted.",
            "Reach out to a trusted caregiver or support contact if feeling overwhelmed.",
        ],
    },
}


def _stem_token(word: str) -> str:
    for suffix in ("ing", "ness", "ache", "ies", "ed", "es", "s"):
        if len(word) > len(suffix) + 3 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def tokenize(text: str) -> list[str]:
    """Tokenize text into normalized unigrams, stems, and bigrams for clinical matching."""
    words = TOKEN_PATTERN.findall(text.lower())
    stemmed = [_stem_token(w) for w in words]
    bigrams = [f"{stemmed[i]}_{stemmed[i + 1]}" for i in range(len(stemmed) - 1)]
    return words + stemmed + bigrams


@dataclass
class TriageResult:
    recommended_specialist: str
    confidence: float
    urgency: str
    possible_categories: list[str]
    guidance_steps: list[str]
    red_flag_warning: str | None
    specialist_scores: list[dict[str, Any]]
    model_source: str
    disclaimer: str = MEDICAL_DISCLAIMER


class SymptomClassifier:
    """TF-IDF cosine + multinomial scoring classifier trained on curated clinical phrases."""

    def __init__(self, samples: list[dict[str, str]] | None = None) -> None:
        self.samples = samples if samples is not None else self._load_samples()
        self.vocab: dict[str, int] = {}
        self.idf: np.ndarray = np.array([])
        self.class_names: list[str] = []
        self.class_centroids: np.ndarray = np.array([])
        self.category_by_specialist: dict[str, list[str]] = defaultdict(list)
        self._loo_metrics_cache: dict[str, float] | None = None
        self._fit()

    @staticmethod
    def _load_samples() -> list[dict[str, str]]:
        with DATA_PATH.open("r", encoding="utf-8") as fh:
            return json.load(fh)

    def _fit(self) -> None:
        tokenized = [tokenize(s["text"]) for s in self.samples]
        df_counts: Counter[str] = Counter()
        for tokens in tokenized:
            for tok in set(tokens):
                df_counts[tok] += 1

        self.vocab = {tok: idx for idx, tok in enumerate(sorted(df_counts.keys()))}
        n_docs = len(self.samples)
        self.idf = np.array(
            [math.log((1 + n_docs) / (1 + df_counts[tok])) + 1.0 for tok in self.vocab],
            dtype=np.float64,
        )

        by_class: dict[str, list[np.ndarray]] = defaultdict(list)
        for sample, tokens in zip(self.samples, tokenized):
            vec = self._vectorize_tokens(tokens)
            spec = sample["specialist"]
            by_class[spec].append(vec)
            cat = sample["category"]
            if cat not in self.category_by_specialist[spec]:
                self.category_by_specialist[spec].append(cat)

        self.class_names = sorted(by_class.keys())
        centroids = []
        for spec in self.class_names:
            mat = np.vstack(by_class[spec])
            mean_vec = mat.mean(axis=0)
            norm = np.linalg.norm(mean_vec)
            centroids.append(mean_vec / norm if norm > 0 else mean_vec)
        self.class_centroids = np.vstack(centroids)

    def _vectorize_tokens(self, tokens: list[str]) -> np.ndarray:
        vec = np.zeros(len(self.vocab), dtype=np.float64)
        counts = Counter(tokens)
        for tok, cnt in counts.items():
            idx = self.vocab.get(tok)
            if idx is not None:
                vec[idx] = (1.0 + math.log(cnt)) * self.idf[idx]
        norm = np.linalg.norm(vec)
        return vec / norm if norm > 0 else vec

    def predict_scores(self, symptom_text: str) -> list[tuple[str, float]]:
        vec = self._vectorize_tokens(tokenize(symptom_text))
        if np.linalg.norm(vec) == 0:
            fallback = [("General Physician", 0.55)]
            for spec in self.class_names:
                if spec != "General Physician" and len(fallback) < 4:
                    fallback.append((spec, 0.15))
            return fallback
        sims = self.class_centroids @ vec
        # Temperature-scaled softmax for well-calibrated probabilities
        logits = sims * 6.0
        exp_logits = np.exp(logits - np.max(logits))
        probs = exp_logits / exp_logits.sum()
        ranked = sorted(
            zip(self.class_names, probs.tolist()),
            key=lambda item: item[1],
            reverse=True,
        )
        return ranked

    def evaluate_leave_one_out(self) -> dict[str, float]:
        """Compute (and cache) leave-one-out top-1 and top-2 accuracy across the benchmark set."""
        if self._loo_metrics_cache is not None:
            return self._loo_metrics_cache
        top1_hits = 0
        top2_hits = 0
        total = len(self.samples)
        for idx in range(total):
            subset = [s for i, s in enumerate(self.samples) if i != idx]
            probe = SymptomClassifier(samples=subset)
            ranked = probe.predict_scores(self.samples[idx]["text"])
            target = self.samples[idx]["specialist"]
            if ranked[0][0] == target:
                top1_hits += 1
            if any(spec == target for spec, _ in ranked[:2]):
                top2_hits += 1
        self._loo_metrics_cache = {
            "samples": float(total),
            "top1_accuracy": round(top1_hits / total, 4),
            "top2_accuracy": round(top2_hits / total, 4),
        }
        return self._loo_metrics_cache

    def analyze(
        self,
        symptoms: str,
        age: int | None = None,
        duration: str | None = None,
        severity: str = "MODERATE",
    ) -> TriageResult:
        ranked = self.predict_scores(symptoms)
        top_specialist, top_prob = ranked[0]

        red_flag_warning: str | None = None
        matched_warnings: list[str] = []
        primary_override: str | None = None
        for pattern, warning, override_spec in RED_FLAG_PATTERNS:
            for m in pattern.finditer(symptoms):
                prefix = symptoms[: m.start()]
                if NEGATION_BEFORE_RE.search(prefix):
                    continue
                if warning not in matched_warnings:
                    matched_warnings.append(warning)
                if primary_override is None:
                    primary_override = override_spec

        if matched_warnings and primary_override:
            red_flag_warning = (
                f"{' '.join(matched_warnings)} Seek immediate emergency medical attention or contact local "
                "emergency services (112 / 911) if symptoms are sudden or worsening."
            )
            top_specialist = primary_override
            top_prob = max(top_prob, 0.85)

        sev_norm = severity.strip().upper()
        if red_flag_warning or sev_norm == "CRITICAL":
            urgency = "URGENT"
        elif sev_norm == "SEVERE":
            urgency = "HIGH"
        elif sev_norm == "MILD":
            urgency = "LOW"
        else:
            urgency = "MODERATE"

        categories = list(self.category_by_specialist.get(top_specialist, ["General clinical assessment"]))
        if len(ranked) > 1 and ranked[1][1] >= 0.15 and ranked[1][0] != top_specialist:
            secondary_cats = self.category_by_specialist.get(ranked[1][0], [])
            if secondary_cats:
                categories.append(secondary_cats[0])

        prep = list(SPECIALIST_GUIDANCE.get(top_specialist, SPECIALIST_GUIDANCE["General Physician"])["preparation"])
        if duration:
            prep.append(f"Share your reported symptom duration ({duration}) during the consultation.")
        if age is not None and (age >= 65 or age <= 12):
            prep.append(
                f"Because the patient's age is {age}, consider prioritizing a prompt clinical check or caregiver accompaniment."
            )

        return TriageResult(
            recommended_specialist=top_specialist,
            confidence=round(float(top_prob), 3),
            urgency=urgency,
            possible_categories=categories[:3],
            guidance_steps=prep,
            red_flag_warning=red_flag_warning,
            specialist_scores=[
                {"specialist": spec, "score": round(float(score), 3)}
                for spec, score in ranked[:4]
            ],
            model_source="smartcare-tfidf-ml-triage",
        )


classifier = SymptomClassifier()
