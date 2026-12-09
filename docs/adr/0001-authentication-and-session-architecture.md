# ADR 0001: Authentication and session architecture

- **Status:** Proposed; deployment and identity-provider contract review is required before implementation.
- **Date:** 2026-12-09
- **Scope:** User identity, browser sessions, API access tokens, logout and revocation across SmartCare services.

## Context

The current SPA stores a one-hour bearer token in `localStorage`. The User
Service signs HS256 tokens with `JWT_SECRET`, and the same secret is available
to domain services that validate those tokens. Tokens identify users by local
numeric ID and carry role/email claims, but there is no server-side session or
revocation record. Logout clears browser storage only. Supabase exchange
validates signature, issuer, audience, authenticated role, subject, expiry and
non-anonymous status, then resolves the local account by email; the external
subject and verified-contact state are not persisted as the identity binding.

These choices do not provide immediate revocation after password/role changes,
do not distinguish the User Service as the only token issuer, and expose a
bearer token to browser script execution. An access-token-only change in one
service would not solve the same lifecycle across all services.

## Proposed model

1. **Canonical principal:** The immutable SmartCare user ID is the internal
   principal. Federated identities are linked by the pair (`issuer`, `subject`)
   under a unique constraint. Email and phone are mutable contact attributes,
   never the account-linking key. A federated login must satisfy the provider's
   documented verified-contact policy before linking or using verified contact
   data.
2. **Issuer ownership:** The User Service is the only service allowed to issue
   SmartCare access tokens. Use an asymmetric signing key held by the User
   Service; resource services receive verification keys only. Tokens carry an
   explicit issuer, a service audience, subject, issue/expiry times, unique
   token ID and current authorization version. Services reject missing or
   mismatched issuer/audience claims.
3. **Revocable sessions:** The User Service owns refresh sessions and revocation
   state. Store only hashes of opaque refresh secrets. Rotate them on use and
   revoke the session on logout, password change, account disablement, or
   suspected compromise. Role changes increment an authorization version.
   Sensitive services must enforce the approved maximum revocation delay rather
   than relying on browser token deletion.
4. **Browser transport:** Prefer a same-origin backend session using
   `HttpOnly`, `Secure`, and `SameSite` cookies, with CSRF defenses for
   state-changing requests. The browser must not persist long-lived bearer or
   refresh credentials in `localStorage`. If deployment constraints require
   bearer access tokens, keep them in memory, use short expiry, and document the
   residual XSS and revocation risks.
5. **Resource authorization:** A valid token authenticates a principal; it does
   not grant access to a patient record. Each service continues to check subject,
   relationship, purpose and consent at the resource boundary, and records
   security-relevant outcomes without logging tokens or health payloads.

## Decisions required before implementation

- Confirm whether the production frontend and API can be served from one origin
  through the gateway, and identify the approved CSRF/origin policy.
- Confirm Supabase issuer, audience, signing-key rotation method and exact
  verified email/phone claim contract. Define account-linking behavior for
  existing local accounts with matching email addresses.
- Choose the required revocation delay for patient-data and administrative
  access. This determines whether services use online session introspection,
  a shared revocation cache with bounded staleness, or another approved control.
- Select asymmetric key custody and rotation process, token lifetime, audience
  names, and backward-compatible migration window for existing tokens.
- Define verification, recovery, privileged-role MFA, lockout and audit
  requirements with the product and operations owners.

## Rollout outline

1. Inventory existing account identities and define duplicate/linking cases;
   do not auto-link based only on email.
2. Add external-identity and session tables with versioned migrations, hashes,
   expiry, revocation reason and audit fields; back up and reconcile existing
   users before enabling identity linking.
3. Publish verification keys and add issuer/audience checks to every consumer.
   Support old tokens only for a bounded migration period, then remove shared
   signing secrets from resource services.
4. Add refresh rotation, logout/revocation, role-version checks and regression
   tests for cross-service revocation and stale authorization.
5. Introduce the approved browser transport with CSRF and same-origin tests;
   remove persistent browser bearer-token storage after migration.
6. Add verified-contact, recovery, MFA and throttling workflows before enabling
   real-patient production use.

## Current implementation status

None of the proposed session, asymmetric signing, cookie, verified-contact,
refresh, MFA or recovery controls are implemented by this ADR. Existing local
bearer-token behavior remains in place until the decisions above are reviewed
and the changes can be deployed as one compatible cross-service rollout.
