# Test Results: US-1510

Run on 2026-12-14 on `feat/US-1510` after merging `origin/main` (US-1412, #274) into it (merge commit `79603b6a`), as the project rule requires when two stories share `main`.

| Check | Command | Exit | Result |
|---|---|---|---|
| Build | `npx electron-vite build` | 0 | Bundles built |
| Full suite + coverage (1st) | `npx vitest run tests/ --coverage` | 1 | 266 of 267 files passed; 4,443 passed, 1 failed, 1 skipped |
| Full suite + coverage (2nd, after the fix) | `npx vitest run tests/ --coverage` | 0 | 267 files passed; 4,444 passed, 1 skipped |
| ESLint | `npx eslint . --max-warnings 0` | 0 | Clean |
| Prettier | `npx prettier --check .` | 0 | Clean |

## The one failure and its fix (in-stage attempt 1)

- **Failed:** `tests/main/featureDocsStatus.test.js`: "US-1510 is built (its intent finished Code Generation) but still says 📋 Planned".
- **Cause:** the story's feature docs were not moved to 🚧 when the work started.
- **Fix:** US-1510 is now marked 🚧 In progress in its story heading, in the EPIC-15 Status line and in the `docs/FEATURES.md` row. The test then passed on its own (10 of 10), and the second full run was green.

## Coverage (v8, from the second full run)

- All files: 95.8% lines, 93.94% statements, 87.35% branches, 91.77% functions. The floor is 80% lines.
- `src/shared/freeQualification.js`: 100% lines (14 of 14).
- `src/main/freeSessions.js`: 99.08% lines (216 of 218; lines 466–467 are not covered).
- Report: `coverage/coverage-summary.json`.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T1 coverage floor | team.md Testing Posture; plan Testing Contract | ≥ 80% lines, all of `src/**` | 95.8% | 2nd full run above | build-and-test | Met |
| T2 suite green | Testing Contract scope floor | 0 failures | 0 failed, 1 skipped | 2nd full run above | build-and-test | Met |
| T3 one test per requirement | Testing Contract (Minimal) | each FR/NFR has a test | 18 of 18 traced | `cross-unit-traceability.md` | build-and-test | Met |
| T4 lint and format | project.md Mandated | ESLint and Prettier clean | both exit 0 | commands above | build-and-test | Met |
| T5 CI before merge | team.md Testing Posture | full suite in CI on the PR | not run here | — | none (the plan runs no CI Pipeline) | N/A: the plan runs no CI Pipeline. The existing `verify` job still runs on the pull request. |

No browser behavior is part of this story; all tests ran in Node.
