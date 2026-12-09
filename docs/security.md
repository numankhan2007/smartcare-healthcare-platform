# SmartCare Security & Privacy Notes

## 1. Authentication & Authorization

- Passwords are hashed server-side using BCrypt in `user-service`. Frontend never handles password hashing or database connections.
- The SPA currently stores signed bearer access tokens via `AuthContext` in `localStorage`. Protected routes improve navigation, but backend authorization remains the security boundary.
- Backend endpoints use Spring Security stateless JWT verification (`@PreAuthorize`) and resource-ownership validation. The patient profile-by-ID route denies doctors until an authoritative care-relationship model exists.
- AI caregiver access is checked server-side against accepted invitations and recorded scopes. New invitations grant no patient-data scopes; only the patient can change scopes or revoke, and only the invited caregiver can accept or decline.
- Report routes authenticate patients at ASGI entry before parsing request bodies. Report analysis and PHI-bearing symptom, diet, caregiver, and clinician prompts use local processing until per-user consent for an external processor exists.

## 2. Known Security Gaps & Hardening Checklist Before Production

1. **JWT Secret:** `JWT_SECRET` has no code or Compose fallback. A unique value of at least 32 random bytes is required; inject it from a secret manager in deployed environments. Never reuse the documented test-only key.
2. **Cookie Transport:** Current architecture issues bearer JWTs returned in JSON and stored in browser storage. The proposed cross-service identity and session design, including browser transport and CSRF decisions, is in [ADR 0001](adr/0001-authentication-and-session-architecture.md).
3. **CORS & HTTPS:** Restrict `CORS_ALLOWED_ORIGINS` strictly to verified origins behind HTTPS TLS termination.
4. **Clinical Relationship Workflow:** Doctor profile reads are denied by default until verified assignments, permitted purpose, and audit events are implemented. Caregiver data remains in the AI service's SQLite store; canonical consent ownership and append-only consent history are not yet implemented.
5. **AI Processor Consent:** Gemini is not used for patient health context. Provider-directory guide enrichment can use Gemini when configured. A per-user disclosure, consent, processor-region, and retention workflow is still required before sending health context externally.
6. **Token Lifecycle:** The SPA stores one-hour bearer access tokens in `localStorage`; refresh rotation, revocation across services, verified account linkage, recovery protections, and privileged-user MFA remain open. See ADR 0001 for the proposed design and required deployment decisions.
7. **Database Isolation & Gateway Hardening:** Compose provisions distinct runtime and migrator logins. Runtime roles have DML access only to their application schema; migrators own schema objects and Flyway history is kept in a separate schema. `docker-compose.prod.yml` exposes only `api-gateway`, enforces `sslmode=verify-full`, mounts secrets read-only, sets `read_only: true` and `no-new-privileges:true`, and drops Linux capabilities. `GatewayProxyController` enforces request/response byte limits (`smartcare.gateway.max-request-bytes`, `smartcare.gateway.max-response-bytes`), rejects path traversal (`..`), matches strict segment prefixes, and routes `/api/v1/admin/**`. PostgreSQL CI still needs a GitHub Actions run to exercise runtime/migrator grants.
8. **Data Durability:** Named Compose volumes protect local container recreation, but production backups, restore drills, encryption, and upload retention are not configured.

SmartCare is **not** production-ready for real patient records until Temurin 17 CI and PostgreSQL 16 integration pass on GitHub Actions, ADR 0001 identity/session/cookie/revocation decisions are finalized and implemented, verified provider/care-relationship and consent workflows are in place, and database backups/TLS/legal/clinical reviews are completed; see [the engineering backlog](SMARTCARE_ENGINEERING_BACKLOG.md).
