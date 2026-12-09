# 02 — Windows Setup, Verified Download Links & Hosting Guide

Use this step-by-step guide on **Windows 10 / Windows 11** to install every required tool from official vendor pages, run SmartCare locally, verify all tests, and prepare cloud hosting.

---

## 1. Official Windows Download Links (Verified)

Install all of the following on Windows (or via `winget` in PowerShell):

| Tool | Required Version / Purpose | Official Website Download Link | Windows `winget` Command (Optional) |
| --- | --- | --- | --- |
| **Git for Windows** | Git + Git Bash (`bash` needed for `.sh` scripts) | [https://gitforwindows.org/](https://gitforwindows.org/) or [https://git-scm.com/download/win](https://git-scm.com/download/win) | `winget install --id Git.Git -e` |
| **Eclipse Temurin JDK 17** | Required to compile & test Spring Boot Java 17 backend (`.msi` Windows x64) | [https://adoptium.net/](https://adoptium.net/) (choose **Temurin 17 LTS**, Windows x64) | `winget install --id EclipseAdoptium.Temurin.17.JDK -e` |
| **Node.js 22 LTS** | Frontend React + Vite + Vitest toolchain | [https://nodejs.org/](https://nodejs.org/) (choose **LTS** Windows installer) | `winget install --id OpenJS.NodeJS.LTS -e` |
| **Python 3.12** | AI FastAPI service (matches `ai-service/Dockerfile` `3.12-slim`) | [https://www.python.org/downloads/windows/](https://www.python.org/downloads/windows/) (check *"Add Python to PATH"*) | `winget install --id Python.Python.3.12 -e` |
| **Docker Desktop** | Required to run the full PostgreSQL 16 + Compose stack cleanly on Windows | [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/) | `winget install --id Docker.DockerDesktop -e` |
| **PostgreSQL 16** | Optional local native DB tools (`psql`, `pgAdmin`) if running outside Docker | [https://www.postgresql.org/download/windows/](https://www.postgresql.org/download/windows/) | `winget install --id PostgreSQL.PostgreSQL.16 -e` |
| **GitHub CLI (`gh`)** | Manage PRs, Actions CI logs, branch protection & secrets | [https://cli.github.com/](https://cli.github.com/) | `winget install --id GitHub.cli -e` |

### Useful Hosting / Cloud Platform Docs
- **Supabase (Managed PostgreSQL / Optional Auth):** [https://supabase.com/](https://supabase.com/) | Docs: [https://supabase.com/docs](https://supabase.com/docs)
- **Cloudflare Tunnel (`cloudflared`) / Zero Trust (Optional Edge Tunnel):** [https://github.com/cloudflare/cloudflared/releases](https://github.com/cloudflare/cloudflared/releases)
- **WinGet (Windows Package Manager):** Pre-installed on Windows 10/11 — docs: [https://learn.microsoft.com/en-us/windows/package-manager/winget/](https://learn.microsoft.com/en-us/windows/package-manager/winget/)

> **Important Windows Checks After Installing:** Open a **new** PowerShell window and confirm versions:
> ```powershell
> git --version
> java -version       # Expect OpenJDK 17.x (Temurin-17)
> javac -version      # Expect javac 17.x
> node -v             # Expect v22.x
> python --version    # Expect Python 3.12.x
> docker compose version
> ```

---

## 2. Clone & Configure Environment (Windows PowerShell)

```powershell
git clone https://github.com/numankhan2007/smartcare-healthcare-platform.git
cd smartcare-healthcare-platform
git checkout feat/smartcare-v2

Copy-Item .env.example .env
```

Open `.env` in your editor and fill in **unique random values** (never commit `.env`):
1. Generate a 48-byte Base64 `JWT_SECRET` in PowerShell or Git Bash:
   ```powershell
   # In PowerShell (.NET crypto):
   $bytes = New-Object byte[] 48
   [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
   [Convert]::ToBase64String($bytes)
   ```
2. Set `DB_PASSWORD`, all five runtime DB passwords (`USER_SERVICE_DB_PASSWORD`, etc.), and all five migrator DB passwords (`USER_SERVICE_MIGRATOR_DB_PASSWORD`, etc.).
3. Optional: add your own `GEMINI_API_KEY` (leave blank to run local ML triage & baseline mode cleanly). Keep `SMARTCARE_SEED_ENABLED=false`.

---

## 3. Run Automated Tests Locally (Windows)

```powershell
# 1. Build & test all 6 Java 17 microservices + gateway (using Maven wrapper)
cd backend
.\mvnw.cmd -B verify

# 2. Test Python 3.12 AI & portal service (using hash-locked requirements)
cd ..\ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --require-hashes -r requirements.txt
$env:PYTHONPATH = "."
pytest -v
deactivate

# 3. Typecheck, test, and build React frontend
cd ..\frontend
npm ci
npm test
npx tsc --noEmit
npm run build
```

---

## 4. Run Full Stack Locally via Docker Desktop (Recommended)

Docker Desktop runs PostgreSQL 16, executes `database/01_init_schemas.sql` + `database/02_create_service_roles.sh`, runs Flyway migrations per service, starts all 6 Java services + FastAPI `ai-service`, and serves the frontend:

```powershell
# Start full PostgreSQL-backed stack
docker compose up --build

# Check gateway + service health once containers are healthy:
# http://localhost:8080/api/v1/gateway/status
# Frontend URL: http://localhost:5173 (or :3000 via Compose frontend container)
```

> **Note on First Run:** Register fresh users at `/register` (`PATIENT` role). Because dummy auto-seeding is disabled by default (`SMARTCARE_SEED_ENABLED=false`), no sample passwords exist automatically. To create an `ADMIN` / `DOCTOR` / `CAREGIVER` during staging setup, promote or provision roles intentionally through database admin tooling or an administrative bootstrap process.

---

## 5. Production Hosting Blueprint

SmartCare is designed around a **single public gateway + static SPA + private services + external TLS PostgreSQL** model:

1. **Managed PostgreSQL 16 Database:**
   - Provision PostgreSQL 16 (e.g., AWS RDS, Google Cloud SQL, Azure PostgreSQL, Neon, or Supabase Dedicated DB with TLS verification).
   - Enable automated daily backups + point-in-time recovery (PITR), and download the provider's **Root CA PEM certificate**.
   - Run `database/01_init_schemas.sql` and `database/02_create_service_roles.sh` (from Git Bash or Linux/CI runner) against the clean database before starting application containers.
2. **Production Container Deployment (`docker-compose.prod.yml` or Kubernetes/ECS/Cloud Run):**
   - Set `SPRING_PROFILES_ACTIVE=prod`, `SMARTCARE_ENVIRONMENT=production`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_CA_CERT_FILE=/path/to/ca.pem`.
   - Deploy `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d` behind a **TLS reverse proxy / WAF** (Nginx, Caddy, Cloudflare, AWS ALB) terminating HTTPS on port `443` -> internal `api-gateway:8080`.
   - Set `CORS_ALLOWED_ORIGINS=https://your-domain.com` strictly to your real HTTPS origin.
3. **Static Frontend (`frontend/dist/`):**
   - Build `frontend` with `VITE_API_BASE_URL=https://api.your-domain.com` (or same-origin `/api` reverse proxy — strongly recommended for ADR 0001 cookie security!) and host on Cloudflare Pages, Vercel, Netlify, S3+CloudFront, or the Nginx container behind HTTPS.
4. **Do NOT Launch Real Patients Yet Until Completing Section 3:**
   - Read [`03_REMAINING_TASKS_AND_PRODUCTION_CHECKLIST.md`](03_REMAINING_TASKS_AND_PRODUCTION_CHECKLIST.md) carefully before accepting real patient traffic!
