# SmartCare Application Routes

## Public Routes (`PublicLayout`)
- `/` — Public Home overview, services, how it works, safety commitments
- `/about` — SmartCare problem statement, solution scope, AI limitations
- `/find-care` — Hospital & specialist search (OpenStreetMap + Proximity Radar)
- `/find-care/:id` — Provider details, verified address, phone, directions
- `/help` — User guide, FAQs, emergency guidance, accessibility note
- `/login`, `/register` — Account sign-in & patient registration
- `/forgot-password`, `/reset-password`, `/verify-account` — Self-service account lifecycle status views
- `/privacy`, `/terms`, `/medical-disclaimer` — Platform privacy, terms, clinical disclaimers

## Patient Routes (`PatientLayout` — Authenticated)
- `/dashboard` — Patient dashboard greeting, primary actions, recent history
- `/symptom-check` — Guided multi-step symptom assessment & urgent red-flag escalation
- `/assessment/:id` — Structured preliminary assessment result & specialist handoff
- `/profile` — Patient health profile management
- `/caretakers` — Registered caregiver management (15–75 eligibility, consent) & SOS alerts
- `/health-tracking` — Meal logging, nutrient estimation, daily calorie summary
- `/reports` — Medical lab report parser & session report history
- `/history` — Past symptom assessments & lab report history
- `/settings` — Account profile, password change (`POST /api/v1/auth/change-password`), privacy controls

## Caretaker Routes (`CaretakerLayout` — Role `CAREGIVER` or `ADMIN`)
- `/caretaker/dashboard` — Connected patient overview & contract status
- `/caretaker/patients/:id` — Permission-scoped patient view
- `/caretaker/invitations` — Pending & accepted invitation status
- `/caretaker/settings` — Caretaker profile & password settings

## Administrator Routes (`AdminLayout` — Role `ADMIN`)
- `/admin` — Live service health overview (`gateway`, `users`, `hospitals`, `ai-service`)
- `/admin/users` — Live user directory, role updates, user removal
- `/admin/providers` — Verified facility & specialist directory inspection
- `/admin/health-content` — Health content clinical review workflow status
- `/admin/ai-monitoring` — Live `ai-service` availability & ML benchmark telemetry
- `/admin/audit-logs` — Security audit contract overview
