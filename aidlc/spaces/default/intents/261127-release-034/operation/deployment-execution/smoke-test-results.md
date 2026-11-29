# Smoke Test Results — v0.3.4 (US-0906)

## Automated smoke, after merging `main` (2026-11-29)

| Check | Command | Result |
|---|---|---|
| Full suite with the coverage floor | `npx vitest run tests/ --coverage` | 218 files, 3,394 passed, 1 skipped; 94.5% lines; 344.8 s |
| ESLint | `npx eslint . --max-warnings 0` | no diagnostics |
| Prettier | `npx prettier --check .` | all files match |
| Production build | `npx electron-vite build` | succeeded |
| Built-app journeys | `npx playwright test` | 31 passed, 3.8 min |
| Feature docs consistency | `npx vitest run --project main tests/main/featureDocsStatus.test.js` | 10 passed |

One failure came out of the first post-merge run and was fixed rather than waved through: `tests/main/pulseObserver.test.js` saw the new file `kept.md` twice. The observer reports a new file as both `add` and `change`, both mapped to `write`, so the test now asserts that `kept.md` is reported and that nothing from `.git`, `node_modules`, `dist/` or `*.log` is — which is what the criterion says. The full suite then passed on the rerun.

## What was not run

| Check | Why |
|---|---|
| Manual `.dmg` install and update | The person asked for no manual testing in this intent. It stays on the release checklist before the tag. |
| Post-publish smoke test (three files present, an earlier install offered the update, About shows `0.3.4`) | Nothing is published yet; the tag waits for green CI. |
| CI `verify` job (secret scan, coverage, ESLint, Prettier, built-app journeys on Ubuntu) | Runs on the release pull request. |
| CI `build-mac` and `build-linux` (`.dmg`, `.deb`, glibc check) | Run on the release pull request and on the tag. |

## Verdict

The build is smoke-tested and healthy for a release. The deployment itself is held until the release pull request's CI is green, as the person asked.
