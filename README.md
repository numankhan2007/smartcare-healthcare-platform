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
