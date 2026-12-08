# GitHub Repository Settings

These controls require a repository administrator and are not changed by the
checked-in workflows:

1. Enable Issues and dependency graph / Dependabot alerts.
2. Enable secret scanning and push protection when available for the repository
   plan.
3. Protect `main`: require pull requests, require the Backend CI and CodeQL
   checks, block force pushes, and restrict deletion.
4. Require at least one review for production changes where team size permits.
5. Review Dependabot updates and CodeQL alerts as part of regular maintenance.

The workflow checks only become required branch-protection checks after their
first successful run on the repository.
