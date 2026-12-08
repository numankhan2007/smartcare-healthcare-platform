# SmartCare Architecture & Deployment Guide

## 1. Service Topology & Ports

| Service | Tech Stack | Default Port | Schema / Storage |
| --- | --- | --- | --- |
| `frontend` | React 19, TypeScript, Vite, Tailwind CSS | `5173` | Browser `localStorage` session |
| `api-gateway` | Java 17, Spring Boot `4.2.0` | `8080` | Stateless reverse proxy |
| `user-service` | Java 17, Spring Boot `4.2.0`, Security, JWT | `8081` | `user_service` |
| `patient-service` | Java 17, Spring Boot `4.2.0`, Data JPA | `8082` | `patient_service` |
| `hospital-service` | Java 17, Spring Boot `4.2.0`, Data JPA | `8083` | `hospital_service` |
| `caretaker-service` | Java 17, Spring Boot `4.2.0`, Data JPA | `8084` | `caretaker_service` |
| `health-service` | Java 17, Spring Boot `4.2.0`, Data JPA | `8085` | `health_service` |
| `ai-service` | Python 3, FastAPI, NumPy ML, Google Gemini API | `8000` | Stateless / in-memory TF-IDF benchmark |

## 2. Database Setup (Supabase PostgreSQL vs Local Dev)

- **Local Development (`SPRING_PROFILES_ACTIVE=dev`)**:
  - Uses PostgreSQL if `DB_URL` is exported, or automatically falls back to PostgreSQL-compatible H2 in-memory storage with schema auto-creation (`CREATE SCHEMA IF NOT EXISTS ...`) so any service starts immediately without external setup.
- **Production / Supabase (`SPRING_PROFILES_ACTIVE=prod`)**:
  1. Run `database/01_init_schemas.sql` once in the Supabase SQL Editor to create `user_service`, `patient_service`, `hospital_service`, `caretaker_service`, and `health_service` schemas and tables.
  2. Set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and a strong `JWT_SECRET` (minimum 32 UTF-8 bytes) in Render service environment variables.
  3. Optionally configure `SUPABASE_JWT_SECRET` on `user-service` to accept Supabase Auth tokens at `POST /api/v1/auth/supabase-exchange`.

## 3. AI & ML Symptom Triage (`ai-service`)

- **TF-IDF + Clinical Red-Flag Triage**: Evaluates unigrams, stemmed clinical tokens, and bigrams against curated specialty classes (`Neurologist`, `Cardiologist`, `Dermatologist`, `Orthopedist`, `Gastroenterologist`, `Pulmonologist`, `ENT Specialist`, `Ophthalmologist`, `General Physician`, `Endocrinologist`, `Psychiatrist`).
- **Google Gemini Enrichment**: When `GEMINI_API_KEY` is present, symptom guidance and medical report plain-language summaries are enriched using Gemini (`GEMINI_MODEL`, default `gemini-2.5-flash`) while preserving deterministic red-flag emergency safety overrides.
- **Medical Report Parser**: Accepts `.txt`, `.csv`, `.json`, and `.pdf` uploads, parsing standard biomarkers (CBC, Lipid Profile, HbA1c, Glucose, TSH, Creatinine, ALT, Vitamin D/B12) and explaining common medical terms.

## 4. Render Deployment Checklist

1. Deploy `ai-service` as a Python Web Service (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
2. Deploy each Java service using `backend/Dockerfile.service` with `SERVICE=<name>` and `SPRING_PROFILES_ACTIVE=prod`.
3. Deploy `api-gateway` pointing `USER_SERVICE_URL`, `PATIENT_SERVICE_URL`, `HOSPITAL_SERVICE_URL`, `CARETAKER_SERVICE_URL`, `HEALTH_SERVICE_URL`, and `AI_SERVICE_URL` to the internal Render URLs.
4. Deploy `frontend` as a Static Site (`npm run build`, publish `dist/`, `VITE_API_BASE_URL` pointing to `api-gateway`).
