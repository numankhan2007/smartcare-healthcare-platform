# SmartCare Security & Privacy Notes

## 1. Authentication & Authorization

- Passwords are hashed server-side using BCrypt in `user-service`. Frontend never handles password hashing or database connections.
- Sessions store signed JWT access tokens via `AuthContext` (`localStorage`). Protected routes verify token presence and user role (`PATIENT`, `CAREGIVER`, `ADMIN`), redirecting unauthorized requests without relying solely on client-side guards.
- Backend endpoints use Spring Security stateless JWT verification (`@PreAuthorize`) and resource-ownership validation (`patientUserId == principal`, `userId == principal`).

## 2. Known Security Gaps & Hardening Checklist Before Production

1. **JWT Secret:** `.env.example` provides a local development secret; replace `JWT_SECRET` with a >=256-bit secret managed securely before production deployment.
2. **Cookie Transport:** Current architecture issues bearer JWTs returned in JSON and stored in browser storage; migrating to `HttpOnly; Secure; SameSite=Lax` cookies with CSRF protection is recommended for hardened production deployments.
3. **CORS & HTTPS:** Restrict `CORS_ALLOWED_ORIGINS` strictly to verified origins behind HTTPS TLS termination.
4. **Caretaker Scoping Gap:** `patient-service` currently allows `ADMIN`, `DOCTOR`, or resource owner on `/patients/{userId}/profile`. Enabling read-only shared caretaker views requires explicit caregiver relationship & scope verification in backend services rather than opening endpoints blindly.
5. **AI Data Minimization:** Symptom requests send only current symptom text, optional age, duration, and severity to `ai-service` without names, emails, or identifiers.
