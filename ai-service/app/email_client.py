"""Outbound SMTP email delivery helper for SmartCare notifications (std-lib only)."""

from __future__ import annotations

import asyncio
import logging
import os
import re
import smtplib
import ssl
from email.message import EmailMessage
from typing import Any

logger = logging.getLogger("smartcare.email")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _bool_env(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _smtp_config() -> dict[str, Any]:
    host = os.getenv("SMTP_HOST", "").strip()
    port_raw = os.getenv("SMTP_PORT", "465").strip() or "465"
    try:
        port = int(port_raw)
    except ValueError:
        port = 465
    use_ssl = _bool_env("SMTP_USE_SSL", port == 465)
    use_starttls = _bool_env("SMTP_USE_STARTTLS", not use_ssl and port == 587)
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").strip()
    if host.lower().endswith("gmail.com") and password and len(password.replace(" ", "")) == 16:
        password = password.replace(" ", "")
    from_addr = (os.getenv("SMTP_FROM", "") or username).strip()
    from_name = os.getenv("SMTP_FROM_NAME", "SmartCare Healthcare").strip() or "SmartCare Healthcare"
    timeout_raw = os.getenv("SMTP_TIMEOUT_SECONDS", "10").strip() or "10"
    try:
        timeout = max(2, min(30, int(timeout_raw)))
    except ValueError:
        timeout = 10
    return {
        "host": host,
        "port": port,
        "use_ssl": use_ssl,
        "use_starttls": use_starttls,
        "username": username,
        "password": password,
        "from_addr": from_addr,
        "from_name": from_name,
        "timeout": timeout,
    }


def is_smtp_configured() -> bool:
    cfg = _smtp_config()
    return bool(cfg["host"] and cfg["username"] and cfg["password"] and cfg["from_addr"])


def send_email(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
) -> dict[str, Any]:
    """Send an email synchronously via configured SMTP server without raising unhandled errors."""
    recipient = (to_email or "").strip()
    if not recipient or not EMAIL_RE.match(recipient):
        return {"status": "SKIPPED", "recipient": recipient, "reason": "Invalid recipient email."}

    cfg = _smtp_config()
    if not (cfg["host"] and cfg["username"] and cfg["password"] and cfg["from_addr"]):
        return {"status": "NOT_CONFIGURED", "recipient": recipient}

    msg = EmailMessage()
    msg["Subject"] = subject.replace("\r", " ").replace("\n", " ").strip()[:180]
    msg["From"] = f"{cfg['from_name']} <{cfg['from_addr']}>"
    msg["To"] = recipient
    msg.set_content(text_body)
    if html_body:
        msg.add_alternative(html_body, subtype="html")

    ctx = ssl.create_default_context()
    try:
        if cfg["use_ssl"]:
            with smtplib.SMTP_SSL(cfg["host"], cfg["port"], timeout=cfg["timeout"], context=ctx) as server:
                server.ehlo()
                server.login(cfg["username"], cfg["password"])
                server.send_message(msg)
        else:
            with smtplib.SMTP(cfg["host"], cfg["port"], timeout=cfg["timeout"]) as server:
                server.ehlo()
                if cfg["use_starttls"]:
                    server.starttls(context=ctx)
                    server.ehlo()
                server.login(cfg["username"], cfg["password"])
                server.send_message(msg)
        return {"status": "SENT", "recipient": recipient, "provider": cfg["host"]}
    except smtplib.SMTPAuthenticationError as exc:
        logger.warning("SMTP authentication failed for %s:%s (code=%s)", cfg["host"], cfg["port"], exc.smtp_code)
        return {
            "status": "FAILED",
            "recipient": recipient,
            "code": exc.smtp_code,
            "error": "SMTP authentication failed. Verify SMTP_USERNAME and app password.",
        }
    except (smtplib.SMTPException, OSError) as exc:
        logger.warning("SMTP delivery failed to %s: %s", recipient, exc)
        return {
            "status": "FAILED",
            "recipient": recipient,
            "error": str(exc),
        }


async def send_email_async(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str | None = None,
) -> dict[str, Any]:
    return await asyncio.to_thread(send_email, to_email, subject, text_body, html_body)


async def send_caretaker_invitation_email_async(
    to_email: str,
    caretaker_name: str,
    patient_name: str,
    relationship: str,
) -> dict[str, Any]:
    subject = f"SmartCare Caretaker Invitation from {patient_name}"
    text_body = (
        f"Hello {caretaker_name or 'there'},\n\n"
        f"{patient_name} invited you as a trusted {relationship} on SmartCare.\n"
        "Please sign in to your SmartCare Caretaker Portal to accept or decline this connection "
        "and view authorized updates.\n\n"
        "— SmartCare Healthcare Navigation"
    )
    return await send_email_async(to_email, subject, text_body)


async def send_sos_alert_email_async(
    to_email: str,
    caretaker_name: str,
    patient_name: str,
    location_label: str | None,
    triggered_at: str | None,
) -> dict[str, Any]:
    loc_line = f"Reported location: {location_label}\n" if location_label else ""
    time_line = f"Triggered at: {triggered_at}\n" if triggered_at else ""
    subject = f"URGENT: SmartCare SOS Alert from {patient_name}"
    text_body = (
        f"Hello {caretaker_name or 'Caregiver'},\n\n"
        f"{patient_name} triggered an SOS assistance alert in SmartCare.\n"
        f"{loc_line}{time_line}\n"
        "Please open the SmartCare Caretaker Portal immediately for authorized details, attempt "
        "direct contact, and reach out to local emergency medical services if immediate assistance is needed.\n\n"
        "— SmartCare Healthcare Navigation"
    )
    return await send_email_async(to_email, subject, text_body)


async def send_doctor_consultation_email_async(
    to_email: str,
    doctor_name: str,
    specialty: str,
    reference_code: str,
) -> dict[str, Any]:
    subject = f"SmartCare Consultation Request {reference_code}"
    text_body = (
        f"Hello Dr. {doctor_name or 'Clinician'},\n\n"
        f"A patient consultation request ({reference_code}, specialty: {specialty}) has been assigned "
        "in the SmartCare Clinician Portal. Please sign in to review full details securely.\n\n"
        "— SmartCare Healthcare Navigation"
    )
    return await send_email_async(to_email, subject, text_body)


async def send_support_confirmation_email_async(
    to_email: str,
    full_name: str,
    reference_code: str,
    request_type: str,
) -> dict[str, Any]:
    subject = f"SmartCare Support Request Received ({reference_code})"
    text_body = (
        f"Hello {full_name or 'SmartCare User'},\n\n"
        f"We recorded your {request_type} support request with reference code {reference_code}.\n"
        "An administrator will review it and follow up.\n\n"
        "— SmartCare Support"
    )
    return await send_email_async(to_email, subject, text_body)
