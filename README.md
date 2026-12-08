# SmartCare – Smart AI-Powered Healthcare Navigation and Patient Support System

## 1. Project Overview

SmartCare is an integrated healthcare navigation and patient support platform combining AI-assisted symptom triage, specialist recommendation, nearby hospital and doctor discovery, plain-language medical report explanation, caregiver management with SOS alerts (15–75 eligibility & safeguarding consent), diet and calorie tracking, and voice-based navigation.

> **Disclaimer:** SmartCare is intended for preliminary healthcare navigation and informational support only. It does not provide confirmed medical diagnoses or replace qualified healthcare professionals or official emergency services.

## 2. Implemented Architecture

```text
smartcare-healthcare-platform/
├── backend/
│   ├── pom.xml                  # Multi-module Maven reactor (Java 17 / Spring Boot 4.2.0)
│   ├── api-gateway/             # Central proxy & aggregated health (:8080)
│   ├── user-service/            # JWT auth, BCrypt, RBAC, Supabase token exchange (:8081)
│   ├── patient-service/         # Medical profiles & symptom history (:8082)
│   ├── hospital-service/        # Haversine hospital & specialist discovery (:8083)
│   ├── caretaker-service/       # Caregiver registry (age 15-75 + consent) & SOS alerts (:8084)
│   └── health-service/          # Diet logging, macro estimator & daily summaries (:8085)
├── ai-service/                  # FastAPI + NumPy ML triage + Google Gemini + PDF/lab parser (:8000)
├── frontend/                    # React 19 + TypeScript + Vite + Tailwind minimal UI (:5173)
├── database/
│   └── 01_init_schemas.sql      # PostgreSQL / Supabase schemas & tables
├── docs/
│   └── ARCHITECTURE_AND_DEPLOYMENT.md
├── docker-compose.yml
└── .env.example
```

## 3. Running Tests Locally

The commands below are the supported checks. Results in `docs/testing.md` describe
the latest checks actually run in the current checkout; older screenshots or live
service observations are not a substitute for rerunning them after changes.

- **All 6 Java Backend Microservices:**
  ```bash
  cd backend
  ./mvnw test
  ```
- **Python AI & ML Service:**
  ```bash
  cd ai-service
  PYTHONPATH=. pytest -v
  ```
- **React TypeScript Frontend:**
  ```bash
  cd frontend
  npm install
  npm run build
  npm test
  ```

## 4. Local setup

Install JDK 17, Docker Compose, Python 3.11+, and Node.js/npm. Copy `.env.example`
to `.env`, then set a local PostgreSQL password and a unique signing key
(`openssl rand -base64 48`) as `JWT_SECRET`. Both values are required by Compose;
the checked-in example leaves them blank. Keep `.env` out of version control.
`docker compose up --build` starts the PostgreSQL-backed stack; `./start-local.sh` uses in-memory H2
for the Java services unless `SMARTCARE_USE_EXTERNAL_DB=1` is set.

The dev profile is the default only when no profile is selected. Deployments must
set `SPRING_PROFILES_ACTIVE=prod` and provide database credentials, JWT secret,
and service-specific configuration through the deployment's secret manager.

## 5. Demo Accounts (`dev` profile)

When running `user-service` in `dev` mode, sample accounts are seeded automatically (password: `SmartCare@123`):
- Patient: `arun@smartcare.health` (`PATIENT`)
- Doctor: `dr.kavya@smartcare.health` (`DOCTOR`)
- Caregiver: `meera.caregiver@smartcare.health` (`CAREGIVER`)
- Admin: `admin@smartcare.health` (`ADMIN`)


## 6. Documentation & Application Structure

Technical architecture, API contract boundaries, design standards, testing results, and honest implementation status are documented under `docs/`:

- [`docs/architecture.md`](docs/architecture.md) — Current microservices, AI service, database schemas, and runtime layout
- [`docs/api-integration.md`](docs/api-integration.md) — Exact implemented HTTP endpoints vs missing backend contracts
- [`docs/design-system.md`](docs/design-system.md) — Healthcare Blue palette (`#123B55` / `#1877B8` / `#EAF4F8`), typography, and accessibility standards
- [`docs/security.md`](docs/security.md) — JWT session boundaries, RBAC route enforcement, and input handling
- [`docs/frontend-structure.md`](docs/frontend-structure.md) — Frontend layout shells, shared primitives, and domain pages
- [`docs/routes.md`](docs/routes.md) — Public, Patient, Caretaker, and Admin route map
- [`docs/testing.md`](docs/testing.md) — Test commands and the latest execution evidence
- [`docs/development-status.md`](docs/development-status.md) — Per-feature status (`Tested`, `Integrated`, `Implemented`, `Blocked`) and next backend milestones
- [`docs/repository-settings.md`](docs/repository-settings.md) — GitHub protections and security settings for an administrator to enable
