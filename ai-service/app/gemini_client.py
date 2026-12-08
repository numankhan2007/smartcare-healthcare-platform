"""Google Gemini API client with .env auto-loading, JSON fence stripping, thinking-part safety, and fallback."""

from __future__ import annotations

import asyncio
import base64
import json
import logging
import os
import re
from pathlib import Path
from typing import Any

import httpx

logger = logging.getLogger("smartcare.gemini")

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
JSON_FENCE_RE = re.compile(r"^\s*```(?:json)?\s*(.*?)\s*```\s*$", re.S | re.I)


def load_project_env() -> None:
    """Populate missing environment variables from repo-root .env without overwriting active env vars."""
    here = Path(__file__).resolve()
    for parent in here.parents:
        env_file = parent / ".env"
        if env_file.is_file():
            try:
                for raw_line in env_file.read_text(encoding="utf-8").splitlines():
                    line = raw_line.strip()
                    if not line or line.startswith("#") or "=" not in line:
                        continue
                    key, _, val = line.partition("=")
                    k = key.strip()
                    v = val.strip().strip('"').strip("'")
                    if k and k not in os.environ:
                        os.environ[k] = v
            except OSError as exc:
                logger.warning("Could not read %s: %s", env_file, exc)
            break


load_project_env()


def _parse_json_payload(raw_text: str) -> dict[str, Any] | None:
    cleaned = raw_text.strip()
    fence_match = JSON_FENCE_RE.match(cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    for candidate in (cleaned,):
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
            if isinstance(parsed, list) and parsed and isinstance(parsed[0], dict):
                return parsed[0]
        except json.JSONDecodeError:
            pass

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        try:
            parsed = json.loads(cleaned[start : end + 1])
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            return None
    return None


def _extract_candidate_text(data: dict[str, Any]) -> str:
    feedback = data.get("promptFeedback")
    if isinstance(feedback, dict) and feedback.get("blockReason"):
        logger.warning("Gemini prompt blocked: %s", feedback.get("blockReason"))
        return ""

    candidates = data.get("candidates")
    if not isinstance(candidates, list) or not candidates:
        return ""

    first = candidates[0] if isinstance(candidates[0], dict) else {}
    finish = first.get("finishReason")
    if finish and finish not in {"STOP", "MAX_TOKENS"}:
        logger.warning("Gemini candidate finished unexpectedly: %s", finish)

    content = first.get("content")
    parts = content.get("parts") if isinstance(content, dict) else None
    if not isinstance(parts, list) or not parts:
        return ""

    text_chunks = [
        str(part["text"])
        for part in parts
        if isinstance(part, dict) and part.get("thought") is not True and isinstance(part.get("text"), str)
    ]
    return "\n".join(text_chunks).strip()


async def enrich_with_gemini_parts(
    parts: list[dict[str, Any]],
    timeout_seconds: float = 12.0,
) -> dict[str, Any] | None:
    """Call Google Gemini generateContent with text and/or inline media parts."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    url = f"{GEMINI_API_BASE}/{model}:generateContent"
    gen_config: dict[str, Any] = {
        "temperature": 0.2,
        "responseMimeType": "application/json",
    }
    if model.startswith(("gemini-2.5", "gemini-3")):
        gen_config["thinkingConfig"] = {"thinkingBudget": 0}

    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": gen_config,
    }
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }

    for attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=timeout_seconds) as client:
                response = await client.post(url, headers=headers, json=payload)
                if response.status_code in {429, 500, 502, 503, 504} and attempt == 0:
                    logger.warning("Gemini transient status %s; retrying once", response.status_code)
                    await asyncio.sleep(0.5)
                    continue
                response.raise_for_status()
                data = response.json()
            text = _extract_candidate_text(data)
            if not text:
                return None
            return _parse_json_payload(text)
        except Exception as exc:
            logger.warning("Gemini request failed (attempt %d): %s", attempt + 1, exc)
            if attempt == 0:
                continue
            return None
    return None


async def enrich_with_gemini(prompt: str, timeout_seconds: float = 12.0) -> dict[str, Any] | None:
    """Call Google Gemini generateContent when GEMINI_API_KEY is configured."""
    return await enrich_with_gemini_parts([{"text": prompt}], timeout_seconds=timeout_seconds)


async def enrich_with_gemini_media(
    prompt: str,
    mime_type: str,
    raw_bytes: bytes,
    timeout_seconds: float = 14.0,
) -> dict[str, Any] | None:
    """Analyze image or PDF upload via Gemini multimodal inlineData when configured."""
    encoded = base64.b64encode(raw_bytes).decode("ascii")
    parts: list[dict[str, Any]] = [
        {"text": prompt},
        {"inlineData": {"mimeType": mime_type, "data": encoded}},
    ]
    return await enrich_with_gemini_parts(parts, timeout_seconds=timeout_seconds)
