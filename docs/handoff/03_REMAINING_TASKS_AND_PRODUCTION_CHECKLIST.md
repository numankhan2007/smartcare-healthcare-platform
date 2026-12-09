# 03 — Remaining Work & Production Readiness Checklist

This checklist separates **what is already implemented & verified** from **every item your team must complete before hosting live for real patients**. Never skip security, data-durability, or clinical-safety gates.

---

## 1. Immediate CI & Verification Tasks (Can Run Right After Pushing)

- [ ] **Run GitHub Actions workflows end-to-end on `feat/smartcare-v2` / `main`:**
  - Confirm `Backend CI` passes **all 5 jobs**: `test` (Temurin 17 `./mvnw -B verify`), `postgres-integration` (PostgreSQL 16 + roles + Flyway), `frontend`, `ai-service` (Python 3.12), `configuration`.
  - Confirm `Security & Supply Chain` passes: `Dependency Vulnerability Audit`, `Secret & IaC Scan`, `Container Verification` (all 8 Docker images), `SBOM & Build Provenance`, and `Security & Supply Chain Gate`.
  - Confirm `CodeQL` passes all 3 languages: `Analyze (java-kotlin)`, `Analyze (javascript-typescript)`, `Analyze (python)`.
- [ ] **Configure GitHub Branch Protection / Rulesets on `main`** (Repository Settings -> Branches -> Add rule):
  - Require Pull Requests + at least 1 approval, block force-push and branch deletion, and require the exact status checks listed in [`docs/repository-settings.md`](../repository-settings.md).
- [ ] **Harden non-root runtime users in `backend/Dockerfile.service` & `frontend/Dockerfile`:**
  - Currently `ai-service/Dockerfile` runs as unprivileged user `smartcare` (`uid 10001`), whereas `backend/Dockerfile.service` and `frontend/Dockerfile` still use base default root users (`AVD-DS-0002` in `.github/security/trivyignore.yaml`). Add non-root `USER` directives and remove the `AVD-DS-0002` suppression in `.github/security/trivyignore.yaml`.

---

## 2. Critical Identity & Session Hardening (`ADR 0001` — Open Product Decisions)

Inspect [`docs/adr/0001-authentication-and-session-architecture.md`](../adr/0001-authentication-and-session-architecture.md). Currently:
- Tokens are HS256 JWTs signed with shared `JWT_SECRET` and stored in browser `localStorage`.
- Logout clears browser storage only; password/role changes do not revoke live JWTs across services.
- Supabase token exchange validates issuer/audience/non-anonymous status, then matches by mutable email rather than a persisted `(issuer, subject)` external-identity table.
- Email/phone OTP verification, self-service password reset, and MFA do not exist yet.

**Remaining engineering work once decisions are approved:**
- [ ] Move frontend/API onto same origin behind TLS gateway and replace `localStorage` tokens with `HttpOnly; Secure; SameSite=Lax` cookies + CSRF protection (or documented BFF pattern).
- [ ] Switch JWT signing in `user-service` to asymmetric keys (RS256/EdDSA via JWKS) with issuer (`iss`) and per-service audience (`aud`) enforcement; remove shared signing secrets from domain services.
- [ ] Add `refresh_sessions` + `auth_version` / token revocation tracking so logout, password change, role change, and account disablement revoke active sessions immediately.
- [ ] Add `external_identities (issuer, subject, user_id)` unique binding table via Flyway `V3__...sql`.
- [ ] Implement verified email/phone confirmation, secure password recovery, account lockouts/rate limiting, and mandatory MFA for `ADMIN` and `DOCTOR` accounts.

---

## 3. Data Persistence, Notifications & Real Provider Integrations

- [ ] **Migrate transitional SQLite portal tables out of `ai-service` (`portal_store.py`) to PostgreSQL & private object storage:**
  - Caretaker invitations & append-only consent ledger (`caretaker_invitations`, `caretaker_consent_events`), doctor profiles/slots/consultations, health articles, support tickets, custom provider submissions, audit logs, and uploaded images (`UPLOAD_DIR`) currently reside in local SQLite/disk (`ai-service/data/`). Move transactional records to PostgreSQL (with Flyway) and uploaded media to private S3/GCS/Azure Blob storage (with signed URLs/moderation).
- [ ] **Connect real SMS / Email / Push providers for SOS & Notifications:**
  - `caretaker-service` currently marks SOS alerts `deliveryStatus: NOT_SENT`. Wire transactional outbox delivery to approved providers (Twilio / AWS SNS / Resend / SendGrid), track delivery receipts/acknowledgements, and only display `"Sent"` / `"Delivered"` when confirmed.
- [ ] **Implement Doctor & Facility Credential Verification Workflow:**
  - Submitted doctors (`doctor_profiles.verification_status = 'UNVERIFIED'`) and custom providers (`PENDING_REVIEW`) stay hidden from public discovery and triage queue claiming by design. Build the back-office verification workflow (medical registration validation, reviewer approval, periodic reverification) before allowing newly submitted providers to go live.
- [ ] **Implement Real Lab Image OCR / AI Processor Consent Flow (if desired):**
  - Currently `ai-service` blocks standalone image uploads (`422`) and keeps PHI out of Google Gemini. If enabling cloud LLM features on PHI, add explicit per-user opt-in consent, signed vendor DPA/BAA, PII scrubbing/minimization, and retention policies.

---

## 4. Production Infrastructure, Database Ops & Compliance Gates

- [ ] **Secrets Manager:** Never use `.env` files on bare servers for real secrets; inject via AWS Secrets Manager, GCP Secret Manager, Vault, or platform encrypted env vars. Rotate `JWT_SECRET` and DB passwords before launch.
- [ ] **Database Backup, Restore Drills & Existing-Volume Migrations:**
  - Follow [`docs/database-migrations.md`](../database-migrations.md) strictly before upgrading any existing PostgreSQL volume (snapshot schema, pg_dump backup, verify `V1` baseline, never blindly use `baselineOnMigrate`).
  - Run and document an end-to-end **backup + restore recovery test** into a scratch database.
- [ ] **Observability & Rate Limiting:** Configure centralized log aggregation (scrubbing PII/tokens/symptoms), uptime alerts, latency SLOs, and edge WAF/rate limits on auth & AI endpoints (`api-gateway` / Cloudflare / Nginx).
- [ ] **Clinical Safety & Legal Review:**
  - Have qualified healthcare professionals review emergency red-flag rules (`ml_triage.py`), symptom guidance disclaimers, and biomarker reference intervals (`report_analyzer.py`).
  - Complete legal review for India Digital Personal Data Protection (DPDP) Act 2023 / Rules 2025 (or target jurisdiction regulations), privacy policy, grievance officer contact, and user data export/erasure workflows before onboarding real patients.
