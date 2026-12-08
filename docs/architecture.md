# SmartCare Technical Architecture Assessment

## 1. Repository & Stack Baseline

SmartCare is organized as a multi-service healthcare navigation and patient support platform:

| Component | Technology | Runtime Port | Data Store / Behavior |
| --- | --- | --- | --- |
| `frontend` | React 19, TypeScript, Vite, Tailwind CSS v4, Leaflet, Lucide | `5173` | SPA communicating exclusively via API Gateway (`VITE_API_BASE_URL` or Vite `/api/v1` proxy) |
| `api-gateway` | Java 17, Spring Boot `4.2.0` (`GatewayProxyController`) | `8080` | Reverse proxy routing `/api/v1/**` across services + `/api/v1/gateway/status` |
| `user-service` | Java 17, Spring Boot, Spring Security, BCrypt, JJWT | `8081` | `user_service` schema (PostgreSQL `prod` / H2 `dev`), seeded demo accounts in `dev` |
| `patient-service` | Java 17, Spring Boot, Data JPA, Security | `8082` | `patient_service` schema: medical profiles & symptom assessment history |
| `hospital-service` | Java 17, Spring Boot, Data JPA, Haversine search | `8083` | `hospital_service` schema: seeded sample facilities/doctors in `dev` |
| `caretaker-service` | Java 17, Spring Boot, Data JPA | `8084` | `caretaker_service` schema: patient-managed caregiver registry & SOS alerts |
| `health-service` | Java 17, Spring Boot, Data JPA | `8085` | `health_service` schema: meal logs, rule-based macro estimator, daily summary |
| `ai-service` | Python FastAPI, NumPy/TF-IDF triage, report parser, OSM proxy | `8000` | Optional `GEMINI_API_KEY`; deterministic local ML & OSM Nominatim/Overpass fallback |

## 2. Boundary Principles

- **Zero Direct DB Access from Browser:** Frontend never stores DB credentials or queries PostgreSQL/H2 directly.
- **Role-Based UI Separation:** Dedicated shells (`PublicLayout`, `PatientLayout`, `CaretakerLayout`, `AdminLayout`) separate public visitors, patients, caretakers, and administrators. Backend JWT/Spring Security remains the security boundary.
- **Clinical Safety Controls:** Preliminary triage includes deterministic red-flag emergency escalation before any optional Gemini enrichment. No screen diagnoses conditions, prescribes treatment, or fabricates provider availability.
- **Environment Constraints (`dev` vs `prod`):** Local runs in `dev` profile use ephemeral in-memory H2 databases and seeded sample hospitals/users (`SmartCare@123`). Production deployments must configure PostgreSQL (`database/01_init_schemas.sql`), strong `JWT_SECRET`, HTTPS, and verified provider datasets.
