# SmartCare Hosting Guide — Vercel (Frontend) + Render (Backend) + Supabase (PostgreSQL)

This guide covers deploying SmartCare across:
- **Database:** Supabase Managed PostgreSQL
- **Backend + AI:** Render (`render.yaml` Blueprint)
- **Frontend:** Vercel (`frontend/vercel.json`)

---

## 1. Supabase PostgreSQL Setup

1. **Create schemas cleanly:**
   Open **Supabase Dashboard -> SQL Editor** and execute [`database/01_init_schemas.sql`](../database/01_init_schemas.sql) so the service-owned schemas (`user_service`, `patient_service`, `hospital_service`, `caretaker_service`, `health_service`) exist before startup.
2. **Clean any old seed/dummy data (if upgrading an existing DB):**
   Run [`database/cleanup_seed_data.sql`](../database/cleanup_seed_data.sql) in SQL Editor.
3. **Copy IPv4-compatible Session Pooler connection details:**
   - Do **not** use the direct `db.<ref>.supabase.co:5432` host from Render (direct Supabase DB hosts are IPv6-only unless IPv4 add-on is enabled).
   - In **Supabase -> Connect -> Connection string -> Session pooler** (port **5432**):
     - `DB_HOST`: `aws-0-<your-region>.pooler.supabase.com`
     - `DB_PORT`: `5432`
     - `DB_NAME`: `postgres`
     - `DB_USERNAME`: `postgres.<your-project-ref>` (or dedicated least-privilege roles provisioned via `database/02_create_service_roles.sh`)
     - `DB_PASSWORD`: your Supabase database password (pass raw password directly in Render env vars—no URL-encoding needed for separate `DB_PASSWORD`)
4. **Download Supabase SSL Root CA (for strict `sslmode=verify-full`):**
   - In **Supabase -> Database -> Settings -> SSL Configuration**, download the CA certificate (`prod-ca-2021.crt`).

---

## 2. Render Backend Deployment

### Option A: Blueprint Deploy (Recommended — `render.yaml`)
1. Push your branch to GitHub (never commit `.env` or certificates).
2. In **Render Dashboard -> New -> Blueprint**, connect the GitHub repository (Render detects [`render.yaml`](../render.yaml)).
3. On each of the 5 Java database services (`smartcare-user-service`, `smartcare-patient-service`, `smartcare-hospital-service`, `smartcare-caretaker-service`, `smartcare-health-service`), add a **Secret File**:
   - **Filename:** `postgres-ca` (Render mounts it at `/etc/secrets/postgres-ca`, matching `DB_SSL_ROOT_CERT=/etc/secrets/postgres-ca`)
   - **Contents:** paste the PEM contents of `prod-ca-2021.crt`.
4. Fill in the `sync: false` secrets in the `smartcare-shared-config` environment group & service env vars:
   - `JWT_SECRET`: random >=32-char secret (`openssl rand -base64 48`)
   - `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD` (Session Pooler values above)
   - `CORS_ALLOWED_ORIGINS`: initially `http://localhost:5173`, then add your Vercel URL (`https://your-app.vercel.app,https://*.vercel.app`) once Vercel deploys
   - `SMTP_HOST`, `SMTP_PORT` (`465`), `SMTP_USE_SSL` (`true`), `SMTP_USERNAME`, `SMTP_PASSWORD` (16-char Gmail App Password), `SMTP_FROM` on both `smartcare-user-service` (registration/reset OTPs) and `smartcare-ai-service` (SOS/invitation/support emails)
   - `GEMINI_API_KEY` on `smartcare-ai-service`
5. Wait for all 7 services to report green health checks (`/actuator/health`, `/health`, `/api/v1/gateway/status`), and copy the public URL of `smartcare-api-gateway` (e.g. `https://smartcare-api-gateway.onrender.com`).

> **Note if adapting for Render Free Tier (`plan: free`):**
> Render Free Web Services cannot receive inbound private-network traffic (`type: pserv`), lack persistent disks, and sleep after 15 minutes of inactivity. If switching `render.yaml` services from `type: pserv` + `plan: starter` to `type: web` + `plan: free`:
> 1. Remove `disk:` on `smartcare-ai-service` (SQLite/uploaded media on free tier will reset on service restart/redeploy).
> 2. Replace `fromService` variables on `smartcare-api-gateway` and `smartcare-ai-service` with each target service's public `https://<service>.onrender.com` URL.
> 3. Keep `GATEWAY_READ_TIMEOUT_SECONDS=60` and frontend `VITE_API_TIMEOUT_MS=45000` so cold-start wakeups complete.

---

## 3. Vercel Frontend Deployment

1. In **Vercel Dashboard -> Add New Project**, import your GitHub repository.
2. Set **Root Directory** to `frontend` (Vercel automatically reads [`frontend/vercel.json`](../frontend/vercel.json) for SPA client routing rewrites and security headers).
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Add **Environment Variables**:
   - `VITE_API_BASE_URL` = `https://smartcare-api-gateway.onrender.com` *(no trailing slash)*
   - `VITE_API_TIMEOUT_MS` = `45000`
4. Deploy and copy your assigned Vercel domain (e.g. `https://smartcare-healthcare.vercel.app`).
5. Go back to Render `smartcare-shared-config` -> update `CORS_ALLOWED_ORIGINS` to include your exact Vercel domain (and `https://*.vercel.app` for preview deployments), then redeploy/restart services if needed.

---

## 4. Post-Deploy Smoke Checklist

1. `GET https://<render-gateway>/api/v1/gateway/status` returns `200` with `"gateway":"UP"` and all 6 services `"UP"`.
2. Open your Vercel domain `/register`, request a 6-digit email OTP, verify real inbox delivery, complete signup, and sign in.
3. Confirm the notification bell shows **`Live`** (authenticated SSE stream open through `https://<render-gateway>/api/v1/ai/portal/stream`).
4. Refresh `/dashboard`, `/find-care`, and `/forgot-password` directly in the browser address bar to verify `vercel.json` SPA rewrites work with zero 404s.
