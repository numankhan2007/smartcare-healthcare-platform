# GitHub Repository Settings

These controls require a repository administrator and are not changed by the
checked-in workflows:

1. Enable Issues and dependency graph / Dependabot alerts.
2. Enable secret scanning and push protection when available for the repository
   plan.
3. Protect `main`: require pull requests, block force pushes, restrict deletion,
   and require these status checks after their first run on GitHub Actions:
   - `Backend CI`: `test`, `postgres-integration`, `frontend`, `ai-service`,
     `configuration`
   - `Security & Supply Chain`: `Security & Supply Chain Gate` (or granularly:
     `Dependency Vulnerability Audit`, `Secret & IaC Scan`,
     `SBOM & Build Provenance`, and `Container Verification (...)`)
   - `CodeQL`: `Analyze (java-kotlin)`, `Analyze (javascript-typescript)`,
     `Analyze (python)`
4. Require at least one review for production changes where team size permits.
5. Review Dependabot updates, Trivy SARIF findings, and CodeQL alerts as part
   of regular maintenance.

The workflow checks only become selectable as required branch-protection checks
after their first run on the repository. Both `main` and `feat/smartcare-v2`
currently return HTTP 404 (unprotected) via GitHub API and require manual
administrator activation.
