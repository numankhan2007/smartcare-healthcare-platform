# Testing

## Commands

Run checks from the repository root:

```bash
cd backend && ./mvnw -B verify
cd ../frontend && npm ci && npm test && npm run build
cd ../ai-service && python -m pip install -r requirements.txt && PYTHONPATH=. pytest -q
```

Spring service tests use an explicit `test` profile and isolated in-memory H2
databases. They do not connect to the developer or deployment database. They
exercise service endpoints and persistence behavior, but H2 is not a substitute
for PostgreSQL integration testing. Production currently uses PostgreSQL.

## Current execution record

On 9 December 2026, this audit attempted `./mvnw -B test` from `backend/`. The
command did not start: the wrapper could not download Maven 3.10.1 from Maven
Central in this restricted environment. The host has Java 25 and no `javac`,
while the project targets Java 17; no Java build or test result is claimed for
this audit. Run `./mvnw -B verify` in CI or a network-enabled JDK 17 environment.

Frontend checks were run on 9 December 2026: `npm test` passed (16 tests), and
`npm run build` passed (TypeScript and Vite production build). Vitest printed
jsdom `window.scrollTo` not-implemented diagnostics during the suite, but no test
failed. The AI suite was attempted with `PYTHONPATH=. timeout 45s pytest -vv -s`;
it did not complete within 45 seconds and was stopped while the first health
benchmark test was running. No Python test pass is claimed; investigate the
benchmark cost and rerun the full suite before release.

## CI

`.github/workflows/backend-ci.yml` runs Maven validation and `verify` on backend
pull requests and relevant pushes. It currently runs H2-backed tests; a
PostgreSQL-backed integration-test job remains future work.
