# SmartCare Development Status & Traceability

**Implementation update:** December 9, 2026
**Repository Branch:** `feat/smartcare-v2`

The seven-phase audit has Phase A complete and Phases B–F source/automation updates applied in the working tree. Local verification passed for the AI service (**38/38** pytest tests on Python 3.12 and 3.14 with `--require-hashes`), frontend (**25/25** Vitest tests, `tsc --noEmit`, and `npm run build`), Docker Compose configs, workflow YAML/hash validation, and `pom.xml` XML checks. Java compilation/tests under Temurin 17, PostgreSQL 16 integration execution, container builds, security scans, GitHub branch protection, ADR 0001 policy decisions, and operational backup/restore drills remain unverified or externally dependent pending CI execution and environment decisions.

---

## 1. Status Taxonomy

- **Tested** — Implemented, wired across API boundaries, and verified via automated tests or live full-stack requests.
- **Integrated** — Wired in the frontend and backed by live microservice or portal persistence endpoints.
- **Blocked (Tooling)** — This host has OpenJDK 25 without `javac`/JDK 17, so Java compilation and tests were not verified locally.

---

## 2. Feature & Module Status Matrix

| Domain / Area | Feature / Route | Status | Service Backing & Notes |
| --- | --- | --- | --- |
| **Landing & Portal Entry** | Landing Page (`/`), Login/Register Portal Entry CTA (`/login`, `/register`) | **Locally verified** | `HomePage.tsx`, `PublicLayout.tsx`; authenticated workspace routes require sign-in |
| **Live Location & Map Discovery** | Find Care (`/find-care`), Use Live Location (GPS + IP fallback + reverse geocode), Care Category Chips, OpenStreetMap, Provider Detail (`/find-care/:id`) | **Locally verified (UI/AI)** | `hospital-service` (CI pending) + `ai-service` (`geolocate`, `reverse`, `nearby-hospitals`, `portal/providers`) |
| **Health Library & Support** | Help & Health Library (`/help`), Support Request Form | **Locally verified (AI)** | SQLite `health_articles` & `support_requests` (`ai-service`); requires login before access |
| **Authentication & Recovery** | Login (`/login`), Register (`/register`), Change Password (`/settings`), Support Recovery | **Implemented; ADR 0001 open** | Supabase exchange checks issuer/audience/non-anonymous claims; refresh, revocation, verified email/phone linking, MFA, and cookie transport await ADR 0001 decisions |
| **Guided Symptom Assessment** | 5-Step Assessment (`/symptom-check`), Assessment Results (`/assessment/:id`) with Urgent Red-Flag Banner | **Locally verified (UI/AI)** | `ai-service` (`/symptoms/analyze`) + `patient-service` assessments (CI pending) + hook-order crash fixed |
| **Medical Report Clarity** | Report Analyzer (`/reports`, `PATIENT` only) with local `.txt/.csv/.json/.pdf` parsing & Bearer auth forwarding | **Locally verified (UI/AI)** | Patient auth checked in ASGI middleware before parsing; standalone image OCR & external processing remain disabled pending consent |
| **Patient Health Profile & Nutrition** | Profile (`/profile`) & Diet Tracker (`/health-tracking`) | **Implemented; Java CI pending** | `patient-service` (`/patients/me/profile`), `health-service` (`/diet/*`), `portal/patient-snapshot` |
| **Patient Caretaker Roster & SOS** | Caretakers (`/caretakers`) with Zero-Scope Default Invitations, SOS Record Status, Notifications | **Locally verified (UI/AI)** | Invitations start with empty scopes; nested SQLite SOS lock & `care-brief` `NameError` fixed; SOS records `NOT_SENT` until real outbound delivery exists |
| **Patient Settings & History** | Notification Preferences, Default Search Radius, Deletion Request (`/settings`), Assessment History (`/history`) | **Locally verified (UI)** | `user-service` + `patient-service` (CI pending) + SQLite `user_preferences` & `support_requests` |
| **Caretaker Portal** | Caretaker Dashboard (`/caretaker/dashboard`), Consented Patient View (`/caretaker/patients/:id`), Invitations, Settings | **Locally verified (UI/AI)** | Verified `CAREGIVER` RBAC + SQLite `caretaker_invitations` & `patient_snapshots` |
| **Administrator Portal** | Overview (`/admin`), Users (`/admin/users`), Provider Submissions (`/admin/providers`, `PENDING_REVIEW`), Health Content, AI Monitoring, Audit Logs | **Locally verified (UI/AI)** | Gateway `/api/v1/admin/**` routing fixed (`api-gateway` CI pending); unverified providers stay hidden from Find Care |
| **Java Microservices & Gateway** | Multi-module Spring Boot 4.2 / Java 17 compilation, `verify`, and PostgreSQL Flyway integration | **Blocked locally (no JDK 17 `javac`) / CI pending** | Host has OpenJDK 25 JRE only (`no javac`). Run `./mvnw -B verify` and `postgres-integration` in CI with Temurin 17 |
