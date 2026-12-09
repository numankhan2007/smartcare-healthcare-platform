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
  - Uses PostgreSQL if `DB_URL` is exported, or PostgreSQL-compatible H2 in-memory storage by default. Flyway creates versioned service tables and Hibernate validates the result; schema auto-update is disabled.
- **Production / Supabase (`SPRING_PROFILES_ACTIVE=prod`)**:
  1. `database/01_init_schemas.sql` creates the five empty service schemas. Each Java service applies its own versioned Flyway migrations; Hibernate only validates tables. Provision distinct service database logins and keep a separate migration identity.
  2. Existing PostgreSQL volumes contain tables but no Flyway history. Back them up, compare each service schema with its V1 migration, and explicitly baseline each verified schema at version 1 before starting the migrated service. Do not enable automatic baseline or run against an unverified production database; the procedure is documented in `docs/database-migrations.md`.
  3. Set `DB_HOST`, `DB_PORT`, and `DB_NAME` for an externally managed PostgreSQL endpoint, along with each schema-scoped `DB_USERNAME`/`DB_PASSWORD` and a strong `JWT_SECRET` (minimum 32 UTF-8 bytes). `DB_HOST` must match a SAN on the database server certificate. Provide the PEM CA file path as `POSTGRES_CA_CERT_FILE`; Compose mounts it read-only at `/run/secrets/postgres-ca`. Every Java service constructs a JDBC URL with `sslmode=verify-full` and this explicit `sslrootcert`. Production ignores `DB_URL`, and there is no trust-all or `sslmode=require` fallback.
  4. Supabase Auth exchange requires `SUPABASE_JWT_SECRET`, `SUPABASE_URL`, and `SUPABASE_JWT_AUDIENCE` on `user-service`; exchange validates signature, expiry, project issuer, audience, authenticated role, subject, and non-anonymous status. Email-confirmation lookup, session revocation, and asymmetric signing-key support remain follow-up work.
  5. For Compose networking, add `docker-compose.prod.yml`; its bundled PostgreSQL service is disabled by default and production services connect to the external TLS-verified database. The overlay removes published ports from internal services and publishes only the API gateway. Set the five `*_MIGRATOR_DB_PASSWORD` values separately from runtime database passwords. Serve the static frontend via the deployment edge/CDN.

- **Production database certificate prerequisites:** The database provider must supply a CA PEM trusted for the PostgreSQL server certificate; the certificate SAN must include `DB_HOST`. Mount the CA file at a host path readable by Docker and set `POSTGRES_CA_CERT_FILE` to that path. Do not use an IP address unless it is present as an IP SAN. Production Compose requires `DB_HOST`, `DB_NAME`, the CA file, runtime service passwords, migration credentials, and `JWT_SECRET`; the local in-compose PostgreSQL remains available only through the explicit `local-database` profile and is not a TLS production fallback.

## 3. AI & ML Symptom Triage (`ai-service`)

- **TF-IDF + Clinical Red-Flag Triage**: Evaluates unigrams, stemmed clinical tokens, and bigrams against curated specialty classes (`Neurologist`, `Cardiologist`, `Dermatologist`, `Orthopedist`, `Gastroenterologist`, `Pulmonologist`, `ENT Specialist`, `Ophthalmologist`, `General Physician`, `Endocrinologist`, `Psychiatrist`).
- **Google Gemini Enrichment**: `GEMINI_API_KEY` is used only for provider-directory guide text. Symptom, report, diet, caregiver, and clinician health context stays local until a per-user external-processor consent flow exists.
- **Medical Report Parser**: Authenticated patients can submit `.txt`, `.csv`, `.json`, or `.pdf` reports for local parsing of standard biomarkers (CBC, Lipid Profile, HbA1c, Glucose, TSH, Creatinine, ALT, Vitamin D/B12). Image bytes are not processed; only accompanying text is analyzed.

## 4. Render Deployment Checklist

1. Deploy `ai-service` as a Python Web Service (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
2. Deploy each Java service using `backend/Dockerfile.service` with `SERVICE=<name>` and `SPRING_PROFILES_ACTIVE=prod`.
3. Deploy `api-gateway` pointing `USER_SERVICE_URL`, `PATIENT_SERVICE_URL`, `HOSPITAL_SERVICE_URL`, `CARETAKER_SERVICE_URL`, `HEALTH_SERVICE_URL`, and `AI_SERVICE_URL` to the internal Render URLs.
4. Deploy `frontend` as a Static Site (`npm run build`, publish `dist/`, `VITE_API_BASE_URL` pointing to `api-gateway`).
