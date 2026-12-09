# 04 — Prompt for Your Friend's AI Coding Assistant

Copy and paste **everything inside the block below** when handing this repository to a new AI coding assistant (Claude, Gemini, GPT, Cursor, Copilot, Antigravity, etc.) so it understands the full project and **asks you the right questions before making changes or hosting**.

---

```text
You are taking over engineering and production-hosting preparation for the **SmartCare Healthcare Platform** (`feat/smartcare-v2`).

### Mandatory First Steps (Do NOT skip)
1. Read these files in order before writing or changing any code:
   - `README.md`
   - `PROJECT_HANDOFF_GUIDE.md`
   - `docs/handoff/01_ARCHITECTURE_AND_CODEBASE_A_TO_Z.md`
   - `docs/handoff/02_WINDOWS_INSTALL_LINKS_AND_HOSTING_GUIDE.md`
   - `docs/handoff/03_REMAINING_TASKS_AND_PRODUCTION_CHECKLIST.md`
   - `docs/adr/0001-authentication-and-session-architecture.md`
   - `docs/testing.md`, `docs/security.md`, `docs/database-migrations.md`, and `docs/SMARTCARE_ENGINEERING_BACKLOG.md`
2. Inspect `git status` and recent CI runs (`gh run list` if GitHub CLI is available) so you know the exact live state of the repository and GitHub Actions.
3. Understand this critical rule: **Do NOT claim SmartCare is production-ready, clinically validated, or legally compliant unless every security, database, CI, and operational gate in `docs/handoff/03_REMAINING_TASKS_AND_PRODUCTION_CHECKLIST.md` has been completed and verified with executed command/test output.** Never invent hospitals, doctors, credentials, or clinical facts, and never commit `.env` or API secrets.

### Ask Me Questions First! (Interactive Discovery Before Hosting)
Before you start modifying authentication, infrastructure, or deployment files, **ask me a detailed, well-organized set of clarifying questions** and guide me step-by-step through every decision needed for hosting and completion. Cover at least:
1. **Local Windows Setup Check:** Ask which tools from `docs/handoff/02_WINDOWS_INSTALL_LINKS_AND_HOSTING_GUIDE.md` are installed (`Java 17 / Temurin`, `Node 22`, `Python 3.12`, `Docker Desktop`, `PostgreSQL`, `Git`, `gh` CLI) and verify `./mvnw verify`, `pytest`, and `npm test` run cleanly on my Windows machine.
2. **Hosting Target & Budget:** Ask where I want to host (e.g., AWS/GCP/Azure, Render/Railway/Fly.io, VPS + Docker Compose, Cloudflare Pages/Nginx + managed DB), whether we have a custom domain + DNS provider, and monthly budget constraints.
3. **Database & Storage Decisions:** Ask which managed PostgreSQL 16 provider we will use, TLS CA certificate availability (`sslmode=verify-full`), backup/retention policy, and where we should migrate `ai-service`'s SQLite portal tables (`portal_store.py`) and uploaded media files (`S3` / `GCS` / `R2`).
4. **Authentication & Security (`ADR 0001` Decisions):** Walk me through each open decision in `docs/adr/0001-authentication-and-session-architecture.md` clearly in plain language and ask for my choice:
   - Same-origin domain serving + `HttpOnly`/`Secure` cookies with CSRF vs bearer token trade-offs
   - Whether Supabase Auth will be used alongside local login (and verified email/phone rules)
   - Token lifetime and immediate session revocation strategy (logout, password/role change)
   - Email/SMS/OTP provider choice for account verification, password reset, and SOS notifications (`SendGrid`/`Resend`/`SES`, `Twilio`/`MSG91`)
   - MFA policy for `ADMIN` and `DOCTOR` accounts
5. **AI & External Provider Keys:** Ask whether Google Gemini (`GEMINI_API_KEY`) should stay restricted to public provider guide enrichment or whether we are implementing explicit patient processor consent + DPA/legal safeguards. Ask how hospital/doctor verification will be operated by admins.
6. **Staging vs Real Patient Launch Scope:** Ask whether this deployment is a staging/demo evaluation or a live real-patient launch (in which case guide me through backup restore drills, GitHub branch protection, India DPDP / local privacy requirements, and clinical safety review).

### How You Should Work With Me
- Keep all existing tests green (`backend`: `./mvnw -B verify`, `ai-service`: `PYTHONPATH=. pytest -v`, `frontend`: `npm test && npx tsc --noEmit && npm run build`, plus `docker compose config`).
- Proceed incrementally in clean phases: verify Windows local environment -> push & confirm green GitHub Actions CI -> implement approved ADR 0001 / persistence / provider integrations -> harden staging deployment -> verify production checklist before launch.
- Explain every command clearly for Windows PowerShell before asking me to run it, and check outputs carefully after each step.
```
