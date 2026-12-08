# SmartCare Testing & Verification Record

This document records test execution results, live end-to-end API verification, responsive browser captures, and current testing boundaries observed in this workspace.

---

## 1. Automated Test Suites

### 1.1 Python AI & Operational Portal Service (`ai-service`)

- **Command:** `cd ai-service && PYTHONPATH=. pytest -v`
- **Framework:** `pytest 9.1.1` on Python `3.14.10` (`FastAPI TestClient`)
- **Result:** **15 passed, 1 warning in 1.62s** (`ai-service/tests/test_ai_service.py`)
- **Covered Cases:**
  1. `test_health_and_ml_leave_one_out_accuracy` — verifies `/health` telemetry and leave-one-out classifier evaluation
  2. `test_symptom_analysis_headache_recommends_neurologist` — checks symptom categorization & neurologist routing
  3. `test_symptom_analysis_red_flag_chest_pain_triggers_urgent` — checks urgent red-flag escalation logic
  4. `test_report_analysis_parses_biomarkers_and_flags_abnormal` — verifies lab biomarker extraction & reference flagging
  5. `test_report_upload_supports_flate_pdf_stream` — verifies FlateDecode PDF parsing
  6. `test_voice_intent_navigation_and_symptom_extraction` — verifies browser transcript intent normalization (`/symptom-check`, `/find-care`, etc.)
  7. `test_classifier_top1_and_top2_benchmark` — verifies top-1 (`0.9318`) and top-2 (`0.9773`) accuracy across `44` samples
  8. `test_osm_overpass_element_parser_normalizes_hospitals` — verifies Overpass element normalization and node/way/relation ID offsets
  9. `test_osm_geocode_endpoint_fallback_when_offline` — verifies offline fallback geocoding
  10. `test_portal_health_articles_and_support_requests` — verifies SQLite health guide queries & support ticket creation
  11. `test_geolocate_fallback_and_unauthenticated_portal_rejection` — verifies neutral offline geo prompt & `401` enforcement on caretaker endpoints
  12. `test_doctor_portal_and_admin_report_store` — verifies Doctor profile/slots/consultations & Admin telemetry aggregation
  13. `test_negation_guard_parenthetical_labs_and_caretaker_permissions` — verifies `"no chest pain"` negation guard, parenthetical lab names (`HbA1c`, `Vitamin D`), and strict caretaker permission enforcement
  14. `test_nominatim_poi_parser_handles_ways_and_clinics` — verifies Nominatim fallback hospital/clinic parsing and unique negative ID generation
  15. `test_global_validation_and_http_exception_shape` — verifies global FastAPI `422` `fieldErrors` and `401` JSON exception envelopes

### 1.2 Frontend Build & UI Test Suite (`frontend`)

- **Build Command:** `cd frontend && npm run build` (`tsc -b && vite build`)
- **Build Result:** **Passed in 5.61s** (zero TypeScript errors, 1,639 modules transformed, lazy chunks split cleanly for `CaretakerPages` `14.16 kB`, `DoctorPages` `28.28 kB`, and `AdminPages` `50.04 kB`; largest JS chunk `442.93 kB` / `121.25 kB` gzip).
- **Test Command:** `cd frontend && npm test` (`vitest run`)
- **Test Framework:** Vitest `v3.2.7` + React Testing Library (`jsdom`) with mocked `fetch` responses
- **Result:** **16 passed (16) in 10.39s** (`src/test/App.test.tsx`)
- **Covered Scenarios:**
  1. Dedicated Minimal Landing Page (`/`): Hero heading (`Healthcare clarity in one calm place.`), portal launch CTA (`Open SmartCare Portal`), `Create Account` button, 3 clean pillar highlights, and bottom footer navigation (`About SmartCare`, `How It Works`, `Help & Support`, legal links).
  2. Public Find Care (`/find-care`): Automatic Live Location detection without Bengaluru bias, category chips (`24/7 Emergency`, etc.), Interactive OpenStreetMap region (synthetic `Proximity Radar` removed), and specialty `<option>` rendering.
  3. Guided Symptom Check (`/symptom-check`): step-1 empty validation alert, quick category symptom chip selection (`Throbbing migraine headache`), and instant red-flag emergency banner.
  4. Lab Report Sample Loader & Login Password Toggle (`/reports`, `/login`): sample CBC/lipid text injection and password show/hide toggle.
  5. RBAC Enforcement: unauthenticated `/dashboard` redirect to `/login`; signed-in `PATIENT` blocked on `/admin` (`Access Restricted` -> `/dashboard`).
  6. Admin User Management (`/admin/users`): renders role-categorized accounts with locked roles (no role-change dropdown) and Add New User form for `ADMIN`.
  7. Registration Password Validation & Disclaimer Route (`/register` -> `/medical-disclaimer`).
  8. Caretaker Portal Workspace (`/caretaker/dashboard`): renders consented connected patients (`Arun Kumar`) for `CAREGIVER`.
  9. Doctor Portal Workspace (`/doctor/dashboard`): renders Clinician Desk & patient triage queue for `DOCTOR` (without patient-only tools) and blocks `PATIENT`.
  10. Admin Detailed Reports (`/admin/reports`): renders role composition metrics, AI triage telemetry, and CSV export.
  11. Symptom Check Details Input: verifies typing full multi-character descriptions in Step 2 without losing state after the first character.
  12. Caretaker Shared Patient View (`/caretaker/patients`): resolves connected patient summary without hardcoded ID and triggers `Generate AI Care Brief`.
  13. Settings Phone Hydration & Diet Goal Input (`/settings`, `/health-tracking`): verifies `phoneNumber` hydration and free typing/clearing on daily calorie target.
  14. Dedicated 404 Page (`NotFoundPage`): displays attempted path badge for guests and role-aware `Return to Portal` link for signed-in users.
  15. Global React `ErrorBoundary`: catches rendering exceptions, displays `role="alert"`, and recovers cleanly on reset (`Try Again`).
  16. Auth Expiry & API Network Normalization: clears expired JWT tokens cleanly with session notice on `/login` and normalizes fetch failures into `ApiError` (`status: 0`, `isNetworkError: true`).

---

## 2. Live Full-Stack Verification (`start-local.sh`)

Verified end-to-end against live running services (`:5173` Vite proxy, `:8080` API Gateway, `:8081–:8085` Java microservices, `:8000` FastAPI `ai-service`):

- `GET /api/v1/gateway/status` -> `gateway: UP`, all 6 upstream microservices `UP`
- `GET /api/v1/ai/health` -> `gemini_configured: true`, `ml_benchmark: { samples: 44.0, top1_accuracy: 0.9318, top2_accuracy: 0.9773 }`
- Auth Logins (`POST /api/v1/auth/login`) -> `200 OK` across all 4 roles (`arun@smartcare.health`, `meera.caregiver@smartcare.health`, `dr.kavya@smartcare.health`, `admin@smartcare.health`)
- `GET /api/v1/ai/locations/geolocate` -> resolved live location (`Gingee, Tamil Nadu`, `200 OK`)
- `GET /api/v1/ai/locations/geocode?q=Mumbai` -> `200 OK` (`Mumbai, Mumbai Suburban District, Maharashtra, India`)
- `GET /api/v1/ai/locations/nearby-hospitals?lat=19.076&lng=72.8777&radiusKm=15` -> returned **36 named OpenStreetMap hospitals and clinics** (`200 OK`)
- `POST /api/v1/ai/symptoms/clarify` & `POST /api/v1/ai/symptoms/analyze` -> `200 OK` with live `google-gemini` / `google-gemini+ml-triage` (`Pulmonologist`, `MODERATE`) and resilient TF-IDF fallback under transient upstream `503`
- `POST /api/v1/ai/reports/analyze` (multipart PDF upload via both `:5173` and `:8080` Gateway) -> `200 OK` (`google-gemini+clinical-parser`)
- `POST /api/v1/ai/diet/analyze-meal` -> `200 OK` (`google-gemini-nutrition`, `520` kcal estimate)
- `POST /api/v1/ai/portal/doctor/triage-brief` (`DOCTOR` token) -> `200 OK` (`google-gemini+clinical-brief`)
- `POST /api/v1/ai/portal/caretaker/care-brief` (`CAREGIVER` token) -> `200 OK` (`google-gemini+caretaker-brief`)
- `POST /api/v1/sos/trigger` + `PATCH /api/v1/sos/{id}/status?status=RESOLVED` (`201` -> `200 RESOLVED` via Vite/`caretaker-service` & `POST /api/v1/ai/portal/sos/{id}/status` fallback)
- `GET /api/v1/ai/portal/admin/reports` (`ADMIN` token) -> `200 OK` with AI telemetry breakdown

---

## 3. Responsive & Visual Inspection (`firefox --headless`)

Inspected fresh headless Firefox screenshots on both desktop (`1440x900`) and mobile (`390x844`):

- **Landing Page (`/`):** Minimal centered hero (`Healthcare clarity in one calm place.`), pill-shaped `Open SmartCare Portal` & `Create Account` actions, 3 clean highlight cards, minimal header without workspace clutter, and zero leaked developer/service strings on desktop (`1440x900`) and mobile (`390x844`).
- **Find Care (`/find-care`):** OpenStreetMap tiles aligned cleanly with street labels and zoom controls; category pills and live location trigger render cleanly without overlapping or clipped inputs.
- **Symptom Assessment (`/symptom-check`) & Login (`/login`):** Symptom category pills and tap-to-fill suggestions stack cleanly on mobile (`390x844`); portal switcher tabs (`Patient`, `Caretaker`, `Admin`) render cleanly with zero dev credential hints.

---

## 4. Known Boundaries

- **Java Compilation / Maven Tests:** `mvn` and `javac` are not installed on host, so Java `.jar` artifacts remained unmodified and `mvn test` could not run locally. Operational portal persistence endpoints (caregiver invitations, health articles, custom providers, preferences, support tickets, and audit trail) run from `ai-service` SQLite storage (`ai-service/data/smartcare_portal.db`) proxied seamlessly through `api-gateway`.
