# Deployment Execution Questions — v0.3.4 (US-0906)

## Sources

- [desc] Initial description: "Start working on release 0.3.4".
- [scope] Workflow-selected scope: `ultra-express`.
- [Q1] Person, 2026-11-29: release `0.3.4` carries US-0061 and US-0906 only; US-0304, US-1306 and US-1307 move to `0.3.41`.
- [Q2] Person, 2026-11-29: do not perform manual tests.
- [Q3] Person, 2026-11-29: do not tag until the required automated CI checks pass.
- [Q4] Person, 2026-11-29: keep US-0906 on `feat/US-0906`; do not merge draft PR #173.
- [memory:M1] `team.md` — Deployment: a release is a git tag `vX.Y.Z` on `main` after a release pull request bumps `package.json`; the tag drives `.github/workflows/release.yml`.
- [memory:M2] `project.md` — feature docs are updated in Deployment Execution, before the pull request.

## Q1. [release engineer] Are the pre-deployment checks passing?

The automated checks that gate a release are the ones in `.github/workflows/release.yml` (`verify`: secret scan, tag/version match, coverage tests, ESLint, Prettier, built-app end-to-end tests) plus the local build and suite recorded in `construction/build-and-test/test-results.md`.

A. Yes — the local build and the full suite pass; CI on the release pull request is still to run.
B. No — something fails and must be fixed first.
X. Other (please specify)

[Answer]: A

## Q2. [release engineer] Are database migrations required and tested?

A. No — the app keeps its data in `userData/` JSON files and has no database, so there is nothing to migrate.
B. Yes — a migration is required and must be run before the release.
X. Other (please specify)

[Answer]: A

## Q3. [operations engineer] Are dependent services available and healthy?

A. Not applicable — this is an unsigned desktop app shipped from GitHub releases, with no server, staging environment or dependent service.
B. There is a dependency that must be checked first.
X. Other (please specify)

[Answer]: A

## Q4. [release engineer] What is the deployment window?

A. When the release pull request's CI is green and the `.dmg` hand check is done, then the merge and the `v0.3.4` tag.
B. A fixed date and time.
X. Other (please specify)

[Answer]: A
