# Testing

## Commands

Run checks from the repository root:

```bash
cd backend && ./mvnw -B verify
cd ../frontend && npm ci && npm test && npm run build
cd ../ai-service && python -m pip install --require-hashes -r requirements.txt && PYTHONPATH=. pytest -q
```

Spring service tests use an explicit `test` profile, Flyway migrations, and
`ddl-auto=validate`. By default they use isolated in-memory H2 databases and do
not read `DB_URL`; only the separate `TEST_DB_URL`, `TEST_DB_USERNAME`, and
`TEST_DB_PASSWORD` variables can select a test database. H2 tests exercise
service endpoints and persistence. The PostgreSQL CI job runs migrations using
separate per-service runtime and migrator roles.

## Current execution record

- **Frontend (`frontend/`):** Re-verified after final edits on 9 December 2026: `npm test` passed (**25/25** Vitest tests), `./node_modules/.bin/tsc --noEmit` passed, and `npm run build` (`tsc -b && vite build`) succeeded in 5.33s. Vitest prints jsdom `window.scrollTo` warnings on route changes, which do not fail the suite.
- **AI service (`ai-service/`):** Re-verified after final edits on 9 December 2026: Python 3.12 dependencies installed cleanly with `--require-hashes -r requirements.txt` into an isolated venv matching `ai-service/Dockerfile`, `python -m compileall -q app tests` succeeded, and `PYTHONPATH=. pytest -v` passed (**38/38 tests passed, 0 warnings** in 1.41s on Python 3.12.13 and 1.57s on Python 3.14.10) after fixing a `NameError` in `caretaker/care-brief`, a nested SQLite transaction lock in `upsert_patient_snapshot`, import-time `DEFAULT_DB_PATH` default binding in `portal_store.py`, and test DB/key isolation.
- **Configuration, Compose & security automation:** Re-verified after final edits: `docker compose config --quiet` and `docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet` passed with placeholder env variables; `bash -n database/02_create_service_roles.sh` passed; `pom.xml` XML parsing passed across all 6 Maven modules; `.github/workflows/*.yml` and `.github/security/*.yaml` passed `yaml.safe_load`; `ai-service/requirements.txt` hash-lock check passed (33 packages, 693 sha256 hashes); `git diff --check` passed.
- **Java microservices (`backend/`):** Blocked locally because this host only provides OpenJDK 25 without `javac`/JDK 17 (`release version 17 not supported`). No local Java compile/unit/PostgreSQL test pass is claimed. Inspection of CI run `48238900073` (`feat/smartcare-v2` HEAD `9e069de`) plus static Spring Boot 4.2/source audit identified and fixed: `UserServiceApplicationTests` (`AutoConfigureMockMvc` Spring Boot 4 import path), `UserServiceTest` (`getUsers(Pageable)` refactor alignment), `HospitalServiceIntegrationTests` (`smartcare.seed.enabled=true` for test profile), and `GatewayProxyController` (`/api/v1/admin/**` routing, traversal guard, bounded response size, `X-Request-ID` forwarding). Live execution of `./mvnw -B verify`, `postgres-integration`, CodeQL (`python` + `java-kotlin` + `javascript-typescript`), Trivy/pip-audit/SBOM/attestation workflows remains **CI pending** until changes are authorized to be pushed.
- **Database roles, TLS & backup/restore:** `database/01_init_schemas.sql` and `database/02_create_service_roles.sh` have not been executed against a live PostgreSQL 16 engine locally (`docker info` permission denied on local socket). Backup, restore drills, and existing populated-volume Flyway baseline upgrades remain **not done / externally dependent**.

## CI

- `.github/workflows/backend-ci.yml`: Runs `test` (Maven Temurin 17 `./mvnw -B validate` + `verify` + JAR upload), `postgres-integration` (PostgreSQL 16 service, `01_init_schemas.sql`, `02_create_service_roles.sh`, per-service Flyway + `verify` using separate runtime/migrator credentials), `frontend` (Node 22), `ai-service` (Python 3.12 `--require-hashes` + `pytest -q`), and `configuration` (Compose base/prod, bash syntax, YAML & requirements hash validation).
- `.github/workflows/security.yml`: Runs `dependency-audit` (`pip-audit`, `npm audit --audit-level=high`, Trivy `fs` vuln), `secret-and-iac-scan` (Trivy `secret` + `misconfig` + SARIF upload), `container-verify` (builds all 8 images + Trivy + Anchore CycloneDX SBOM), `sbom-and-provenance` (CycloneDX SBOM + `actions/attest-build-provenance`), and `security-gate`.
- `.github/workflows/codeql.yml`: Analyzes `java-kotlin`, `javascript-typescript`, and `python` using SHA-pinned GitHub Actions.
