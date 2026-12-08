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

## 4. Demo Accounts (`dev` profile)

When running `user-service` in `dev` mode, sample accounts are seeded automatically (password: `SmartCare@123`):
- Patient: `arun@smartcare.health` (`PATIENT`)
- Doctor: `dr.kavya@smartcare.health` (`DOCTOR`)
- Caregiver: `meera.caregiver@smartcare.health` (`CAREGIVER`)
- Admin: `admin@smartcare.health` (`ADMIN`)


## Documentation & Refactored Application Structure

Technical architecture, API contract boundaries, design standards, testing results, and honest implementation status are documented under `docs/`:

- [`docs/architecture.md`](docs/architecture.md) — Current microservices, AI service, database schemas, and runtime layout
- [`docs/api-integration.md`](docs/api-integration.md) — Exact implemented HTTP endpoints vs missing backend contracts
- [`docs/design-system.md`](docs/design-system.md) — Healthcare Blue palette (`#123B55` / `#1877B8` / `#EAF4F8`), typography, and accessibility standards
- [`docs/security.md`](docs/security.md) — JWT session boundaries, RBAC route enforcement, and input handling
- [`docs/frontend-structure.md`](docs/frontend-structure.md) — Frontend layout shells, shared primitives, and domain pages
- [`docs/routes.md`](docs/routes.md) — Public, Patient, Caretaker, and Admin route map
- [`docs/testing.md`](docs/testing.md) — Automated Vitest/Pytest results, live endpoint checks, and responsive browser verification
- [`docs/development-status.md`](docs/development-status.md) — Per-feature status (`Tested`, `Integrated`, `Implemented`, `Blocked`) and next backend milestones
