# Health Check Report — v0.3.4 (US-0906)

## Pre-deployment health

| Check | Threshold | Result | Verdict |
|---|---|---|---|
| Full test suite (`npx vitest run tests/ --coverage`) | all green | 218 files, 3,394 passed, 1 skipped | ✅ |
| Line coverage | ≥ 80% (team posture) | 94.5% | ✅ |
| Renderer project alone | all green | 76 files, 1,119 tests | ✅ |
| Built-app end-to-end (`npx playwright test`) | all green | 31 passed | ✅ |
| ESLint (`npx eslint . --max-warnings 0`) | no diagnostics | clean | ✅ |
| Prettier (`npx prettier --check .`) | no diffs | clean | ✅ |
| Production build (`npm run build`) | exit 0 | Electron bundles plus universal `.dmg` | ✅ |
| Secret scan (gitleaks in `verify`) | no secrets | runs on the pull request | ⏳ CI |
| Tag matches `package.json` | exact | tag not cut yet | ⏳ at tag |
| `.deb` glibc floor | `GLIBC_2.35`, `GLIBCXX_3.4.30` | `scripts/check-glibc.mjs` runs in `build-linux` | ⏳ CI |

## Runtime health after publishing

The app has no server, so there is no service health metric to watch. The signals that a release is healthy are:

- **Release assets**: the `.dmg`, the `.deb` and `SHA256SUMS.txt` are all present on the GitHub release.
- **Updater integrity**: the app verifies its download against `SHA256SUMS.txt` and stops on a mismatch (EPIC-04 US-0407), so a corrupted or truncated artifact never installs.
- **Version identity**: the installed app shows `0.3.4` in About, and an earlier install is offered the update.

These are manual checks after publication. The person asked for no manual testing in this intent, so none were run here; they remain part of the release checklist.

## Failure signals and response

| Signal | Response |
|---|---|
| `verify` fails on the release pull request | fix on the branch, push, wait for a green run; do not tag |
| `build-mac` or `build-linux` fails | fix the packaging on the branch; the tag is not cut |
| glibc check fails | rebuild on `ubuntu-22.04` (the workflow already pins it) |
| A published release is broken | mark it a prerelease, then fix forward as the next patch |
