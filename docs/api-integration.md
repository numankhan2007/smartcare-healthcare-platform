# SmartCare API Integration Matrix

All frontend traffic routes through `api-gateway` (`/api/v1/**`). No direct service URLs or credentials exist in frontend code.

## 1. Integrated Backend Contracts (Implemented)

| Domain | Service | Method & Path | Auth Required | Frontend Usage |
| --- | --- | --- | --- | --- |
| Gateway Health | `api-gateway` | `GET /api/v1/gateway/status` | Public | `/admin`, `/admin/ai-monitoring` |
| Authentication | `user-service` | `POST /api/v1/auth/login` | Public | `/login` |
| Registration | `user-service` | `POST /api/v1/auth/register` | Public | `/register` (creates `PATIENT` role) |
| Password Update | `user-service` | `POST /api/v1/auth/change-password` | Authenticated | `/settings` |
| Current User | `user-service` | `GET /api/v1/users/me` | Authenticated | Session hydration (`AuthContext`) |
| Profile Identity | `user-service` | `PUT /api/v1/users/{id}` | Owner / `ADMIN` | `/settings` |
| Admin Users | `user-service` | `GET /api/v1/admin/users?page=&size=`, `PUT /api/v1/users/{id}/role`, `DELETE /api/v1/users/{id}` | `ADMIN` | `/admin`, `/admin/users` (routed through `api-gateway` `/api/v1/admin/**`) |
| Health Profile | `patient-service` | `GET /api/v1/patients/me/profile`, `PUT /api/v1/patients/me/profile`, `GET /api/v1/patients/{userId}/profile` (`PATIENT` owner or `ADMIN` only; `DOCTOR` denied) | Authenticated | `/profile`, symptom/calorie prefill |
| Symptom History | `patient-service` | `GET /api/v1/patients/me/assessments`, `POST /api/v1/patients/me/assessments` | Authenticated | `/symptom-check`, `/assessment/:id`, `/history`, `/dashboard` |
| Facility Search | `hospital-service` | `GET /api/v1/hospitals`, `GET /api/v1/hospitals/{id}` | Public backend API (`Find Care` UI requires sign-in) | `/find-care`, `/find-care/:id` |
| Doctor Search | `hospital-service` | `GET /api/v1/doctors`, `GET /api/v1/doctors/specializations` | Public backend API | `/find-care`, `/find-care/:id` |
| Caregivers | `caretaker-service` | `GET/POST/DELETE /api/v1/caretakers` | Authenticated (`PATIENT` owner) | `/caretakers` |
| SOS Alerts | `caretaker-service` | `GET /api/v1/sos`, `POST /api/v1/sos/trigger` (`deliveryStatus: NOT_SENT`), `PATCH /api/v1/sos/{id}/status` | Authenticated (`PATIENT` owner) | `/caretakers` |
| Diet Tracking | `health-service` | `GET /api/v1/diet/estimate`, `GET/POST/DELETE /api/v1/diet/meals`, `GET /api/v1/diet/summary` | Authenticated (`estimate` public) | `/health-tracking`, `/dashboard` |
| AI Triage & Voice | `ai-service` | `POST /api/v1/ai/symptoms/analyze`, `POST /api/v1/ai/voice/intent` | Public | `/symptom-check` |
| Lab Report Parser | `ai-service` | `POST /api/v1/ai/reports/analyze`, `POST /api/v1/ai/reports/analyze-text` | Authenticated `PATIENT` (Bearer token forwarded) | `/reports` (local parsing of text/PDF only; standalone image OCR and Gemini PHI calls are disabled) |
| Portal Consent & Workflows | `ai-service` | `/api/v1/ai/portal/*` (invitations, consent scopes, caretaker brief, patient snapshot, doctor profile/slots/consultations, health content, pending providers, audit logs, notifications) | Authenticated (`PATIENT`/`CAREGIVER`/`DOCTOR`/`ADMIN` per route) | `/caretakers`, `/caretaker/*`, `/doctor/*`, `/admin/*`, `/notifications` |
| OSM Geolocation | `ai-service` | `GET /api/v1/ai/locations/geocode`, `GET /api/v1/ai/locations/nearby-hospitals` | Public | `/find-care` |
| AI Telemetry | `ai-service` | `GET /api/v1/ai/metrics`, `GET /health` | Public / Proxy | `/admin/ai-monitoring` |

## 2. Missing Backend Contracts (Explicitly Tracked — Not Fabricated)

| Requested Feature | Target Route(s) | Responsible Service | Current Reality / Frontend Handling |
| --- | --- | --- | --- |
| Password recovery & account verification | `/forgot-password`, `/reset-password`, `/verify-account` | `user-service` | No email/OTP recovery endpoints exist; pages explain self-service recovery is unavailable and show password change inside `/settings`. |
| Patient self-delete | `/settings` | `user-service` | `DELETE /api/v1/users/{id}` requires `ADMIN`; patient deletion creates a tracked support ticket in `ai-service` SQLite store (`user_preferences` stores notification settings). |
| Caretaker invitations & patient consent views (SQLite transitional) | `/caretaker/dashboard`, `/caretaker/patients/:id`, `/caretaker/invitations` | `ai-service` (`portal_store`) + `caretaker-service` | Enforced in `ai-service` SQLite store (`PATIENT` consent grants/revocations); migration to an authoritative relational consent service remains open. `patient-service` strictly permits owner or `ADMIN` only. |
| Verified provider onboarding & credential workflow | `/admin/providers` | `ai-service` + `hospital-service` | New `/api/v1/ai/portal/providers` submissions start as `PENDING_REVIEW` (`verified: false`) and are hidden from public Find Care until verified by an external workflow. |
| Production durability & KMS audit trail | `/admin/health-content`, `/admin/audit-logs` | `ai-service` SQLite -> PostgreSQL | Operational CMS/audit logs currently persist in `ai-service` SQLite volume; PostgreSQL migration + tamper-resistant archival remain open before production. |
| Real outbound SMS/email SOS dispatch | `/caretakers` | `caretaker-service` | SOS alerts save to `sos_alerts` (`deliveryStatus: NOT_SENT`); external SMS/email gateway integration is not configured. |
