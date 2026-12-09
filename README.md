# SmartCare — Healthcare Navigation & Patient Support Platform

SmartCare is a role-separated healthcare navigation platform built to help patients complete preliminary AI-assisted symptom checks, discover nearby healthcare facilities and verified specialists, coordinate consented caretaker support, explain laboratory report text locally, and track basic nutrition.

> **Important Clinical & Safety Notice:** SmartCare provides preliminary health navigation and educational information only. It is **not** a medical diagnosis system, does **not** replace licensed medical professionals, and does **not** dispatch ambulances or contact emergency services. In medical emergencies, users must contact local emergency services directly.

---

## Architecture Overview

| Layer / Service | Stack | Default Port | Responsibility |
| --- | --- | --- | --- |
| **Frontend SPA** (`frontend/`) | React 19, TypeScript, Vite, Tailwind CSS, Leaflet | `5173` | Role-separated UI for Guests (`/` landing + auth), Patients, Caretakers, Doctors, and Administrators |
| **API Gateway** (`backend/api-gateway/`) | Spring Boot 4.2.0 (Java 17) | `8080` | Central HTTP proxy (`/api/v1/**` including `/api/v1/admin/**`), bounded request/response bodies, traversal guard, request ID forwarding, aggregated health |
| **User Service** (`backend/user-service/`) | Spring Boot 4.2.0, Spring Security, JPA, Flyway | `8081` | Registration (`PATIENT`), login, BCrypt password hashing, JWT issuance, bounded admin user listing, Supabase token exchange, OpenAPI `/v3/api-docs` |
| **Patient Service** (`backend/patient-service/`) | Spring Boot 4.2.0, JPA, Flyway | `8082` | Patient health profiles (`/patients/me/profile`) and symptom assessment history (`/patients/me/assessments`) |
| **Hospital Service** (`backend/hospital-service/`) | Spring Boot 4.2.0, JPA, Flyway | `8083` | Hospital & specialist directory search with Haversine distance filtering |
| **Caretaker Service** (`backend/caretaker-service/`) | Spring Boot 4.2.0, JPA, Flyway | `8084` | Patient caregiver records (aged 15–75 safeguarding validation) and SOS persistence (`deliveryStatus: NOT_SENT`) |
| **Health Service** (`backend/health-service/`) | Spring Boot 4.2.0, JPA, Flyway | `8085` | Meal logs, macro estimates, and daily calorie summary tracking |
| **AI & Portal Service** (`ai-service/`) | Python 3.12, FastAPI, NumPy, Google Gemini (optional) | `8000` | ML symptom triage, local text/PDF biomarker parser, OpenStreetMap geocoding/hospital lookup, caretaker consent/briefs, doctor queue & schedules, portal notifications & admin audit logs |
| **Database** (`database/`) | PostgreSQL 16 (prod/Compose) / H2 (`test`/`dev` local fallback) | `5432` | Service-isolated schemas (`user_service`, `patient_service`, `hospital_service`, `caretaker_service`, `health_service`) + isolated `*_migrations` Flyway schemas with separate runtime DML and migrator roles |

---

## Project Verification & Production Status

SmartCare is currently in **active pre-production hardening (branch `feat/smartcare-v2`)**. Automated verification and security status as of December 9, 2026:

- **Frontend (`frontend/`):** Locally verified — **25/25** Vitest tests pass, `tsc --noEmit` passes, and `vite build` succeeds.
- **AI Service (`ai-service/`):** Locally verified — hash-locked install (`--require-hashes -r requirements.txt`) passes on Python 3.12; **38/38** pytest tests pass on both Python 3.12 and Python 3.14.
- **Configuration & CI Automation:** Locally verified — `docker compose config --quiet` (base + production overlay), `bash -n database/02_create_service_roles.sh`, XML checks on all `pom.xml` files, YAML validation on `.github/workflows/*.yml` and `.github/security/*.yaml`, and requirements SHA-256 lock verification pass.
- **Java Microservices & PostgreSQL CI:** Local host has OpenJDK 25 JRE only (no JDK 17 `javac` compiler and no local Docker daemon access). `./mvnw -B validate` passes locally (`7/7` reactor modules), while `./mvnw -B verify` under Temurin 17, `postgres-integration`, `Security & Supply Chain`, and `CodeQL` (`python`, `java-kotlin`, `javascript-typescript`) **await GitHub Actions execution after push**.
- **Production Readiness:** **Not yet ready for real patient traffic** until CI jobs pass on GitHub Actions, [ADR 0001](docs/adr/0001-authentication-and-session-architecture.md) session/cookie/revocation/MFA decisions are implemented, SQLite portal workflows migrate to PostgreSQL, real SOS/email/verification providers are connected, database backup/restore drills pass, and clinical/legal reviews complete.

---

## Quick Start (Local Development)

### Prerequisites
- **Java 17** (Eclipse Temurin JDK 17 — required to compile `backend/`)
- **Node.js 22 LTS** & npm (for `frontend/`)
- **Python 3.12** (matching `ai-service/Dockerfile`, for `ai-service/`)
- **Docker Desktop / Docker Engine with Compose** (for PostgreSQL-backed Compose stack)

### 1. Configure Environment Variables

```bash
cp .env.example .env
```

Never commit `.env` (it is ignored by `.gitignore`). Generate a strong `JWT_SECRET` (`openssl rand -base64 48`) and populate unique random passwords for `DB_PASSWORD`, all five `*_DB_PASSWORD` runtime roles, and all five `*_MIGRATOR_DB_PASSWORD` migration roles before starting Compose. Leave `SMARTCARE_SEED_ENABLED=false` outside local testing.

### 2. Run Automated Tests

```bash
# Java backend (requires JDK 17)
cd backend && ./mvnw -B verify

# Python AI & portal service (Python 3.12)
cd ai-service
python -m pip install --require-hashes -r requirements.txt
PYTHONPATH=. pytest -v

# React + TypeScript frontend
cd frontend
npm ci
npm test
npm run build
```

### 3. Run the Stack

- **Docker Compose (PostgreSQL 16 + least-privilege service roles + Flyway + all services):**
  ```bash
  docker compose up --build
  ```
- **Production Compose Overlay (publishes gateway `:8080` only, enforces `sslmode=verify-full` against external PostgreSQL, read-only containers):**
  ```bash
  docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
  ```
- **Local Prebuilt Script (`start-local.sh` — H2 fallback for Java JARs + local Vite `:5173` + Uvicorn `:8000`):**
  ```bash
  ./start-local.sh
  ```

---

## Handover & Technical Documentation

- **[`PROJECT_HANDOFF_GUIDE.md`](PROJECT_HANDOFF_GUIDE.md)** — **Start here if handing off this project or onboarding a new engineer / AI assistant** (A–Z system guide, Windows setup links, hosting checklist, and interactive AI interview prompt).
- **[`docs/handoff/`](docs/handoff/)** — Modular A–Z reference pack (`01_ARCHITECTURE_AND_CODEBASE_A_TO_Z.md`, `02_WINDOWS_INSTALL_LINKS_AND_HOSTING_GUIDE.md`, `03_REMAINING_TASKS_AND_PRODUCTION_CHECKLIST.md`, `04_AI_ASSISTANT_INTERVIEW_PROMPT.md`).
- [`docs/SMARTCARE_ENGINEERING_BACKLOG.md`](docs/SMARTCARE_ENGINEERING_BACKLOG.md) — Phase A–G audit log, defect fixes, and delivery roadmap.
- [`docs/testing.md`](docs/testing.md) — Commands, latest test results, and CI workflow descriptions.
- [`docs/security.md`](docs/security.md) & [`docs/adr/0001-authentication-and-session-architecture.md`](docs/adr/0001-authentication-and-session-architecture.md) — Security posture and proposed identity/session architecture.
- [`docs/api-integration.md`](docs/api-integration.md) & [`backend/user-service/USER_SERVICE_API.md`](backend/user-service/USER_SERVICE_API.md) — Verified gateway/service HTTP contracts and tracked gaps.
- [`docs/database-migrations.md`](docs/database-migrations.md) — Flyway schemas, least-privilege roles, and populated-volume upgrade rules.
- [`docs/repository-settings.md`](docs/repository-settings.md) — Exact GitHub branch protection rules and required CI check names.
