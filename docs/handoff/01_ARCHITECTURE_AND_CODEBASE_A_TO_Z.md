# 01 — SmartCare Complete Architecture & Codebase Map (A to Z)

This document inventories every directory, microservice, database table, API gateway route, AI endpoint, and React page so you (and your AI assistant) do not have to guess how pieces connect.

---

## 1. High-Level Topology

```text
Browser (React 19 SPA :5173 dev / Nginx or CDN prod)
   │  All API calls go to VITE_API_BASE_URL (/api/v1/**)
   ▼
api-gateway (:8080, Spring Boot 4.2.0 / GatewayProxyController)
   ├── /api/v1/auth/**, /api/v1/users/**, /api/v1/admin/** ──► user-service (:8081) [PostgreSQL: user_service]
   ├── /api/v1/patients/**                                 ──► patient-service (:8082) [PostgreSQL: patient_service]
   ├── /api/v1/hospitals/**, /api/v1/doctors/**            ──► hospital-service (:8083) [PostgreSQL: hospital_service]
   ├── /api/v1/caretakers/**, /api/v1/sos/**               ──► caretaker-service (:8084) [PostgreSQL: caretaker_service]
   ├── /api/v1/diet/**                                     ──► health-service (:8085) [PostgreSQL: health_service]
   └── /api/v1/ai/**                                       ──► ai-service (:8000) [FastAPI + SQLite transitional store + optional Gemini + OSM]
```

> **Security boundary note:** In production Compose (`docker-compose.prod.yml`), ONLY `api-gateway` (`:8080`) publishes a host port. All five domain microservices, `ai-service`, and `postgres` stay on the internal Docker bridge network.

---

## 2. Backend Microservices (`backend/`) — Java 17 + Spring Boot 4.2.0

Root Maven reactor: `backend/pom.xml` (manages 6 modules via `./mvnw`).

### A. `backend/api-gateway` (`:8080`)
- **`GatewayProxyController.java`**:
  - `GET /api/v1/gateway/status` — probes `/actuator/health` across Java services and `/health` on `ai-service`.
  - Proxies `/api/v1/{auth,users,admin,patients,hospitals,doctors,caretakers,sos,diet,ai}/**`.
  - Enforces `smartcare.gateway.max-request-bytes` (default `10485760` = 10 MiB, max 64 MiB) and `smartcare.gateway.max-response-bytes` (default `16777216` = 16 MiB, max 64 MiB).
  - Rejects `..`, `\`, `%2e%2e`, `%5c` traversal attempts with `400 Bad Request`; matches segment prefixes strictly; strips spoofed `X-Forwarded-For` (`request.getRemoteAddr()`); forwards `Authorization`, `Content-Type`, and `X-Request-ID`.

### B. `backend/user-service` (`:8081`) — Schema `user_service`, Migrations `user_service_migrations`
- **Entities & Migrations:**
  - `User` (`user_service.users`): `id`, `full_name`, `email` (unique), `phone_number`, `password_hash` (BCrypt), `role` (`PATIENT`, `DOCTOR`, `CAREGIVER`, `ADMIN`; public `/register` strictly sets `PATIENT`), `created_at`, `updated_at`.
  - Migrations: `V1__create_users.sql`, `V2__allow_nullable_legacy_user_roles.sql`.
- **Controllers & Endpoints:**
  - `AuthController`: `POST /api/v1/auth/login`, `/register`, `/supabase-exchange`, `/change-password`.
  - `UserController`: `POST /api/v1/users`, `GET /api/v1/users/me`, `GET /api/v1/users/{id}` (`ADMIN` or owner), `PUT /api/v1/users/{id}`, `PUT /api/v1/users/{id}/role` (`ADMIN`), `DELETE /api/v1/users/{id}` (`ADMIN`), deprecated paginated `GET /api/v1/users`.
  - `AdminUserController`: `GET /api/v1/admin/users?page=0&size=20` (`ADMIN`, max page size 100, returns `PageResponse<UserResponse>`).
  - `OpenApiConfiguration` + `RequestCorrelationFilter` (`X-Request-ID` in MDC + response headers) + RFC-7807 `ErrorResponse`.
  - `DevDataSeeder`: annotated `@Profile("dev & !prod")` + `@ConditionalOnProperty("smartcare.seed.enabled", havingValue="true")`. Default is `false` in all properties files so dummy accounts never auto-create.

### C. `backend/patient-service` (`:8082`) — Schema `patient_service`
- **Entities & Migrations:** `V1__create_patient_tables.sql` -> `patient_profiles`, `symptom_assessments`.
- **Endpoints (`PatientController`):**
  - `GET/PUT /api/v1/patients/me/profile`
  - `GET /api/v1/patients/{userId}/profile` (`ADMIN` or owner ONLY — doctors intentionally denied until care-relationship consent exists)
  - `GET/POST /api/v1/patients/me/assessments`

### D. `backend/hospital-service` (`:8083`) — Schema `hospital_service`
- **Entities & Migrations:** `V1__create_hospital_tables.sql` -> `hospitals`, `doctors` (FK `hospital_id`).
- **Endpoints (`HospitalController`):** `GET /api/v1/hospitals`, `GET /api/v1/hospitals/{id}`, `GET /api/v1/doctors`, `GET /api/v1/doctors/specializations` (supports `lat`, `lng`, `radiusKm`, `minRating`, `specialty`, `q`, `emergencyOnly`).
- **`HospitalDataSeeder`:** Disabled by default (`smartcare.seed.enabled=false`); enabled explicitly only inside `HospitalServiceIntegrationTests` for reproducible CI verification.

### E. `backend/caretaker-service` (`:8084`) — Schema `caretaker_service`
- **Entities & Migrations:** `V1__create_caretaker_tables.sql` -> `caregivers` (DB `CHECK (age >= 15 AND age <= 75)`), `sos_alerts`.
- **Endpoints (`CaretakerController`):**
  - `GET/POST /api/v1/caretakers`, `DELETE /api/v1/caretakers/{id}` (owner enforced)
  - `GET /api/v1/sos`, `POST /api/v1/sos/trigger` (returns explicit `deliveryStatus: "NOT_SENT"`, `notifiedCount: 0` + honest disclaimer), `PATCH /api/v1/sos/{id}/status` (validated transition `ACTIVE -> ACKNOWLEDGED/RESOLVED`, `ACKNOWLEDGED -> RESOLVED`).

### F. `backend/health-service` (`:8085`) — Schema `health_service`
- **Entities & Migrations:** `V1__create_meal_logs.sql` -> `meal_logs`.
- **Endpoints (`DietController`):** `GET /api/v1/diet/estimate`, `GET/POST /api/v1/diet/meals`, `DELETE /api/v1/diet/meals/{id}`, `GET /api/v1/diet/summary`.

---

## 3. AI & Portal Operations Service (`ai-service/`) — Python 3.12 + FastAPI (:8000)

- **`app/main.py` & `app/ml_triage.py`:**
  - `GET /health`, `GET /api/v1/ai/health`, `GET /api/v1/ai/metrics`: service health + leave-one-out ML accuracy benchmark.
  - `POST /api/v1/ai/symptoms/clarify`, `POST /api/v1/ai/symptoms/analyze`: local ML symptom triage (`data/symptom_training_set.json`) + red-flag chest-pain/stroke escalation without sending patient symptoms to Gemini.
  - `POST /api/v1/ai/reports/analyze` & `/analyze-text`: ASGI `ReportAuthMiddleware` verifies Bearer token (`PATIENT` role via `user-service /api/v1/users/me`) BEFORE reading request bodies; parses PDF/TXT/CSV/JSON locally; rejects standalone images (`422`) until external OCR consent exists.
  - `POST /api/v1/ai/diet/analyze-meal`, `POST /api/v1/ai/diet/daily-advisor`: local fallback baselines (never forwards PHI to Gemini).
  - `POST /api/v1/ai/voice/intent`: parses voice command navigation (`app/voice_router.py`).
  - `GET /api/v1/ai/locations/{geocode,reverse,geolocate,nearby-hospitals}` & `POST /api/v1/ai/locations/enrich-provider`: OpenStreetMap Nominatim + Overpass discovery (`app/osm_client.py`) and optional Gemini summary of public facility metadata (`app/gemini_client.py`).
- **`app/portal_store.py` (SQLite Transitional Store — Migrate to PostgreSQL before Production):**
  - Invitations & Consent Audit: `GET/POST /api/v1/ai/portal/invitations`, `PUT .../invitations/{id}`, `PUT .../invitations/{id}/permissions`, append-only `caretaker_consent_events`.
  - Caretaker Briefs & Snapshot: `GET /api/v1/ai/portal/caretaker/patients`, `POST /api/v1/ai/portal/caretaker/care-brief`, `GET/POST /api/v1/ai/portal/patient-snapshot`.
  - Doctor Directory & Consultations: `GET /api/v1/ai/portal/doctors/nearby`, `GET/PUT /api/v1/ai/portal/doctor/profile` (edits reset `verification_status` to `UNVERIFIED`), `.../slots`, `.../consultations`, `.../triage-brief`. Unverified doctors cannot appear publicly or claim triage queue cases.
  - Admin Governance: `.../health-content`, `.../providers` (new entries stay `PENDING_REVIEW` / hidden from public Find Care until verified), `.../support-requests`, `.../audit-logs`, `.../admin/reports`, `.../media/upload` (`DOCTOR`/`ADMIN` only), `.../notifications`.

---

## 4. Database Setup (`database/`)

- [`database/01_init_schemas.sql`](../database/01_init_schemas.sql): creates 10 schemas (`user_service`, `user_service_migrations`, `patient_service`, `patient_service_migrations`, `hospital_service`, `hospital_service_migrations`, `caretaker_service`, `caretaker_service_migrations`, `health_service`, `health_service_migrations`).
- [`database/02_create_service_roles.sh`](../database/02_create_service_roles.sh): provisions 5 runtime logins (`smartcare_{user,patient,hospital,caretaker,health}` with DML-only grants on their app schema) and 5 migrator logins (`smartcare_*_migrator` owning schemas and Flyway history tables).

---

## 5. Frontend SPA (`frontend/src/`) — React 19 + TypeScript + Vite

- **Public Routes (`/` Landing, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-account`, `/privacy`, `/terms`, `/medical-disclaimer`)**: Minimal landing page directing visitors to sign in or register; `/forgot-password` / `/reset-password` / `/verify-account` transparently explain missing email/OTP endpoints and direct logged-in users to `/settings`.
- **Authenticated Shared Clinical/Discovery (`/find-care`, `/find-care/:id`, `/about`, `/help`, `/symptom-check`, `/assessment/:id`)**: Requires login; Leaflet + OpenStreetMap map + GPS/manual geocoding + nearby verified doctor handoff.
- **Patient Portal (`PATIENT` only):** `/dashboard`, `/reports`, `/profile`, `/caretakers`, `/health-tracking`, `/history`, `/settings`.
- **Caretaker Portal (`CAREGIVER` / `ADMIN`):** `/caretaker/dashboard`, `/caretaker/patients`, `/caretaker/patients/:id`, `/caretaker/invitations`, `/caretaker/settings`.
- **Doctor Portal (`DOCTOR` / `ADMIN`):** `/doctor/dashboard`, `/doctor/consultations`, `/doctor/schedule`, `/doctor/profile`, `/doctor/settings`.
- **Admin Portal (`ADMIN` only):** `/admin`, `/admin/reports`, `/admin/users`, `/admin/providers`, `/admin/health-content`, `/admin/ai-monitoring`, `/admin/audit-logs`.

---

## 6. Environment Variables Summary (`.env.example`)

| Group | Variables | Purpose |
| --- | --- | --- |
| **Spring / Postgres** | `SPRING_PROFILES_ACTIVE`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_CA_CERT_FILE` | Local `dev` H2/Compose vs `prod` external PostgreSQL with `sslmode=verify-full` |
| **DB Roles (10 vars)** | `{USER,PATIENT,HOSPITAL,CARETAKER,HEALTH}_SERVICE_DB_PASSWORD`, `{...}_MIGRATOR_DB_PASSWORD` | Separate runtime DML vs Flyway migration credentials |
| **JWT & Supabase** | `JWT_SECRET` (>=32 random bytes), `JWT_EXPIRATION_MS`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_JWT_AUDIENCE` | Token signing/verification & federated Supabase claim validation |
| **Gemini & AI** | `GEMINI_API_KEY`, `GEMINI_MODEL`, `SMARTCARE_ENVIRONMENT`, `SMARTCARE_PORTAL_DB`, `SMARTCARE_UPLOAD_DIR`, `SMARTCARE_SEED_ENABLED` | AI enrichment & runtime isolation (`production` forbids demo seeding) |
| **Gateway & CORS** | `GATEWAY_MAX_REQUEST_BYTES`, `GATEWAY_MAX_RESPONSE_BYTES`, `CORS_ALLOWED_ORIGINS`, `*_PORT`, `*_URL`, `VITE_*` | Proxy payload limits, origin allowlist, internal URLs, Vite client build config |
