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
| Admin Users | `user-service` | `GET /api/v1/users`, `PUT /api/v1/users/{id}/role`, `DELETE /api/v1/users/{id}` | `ADMIN` | `/admin`, `/admin/users` |
| Health Profile | `patient-service` | `GET /api/v1/patients/me/profile`, `PUT /api/v1/patients/me/profile` | Authenticated | `/profile`, symptom/calorie prefill |
| Symptom History | `patient-service` | `GET /api/v1/patients/me/assessments`, `POST /api/v1/patients/me/assessments` | Authenticated | `/symptom-check`, `/assessment/:id`, `/history`, `/dashboard` |
| Facility Search | `hospital-service` | `GET /api/v1/hospitals`, `GET /api/v1/hospitals/{id}` | Public | `/find-care`, `/find-care/:id` |
| Doctor Search | `hospital-service` | `GET /api/v1/doctors`, `GET /api/v1/doctors/specializations` | Public | `/find-care`, `/find-care/:id` |
| Caregivers | `caretaker-service` | `GET/POST/DELETE /api/v1/caretakers` | Authenticated (`PATIENT` owner) | `/caretakers` |
| SOS Alerts | `caretaker-service` | `GET /api/v1/sos`, `POST /api/v1/sos/trigger`, `PATCH /api/v1/sos/{id}/status` | Authenticated (`PATIENT` owner) | `/caretakers` |
| Diet Tracking | `health-service` | `GET /api/v1/diet/estimate`, `GET/POST/DELETE /api/v1/diet/meals`, `GET /api/v1/diet/summary` | Authenticated (`estimate` public) | `/health-tracking`, `/dashboard` |
| AI Triage & Voice | `ai-service` | `POST /api/v1/ai/symptoms/analyze`, `POST /api/v1/ai/voice/intent` | Public | `/symptom-check` |
| Lab Report Parser | `ai-service` | `POST /api/v1/ai/reports/analyze`, `POST /api/v1/ai/reports/analyze-text` | Public | `/reports` (results saved in client session storage) |
| OSM Geolocation | `ai-service` | `GET /api/v1/ai/locations/geocode`, `GET /api/v1/ai/locations/nearby-hospitals` | Public | `/find-care` |
| AI Telemetry | `ai-service` | `GET /api/v1/ai/metrics`, `GET /health` | Public / Proxy | `/admin/ai-monitoring` |

## 2. Missing Backend Contracts (Explicitly Tracked — Not Fabricated)

| Requested Feature | Target Route(s) | Responsible Service | Current Reality / Frontend Handling |
| --- | --- | --- | --- |
| Password recovery & account verification | `/forgot-password`, `/reset-password`, `/verify-account` | `user-service` | No email/OTP recovery endpoints exist; pages explain self-service recovery is unavailable and show password change inside `/settings`. |
| Patient self-delete & notification prefs | `/settings` | `user-service` | `DELETE /api/v1/users/{id}` requires `ADMIN`; preference persistence is unavailable and clearly indicated. |
| Caretaker invitations & patient consent views | `/caretaker/dashboard`, `/caretaker/patients/:id`, `/caretaker/invitations` | `caretaker-service`, `patient-service` | `patient-service` currently permits `ADMIN`, `DOCTOR`, or owner only (`CAREGIVER` denied); `caretaker-service` scopes solely by `patientUserId`. Screens disclose this contract gap honestly without mock patient records. |
| Provider admin CRUD & verification metadata | `/admin/providers` | `hospital-service` | Only read endpoints exist (`GET /hospitals`, `GET /doctors`). Admin view lists live providers read-only and notes missing write/verification APIs. |
| Health CMS & immutable audit logs | `/admin/health-content`, `/admin/audit-logs` | Dedicated CMS / Gateway Audit | No backend tables or APIs exist yet; admin views state missing backend persistence rather than inventing logs. |
| Real outbound SMS/email SOS dispatch | `/caretakers` | `caretaker-service` | SOS alerts save to `sos_alerts` DB table cleanly; external SMS/email gateway integration is not configured. |
