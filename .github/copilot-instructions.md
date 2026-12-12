# SmartCare Repository Instructions for GitHub Copilot

## Architecture & Ports
- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite (`http://localhost:5173`). Vite dev proxy in `frontend/vite.config.ts` routes `/api/v1/*` calls to local microservices and normalizes same-origin `Origin` headers to prevent false CORS errors on `localhost` / `127.0.0.1` / LAN hosts.
- **API Gateway (`backend/api-gateway`)**: Spring Boot on `:8080`. `GatewayConfig.java` uses `HttpClient.Version.HTTP_1_1` (mandatory so cleartext proxies to Python FastAPI do not send `Upgrade: h2c`).
- **Java 17 Microservices (`backend/*`)**:
  - `user-service` (`:8081`, schema `user_service`)
  - `patient-service` (`:8082`, schema `patient_service`)
  - `hospital-service` (`:8083`, schema `hospital_service`)
  - `caretaker-service` (`:8084`, schema `caretaker_service`)
  - `health-service` (`:8085`, schema `health_service`)
- **AI & Portal Service (`ai-service/`)**: Python FastAPI on `:8000` (always run uvicorn with `--http h11`). Uses SQLite (`ai-service/data/smartcare_portal.db`) for portal workflows and optional Gemini / SMTP integrations.
- **Database**: Supabase PostgreSQL 17.12 with schema-per-service + Flyway (`backend/*/src/main/resources/db/migration/`). Direct `db.*.supabase.co` hosts are IPv6-only; if a Windows ISP lacks IPv6, switch `DB_URL` / `DB_HOST` in `.env` to Supabase Session Pooler (IPv4+IPv6).

## Running on Windows (VS Code)
- **Backend (Java services + AI service):** `.\start-backend.bat` (or VS Code `Terminal -> Run Task -> SmartCare: Start Backend (Windows)`).
- **Frontend (React + Vite):** `.\start-frontend.bat` (or VS Code `Terminal -> Run Task -> SmartCare: Start Frontend (Windows)`).
- Never delete `.env` or commit `.env`, `.env.*`, `*.jar`, `node_modules/`, `.venv/`, or `logs/`.

## Safety, Privacy & Coding Rules
- Keep secrets only in `.env` (never in tracked files, `.env.example`, or `frontend/`).
- Never fabricate clinical diagnoses, provider verification badges, or real-time hospital availability.
- Preserve existing auth & consent checks (caretakers only read patient scopes explicitly consented in `ACCEPTED` connections; unverified doctors cannot claim triage cases).
- After editing frontend code, run `cd frontend && npm test && npx tsc --noEmit && npm run build`.
- After editing `ai-service`, run `cd ai-service && .\.venv\Scripts\python -m pytest tests/test_ai_service.py -v`.
- After editing Java files, rebuild JARs with `cd backend && .\mvnw.cmd -B package` (requires JDK 17+).
