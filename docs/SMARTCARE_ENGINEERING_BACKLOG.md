# SmartCare Engineering Backlog

**Audit & verification update:** 2026-12-09 (uncommitted Phase B–G worktree atop `feat/smartcare-v2` `9e069de5d366bd3faef615cc0b59a7af9040daa9`)

**Status:** Living implementation backlog. Seven phases are defined. Phase A is complete. Phases B–F have source, migration, and CI/security automation implementations ready in the working tree, with local verification complete for AI (`38/38` pytest tests), frontend (`25/25` Vitest tests, `tsc`, Vite build), Compose/YAML/hash-lock configs, and `pom.xml`/bash checks. Java compilation/tests (`./mvnw -B verify` under Temurin 17), `postgres-integration`, CodeQL (`python`/`java-kotlin`/`javascript-typescript`), and Trivy/`pip-audit`/SBOM/provenance CI jobs require pushing changes to run on GitHub Actions. Phase G production-readiness blockers are recorded below and in [docs/testing.md](testing.md) and [docs/security.md](security.md).

### Phase checkpoint

| Phase | Scope | Current state |
|---|---|---|
| A | Audit and technical plan | **Complete**: repository audit and prioritized backlog recorded. |
| B | Configuration fixes | **Implemented; Java CI pending**: profiles, Hibernate `validate`, isolated `test` DB config, PostgreSQL `verify-full` production TLS, and `api-gateway` bounded request/response limits + traversal checks + `/api/v1/admin/**` routing are in place; Java execution remains blocked locally without JDK 17 `javac`. |
| C | User Service | **Implemented; Java CI pending**: bounded pagination, `ErrorResponse` Problem Details + `RequestCorrelationFilter`, `OpenApiConfiguration`, `USER_SERVICE_API.md`, and Spring Boot 4.2 test compile fixes (`UserServiceApplicationTests`, `UserServiceTest`) are ready; Maven `verify` awaits Temurin 17 CI. |
| D | Security foundation | **P0/P1 source fixes implemented & AI/UI verified; ADR 0001 open**: doctor profile-by-id access denied, unverified providers/doctors hidden from public listings & triage queue claiming, SOS `NOT_SENT` truthfulness enforced, AI `NameError`/SQLite lock/`DEFAULT_DB_PATH` isolation/`upload_portal_media` RBAC fixed, frontend Bearer forwarding & `AssessmentResultPage` hook crash fixed. Full ADR 0001 token lifecycle/revocation/cookies/MFA/verified contact require product decisions before rollout. |
| E | Database and testing | **Implemented; PostgreSQL CI pending**: versioned Flyway `V1`/`V2` schemas matching JPA entities, separate runtime DML vs migrator roles, `HospitalServiceIntegrationTests` seed fix, and PostgreSQL CI job configured; PostgreSQL CI execution, backup/restore drills, and populated-DB migration rehearsal remain unverified locally. |
| F | Engineering automation | **Implemented; CI execution & repo settings pending**: SHA-pinned actions on Node 24-safe versions, Python 3.12 lock alignment, CodeQL Python addition (`codeql.yml`), `security.yml` (`pip-audit`, `npm audit`, Trivy vuln/secret/misconfig/container scans, CycloneDX SBOMs, `attest-build-provenance`), hardened `ai-service/Dockerfile`, and `docker-compose*.yml` checks passed locally; live CI run & GitHub branch protection rules require admin/push authorization. |
| G | Final audit | **Complete (assessment recorded)**: post-edit checks run locally across frontend, AI, Compose, YAML/XML, bash, and `git diff --check`; exact production-readiness gaps and external dependencies documented cleanly in [docs/testing.md](testing.md) and [docs/development-status.md](development-status.md). |

**Scope:** Read-only review of the checked-out source, configuration, tests and deployment files. This document is the only file created for this audit. The pre-existing deletion of `Screenshot_20261208_224109.png` was left untouched.

## How to read this backlog

Priority describes delivery order: **P0** contain a current safety/privacy/security exposure; **P1** establish trustworthy core workflows and data; **P2** complete near-term product capabilities; **P3** expand the clinical platform; **P4** scale and optimize. Severity describes consequence: **Critical**, **High**, **Medium**, or **Low**. Effort uses **XS** (<2 engineer-days), **S** (2–5 days), **M** (1–3 weeks), **L** (3–6 weeks), or **XL** (6+ weeks) for one small team, including implementation and focused regression coverage; estimates exclude external procurement, legal review and long migrations. “Confirmed” means the behavior is visible in source; it does not imply that an external exploit or production incident was observed. Runtime deployment topology, access policies, and legal applicability require environment-specific validation.

The backlog separates confirmed defects from product gaps and risks. Each task includes code evidence or explicit gap scope, affected modules, intended contract/data changes, security considerations, dependencies, tests, acceptance checks and rollback. Proposed API paths are target contracts; adapt them to the deployed gateway conventions before implementation and publish versioned OpenAPI schemas.

## Executive assessment

SmartCare is a multi-service application: a React SPA, Spring Boot gateway and domain services, a FastAPI AI/portal service, PostgreSQL schemas, and a SQLite-backed portal store. The current product has useful login, patient/caregiver/doctor/admin areas, provider discovery, symptom/report analysis, basic health logging, appointments/consultations, caregiver links, and an SOS flow. Several of these flows currently cross service boundaries without a single authoritative consent, identity, or persistence model.

The first release gate should close the confirmed patient-data authorization paths, remove demo patient/provider data from production startup, and make SOS delivery claims truthful. In parallel, protect durable data and replace shared database superuser access. After those controls, establish verified identity and provider workflows, explicit consent and audit records, then build dependable scheduling and notification delivery. Do not present the current directory or AI output as clinically verified or the SOS feature as emergency dispatch.

The confirmed-defect register contains **11 items**: 2 Critical, 8 High, and 1 Medium. Roadmap tasks: **P0 9**, **P1 8**, **P2 7**, **P3 3**, **P4 1** (28 total; BUG-11 remediation is included in OPS-01). Separate roadmap items cover missing capabilities and architectural risks; those are not counted as confirmed defects.

### Verification evidence & blockers (updated 2026-12-09)

- Baseline commit `9e069de5d366bd3faef615cc0b59a7af9040daa9` previously failed CI run `48238900073` in `hospital-service` (`HospitalServiceIntegrationTests`); fixes in the current worktree address that failure plus `UserServiceApplicationTests`, `UserServiceTest`, and gateway `/api/v1/admin/**` routing.
- Frontend verification passed after final edits: **25/25** Vitest tests, `tsc --noEmit`, and Vite production build (`npm run build`).
- AI service verification passed after final edits: **38/38** pytest tests (0 warnings) under both Python 3.12.13 (hash-locked install matching `ai-service/Dockerfile`, 1.41s) and Python 3.14.10 (1.57s), plus `python -m compileall -q app tests`.
- Infrastructure/config verification passed after final edits: `docker compose config --quiet` (base + prod overlay), `bash -n database/02_create_service_roles.sh`, XML parse of all `pom.xml` files, YAML validation across `.github/workflows/*.yml` and `.github/security/*.yaml`, `requirements.txt` hash-lock format verification (33 packages, 693 sha256 hashes), and `git diff --check`.
- Java Maven compilation/tests (`./mvnw -B verify`), PostgreSQL integration CI, live Docker builds, Trivy/pip-audit/CodeQL/provenance CI execution, backup/restore drills, GitHub branch protection (`main` and `feat/smartcare-v2` currently return 404 unprotected), ADR 0001 policy decisions, external email/SMS/provider workflows, and legal/clinical reviews remain unverified or externally dependent. No claim of legal, clinical, or regulatory compliance is made.

## Current implementation assessment

This inventory distinguishes an implemented screen/API from a complete, reliable workflow. “Present” does not mean production-ready.

| Area | Observed implementation | Assessment / evidence gap |
|---|---|---|
| Frontend structure and routing | React app with public marketing/auth pages and patient, caregiver, doctor and admin route areas; most app routes pass through `RequireAuth` and role layouts (`frontend/src/App.tsx:145-219`). | Client guards improve navigation but are not authorization. No repository evidence establishes complete keyboard/screen-reader coverage, responsive behavior across all portals, or a usable offline mode; include automated accessibility and manual device review in release testing. |
| Authentication and browser session | Auth context loads `/api/v1/users/me`, stores access token/user data in browser `localStorage`, parses expiration client-side and clears session (`frontend/src/context/AuthContext.tsx:16-17,40-94,119-146`). | No first-party email/mobile verification, OTP, passkey, MFA, refresh-session lifecycle, device/session revocation or suspicious-login workflow was verified. Supabase exchange claim validation requires environment-aware verification. |
| API integration and forms | Central fetch wrappers and service-specific methods live in `frontend/src/lib/api.ts`; UI includes symptom/report forms and portal actions. | Static TypeScript casts do not validate runtime payloads. Audit each form for server-side bounds, duplicate-submit handling, field-level errors, loading/empty/error states, keyboard labels and recovery after network loss; this review did not certify every individual form. |
| State and notifications | `NotificationContext` requests notifications and polls `/notifications` every 15 seconds (`frontend/src/context/NotificationContext.tsx:63-109`); browser notification permission is handled in the client. | This is foreground polling/browser notification, not durable push, a server delivery receipt, or reliable background delivery. |
| API Gateway | Spring gateway proxies requests to domain services; request body is buffered by `readAllBytes()` (`backend/api-gateway/src/main/java/com/smartcare/gateway/controller/GatewayProxyController.java:70-75`). | No edge deployment or bounded body/timeout policy could be confirmed. Service ports and PostgreSQL are published in Compose; production network exposure must be checked. |
| User Service | Owns account registration/login and JWT issuance; tokens carry role claims and services validate signed tokens. | Current source does not provide the full verification/recovery/MFA/session revocation lifecycle. Supabase issuer/audience/verified-email configuration is unverified and should be treated as a risk to validate, not a proven account takeover. |
| Patient Service | Patient profile and symptom/assessment APIs; profile route permits a doctor role path without assignment checks (BUG-03). | No complete longitudinal EMR, clinician-authored diagnosis/prescription model or patient-controlled record sharing was verified. Client-submitted assessment values need provenance labeling. |
| Hospital Service | Public provider/hospital search backed by relational entities and a startup seeder. | Seeder can populate sample providers by default (BUG-10). No credential-evidence/reverification or provider data-freshness lifecycle was verified. |
| Caretaker Service | Caregiver records and SOS alert persistence/status APIs. | Alert persistence exists; caregiver dispatch and caregiver acknowledgement do not (BUG-08/09). Location sharing, escalation, delivery failure and emergency service dispatch were not verified. |
| Health Service | Diet/meal tracking endpoints with authenticated user identity and owner checks. | Nutrition logging exists; medication/lifestyle adherence, robust range/date policies, longitudinal trends and clinician review were not verified. |
| Python AI/portal service | FastAPI exposes symptom, report, diet/voice, provider, patient/caregiver, doctor/admin and notification-related routes in `ai-service/app/main.py`; Gemini integration is in `ai-service/app/gemini_client.py`; SQLite access is in `ai-service/app/portal_store.py`. | Several PHI-bearing routes lack auth/consent context (BUG-04); SQLite owns data also represented elsewhere; startup fixtures, invite transitions, patient identity and triage assignment need remediation. No independently validated clinical model evaluation or failure-rate evidence was found. |
| PostgreSQL and migrations | `database/01_init_schemas.sql` initializes schemas/tables; Java production settings validate schemas, dev uses ORM update. | No versioned migration framework/history or documented rollback/restore was found. Compose has no PostgreSQL named data volume (BUG-11). |
| CI, dependency and image controls | `.github/workflows/backend-ci.yml`, `.github/workflows/codeql.yml`, `.github/dependabot.yml`, frontend lockfile and Maven wrapper exist. | Presence alone does not prove branch protection, full integration coverage, protected deployment approvals, SBOM/signing, Python hash lock, or test-required release artifacts. `backend/Dockerfile.service` uses `-DskipTests`; `ai-service/requirements.txt` has broad version ranges. Validate actual repository settings and workflow results before release. |
| Encryption, audit and recovery | JWT signing and database persistence are present in code. | Deployment TLS, encryption-at-rest keys, tamper-resistant audit, backup cadence, point-in-time recovery and successful restore drills could not be confirmed. Treat as launch gates, not presumed available controls. |

### Healthcare journey coverage

| Domain | Current state observed | Backlog direction |
|---|---|---|
| A. Identity/authentication | Patient registration/login and role areas exist; additional clinical/lab/pharmacy roles and verification lifecycle are not complete. | ID-01, ID-02; add nurse/lab/pharmacist roles only when the corresponding authorized workflows exist. MFA/passkeys are staged after verified identity and session revocation. |
| B. Patient management | Basic profile, symptom/assessment history and caregiver snapshots exist across services. | CONSENT-01, ARCH-03, CLIN-01; add emergency contacts, export/correction/deletion and canonical longitudinal records. |
| C. Doctor management | Doctor portal/profile/slot/triage concepts exist, but identity and medical registration are not validated end-to-end. | ID-02, BOOK-01, CLIN-01; no clinical privilege based on self-entered specialty alone. |
| D. Hospitals/providers | Search and seed/admin provider flows exist. | BUG-10 and ID-02; add provenance, freshness, opening hours/emergency capability and verified navigation coordinates. |
| E. Appointments | Consultation/slot records and specialty flows exist, but they do not prove atomic slot reservation, confirmation, cancellation or synchronization. | BOOK-01 and NOTIFY-01. Waiting lists/reminders follow only after transactional booking and delivery state. |
| F. Medical records | Profile/assessment data and uploaded media/report analysis exist; no complete versioned EMR and sharing lifecycle verified. | CLIN-01, AI-01. Add clinical provenance and immutable correction history before broad record sharing. |
| G. Prescriptions/medications | No complete digital prescription, pharmacist, medication adherence or refill workflow verified. | CLIN-02 after clinician verification and records. |
| H. Laboratories | No test catalog/order/sample/result/review lifecycle verified. | CLIN-02; laboratory accounts and verified organizations must be modeled before reports are accepted as clinically authoritative. |
| I. Telemedicine | No appointment-bound video, waiting room, call state or post-consult completion flow verified. | COMMS-01 using a managed provider, short-lived tokens and explicit recording policy. |
| J. Patient/doctor communication | In-app notification data and browser notification behavior exist; secure conversation/message delivery was not verified. | NOTIFY-01 and COMMS-01. |
| K. Caregiver/family | Invitations, scopes, caregiver listing and snapshots exist, with consent transition and field leakage defects. | BUG-02/05/07 and CONSENT-01; expiry, revocation and audit must be authoritative. |
| L. Emergency/SOS | Alert persistence exists; external dispatch and caregiver ack are missing; current notification count is misleading. | BUG-08/09; add location only with explicit platform permission and a tested retention policy. Clearly distinguish caregiver alert from public emergency services. |
| M. Nutrition/health tracking | Meal/diet tracking endpoints/UI and AI diet support exist. | ARCH-02, AI-01; validate numeric/date bounds and label estimated values; medication tracking belongs in CLIN-02. |
| N. AI-assisted healthcare | Symptom triage, report, voice and diet endpoints plus Gemini integration exist. | BUG-04, AI-01; establish dataset/model evaluation, red-flag validation, human oversight, provenance, privacy controls and fail-safe fallback before clinical reliance. |

## Real-time capability assessment

| Capability | Current evidence | Classification | Required design |
|---|---|---|---|
| WebSocket | No WebSocket endpoint or connection lifecycle found in reviewed app/service files. | Not verified/present. | Do not add unless bidirectional low-latency use cases justify operational complexity; messaging may use WebSocket later. |
| Server-Sent Events | No SSE endpoint found. | Absent in repository evidence. | Optional one-way live status stream for notification/appointment changes; reconnect with event IDs and authorization recheck. |
| Browser Web Push | Browser notification permission/UI only; no service-worker push subscription or server push sender verified. | Browser-only foreground notification, not Web Push. | Add service-worker subscription lifecycle after consent/preferences, endpoint revocation and delivery tracking. |
| Email delivery | No configured delivery adapter/provider proof found. | Not verified. | External provider account, sender-domain verification, templates, suppression handling and delivery callbacks required. |
| SMS delivery | No configured SMS provider or dispatch worker found. | Not verified. | External provider account, sender/template/registration requirements, consent, rate/cost controls and delivery callbacks required. |
| OTP | No first-party OTP challenge/verification delivery lifecycle verified. | Not verified. | ID-01 plus provider integration, expiration, one-time use, attempt limits and anti-enumeration. |
| Appointment availability | Slots/consultation data exists in Python portal; no demonstrated atomic reservation or live synchronization contract. | Stored data, not proven real time. | BOOK-01 transaction/unique slot, outbox event and optional SSE update; clients re-fetch authoritative availability. |
| Patient-doctor messaging | No conversation/message persistence and delivery state verified. | Absent in reviewed evidence. | COMMS-01 with authorization, retention, attachment safety and delivery/read receipts. |
| SOS | Caretaker service saves alert rows; controller reports caregiver count but no dispatch; caregiver acknowledgment is unavailable. | Persisted but not delivered/acknowledged. | BUG-08/09; durable outbox, worker, provider retries, explicit delivery states, caregiver ack, escalation, audit and operational monitoring. |
| Caregiver updates | Notification list is polled by the frontend; no push/stream contract verified. | 15-second polling. | NOTIFY-01 with durable event history and optional SSE/Web Push. |
| Telemedicine/WebRTC | No appointment-bound media/session integration found. | Absent in reviewed evidence. | COMMS-01 with a managed WebRTC provider; avoid operating media servers until scale/cost justify it. |
| Background workers / Redis / broker | No durable notification worker, event broker or Redis-backed queue verified. | Absent in repository evidence. | Begin with PostgreSQL transactional outbox + worker. Add managed broker only when throughput/isolation metrics justify its operational cost. Redis is optional for cache/rate limits, never durable consent or notification state. |
| Retries, idempotency, delivery tracking | Frontend HTTP retries exist for API calls, but no durable server notification retry/outbox/delivery evidence. | Incomplete. | Persist idempotency keys and attempts; bounded backoff, dead-letter visibility and dedupe key; provider delivery receipts are separate from read/ack. |

## Security and privacy risk register beyond confirmed defects

These items are risks to validate; they are not claims of an observed exploit unless explicitly listed in the confirmed-defect table.

| ID | Classification | Evidence and verification needed | Planned treatment |
|---|---|---|---|
| RISK-01 | Suspected token/session risk | Java services accept signed role claims until JWT expiry; inspect all filters and account-change paths. Supabase exchange claim validation depends on actual issuer/audience configuration. | ID-01: short-lived sessions, issuer/audience validation, revocation/versioning, MFA for privileged roles, role-change invalidation. Do not claim external token forgery without a configured test. |
| RISK-02 | Public media exposure | `ai-service/app/main.py:1359-1400` permits any authenticated upload, while media GET returns public cache headers. Determine whether every uploaded media type is intended to be a public profile image and whether object IDs are guessable. | Restrict upload roles/ownership, separate public provider images from private documents, private object storage and signed access for health data, moderation, content scanning and cache policy. |
| RISK-03 | Unauthenticated support abuse | Support-request endpoint is public and no rate limiting was found in the handler. Verify edge controls and spam protections. | Add challenge/rate limiting, payload bounds, abuse monitoring and safe handling of contact details. |
| RISK-04 | Audit integrity | Portal audit records reside in mutable SQLite tables; application-admin access can potentially update/delete records. | Move security/clinical audit to restricted append-only storage with retention, tamper detection and monitored access. |
| RISK-05 | Cross-origin/browser protections | `backend/api-gateway` CORS configuration and deployment headers exist, but deployed origin policy, CSRF protection, CSP and cookie design are environment dependent. | Inventory allowed origins; deny wildcard credentialed CORS; add CSP, secure cookie/CSRF strategy if cookie auth is adopted, and security-header tests. |
| RISK-06 | Injection and upload abuse | No confirmed SQL injection was recorded in the reviewed parameterized SQLite/JPA paths; this does not prove all routes safe. Report and media uploads need complete MIME/signature/scan review. | Add static checks and adversarial tests for SQL/NoSQL injection, path traversal, polyglot files, decompression bombs, malware and oversized bodies. |
| RISK-07 | Shared operational privilege | Compose uses a common PostgreSQL credential and publishes internal ports (BUG-11/SEC-01). Runtime firewall/network policy is unknown. | Verify production exposure and adopt per-service least-privilege accounts before handling real patient records. |

## Recommended architecture and technology choices

Retain the existing React SPA, API Gateway, and domain services as a transition architecture. Do not add services just to mirror every feature. First establish one writer and contract for each entity, then split a module only when ownership, scaling, or isolation needs justify the cost.

| Component/choice | Why / current problem addressed | Cost and rollout decision |
|---|---|---|
| React SPA + typed API client + runtime schemas | Existing app and route model can remain; runtime validation addresses unsafe response casts and inconsistent service contracts. | Essential now; use generated OpenAPI clients or shared schemas, avoid replacing the frontend framework. |
| Public API Gateway/edge | Existing gateway centralizes routing; bounded input, auth context, rate limits and trace IDs close inconsistent edge controls. | Essential now; expose only gateway. Keep business authorization in owning services. |
| Central identity/session authority | Existing JWT roles lack full verification/revocation workflow. | Essential before clinical roles; use the existing user service if it can meet the controls, otherwise evaluate a managed OIDC provider. Avoid maintaining parallel identity stores. |
| Domain services | Existing user, patient, hospital, caretaker and health Java services are sensible initial ownership boundaries; AI/portal currently mixes business ownership. | Retain initially; re-home portal data by domain and remove duplicated authority. A notification/consent service may begin as a module before becoming a separately deployed service. |
| PostgreSQL as operational source of truth | Relational service data exists but Python SQLite duplicates relationships and Compose has no durable DB volume. | Essential; versioned migrations, service-owned schemas/roles, constraints, backups and restore tests. Do not share superuser credentials. |
| PostgreSQL transactional outbox + worker | Provides atomic event publication for SOS/booking notifications without dual-write loss. | Essential for reliable side effects; modest DB/worker operations cost. Start before a broker. |
| Managed queue/broker | Isolates high-volume/retried asynchronous events and consumers. | Delay until throughput, retention or consumer independence warrants it; adds cost, schema evolution, monitoring and replay operations. |
| Redis | Useful for ephemeral rate limits, short-lived caches and coordination. | Optional/delayed. Never authoritative for consent, clinical records, appointments or delivery history. Cache keys must include subject and revocation behavior. |
| Private object storage | Durable, scalable documents/images with lifecycle rules; local container files are ephemeral/public risk. | Essential before storing patient documents; account, KMS/encryption, lifecycle, malware scanning and signed URL configuration required. |
| SSE/Web Push | SSE supports one-way live UI updates; Web Push reaches offline browsers. | P2 after durable events. SSE is simpler than WebSocket for one-way status; Web Push needs service worker and subscription lifecycle. Both need auth/reconnect/revocation. |
| Email/SMS vendor | Needed for OTP, recovery and SOS/contact delivery; no provider is configured in repo evidence. | Requires external accounts, domain/sender verification, templates, data-processing review, billing, callbacks and delivery-failure operations. Choose provider after procurement/region/legal review. |
| Managed WebRTC | Avoids building media infrastructure and NAT traversal for telehealth. | P3; requires external account, short-lived tokens, data residency/recording review, moderation/operations, and fallback for failed calls. |
| Observability stack | Cross-service failures currently lack verified trace/SLO evidence. | Essential before real patient use; use OpenTelemetry-compatible traces/metrics/logs, PHI minimization, retention controls and on-call ownership. |
| FHIR-compatible resource mapping | Future interoperability with clinical systems; current repository lacks canonical longitudinal records. | Plan into CLIN-01/02; map to appropriate FHIR resources and terminology with clinical interoperability review. Do not force all internal tables into FHIR or claim conformance without validation. |
| CI/CD and signed artifacts | Existing workflows exist but test gating, Python reproducibility, SBOM and deployment gates are unverified. | Essential production gate; controlled dependency updates, integration tests, secret scans, SBOM and protected environments. |

## API contract proposals

All proposals use JSON over HTTPS, stable IDs, server-derived authenticated subject, request/trace IDs and a consistent error schema (Problem Details style). Version route contracts deliberately; do not trust client-provided email or role. Sensitive write endpoints require idempotency keys where retries can create duplicate effects. The owning service remains authoritative.

| Workflow | Contract proposal | Authorization/ownership | Validation and errors | Persistence/events |
|---|---|---|---|---|
| Verify/recover account | `POST /api/v1/auth/verification-challenges`, `/verify`, `/resend`; `POST /api/v1/auth/password/forgot`, `/reset`; `GET/DELETE /api/v1/auth/sessions` | Challenge bound to account/contact; no account-existence disclosure. Session list/delete requires current user; admin MFA for privileged actions. | One-time expiring code, attempt/resend throttles, password policy, stable `400/401/409/429` errors with no secret details. | Store challenge hash/expiry/attempts, verification timestamps, session `jti`/revocation/version and audit events; never store plaintext OTP. |
| Patient profile/records | `GET/PATCH /api/v1/patients/me/profile`; `GET /api/v1/patients/me/records`; `POST /api/v1/patients/me/records` | Patient ID derived from session. Clinician requires active care relationship, purpose, verified status and minimum fields. | Field allowlist, units/timezone/size limits, optimistic version; `403` for no relationship, `404` where concealment policy applies, `409` stale version. | Patient-owned canonical record, author/source, clinical/recorded times, version and immutable audit; event to notification only when appropriate. |
| Caregiver consent | `POST/GET /api/v1/patients/me/authorizations`; `PATCH /api/v1/patients/me/authorizations/{id}`; invitation respond endpoint | Patient creates/revokes; invited identity responds; caregiver access checks active scopes on each request. | Enumerated scopes/status transitions, expiry, unique invitation token hash, reject stale transitions and duplicate actions. | Versioned grant/revoke events, actor/time/purpose/scope, indexed grantee/status; outbox on changes. |
| Provider verification | `POST /api/v1/doctor-applications`; `GET /api/v1/doctor-applications/me`; restricted review/decision routes; `GET /api/v1/providers` | Applicant edits own draft; verified staff reviews; public search exposes only approved fields. | Validate jurisdiction/license format, evidence size/type, specialty codes, expiry and review reason; `409` duplicate active license. | Credential evidence in private object store, verification history, reviewer and expiry; never expose evidence publicly. |
| Availability/booking | `GET /api/v1/providers/{providerId}/slots?from=&to=`; `POST /api/v1/appointments`; `GET /api/v1/patients/me/appointments`; `POST /api/v1/appointments/{id}/cancel`; reschedule route | Patient self; caregiver only with booking scope; provider controls own slots; admin support audited. | UTC instants + IANA timezone, valid interval, idempotency key; atomic slot claim; `409 SLOT_UNAVAILABLE`, `422` validation, `403` unauthorized. | Slot/appointment transaction, unique active slot constraint/locking, audit/outbox; status events for reminders/UI. |
| SOS | `POST /api/v1/sos`; `GET /api/v1/patients/me/sos`; `POST /api/v1/sos/{id}/acknowledgements`; transition endpoint | Patient owner activates; authorized linked caregiver acknowledges; policy defines resolve/cancel; admin break-glass audited. | Idempotency key, optional consented location with accuracy/time/retention, state-machine validation; `202 QUEUED` never implies delivered. | SOS + outbox transaction; attempts/provider refs/ack actor/time; unique dedupe; retry/dead-letter and escalation state. |
| Notifications | `GET /api/v1/notifications`; `PATCH /api/v1/notifications/{id}` read state; optional `GET /api/v1/notifications/stream` SSE; subscription endpoints for push | Recipient only; endpoint owner only; recheck account/session on reconnect. | Pagination, event IDs/cursors, bounded payload; `410` revoked subscription, `429` rate limit. | Durable notification and delivery attempts separate from read state; outbox consumes domain events; dedupe key and expiry. |
| AI report analysis | Authenticated `POST /api/v1/ai/reports/analyze` multipart or text; `GET /api/v1/ai/assessments/{id}` | Patient self or explicitly authorized clinician; explicit processor-purpose consent required for external Gemini call. | Strict size/MIME/signature, allowlisted types, malware scan, timeouts, structured output; `413`, `415`, `422`, `429`, `502` stable errors. | Assessment provenance/model/prompt version, minimal retention, deletion relation, no raw content in logs; processing event status. |
| Messages/video | `POST /api/v1/conversations`; `GET/POST /api/v1/conversations/{id}/messages`; `POST /api/v1/appointments/{id}/video-session` | Active patient/provider relationship or appointment membership; recheck membership after revocation. | Attachment bounds/scanning, message rate limits, room token expiry and participant binding. | Durable message metadata, private files, delivery/read state, audit; no recording absent explicit consent/policy. |

## Database and migration proposals

These are logical data contracts, not SQL to apply directly. Final column types, service schema names and keys must be approved with repository entity/DTO inventory and production data shape. Cross-service foreign keys are not assumed when schemas/services have separate ownership; use stable IDs and contract-level referential checks.

| Entity proposal | Key constraints/indexes | Transaction, audit and retention |
|---|---|---|
| `auth_sessions`, `verification_challenges` | PK opaque ID; unique `jti`; indexes `(user_id, revoked_at, expires_at)` and `(contact_hash, purpose, expires_at)`; challenge hash only. | Revoke/rotate session atomically; expire challenge; retain security metadata only per approved schedule. |
| `patient_authorizations` + append-only `authorization_events` | Grant ID PK; stable patient/grantee IDs; scope/status/version; index `(patient_id,status,expires_at)` and `(grantee_id,status,expires_at)`; unique active invite token hash. | State transition and outbox in same transaction; prevent update from revoked to accepted; retain consent evidence per policy. |
| `provider_credentials`, `provider_verification_events` | Provider/license jurisdiction; unique normalized active registration number per jurisdiction; indexes by verification status/expiry/location/specialty. | Review decision history append-only; expire/hide listing when verification expires; private evidence object reference. |
| `provider_slots`, `appointments` | PK IDs; UTC `starts_at/ends_at`; IANA TZ; unique active reservation per slot or exclusion/locking mechanism; indexes by provider/start/status and patient/start/status. | Lock/claim slot and create appointment atomically; idempotency key unique by caller; optimistic version and transactional outbox. |
| `patient_records`, `record_documents` | PK, patient ID, author/source, type/status/version; indexes `(patient_id,clinical_time)` and `(patient_id,type,status)`; object key unique. | Corrections supersede records, not erase history unless approved rights/retention policy requires deletion; document object private and lifecycle-managed. |
| `sos_alerts`, `notification_outbox`, `delivery_attempts` | Alert PK; idempotency key unique per patient; outbox event ID unique; indexes `(status,next_attempt_at)` and `(recipient_id,created_at)`. | SOS + outbox commit together; worker claims with lease; bounded retries, dedupe, dead-letter and provider receipt. Retain location only for approved emergency purpose and period. |
| `conversations`, `messages`, `message_participants` | FKs within messaging owner; participant/message indexes; unique client idempotency ID per sender/conversation. | Membership/auth check on each read; durable message order; attachment references private; enforce deletion/retention and legal hold policy. |
| `audit_events` | Append-only identity/actor, action, subject, purpose, result, timestamp, correlation ID; indexes by subject/time and actor/time. | Application DB role INSERT only; separate retention/archive access, tamper detection and integrity checks; exclude raw health payload/secrets. |

Migration order: inventory and backup; add nullable/new tables and dual-read metrics; backfill stable IDs and source provenance; reconcile counts/duplicates/orphans; switch writes to owner service with idempotent outbox; verify sampled records and access policy; make old source read-only; remove legacy writes after an agreed observation window. Rollback restores routing from a verified checkpoint, not stale dual writes. Every migration gets populated-data integration tests and an explicit forward-fix/rollback decision.

## Testing and verification strategy

### Actual execution in this audit

| Command/check | Result | What it proves / does not prove |
|---|---|---|
| Frontend `npm test` | Passed: 19 tests in the discovered Vitest suite; jsdom emitted `window.scrollTo` warnings. | Proves only those current frontend tests passed; it does not prove route authorization, complete patient journey, accessibility, or backend contract behavior. |
| Frontend `npm run build` | Passed; Vite transformed 1,644 modules and emitted production assets. | Proves current frontend build completes; no deployment/runtime performance or browser matrix is verified. |
| `PYTHONPATH=. timeout 45s pytest -q` | Timed out (exit 124) without test report. | No Python test pass/fail claim; collection/startup needs diagnosis. |
| `./mvnw -B test` | Not run to completion; wrapper could not create `/home/NUMAN-KHAN/.m2` in the restricted filesystem. | No Java test result. Run with an approved writable Maven cache in CI/developer environment. |
| Branch/commit/status | `feat/smartcare-v2`, exact target SHA verified; pre-existing screenshot deletion remained. | Confirms audit target, not production deployment state. |

### Required test layers before production

- **Frontend unit/component:** route guards, roles, loading/empty/error/offline states, form bounds, duplicate submit, accessible names/focus/keyboard, reduced motion and responsive layouts. Use axe or equivalent as a signal plus manual screen-reader testing.
- **Backend unit and integration:** each controller/service/repository with PostgreSQL integration (Testcontainers or isolated CI database), actual migrations from empty and populated schemas, and external providers mocked at contract boundary.
- **API contract:** OpenAPI schema compatibility, generated client validation, gateway forwarding/headers/errors, request-size and timeout behavior, stable pagination and timezone contracts.
- **Authentication:** verified/unverified accounts, OTP expiry/reuse/brute-force, recovery anti-enumeration, MFA, JWT issuer/audience/signature/expiry, key rotation, logout/session revocation, role demotion and federated token mismatch.
- **Authorization/IDOR:** patient A vs patient B across every profile, assessment, document, appointment, message, notification and export endpoint; doctor without relationship; caregiver each consent scope/state; admin/verifier separation; path/body identity substitution; cache isolation.
- **Caregiver consent:** state transition matrix, stale/replayed invite, expiry, revocation propagation, scope narrowing, duplicate invitations, audit attribution and contact-data suppression.
- **SOS and notifications:** outbox atomicity, queue retry/dead-letter, provider timeout/5xx/duplicate callback, idempotency, no contacts, revoked consent, delivery receipts, caregiver acknowledgement, escalation, recovery after worker restart and truthful UI status.
- **File security:** MIME/signature mismatch, polyglot, path traversal, oversized/decompression bomb, malware, public URL/guessing, authorization after revocation, storage retention and cache headers.
- **AI safety/privacy:** red-flag benchmark reviewed by clinicians, false-negative/positive thresholds, prompt injection, malformed/unsafe model output, provider outage/timeouts, model/version regression, no call without consent, data minimization and log/trace redaction. Define clinical owner and evaluation set before release.
- **End-to-end journeys:** patient registration/verification → consent → provider search → atomic booking → consultation record → prescription/result (when shipped) → notification; separate caregiver limited-scope view and revoke; SOS queued/sent/delivered/acknowledged with failure path; export/correction/deletion request.
- **Performance/load:** realistic role and data volumes, DB connection pool and query plans, maximum report/media payload, rate limiting, booking contention, notification backlog and AI provider latency. Verify resource ceilings and SLOs.
- **Failure/recovery:** DB outage, worker restart, external SMS/email/Gemini outage, partial deploy, migration failure, key rotation, restore backup to isolated environment and replay outbox without duplicate side effects.
- **Security/quality gates:** SAST, dependency/image scans, secret scanning, DAST on authenticated and unauthenticated routes, SBOM, license review, signed artifact, migration review and protected deploy approval. Tests must run in CI with required status checks; current workflow files alone do not prove this configuration.

## Dependency graph and implementation sequence

```text
P0 containment
  BUG-01 demo seed removal ───────────────┐
  BUG-03 profile access ── ID-01 ─────────┤
  BUG-04 report auth/consent ─ CONSENT-01 ├─> P1 authoritative identity/data controls
  BUG-02/05/07 consent and identity ──────┤       ├─ OPS-01 durable DB/migrations
  BUG-06 triage assignment ─ ID-02 ───────┤       ├─ SEC-01 service isolation
  BUG-10 provider seed/verification ──────┘       ├─ ARCH-01/02/03 contracts/ownership
  BUG-08/09 SOS truthful state ─ NOTIFY-01 + OPS-01 + CONSENT-01
                                                     │
                                                     v
P2 verified providers + BOOK-01 transactional appointments + NOTIFY-01
  ├─> AI-01 safe attributed assistance
  ├─> GOV-01 privacy rights/retention/grievance
  └─> OPS-02 + CI-01 operational release gates
        |
        v
P3 CLIN-01 longitudinal records -> CLIN-02 prescriptions/labs
  └─> COMMS-01 messaging/telehealth (requires verified identity, consent, provider and notifications)
        |
        v
P4 SCALE-01 measured capacity and selective broker/cache expansion
```

Implementation sequence for a small team: (1) disable patient/provider fixture startup and stop false SOS notification claims; (2) deny unassigned doctor/patient access and enforce consent state/field rules; (3) close report-analysis and consultation identity gaps; (4) design identity/session, canonical consent and data ownership together; (5) establish durable DB/object storage, migrations, least-privilege credentials and restore; (6) add provider verification and transactional booking; (7) outbox/worker and real delivery; (8) clinical records and AI safety; (9) messaging/telehealth; (10) capacity optimization. Keep P0 remediation in parallel only where independent ownership is clear, and do not launch sensitive flows before their dependencies are satisfied.

## Production-readiness checklist

- [ ] All P0 confirmed defects are fixed, reviewed, regression-tested and verified against production-like configuration.
- [ ] No patient or provider demo fixtures run in production; provider verification provenance is visible and current.
- [ ] Identity verification, account recovery, MFA policy for privileged roles, token revocation, key rotation and session controls are tested.
- [ ] Every patient-data read/write/export has server-side subject/relationship/scope checks and audit evidence; cross-patient IDOR tests pass.
- [ ] Consent withdrawal takes effect promptly across APIs, caches, files and asynchronous delivery.
- [ ] Report/media data is private by default, scanned, bounded, retained per policy and sent to external processors only with documented purpose/consent and approved configuration.
- [ ] SOS responses distinguish queued/sent/delivered/acknowledged; provider failure, retries, escalation and no-contact cases are tested; emergency-services limitations are clear.
- [ ] PostgreSQL/object storage are durable and encrypted; service roles are least-privilege; migrations and backup restore drills meet approved RPO/RTO.
- [ ] Production network exposes only intended ingress; internal ports, secrets, TLS, rate limits, timeouts and body limits are reviewed.
- [ ] CI runs required frontend/backend/API/security/migration gates; builds are reproducible, artifacts have SBOM/provenance, and deploy approvals are protected.
- [ ] Logs/traces/metrics exclude PHI and secrets; SLOs, alert owners, incident response, breach escalation and rollback runbooks are tested.
- [ ] Accessibility, browser/device, load, failure/recovery and full patient journey acceptance pass.
- [ ] Privacy notices, processor register, retention/deletion, grievance handling and DPDP applicability are reviewed by qualified counsel; no compliance claim is made from engineering checks alone.
- [ ] External service accounts are provisioned and reviewed for identity/email/SMS, object storage/KMS, AI provider, Web Push, and telehealth only for features actually enabled.

## Risks, assumptions and unresolved questions

1. Is this repository intended to handle real patient data now, or is all current data synthetic? Which environments are deployed and what persistence/network controls exist outside Compose?
2. Which user roles are needed for the first release (including nurse, laboratory and pharmacist), and who verifies professional credentials in each jurisdiction?
3. Which exact patient-to-doctor relationship grants profile access: appointment, referral, explicit share, active treatment episode, or a combination? What emergency break-glass policy is approved?
4. Which report data is sent to Gemini, in which project/region, under what retention/processor terms, and can the feature be disabled per tenant/purpose?
5. Which SMS/email/push and telehealth providers are approved, in which region, with which delivery callbacks, budget and operational owner? No provider credentials/account were available during this audit.
6. What are product-approved SOS escalation levels, response expectations, contact verification, location consent, retention and emergency disclaimer? Is caregiver notification the only intended service?
7. What are target RPO/RTO, record retention, backup region, deletion/legal hold and restore requirements?
8. Which fields are canonical across Java services and SQLite portal storage? What data migration/reconciliation window and user-visible downtime are acceptable?
9. What accessibility standard, supported browsers/devices, expected active users and latency/availability SLOs are contractual?
10. Which DPDP Act/Rules provisions apply to the operating entity and each processing purpose, and are there additional Indian health-sector or state requirements? Counsel must answer from actual organizational facts.

Assumptions: PostgreSQL is intended as the durable operational store; the Python SQLite portal is not intended as permanent source of truth; external delivery/AI accounts may be provisioned later; and this repo commit is the requested baseline. These assumptions must be confirmed before implementation estimates are treated as commitments.

## Confirmed defects

| ID | Priority / severity | Finding and code evidence | User or system impact |
|---|---|---|---|
| BUG-01 | P0 / Critical | Empty SQLite startup initializes a caregiver relationship as already accepted and inserts a fabricated patient snapshot containing health details. `ai-service/app/main.py:109-112`; `ai-service/app/portal_store.py:294-338`. | A production instance using a new/default SQLite database can expose demo health information to accounts matching seeded identities. Startup data is not development-profile guarded. |
| BUG-02 | P0 / Critical | An invitee can set an invitation back to `ACCEPTED` after it was revoked; the transition updates by invitation ID and actor but does not validate the current state. `ai-service/app/portal_store.py:801-846`. | Previously withdrawn caregiver consent can be silently restored without a new patient action. |
| BUG-03 | P0 / High | Any authenticated `DOCTOR` can read patient profiles through the doctor role branch without a patient assignment or treatment relationship. `backend/patient-service/src/main/java/com/smartcare/patient/controller/PatientController.java:72-78`. | A doctor account can retrieve unrelated patient profile data. Role alone is broader than the minimum necessary access. |
| BUG-04 | P0 / High | Report text and uploaded reports can be submitted to AI routes without authentication; when configured, raw report content is sent to Gemini. `ai-service/app/main.py:342-407`; `ai-service/app/gemini_client.py:102-147`. | A public endpoint accepts potentially identifiable health information and transfers it to an external processor without an authenticated user/consent context. |
| BUG-05 | P0 / High | Caretaker patient listing returns patient phone regardless of whether `HEALTH_SUMMARY` permission is granted. `ai-service/app/portal_store.py:849-907` (phone assignment at line 888). | Caretakers can receive contact information outside the recorded consent scope. |
| BUG-06 | P0 / High | A doctor can update/claim a triage-queue consultation by ID; the sentinel queue owner is accepted without enforcing specialty compatibility. `ai-service/app/portal_store.py:1595-1634`. | A doctor with an ID can assign a patient case to themselves and expose its clinical details, including cases outside their specialty. |
| BUG-07 | P0 / High | Consultation creation only replaces patient identity for a `PATIENT`; other authenticated roles can submit arbitrary patient email/name. `ai-service/app/main.py:1180-1191`; persistence at `ai-service/app/portal_store.py:1535-1592`. | Caregiver/doctor accounts can create misleading patient consultation/referral records. |
| BUG-08 | P0 / High | SOS trigger returns `notifiedCount` equal to the number of linked caregivers, but the controller only persists an alert and does not invoke a delivery channel. `backend/caretaker-service/src/main/java/com/smartcare/caretaker/controller/CaretakerController.java:102-141`. | The interface can tell a patient that caregivers were notified when no notification was sent. This is a safety-critical false confirmation. |
| BUG-09 | P1 / Medium | SOS status transitions permit regressions, including `RESOLVED` to `ACTIVE`, without clearing `resolvedAt`; the status endpoint only permits the patient owner, so a caregiver cannot acknowledge the alert. `backend/caretaker-service/src/main/java/com/smartcare/caretaker/controller/CaretakerController.java:144-167`. | Alert state and timestamps can disagree, and the intended caregiver acknowledgment path is unavailable. |
| BUG-10 | P0 / High | Provider seed data is enabled unless explicitly disabled (`matchIfMissing=true`) and includes sample providers; admin-created providers are stored and returned as verified without a verification workflow. `backend/hospital-service/src/main/java/com/smartcare/hospital/config/HospitalDataSeeder.java:18-73`; `ai-service/app/portal_store.py:973-994,999-1054`. | Patients may rely on invented or unverified provider identities, ratings, availability, or contact details presented as verified. |
| BUG-11 | P0 / High | PostgreSQL has no named persistent data volume in Compose; the AI service's SQLite database and uploads also live in the container filesystem without a mounted durable volume. `docker-compose.yml`; `ai-service/app/portal_store.py:15-21`; `ai-service/Dockerfile`. | Container recreation can destroy operational data, portal relationships, uploaded media and local state. No repository-backed backup/restore procedure was found. |

## Proposed delivery roadmap

### Wave 0 — Contain privacy and safety defects

#### BUG-01 — Remove demo health data from production initialization

- **Priority / severity / effort:** P0 / Critical / M. **Status:** In Progress (startup has no synthetic patient/consent data; explicit fixtures are blocked unless environment is development/test; production-profile startup coverage remains).
- **Affected files/modules:** `ai-service/app/main.py`, `ai-service/app/portal_store.py`; optional dev fixture module under `ai-service/tests/fixtures/` (new).
- **Scope and evidence:** `ai-service/app/main.py:109-112`; `ai-service/app/portal_store.py:294-338`. Preserve safe reference content only if explicitly approved; never seed a real-looking patient, account, accepted caregiver consent, or health snapshot in a deployable profile.
- **API and data:** Add an explicit development-only fixture command/profile. Add a versioned SQLite migration or remove SQLite as production storage under ARCH-03. Delete seeded patient/link rows in affected databases only after a reviewed, backed-up data cleanup plan; do not silently delete user-created rows.
- **Security:** Startup must not create credentials, consent, or health data. A test database may use synthetic fixtures with conspicuous names and deterministic setup.
- **Dependencies:** None. Coordinate with identity cleanup in ID-02 if seeded identities exist in a real environment.
- **Tests:** Unit/integration: production-profile empty-database startup, dev fixture enable/disable, and assertion of zero synthetic patient, consent, or health rows.
- **Acceptance:** Starting with an empty production-configured store yields zero users, patient snapshots, accepted caregiver links, or synthetic health records; an explicit development fixture command still permits non-identifiable test data. Test both startup profile paths and confirm fixture invocation cannot run in production.
- **Rollback:** Disable the fixture path; restore only approved non-sensitive reference content from a backup. Do not re-enable automatic patient seeding.

#### BUG-02 — Enforce one-way caregiver-consent transitions

- **Priority / severity / effort:** P0 / Critical / M. **Status:** In Progress (one-way conditional transitions; patient-only invite/scope control; caregiver-only accept/decline; no data scopes by default; append-only event history with revisions and timestamps; full role/state matrix remains).
- **Affected files/modules:** `ai-service/app/portal_store.py`, `ai-service/app/main.py`; consent migration/test modules under `ai-service/` (new).
- **Scope and evidence:** `ai-service/app/portal_store.py:801-846`.
- **API and data:** Treat invitation status as a state machine. Suggested states: `PENDING`, `ACCEPTED`, `DECLINED`, `REVOKED`, `EXPIRED`. Reacceptance after revoke must require a new patient-created invitation with a new ID and consent revision. SQLite now records append-only invitation/scope/status events, actor email/role, scopes, revisions, and response/revocation timestamps. Replace email actor keys with durable user IDs as part of CONSENT-01/ARCH-03; do not overwrite historical events.
- **Security:** Derive acting identity from the verified bearer token; prevent stale invitation IDs from restoring permissions. Audit create/respond/revoke/scope-change events.
- **Dependencies:** CONSENT-01 defines the complete consent model.
- **Tests:** Focused tests cover patient/caregiver/admin authority, revocation, scope changes, no-scope defaults, append-only event triggers, and revision/timestamp order. Full transition and cross-user API matrix remains.
- **Acceptance:** Tests cover every allowed/denied transition, cross-user attempts, stale IDs, duplicate requests, and the invariant that a revoked invitation never returns to accepted. Revoke takes effect in the next authorization check.
- **Rollback:** Keep the previous schema fields readable during deployment; deny access on ambiguous legacy states and require a new invitation.

#### BUG-03 — Limit doctor access to an authorized care relationship

- **Priority / severity / effort:** P0 / High / M. **Status:** In Progress (role-only doctor access denied; patient self-access remains; unrelated-doctor regression added, Java execution pending Maven availability).
- **Affected files/modules:** `backend/patient-service/src/main/java/com/smartcare/patient/controller/PatientController.java`; patient service authorization tests (new).
- **Scope and evidence:** `backend/patient-service/src/main/java/com/smartcare/patient/controller/PatientController.java:72-78`.
- **API and data:** Keep `GET /api/v1/patients/{id}/profile` only for a verified doctor with an active care relationship and an allowed purpose; patient self-access remains `GET /api/v1/patients/me/profile`. Resolve assignments through an authoritative encounter/referral/consent service, not a caller-supplied doctor ID. Return `403` for an authenticated but unrelated doctor and avoid existence leaks where policy requires `404`.
- **Security:** Use server-derived subject and role claims, relationship checks, least-privilege fields, and auditable access reasons. Do not rely on hidden UI routes.
- **Dependencies:** ID-01 and CONSENT-01; a short-term deny-by-default policy can ship before the full relationship model.
- **Tests:** PostgreSQL-backed controller tests for unrelated/assigned doctors, patient self-access, forged IDs, and audit event creation.
- **Acceptance:** Integration tests prove unrelated doctors cannot read profile or assessment data, assigned doctors see only permitted fields, patient self-access works, and forged path/body identities do not change the decision. Record access in an append-only audit trail.
- **Rollback:** Revert only the new relationship lookup implementation while retaining deny-by-default for unassigned doctors; never restore role-wide access.

#### BUG-04 — Authenticate and gate report analysis data transfer

- **Priority / severity / effort:** P0 / High / M. **Status:** In Progress (patient authentication runs at ASGI entry before body parsing; local-only report parsing and upload signature checks are enforced; other PHI-bearing Gemini prompts are disabled pending per-user processor consent).
- **Affected files/modules:** `ai-service/app/main.py`, `ai-service/app/gemini_client.py`; report authorization/consent tests under `ai-service/tests/` (new).
- **Scope and evidence:** `ai-service/app/main.py:342-407`; outbound call in `ai-service/app/gemini_client.py:102-147`.
- **API and data:** Require a valid patient session for `POST /api/v1/ai/reports/analyze` and `/analyze-text`; bind results to the authenticated patient. Until an explicit purpose/consent decision exists, keep patient reports, symptoms, diet context, and authorized caregiver/clinician health summaries out of Gemini; use local baselines. Validate report MIME, size, extension, and file signature; return a stable error schema. Do not persist the source file by default. Return an assessment ID, model/processor metadata, limitations, and deletion/retention policy.
- **Security:** Redact request/exception logs; never include report text in telemetry. Use per-user rate limits, malware scanning, strict timeouts, and a documented processor/region/retention configuration. If consent or processor configuration is absent, fail closed or provide a clearly scoped local-only path.
- **Dependencies:** ID-01, CONSENT-01, AI-01.
- **Tests:** Focused tests cover no body read before anonymous rejection, malformed PDF signature, local parsing, and non-invocation of Gemini for health context; consent, timeout, and log-redaction coverage remain.
- **Acceptance:** Anonymous requests are rejected before reading/uploading the body; unauthorized patient IDs cannot be injected; MIME spoofing, oversized content, timeouts, and disabled external processing are tested. A mock Gemini client confirms no call occurs without consent and logs contain no document text.
- **Rollback:** Disable external report analysis via a server-side feature flag while leaving report retrieval and deletion available.

#### BUG-05 — Apply consent scopes to every caregiver field

- **Priority / severity / effort:** P0 / High / S. **Status:** In Progress (phone is scope-gated, patient email is redacted in caregiver and invitation responses, new invites grant no data scopes by default; complete list/detail/export scope-matrix remains).
- **Affected files/modules:** `ai-service/app/portal_store.py`, caregiver API response DTO/route in `ai-service/app/main.py`; scope tests (new).
- **Scope and evidence:** `ai-service/app/portal_store.py:849-907`.
- **API and data:** Filter phone, email, health summary, and SOS details separately by explicit consent scope. Add a narrowly named `CONTACT_DETAILS` scope only if product/legal review approves it; otherwise suppress phone. Return a stable redacted shape rather than filling unauthorized fields.
- **Security:** Enforce at query/service layer for every endpoint and export. Keep consent changes effective immediately and audit access.
- **Dependencies:** BUG-02 and CONSENT-01.
- **Tests:** Parameterized scope-matrix tests across caretaker list/detail/export and revocation, asserting unauthorized fields are absent.
- **Acceptance:** Matrix tests cover each combination of HEALTH_SUMMARY, SOS_ALERTS, and contact permission; absent/revoked consent returns no phone or health data on list, detail, and export paths.
- **Rollback:** Revert presentation only if needed; retain server-side field suppression.

#### BUG-06 — Protect triage-case assignment and specialty eligibility

- **Priority / severity / effort:** P0 / High / S. **Status:** In Progress (specialty check and conditional owner update added; concurrency/security tests and patient-relationship checks pending).
- **Affected files/modules:** `ai-service/app/main.py`, `ai-service/app/portal_store.py`; triage claim tests (new).
- **Scope and evidence:** `ai-service/app/portal_store.py:1595-1634`.
- **API and data:** Replace direct claim-by-ID with `POST /api/v1/doctor/triage/{caseId}/claim`; atomically claim only an unassigned case for an authorized specialty. Persist `assigned_doctor_id`, `claimed_at`, assignment version, and reason. Do not encode queue ownership as a magic email string.
- **Security:** Patient relationship, assigned specialty, role, and access purpose must be checked server-side on claim and every subsequent read/update. Prevent ID enumeration and concurrent claims.
- **Dependencies:** ID-01 and clinical data provenance in AI-01.
- **Tests:** Concurrent claim integration tests for wrong specialty, role, relationship, duplicate claim, patient identity mismatch, and access audit.
- **Acceptance:** Tests reject wrong specialty, non-doctor, unrelated role, second concurrent claim, and mismatched patient/case IDs; exactly one eligible doctor can win a race. Audit case access and assignment changes.
- **Rollback:** Disable self-claim and return cases to an authorized admin/manual assignment queue.

#### BUG-07 — Derive consultation patient identity from the authenticated user

- **Priority / severity / effort:** P0 / High / S. **Status:** In Progress (patient-only creation and server-derived identity added; spoofing regression passes in focused tests).
- **Affected files/modules:** `ai-service/app/main.py`, `ai-service/app/portal_store.py`; consultation API tests (new).
- **Scope and evidence:** `ai-service/app/main.py:1180-1191`; `ai-service/app/portal_store.py:1535-1592`.
- **API and data:** Permit patient self-booking only on the patient route and ignore/reject `patientEmail` and `patientName` supplied in the request. Caregiver-created bookings need an explicit active patient authorization and a separate API with server-resolved patient ID. Provider-created referrals require a verified relationship and attributable actor.
- **Security:** Enforce role and relationship checks in the service layer; keep actor and subject separate in stored data. Never use email as the sole durable foreign key.
- **Dependencies:** ID-01 and CONSENT-01.
- **Tests:** API tests for patient self-booking, authorized caregiver action, forbidden doctor/caregiver spoofing, and server-derived actor/subject IDs.
- **Acceptance:** Tests prove a patient can book only for self; a caregiver can act only for an explicitly authorized patient; arbitrary email/name fields are rejected or ignored; actor and patient IDs are auditable.
- **Rollback:** Disable non-patient creation routes until their authorization model is complete.

#### BUG-08 — Make SOS delivery status truthful

- **Priority / severity / effort:** P0 / High / M. **Status:** In Progress (API and UI state NOT_SENT/no contact and Java regression assertion updated; durable delivery remains unimplemented and Java execution is pending Maven availability).
- **Affected files/modules:** `backend/caretaker-service/src/main/java/com/smartcare/caretaker/controller/CaretakerController.java`; outbox/worker module (new, existing service first).
- **Scope and evidence:** `backend/caretaker-service/src/main/java/com/smartcare/caretaker/controller/CaretakerController.java:102-141`.
- **API and data:** Return `202 Accepted` with `alertId`, `status: QUEUED`, and actual delivery-attempt status. Create a durable `notification_outbox` event in the same transaction as the SOS record. A worker sends through configured channels and records attempts, provider reference, delivered/failed time, and retry count. Return a sent/delivered count only from recorded provider acknowledgements; distinguish queued, sent, delivered, and acknowledged. Until delivery is implemented, response and UI must clearly say no caregiver has been notified. Preserve the current emergency-services disclaimer.
- **Security:** Verify patient ownership, authorized caregiver contacts and consent, rate-limit abuse, redact message contents, and protect provider credentials. Configure timeout, retry/backoff, idempotency, dead-letter handling, and alerting.
- **Dependencies:** NOTIFY-01, persistent storage OPS-01, and consent model CONSENT-01.
- **Tests:** Outbox/worker integration tests for provider success, outage, retry, duplicate request/callback, no contacts, revoked consent, and accurate response states.
- **Acceptance:** No response claims notification before a successful delivery acknowledgement. Tests cover provider outage, duplicate trigger, retry, no contacts, revoked consent, and idempotency. A monitored staging drill confirms a test contact receives one alert and the patient sees the correct state.
- **Rollback:** Disable outbound delivery and show “not sent”; do not restore the current false `notifiedCount` behavior.

#### BUG-09 — Define SOS transitions and caregiver acknowledgment

- **Priority / severity / effort:** P1 / Medium / S. **Status:** In Progress (patient status regressions are blocked; caregiver acknowledgement remains unimplemented).
- **Affected files/modules:** `backend/caretaker-service/src/main/java/com/smartcare/caretaker/controller/CaretakerController.java`; SOS transition tests (new).
- **Scope and evidence:** `backend/caretaker-service/src/main/java/com/smartcare/caretaker/controller/CaretakerController.java:144-167`.
- **API and data:** Define legal transitions such as `ACTIVE → ACKNOWLEDGED → RESOLVED` and an explicit cancellation/false-alarm transition. Add `POST /api/v1/sos/{id}/acknowledgements` for a linked, consent-authorized caregiver; keep resolution authority explicit. Set and clear timestamps only on their matching transitions; use optimistic versioning.
- **Security:** Patient ownership, caregiver relationship, and current consent must be checked for each transition. Reject replayed or stale transitions.
- **Dependencies:** BUG-08 and CONSENT-01.
- **Tests:** State transition unit and API tests for every actor/status pair, stale version, replay, and resolved/acknowledged timestamp invariants.
- **Acceptance:** State-machine tests cover each allowed and rejected transition, actor type, revoked relationship, retries, and timestamp invariants. Caregiver cannot resolve unless product policy grants it.
- **Rollback:** Revert to read-only status display while preserving immutable transition history.

#### BUG-10 — Remove unverified provider claims and production demo listings

- **Priority / severity / effort:** P0 / High / M. **Status:** In Progress (demo seeds disabled outside dev; unverified admin entries are hidden publicly and have no default rating; legacy boolean-only claims are demoted without deleting records; full verification workflow remains).
- **Affected files/modules:** `backend/hospital-service/src/main/java/com/smartcare/hospital/config/HospitalDataSeeder.java`, `ai-service/app/portal_store.py`; provider verification workflow in existing provider domain (new).
- **Scope and evidence:** `backend/hospital-service/src/main/java/com/smartcare/hospital/config/HospitalDataSeeder.java:18-73`; `ai-service/app/portal_store.py:973-994,999-1054`.
- **API and data:** Make seeders explicit development/test fixtures, disabled by default. Replace boolean `verified`/`source=VERIFIED` with `verification_status`, verifier, evidence source, verified timestamp, expiry, and review state. `POST /api/v1/admin/providers` creates `PENDING_REVIEW`; only an authorized verification action may publish a verified listing. Clearly label imported, self-submitted, and verified records.
- **Security:** Restrict verification to designated staff with MFA and audit; prevent a regular admin data-entry flow from self-certifying. Do not publish fabricated ratings or provider availability.
- **Dependencies:** ID-02 for staff identity; none for safe disabling of seeds.
- **Tests:** Seed profile tests and provider verification authorization tests; assert sample providers are absent and unverified records never render verified.
- **Acceptance:** A clean production database has no sample providers; unverified listings never show a verified badge or appear in verified-only search. Tests cover role and audit requirements for verification.
- **Rollback:** Hide listings with unknown verification provenance; restore only validated provider records from an approved source.

### Wave 1 — Identity, durable records, and operational controls

#### ID-01 — Establish verified identity and session lifecycle

- **Priority / severity / effort:** P1 / High / L. **Status:** In Progress (Supabase exchange now checks configured issuer/audience, signature, expiry, authenticated role, subject, and non-anonymous status; verified-contact lookup, session revocation, cookies, and recovery remain).
- **Affected files/modules:** `frontend/src/context/AuthContext.tsx`, user-service auth/JWT modules, Java JWT filters; session/verification migrations and endpoints (new in owning auth service).
- **Scope and evidence:** `frontend/src/context/AuthContext.tsx:16-17,40-94,119-146`; user-service JWT code; service filters accept signed role claims until token expiry. Supabase exchange validation now requires configured `SUPABASE_URL` and audience; email-confirmation status is not asserted from a nonstandard access-token claim and still needs an Auth server verification path.
- **API and data:** Add a documented challenge/verification flow (`POST /api/v1/auth/verification-challenges`, `/verify`, `/resend`) and account recovery with rate limits. Require verified email and/or mobile before enabling sensitive actions. Add session records with `jti`, issue/expiry/revocation, device metadata, and token version; expose `POST /api/v1/auth/sessions`, `DELETE /api/v1/auth/sessions/{id}`, and refresh/revoke behavior. Validate issuer, audience, signature, expiry, subject, and verified contact claims for federated tokens. Prefer Secure, HttpOnly, SameSite cookies via a BFF; if bearer tokens remain in the SPA, adopt short-lived access tokens and protected refresh handling.
- **Security:** Do not store long-lived bearer/refresh tokens in `localStorage`. Add MFA for privileged staff, password reset protections, credential-stuffing controls, account lockout/recovery, and role-change revocation. Avoid logging secrets or OTPs.
- **Dependencies:** None; coordinate with all services that validate JWTs.
- **Tests:** Added service-level valid-claim and wrong issuer/audience/anonymous token cases; Java execution is pending Maven availability. Identity tests for verification, OTP throttling/replay, recovery anti-enumeration, MFA, revocation, and key rotation remain.
- **Acceptance:** Tests prove unverified accounts cannot access sensitive workflows, password/role changes revoke or rotate sessions, logout/revocation blocks tokens promptly across services, federated issuer/audience mismatch fails, and recovery throttles abuse. Document key rotation and emergency revocation.
- **Rollback:** Feature-flag new verification requirements by account cohort; keep old tokens accepted only for a short, measured migration window with an explicit expiry.

#### CONSENT-01 — Make patient authorization explicit, scoped, and auditable

- **Priority / severity / effort:** P1 / High / L. **Status:** In Progress (interim SQLite event history and no-scope invitation defaults added; canonical service ownership, durable user IDs, complete policy matrix, and migration remain).
- **Affected files/modules:** Patient/caregiver routes in `ai-service/app/main.py` and `ai-service/app/portal_store.py` during migration; canonical authorization module and migration under existing patient/caregiver domain (new).
- **Scope:** Replace implicit caregiver/doctor access and SQLite copied consent state with a canonical, versioned authorization service/data model. Include grantor, grantee, relationship, purpose, categories/scopes, start/end, status, consent text/version, capture method, timestamps, withdrawal, and actor. Define policy for emergency “break glass” access with reason, alert, audit, and review.
- **API and data:** `POST /api/v1/patients/me/authorizations`; `GET /api/v1/patients/me/authorizations`; `PATCH /api/v1/patients/me/authorizations/{id}` for revoke/scope update; invite response endpoints; `GET /api/v1/caregiver/patients` must return fields derived from active scopes. Use durable user IDs, not email as identity. Add indexes on grantee/status and grantor/status after query-plan review.
- **Security:** Deny by default, enforce policy on every read/export, audit the decision and data category, prevent cache reuse across subjects, and make revocation effective promptly.
- **Dependencies:** ID-01; BUG-02, BUG-05, BUG-07.
- **Tests:** Authorization policy matrix tests across roles/scopes/statuses, APIs, exports, cache invalidation, immediate revocation, and append-only audit behavior.
- **Acceptance:** A policy matrix is approved and tests exercise every scope, role, state, API route, and revocation path; audit records are append-only to the application role and contain no unnecessary health payload.
- **Rollback:** Fall back to deny access for unresolvable legacy relationships; do not grant broader access during migration.

#### OPS-01 — Persist and recover operational data

- **Priority / severity / effort:** P1 / High / M. **Status:** In Progress (named runtime volumes and forward-only Flyway V1 migrations for five Java services added; isolated migration-history schemas and PostgreSQL CI coverage are configured; existing-schema baselines, backup, restore and retention verification remain).
- **Affected files/modules:** `docker-compose.yml`, `ai-service/.dockerignore`, `ai-service/app/portal_store.py`, `ai-service/app/ml_triage.py`, `ai-service/Dockerfile`, `database/`; production storage/backup manifests and versioned migrations (new).
- **Scope and evidence:** `docker-compose.yml` has no PostgreSQL data volume and no durable AI SQLite/upload mount; SQLite path is `ai-service/app/portal_store.py:15-21`.
- **API and data:** Add managed persistent PostgreSQL storage in deployed environments, private durable object storage for media/documents, and an explicit upload retention policy. Keep SQLite for local development or disposable cache/test use only; migrate authoritative portal data to a service-owned PostgreSQL schema before horizontally scaling AI instances. Java service schemas now use Flyway versioned migrations; portal SQLite migrations remain separate work.
- **Security:** Encrypt at rest and in transit, separate backup access, apply least-privilege application roles, and document deletion/retention by data class.
- **Dependencies:** Data ownership/design (ARCH-03); schedule provider data migration before retiring SQLite writes.
- **Tests:** CI is configured to run service migrations and integration suites against empty PostgreSQL schemas using service-specific runtime and migrator roles; this workflow has not yet run. Populated-schema baseline checks, container restart persistence, backup restore drill, object retention, and RPO/RTO evidence remain.
- **Acceptance:** Automated backup completes, point-in-time recovery is enabled where supported, a restore drill to an isolated environment meets approved RPO/RTO, migrations run forward on an empty and populated test database, and container replacement does not lose data.
- **Rollback:** Keep verified backups and dual-read/controlled migration checkpoints; never dual-write indefinitely without reconciliation.

#### SEC-01 — Isolate service credentials and network exposure

- **Priority / severity / effort:** P1 / High / M. **Status:** In Progress (Compose provisions separate runtime and migrator logins; runtime DML is limited to each service's schema; production TLS overlay publishes only the gateway; actual grants and existing-volume provisioning remain unverified).
- **Affected files/modules:** `docker-compose.yml`, `docker-compose.prod.yml`, `.env.example`, `database/02_create_service_roles.sh`, `backend/api-gateway/src/main/resources/application.properties`, and the `application.properties` files under `backend/user-service/src/main/resources/`, `backend/patient-service/src/main/resources/`, `backend/hospital-service/src/main/resources/`, `backend/caretaker-service/src/main/resources/`, and `backend/health-service/src/main/resources/`.
- **Scope and evidence:** Compose supplies the same PostgreSQL credentials to Java services, defaulting to the PostgreSQL superuser; gateway, service, AI, and database ports are host-published. See `docker-compose.yml` and `.env.example`.
- **API and data:** Compose now creates separate runtime and migration logins; the migrator owns schemas and tables, while runtime roles receive DML only in their own application schema. Flyway history is isolated in a migration schema. Existing volumes require a reviewed role/schema/grant migration; initialization scripts do not rerun automatically. Use `docker compose -f docker-compose.yml -f docker-compose.prod.yml` to remove host port publishing from internal services and expose only the gateway; serve the static frontend through the deployment edge/CDN.
- **Security:** Use managed secret injection, rotation, network policy, TLS, non-root containers, read-only filesystems where practical, request-size limits, and dependency/image scanning. Do not treat a shared JWT secret as service identity; plan signing-key rotation/asymmetric verification.
- **Dependencies:** OPS-01 migration approach and deploy environment inventory.
- **Tests:** Compose config check confirms only gateway port 8080 is published by the production overlay. The PostgreSQL CI job is configured to run migrations and service tests under separate roles, but has not run; secret rotation staging drill and container privilege/config scan remain.
- **Acceptance:** Database grants demonstrate one service cannot read/write another service schema; production compose/network inspection shows only intended ingress exposed; secret rotation is exercised in staging without downtime.
- **Rollback:** Retain a time-boxed dual-credential migration path; revoke old shared credentials after all services are verified.

#### ARCH-01 — Add gateway request bounds and downstream timeouts

- **Priority / severity / effort:** P1 / High / S. **Status:** In Progress (gateway enforces a configurable bounded read, default 10 MiB and max 64 MiB; Java integration verification and edge limit review remain).
- **Affected files/modules:** `backend/api-gateway/src/main/java/com/smartcare/gateway/controller/GatewayProxyController.java`, gateway configuration, edge deployment configuration (new/ environment-specific).
- **Scope and evidence:** Gateway previously read request bodies with `readAllBytes()` before proxying. `GatewayConfig` already bounds connection/read waits (3s/20s); gateway now rejects request bodies above configurable `GATEWAY_MAX_REQUEST_BYTES` (default 10 MiB, capped at 64 MiB) before forwarding. Confirm production edge limits and assess an overall deadline separately. The AI report's 5 MiB limit still applies downstream.
- **API and data:** Enforce configurable maximum body sizes at the edge and gateway before buffering, streaming multipart data where supported, and per-route limits. Set connection, response, and total request timeouts; propagate a trace/request ID and map downstream errors to a stable Problem Details response.
- **Security:** Add per-user/IP rate limits and concurrency caps; avoid retrying non-idempotent requests without idempotency keys. Bound decompressed body size and reject invalid content length.
- **Dependencies:** Edge/proxy configuration inventory.
- **Tests:** Gateway integration and load tests for oversized/decompressed bodies, bounded heap, timeout, stalled downstream, trace propagation, and PHI-safe errors.
- **Acceptance:** Load tests show bounded heap for maximum-size requests; oversized payload is rejected before full buffering; a stalled downstream returns within configured budget; trace IDs are preserved and PHI is not logged.
- **Rollback:** Lower route concurrency or disable the affected upload route; do not remove body-size limits.

#### ARCH-02 — Define API schemas, errors, and runtime validation

- **Priority / severity / effort:** P1 / Medium / M. **Status:** Not Started.
- **Affected files/modules:** `frontend/src/lib/api.ts`, `backend/api-gateway/src/main/java/com/smartcare/gateway/controller/GatewayProxyController.java`, Java service controllers/DTOs in the six backend modules, `ai-service/app/main.py`; OpenAPI schemas under `docs/api/` (new).
- **Scope and evidence:** `frontend/src/lib/api.ts` casts responses to TypeScript types without runtime validation; Spring and FastAPI routes have independent validation/error behavior.
- **API and data:** Publish OpenAPI 3 schemas per service and a gateway contract. Define stable error payloads, pagination, timestamps/time zones, idempotency, enum evolution, nullability, and deprecation/versioning policy. Validate both inbound Python/Java payloads and critical frontend responses. Add limits for calories/date ranges and other user-entered measurements at the API boundary.
- **Security:** Reject unknown/unsafe fields for sensitive writes; never rely on TypeScript types to validate untrusted server data.
- **Dependencies:** Route inventory and product/API owner.
- **Tests:** OpenAPI compatibility/contract tests, generated-client build, invalid payload/range tests, and stable error/pagination/timezone assertions.
- **Acceptance:** Contract tests verify request/response examples and error shapes; generated clients build; incompatible changes fail CI; malformed and out-of-range values are rejected consistently.
- **Rollback:** Keep compatible response fields during migration and version breaking changes.

#### ARCH-03 — Establish service ownership and remove SQLite/PostgreSQL split-brain

- **Priority / severity / effort:** P1 / High / XL. **Status:** Not Started.
- **Affected files/modules:** `ai-service/app/portal_store.py`, `database/01_init_schemas.sql`, repositories/controllers under `backend/user-service/`, `backend/patient-service/`, `backend/hospital-service/`, `backend/caretaker-service/`, and `backend/health-service/`; ownership/migration modules in the designated service owners (new).
- **Scope and evidence:** Portal users, invitations, snapshots, provider data, consultations and notifications live in SQLite (`ai-service/app/portal_store.py`), while account/patient/caregiver/health services use PostgreSQL. This creates duplicated identities and no shared transaction/foreign keys.
- **API and data:** Name one owning service for each entity. Keep user identity in the identity service; profile/clinical records in patient service; provider registry in provider/hospital domain; caregiver authorization in consent domain; delivery state in notification domain. Reference stable IDs and integrate through APIs/events, not duplicated email-keyed authority. Migrate SQLite rows with reconciliation reports and immutable source IDs.
- **Security:** Validate tenant/subject context at each boundary; avoid copying PHI into caches or snapshots without scope and retention. Use an outbox for committed cross-service events.
- **Dependencies:** CONSENT-01, OPS-01, ID-01.
- **Tests:** Data migration/reconciliation tests for duplicate/orphan identities, event replay/idempotency, source-of-truth ownership, and SQLite read-only cutover.
- **Acceptance:** Each entity has one documented write owner; reconciliation has no unexplained duplicate/orphan records; failover/replay does not create duplicate events; SQLite is no longer a production system of record.
- **Rollback:** Migrate by bounded domain with verified backup, read-only source phase, reconciliation, and reversible routing; do not revert by restoring stale writes.

### Wave 2 — Complete dependable product workflows

#### ID-02 — Verify clinician identity and provider credentials

- **Priority / severity / effort:** P2 / High / L. **Status:** Not Started.
- **Affected files/modules:** User-service and hospital-service application/review modules under `backend/`; credential schema/migrations (new).
- **Scope:** Build clinician onboarding, credential evidence, staff review, expiry/reverification, and scoped administrative roles. Provider listing verification is distinct from user account creation.
- **API and data:** Add `POST /api/v1/doctor-applications`, `GET /api/v1/doctor-applications/me`, and restricted admin review/decision routes. Store license jurisdiction/number securely, evidence references, reviewer, decision reason, verification/expiry timestamps, specialty and provenance. Never expose full credential evidence publicly.
- **Security:** Require MFA and audited reviewer actions; separate platform admin from clinical verifier; apply least privilege.
- **Dependencies:** ID-01 and BUG-10.
- **Tests:** Credential workflow integration tests for reviewer roles, evidence privacy, expiry/revocation, duplicate license, and provider visibility.
- **Acceptance:** Unverified clinicians cannot access doctor queue, claim cases, or appear as verified providers. Expired/revoked credentials remove privileges; review history is auditable.
- **Rollback:** Suspend doctor privileges and hide listing on uncertain status while retaining application data for review.

#### BOOK-01 — Implement transactional appointment scheduling

- **Priority / severity / effort:** P2 / High / XL. **Status:** Not Started.
- **Affected files/modules:** Hospital/provider and patient service modules under `backend/` (appointment module in an existing owner first); current consultation routes in `ai-service/app/main.py` and `ai-service/app/portal_store.py` during migration.
- **Scope:** Replace consultation records and specialty-matched triage entries with appointment lifecycle entities. Existing “consultation” rows are not proof of a booked slot or clinical encounter.
- **API and data:** Add `GET /api/v1/providers/{providerId}/slots?from=&to=`, `POST /api/v1/appointments`, `GET /api/v1/patients/me/appointments`, and cancel/reschedule routes. Server derives patient ID from session; request carries provider, slot ID, visit mode, and idempotency key. Store UTC start/end plus IANA timezone, provider/patient IDs, status, version, actor, cancellation reason, and audit times. Enforce one active booking per slot with a transaction/lock and unique constraint; define hold expiry and cancellation policy.
- **Security:** Only verified providers publish slots; patient/caregiver authorization controls booking; prevent enumeration and replay.
- **Dependencies:** ID-01, ID-02, ARCH-03, OPS-01.
- **Tests:** PostgreSQL concurrency tests, DST/timezone tests, duplicate idempotency, cancellation/reschedule state tests, and patient/provider view consistency.
- **Acceptance:** Concurrent booking test permits one winner; retries are idempotent; timezone/DST boundaries and cancellation/reschedule transitions are tested; patient and provider views agree.
- **Rollback:** Keep legacy consultation history read-only and route new booking traffic behind a feature flag.

#### NOTIFY-01 — Build a durable notification center and delivery adapters

- **Priority / severity / effort:** P2 / High / L. **Status:** Not Started.
- **Affected files/modules:** `frontend/src/context/NotificationContext.tsx`, `ai-service/app/portal_store.py`, `backend/caretaker-service/`; outbox worker and channel adapters under existing services (new).
- **Scope and evidence:** Frontend polls `/notifications` every 15 seconds (`frontend/src/context/NotificationContext.tsx:63-109`). Browser notifications depend on a live page and are not web push/SMS/email. Current notification records do not establish provider delivery.
- **API and data:** Store notification ID, recipient, event type, minimal payload, channel, state, attempt count, provider reference, created/sent/delivered/read times, and expiry. Add authorized list/read APIs and optional SSE stream `GET /api/v1/notifications/stream`; use push/email/SMS adapters only with consent and verified endpoints. Outbox rows are written transactionally with source events.
- **Security:** Per-user authorization, payload minimization, verified device/contact, quiet hours/preferences, unsubscribe where applicable, secret isolation, abuse limits, and replay protection.
- **Dependencies:** OPS-01, ARCH-03, ID-01; BUG-08 uses this delivery foundation.
- **Tests:** Worker and API tests for delivery retries/dedupe, outage recovery, recipient authorization, cursor reconnect, subscription revocation, and read-vs-delivered semantics.
- **Acceptance:** Offline clients recover missed notifications, delivery state is distinct from read state, retries do not duplicate, revoked endpoints stop receiving, and a provider outage is visible to operations.
- **Rollback:** Disable a channel by feature flag; preserve queued records and expose delayed status.

#### AI-01 — Treat AI output as untrusted, attributable decision support

- **Priority / severity / effort:** P2 / High / L. **Status:** Not Started.
- **Affected files/modules:** `ai-service/app/main.py`, `ai-service/app/gemini_client.py`, patient assessment controller/service under `backend/patient-service/`; evaluation fixtures (new).
- **Scope and evidence:** Symptom/report/diet/voice AI handlers are in `ai-service/app/main.py`; report bytes are sent by `ai-service/app/gemini_client.py`. Patient assessment history accepts client-submitted values in the patient service. The repository does not establish a signed/provenance link from model result to stored assessment.
- **API and data:** Persist model/provider/version, prompt/template version, input categories, processing time, result status, clinician/user confirmation, and provenance; distinguish model-generated, patient-reported, and clinician-authored values. Add safety disclaimers and escalation rules reviewed by clinical owners. Store only necessary content and provide deletion/retention controls.
- **Security:** Authenticated calls, explicit consent for external processing, no PHI in logs, processor contract/region review, prompt-injection handling for uploaded text, strict output schema validation, and human review for high-risk recommendations.
- **Dependencies:** BUG-04, ID-01, consent and clinical product review.
- **Tests:** AI evaluation and integration tests for red flags, unsafe/malformed output, model outage, consent, provenance, identity binding, and telemetry redaction.
- **Acceptance:** Tests cover malformed/model-unavailable output, unsafe escalation, mismatched patient identity, provenance preservation, consent withdrawal, and log redaction. Clinical review signs off the supported use and limits.
- **Rollback:** Disable model-assisted recommendations while preserving user-entered history and access to non-AI workflows.

#### CLIN-01 — Add longitudinal records and patient-controlled sharing

- **Priority / severity / effort:** P3 / High / XL. **Status:** Not Started.
- **Affected files/modules:** Patient service entities/controllers/repositories under `backend/patient-service/`; private document storage adapter (new); legacy snapshots in `ai-service/app/portal_store.py` during migration.
- **Scope:** After identity, consent, migrations and audit controls, support longitudinal allergies, conditions, medications, immunizations, encounters and documents as attributable records. Avoid treating AI analysis or a copied SQLite snapshot as canonical clinical history.
- **API and data:** Versioned patient record resources with patient ID, author/source, clinical time, recorded time, status, provenance, correction/supersession link, and sensitivity class. Private object storage for documents; metadata in patient domain. Patient-controlled grants define provider/caregiver access and expiry.
- **Security:** Field-level access policy, encryption, malware scanning, download audit, retention/deletion policy, and correction history. Define safe access/export formats and avoid public media URLs for health documents.
- **Dependencies:** ID-01, CONSENT-01, OPS-01, ARCH-03, AI-01.
- **Tests:** Patient journey and authorization tests for record create/read/correct/export/revoke, private document access, audit, retention, and migration reconciliation.
- **Acceptance:** Patients can view, correct, export and revoke sharing; every access is attributable; documents are private by default and cannot be fetched without authorization; migration reconciliation is complete.
- **Rollback:** Keep new records behind a feature flag and preserve source records read-only until validated.

#### CLIN-02 — Add prescriptions, medication tracking, and lab workflows

- **Priority / severity / effort:** P3 / High / XL. **Status:** Not Started.
- **Affected files/modules:** Patient/health domain modules under `backend/patient-service/` and `backend/health-service/`; lab integration module only when a provider is selected (new).
- **Scope:** Build on verified clinicians and longitudinal records. This repository does not currently provide a complete prescribing or laboratory order lifecycle.
- **API and data:** Separate medication statement from prescription/order; include prescriber, patient, drug coding, dose/route/frequency, start/end, status, pharmacy, signature/provenance, and change history. Lab orders/results need ordering clinician, performing organization, specimen, codes/units/reference ranges, timestamps and corrected-result linkage. Use standards mapping only with domain review.
- **Security:** Verify prescriber authorization; prevent patient-side editing of clinician-signed content; protect result release and notifications; audit exports and corrections.
- **Dependencies:** ID-02, BOOK-01, CLIN-01, provider registry verification.
- **Tests:** Clinical workflow tests for prescriber authority, medication/order status, amended results, patient matching, coded units, and unauthorized release.
- **Acceptance:** Clinician authorization and signature provenance are enforced; cancelled/amended orders preserve history; unit/code validation and patient identity matching are tested; no result is sent to an unrelated user.
- **Rollback:** Disable creation while retaining read-only access to verified existing records.

#### COMMS-01 — Add secure patient–care-team messaging and telehealth

- **Priority / severity / effort:** P3 / High / XL. **Status:** Not Started.
- **Affected files/modules:** Patient/provider authorization modules and `frontend/src/` conversation UI; conversation API/module and managed video adapter (new under existing domain boundaries).
- **Scope:** Provide a documented, consent-aware communication channel after provider identity and appointment links are reliable. Do not treat current in-app notification polling as a clinical messaging system.
- **API and data:** Conversations bind to patient, authorized participants, care relationship, and appointment where relevant. Store encrypted message/document references, sender, timestamps, delivery/read receipts, retention, and export/audit metadata. For video, integrate a reviewed managed provider with short-lived room tokens and no permanent recording by default.
- **Security:** Membership rechecked on every request and after revocation; attachment scanning; rate/abuse controls; no sensitive content in push previews/logs; clinician availability and emergency limitations clearly stated.
- **Dependencies:** ID-01, ID-02, CONSENT-01, NOTIFY-01, CLIN-01.
- **Tests:** Conversation membership/revocation tests, attachment scan/access tests, delivery/read receipt tests, room-token expiry/participant binding, and no-recording policy.
- **Acceptance:** Unauthorized/revoked users cannot read old/new messages after policy cutoff; delivery failures are visible; video tokens expire and are participant-bound; no recording without explicit policy/consent.
- **Rollback:** Disable new conversations/room creation while preserving secure access to prior records under approved retention policy.

### Wave 3 — Reliability, governance, and scale

#### GOV-01 — Implement privacy rights, retention, and grievance operations

- **Priority / severity / effort:** P2 / High / L (counsel review excluded). **Status:** Not Started.
- **Affected files/modules:** Privacy/account routes under `backend/user-service/` and `backend/patient-service/`, frontend privacy/account pages under `frontend/src/`, processor deletion adapters (new).
- **Scope:** Implement data inventory/classification, purpose and processor register, privacy notices, consent evidence, access/correction/erasure request workflows, grievance escalation, breach response, retention schedules, and vendor data-flow review. Provide a user-facing privacy contact and status tracking.
- **India DPDP planning reference:** The Digital Personal Data Protection Act, 2023 and final DPDP Rules, 2025 have staged commencement. The official commencement notification makes most substantive provisions effective 18 months after publication: 13 May 2027 for the Act notification dated 13 November 2025; the Rules notification similarly stages rules 3, 5–16, 22 and 23 for 14 May 2027. Rules 1, 2, 17–21 commenced on publication; rule 4 is scheduled one year after publication. Confirm the operative text, applicability, organization role, sector-specific obligations, and dates with Indian counsel before release. This engineering backlog is not a legal opinion or compliance certification.
- **Data/API:** Add a request case with verified requester, request type, affected systems, deadline, actions, exceptions, approver and evidence. Ensure deletion propagates to caches, SQLite migration remnants, object storage, processors, and backups under an approved retention design.
- **Security:** Do not promise deletion from immutable backups before expiry; document restoration reapplication/erasure controls. Limit access to request evidence and log actions.
- **Dependencies:** Data inventory and ownership (ARCH-03), ID-01, consent, retention policy and counsel.
- **Tests:** End-to-end rights-request tests for identity verification, export/correction/deletion, processor propagation, exceptions, grievance escalation, and backup restore behavior.
- **Acceptance:** Tabletop and technical tests demonstrate identity verification, access/correction/export/deletion workflows, processor propagation, exception handling, grievance escalation and breach notification decision support. Counsel approves published notices and operational timing.
- **Rollback:** Pause the affected feature or processing purpose if rights/consent handling cannot be completed; retain a documented manual intake route.

#### OPS-02 — Establish observability, SLOs, and incident response

- **Priority / severity / effort:** P2 / High / M. **Status:** Not Started.
- **Affected files/modules:** `docker-compose.yml`, `.github/workflows/`, gateway and service logging/health modules under `backend/` and `ai-service/`.
- **Scope:** Add request tracing across gateway/Java/FastAPI, structured logs, metrics, health/readiness checks, dependency health, queue age, database saturation, SOS delivery outcomes, and incident runbooks. Compose currently has incomplete health checks and application logs should be reviewed for data minimization.
- **API/data:** Propagate a server-generated trace ID; include service/version and outcome metadata, never clinical payloads, credentials, tokens or report text. Define SLOs for login, patient reads, booking, report processing and SOS dispatch.
- **Security:** Restrict telemetry access/retention; scrub URLs and error messages; alert on privilege changes, consent violations, access anomalies, data export and delivery failure.
- **Dependencies:** OPS-01, NOTIFY-01, ownership/on-call assignment.
- **Tests:** Telemetry redaction tests, outage/alert tabletop, trace correlation across services, queue/database saturation alerts, and incident runbook exercise.
- **Acceptance:** Dashboards and alerts are exercised in a staging outage; traces correlate a request across services without PHI; runbooks include rollback, database restore, key rotation and security incident escalation.
- **Rollback:** Disable noisy instrumentation without changing authorization or retaining sensitive debug logs.

#### CI-01 — Make builds reproducible and security checks enforceable

- **Priority / severity / effort:** P2 / Medium / M. **Status:** In Progress (CI now validates Compose/database scripts and runs a disposable PostgreSQL migration test job; pinned dependencies, secret/container scans, SBOM, signing, and protected deployment gates remain).
- **Affected files/modules:** `.github/workflows/backend-ci.yml`, `.github/workflows/codeql.yml`, `.github/dependabot.yml`, `backend/Dockerfile.service`, `ai-service/requirements.txt`.
- **Scope and evidence:** `.github/workflows/backend-ci.yml` and `codeql.yml` exist. `backend/Dockerfile.service` builds with `-DskipTests`; `ai-service/requirements.txt` uses broad version ranges; frontend has a lockfile. Review actual workflow coverage and deployment gates rather than assuming presence equals enforcement.
- **API/data:** Pin Python transitive dependencies with hashes; use Maven dependency convergence and lock/reporting; pin container base images by digest or controlled update policy; generate SBOM and provenance. Run focused unit/integration/contract tests, migration checks, secret scanning, SAST, dependency/container scans, and build artifact signing in CI.
- **Security:** Protect deployment environments and signing keys; require reviewed approvals for production migration/deploy; never put secrets in workflow logs. Maintain a supported patch/update cadence.
- **Dependencies:** Test strategy and staging DB/services.
- **Tests:** Clean reproducible build, required test gate, dependency/image/secret scan, SBOM/signature verification, migration check, and protected deployment gate test.
- **Acceptance:** Clean builds are reproducible; CI fails on an intentionally vulnerable/unpinned artifact according to policy; Docker release build does not skip required tests; critical flows have integration coverage; deployment is blocked on required checks.
- **Rollback:** Retain last known-good signed image and rollback procedure; do not roll back security patches without an explicit exception/expiry.

#### SCALE-01 — Load-test and right-size service boundaries

- **Priority / severity / effort:** P4 / Medium / L. **Status:** Not Started.
- **Affected files/modules:** Load-test scripts and synthetic fixtures under `tests/performance/` (new); Compose/service metrics and query implementations identified from benchmark results.
- **Scope:** Establish measured capacity before adding infrastructure. Current architecture mixes a polling SPA, synchronous gateway, Java services, a Python AI service, shared PostgreSQL credentials/database, and local SQLite. Avoid splitting into additional microservices without ownership and reliability needs.
- **API/data:** Benchmark realistic login, directory, patient read, booking, notification, image/report upload and AI workloads. Define concurrency, latency/error targets, database query budgets, queue throughput and retention. Add indexes only from measured query plans; consider a durable broker for outbox delivery if throughput/retry isolation requires it. Redis may serve cache/rate-limit use, never be the sole durable notification or consent store.
- **Security:** Load tests must include tenant isolation, authorization under cache pressure, rate limits and resource exhaustion; no real PHI in fixtures.
- **Dependencies:** OPS-01/02, ARCH-01/03, notification and booking designs.
- **Tests:** Repeatable load and soak tests for booking contention, AI/upload limits, query plans, event backlog, horizontal scale, and subject-aware cache isolation.
- **Acceptance:** Reproducible load profile, bottleneck report, capacity model, tested horizontal scaling, and no cross-user cache leakage or duplicate durable events.
- **Rollback:** Keep scaling/config changes independently reversible; do not add a new stateful platform without a tested backup and operating owner.

## Target architecture and service ownership

Use the current service boundaries as a starting point, then make ownership explicit before creating more services:

1. **Web client and edge:** React SPA behind TLS, WAF/rate limits, request/body bounds, and a single public gateway. Internal Java and AI ports and the database remain private in production. Prefer a BFF/secure cookie session to persistent browser token storage.
2. **Identity:** One issuer and user directory own verified accounts, roles, sessions, MFA and revocation. Services validate issuer/audience/signature and resolve current authorization rather than trusting stale role claims for sensitive operations.
3. **Clinical/patient domain:** Patient service owns canonical profiles and longitudinal patient records; changes have author, source, purpose, timestamps and version history. A patient ID is a stable opaque identifier, not email.
4. **Consent/relationships:** One authoritative service owns caregiver/provider grants, scopes, expiry and withdrawal. Every domain API enforces those grants; UI visibility is never the authorization boundary.
5. **Provider and scheduling:** Verified provider registry owns credential state and provenance. Scheduling uses transactional slot claims and explicit appointment states. Appointment does not itself grant access to all patient records.
6. **Notifications and SOS:** Source services commit outbox events with domain changes. A durable worker delivers through configured providers and records attempts/acknowledgements. The UI distinguishes queued, sent, delivered, read and caregiver-acknowledged. SOS is supplemental and never represented as emergency services.
7. **AI:** FastAPI is stateless for production workloads. It receives only data necessary for a consented purpose, validates structured outputs, reports model provenance/limits, and never becomes the canonical clinical-record store. Gemini or another external processor must be explicitly configured and reviewed.
8. **Persistence:** PostgreSQL service-owned schemas/migrations for transactional data; private object storage for documents/images. SQLite is limited to local development/test or disposable cache. Backups, restore drills, encryption, retention and data-rights propagation are part of launch readiness.
9. **Integration:** Start with HTTP for synchronous reads and transactional outbox events for asynchronous side effects. Add a managed broker when measured delivery or isolation needs justify operating it. Cache only derived, non-authoritative data with subject-aware keys and revocation behavior.
10. **Operations:** OpenTelemetry traces/metrics/logs with PHI minimization, SLOs, alert ownership, incident runbooks, key rotation, and tested recovery. Build immutable/versioned artifacts with SBOM and controlled dependency updates.

## Cross-cutting definition of done

Every patient-data feature must identify its data owner, purpose, lawful product basis/consent decision, authorized actors, retention, processor transfers, audit events and deletion/correction path. Every write must bind the subject to the authenticated identity or a separately authorized actor. Every sensitive read/export must enforce policy server-side and emit a minimal audit event. Every state transition must be validated and idempotent where retries are possible. Every external call must have bounded timeout, retry policy and failure state. Every migration must be versioned, tested against populated data, backed up, observable and reversible or forward-fixable. Every product claim (“verified”, “sent”, “delivered”, “AI-generated”) must map to recorded evidence.

## Primary references

- Repository source and configuration at commit `9e069de5d366bd3faef615cc0b59a7af9040daa9` (paths cited inline above).
- Government of India, MeitY, [Digital Personal Data Protection Act, 2023 commencement notification, G.S.R. 843(E)](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf).
- Government of India, MeitY, [Digital Personal Data Protection Rules, 2025, Gazette notification](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf).
- India Code, [Digital Personal Data Protection Act, 2023 (Act No. 22 of 2023)](https://www.indiacode.nic.in/bitstream/123456789/22037/1/a2023-22.pdf).

Recheck official notifications and commencement dates before implementation or launch. The legal text and applicability can change or depend on facts not present in this repository.
