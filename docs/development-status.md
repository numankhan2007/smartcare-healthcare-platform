# SmartCare Development Status & Traceability

**Audit refresh:** December 9, 2026
**Repository Branch:** `feat/smartcare-full-platform`

Feature statuses below summarize the prior implementation review; they were not
all revalidated during the December 9 audit. Current test execution evidence is
maintained in [testing.md](testing.md). The frontend suite and production build
passed in this audit. Java checks were blocked because the Maven wrapper could
not download Maven in the restricted network environment, and the AI suite did
not complete within the 45-second audit timeout.

---

## 1. Status Taxonomy

- **Tested** — Implemented, wired across API boundaries, and verified via automated tests or live full-stack requests.
- **Integrated** — Wired in the frontend and backed by live microservice or portal persistence endpoints.
- **Blocked (Tooling)** — The current environment cannot download the Maven wrapper distribution, so Java compilation and tests were not verified in this audit.

---

## 2. Feature & Module Status Matrix

| Domain / Area | Feature / Route | Status | Service Backing & Notes |
| --- | --- | --- | --- |
| **Landing & Portal Entry** | Landing Page (`/`), Direct Portal Access (`Patient`, `Caretaker`, `Admin`), Header Navigation | **Tested** | `HomePage.tsx`, `PublicLayout.tsx` + live published guides |
| **Live Location & Map Discovery** | Find Care (`/find-care`), Use Live Location (GPS + IP fallback + reverse geocode), Care Category Chips, OpenStreetMap & Proximity Radar, Provider Detail (`/find-care/:id`) | **Tested** | `hospital-service` + `ai-service` (`geolocate`, `reverse`, `nearby-hospitals`, `portal/providers`) |
| **Health Library & Support** | Help & Health Library (`/help`), Support Request Form | **Tested** | SQLite `health_articles` & `support_requests` (`ai-service`) |
| **Authentication & Recovery** | Login (`/login`) with Portal Tabs, Register (`/register`), Change Password (`/settings`), Support Recovery (`/forgot-password`, `/reset-password`) | **Tested** | `user-service` (`/auth/login`, `/register`, `/change-password`) + tracked recovery ticket workflow (`support_requests`) |
| **Guided Symptom Assessment** | 5-Step Assessment (`/symptom-check`) with Category Quick-Fill & Urgent Red-Flag Banner | **Tested** | `ai-service` (`/symptoms/analyze`) + `patient-service` assessment history + snapshot sync |
| **Medical Report Clarity** | Report Analyzer (`/reports`) with Report Category Templates & File Upload | **Tested** | `ai-service` (`/reports/analyze`, `/reports/analyze-text`) |
| **Patient Health Profile & Nutrition** | Profile (`/profile`) & Diet Tracker (`/health-tracking`) with Categorized Selectors & Presets | **Integrated** | `patient-service` (`/patients/me/profile`), `health-service` (`/diet/*`), `portal/patient-snapshot` |
| **Patient Caretaker Roster & SOS** | Caretakers (`/caretakers`) with Relationship Categories, SOS Presets, Live Portal Invitations | **Integrated** | `caretaker-service` (`/caretakers`, `/sos/*`) + `portal/invitations` |
| **Patient Settings & History** | Notification Preferences, Default Search Radius, Deletion Request (`/settings`), Assessment History (`/history`) | **Tested** | `user-service` + `patient-service` + SQLite `user_preferences` & `support_requests` |
| **Caretaker Portal** | Caretaker Dashboard (`/caretaker/dashboard`), Consented Patient View (`/caretaker/patients/:id`), Accept/Decline Invitations (`/caretaker/invitations`), Caretaker Settings | **Tested** | Verified `CAREGIVER` token RBAC + SQLite `caretaker_invitations` & `patient_snapshots` |
| **Administrator Portal** | Overview (`/admin`), User Management & Support Tickets (`/admin/users`), Provider Directory CRUD (`/admin/providers`), Health Content Publishing (`/admin/health-content`), AI Monitoring (`/admin/ai-monitoring`), Live Audit Logs (`/admin/audit-logs`) | **Tested** | `user-service`, `hospital-service`, `api-gateway`, and SQLite portal governance endpoints (`ai-service`) |
| **Java Microservice Compilation** | Rebuilding `.java` files locally | **Blocked (Tooling)** | Maven wrapper download from Maven Central failed in the restricted environment; no Java pass is claimed |
