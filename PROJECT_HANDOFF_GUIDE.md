# SmartCare — Master Project Handoff Guide (A to Z)

**Repository:** `https://github.com/numankhan2007/smartcare-healthcare-platform.git`
**Current Branch:** `feat/smartcare-v2`
**Purpose of this Document:** Complete technical transfer guide for a new developer (on **Windows 10/11**) and their AI coding assistant to understand everything already built in SmartCare, install all required tools, run locally, finish the remaining production/security tasks, and host the website safely.

---

## Welcome (Read First — Human + AI Assistant)

1. **If you are the friend taking over SmartCare on Windows:** Start with [Part 2: Windows Tool Downloads & Local Setup](docs/handoff/02_WINDOWS_INSTALL_LINKS_AND_HOSTING_GUIDE.md), install the tools from the verified official links, clone/pull `feat/smartcare-v2`, create your `.env` from [`.env.example`](.env.example), and run the local tests first.
2. **If you are using an AI coding assistant to finish & host SmartCare:** Paste the full onboarding prompt inside [Part 4: AI Assistant Onboarding Prompt & Interview Checklist](docs/handoff/04_AI_ASSISTANT_INTERVIEW_PROMPT.md). It instructs your AI to read these files first and **ask you a structured set of hosting, database, domain, security, API, and legal questions** so nothing is guessed or misconfigured.

---

## Handoff Pack Index (`docs/handoff/`)

| Document | What It Covers (A to Z) | Link |
| --- | --- | --- |
| **1. Architecture & Codebase Map** | Every folder, microservice, port, Gateway route, Java entity, Flyway migration, PostgreSQL role, AI FastAPI endpoint, SQLite table, React page, and environment variable | [`docs/handoff/01_ARCHITECTURE_AND_CODEBASE_A_TO_Z.md`](docs/handoff/01_ARCHITECTURE_AND_CODEBASE_A_TO_Z.md) |
| **2. Windows Install Links & Hosting Guide** | Official Windows download links (Git, Temurin JDK 17, Node.js LTS, Python 3.12, Docker Desktop, PostgreSQL, GitHub CLI, Cloudflare/Supabase), PowerShell commands, Compose deployment, and cloud hosting blueprint | [`docs/handoff/02_WINDOWS_INSTALL_LINKS_AND_HOSTING_GUIDE.md`](docs/handoff/02_WINDOWS_INSTALL_LINKS_AND_HOSTING_GUIDE.md) |
| **3. Remaining Tasks & Production Checklist** | Honest status of what works right now vs. every remaining engineering, CI, security (`ADR 0001`), migration, notification/SMS, verification, and compliance task before real patient launch | [`docs/handoff/03_REMAINING_TASKS_AND_PRODUCTION_CHECKLIST.md`](docs/handoff/03_REMAINING_TASKS_AND_PRODUCTION_CHECKLIST.md) |
| **4. AI Prompt & Hosting Interview** | Ready-to-use prompt telling your friend's AI assistant to ask detailed clarifying questions and follow strict safety/testing rules during completion and hosting | [`docs/handoff/04_AI_ASSISTANT_INTERVIEW_PROMPT.md`](docs/handoff/04_AI_ASSISTANT_INTERVIEW_PROMPT.md) |

---

## 30-Second Honest Reality Check

- **What IS Working & Verified:**
  - Role-separated **React 19 + TypeScript + Vite SPA** (Public Landing + Login/Register, Patient, Caretaker, Doctor, and Admin portals), verified with **25/25 Vitest unit/UI tests**, TypeScript check (`tsc --noEmit`), and Vite production build (`npm run build`).
  - **Python 3.12 FastAPI AI & Portal Service** (ML symptom triage classifier + red-flag warnings, local text/PDF lab parser, OpenStreetMap Nominatim/Overpass hospital discovery, caretaker invitations/consents/briefs, doctor profiles/schedules/triage consultations, notification feed, and admin audit logs), verified with **38/38 pytest tests** on hash-locked dependencies (`pip install --require-hashes`).
  - **6 Spring Boot 4.2.0 / Java 17 Microservices + Flyway + PostgreSQL 16 Schemas & Least-Privilege Roles** + **Hardened GitHub Actions CI & Supply-Chain Workflows** (configured for Temurin 17, PostgreSQL 16 integration, CodeQL including Python, Trivy, `pip-audit`, `npm audit`, CycloneDX SBOMs, and artifact build provenance).
- **What MUST Happen Before Live Production Hosting:**
  1. Push changes on `feat/smartcare-v2` (or merge PR) and verify **Backend CI**, **Security & Supply Chain**, and **CodeQL** pass cleanly on GitHub Actions.
  2. Configure GitHub branch protection & required status checks on `main` (see [`docs/repository-settings.md`](docs/repository-settings.md)).
  3. Finalize & implement [`docs/adr/0001-authentication-and-session-architecture.md`](docs/adr/0001-authentication-and-session-architecture.md) (same-origin `HttpOnly`/`Secure` cookies + CSRF, refresh/logout revocation, verified email/phone linking, password recovery, privileged MFA).
  4. Migrate SQLite portal tables (`ai-service/app/portal_store.py`) to managed PostgreSQL/object storage, wire real SMS/email delivery (replacing `SOS deliveryStatus: NOT_SENT`), wire external provider/doctor credential verification, run backup/restore drills, and obtain clinical & legal/DPDP review.
