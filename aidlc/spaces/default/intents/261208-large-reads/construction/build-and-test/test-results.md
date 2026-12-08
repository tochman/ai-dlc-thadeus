# Test Results: US-0216

Branch `feat/US-0216`, 2026-12-08. `origin/main` is 6 commits ahead, all `chore: sync .thadeus` (token and usage logs only, no code), so no merge was needed before the runs.

## Run 2 (after loop-back 1), final

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 0 | 257 files, 4141 passed, 1 skipped, 0 failed |
| `npx eslint` on the 8 changed JS/JSX files | 0 | clean |
| `npx prettier --check` on the 10 changed files (incl. locales) | 0 | clean |

Coverage, all files (v8): statements 93.83%, branches 87.14%, functions 91.78%, lines 95.63%. New `src/main/largeReads.js`: 94.33% lines. `src/renderer/TokenDetail.jsx`: 96.66% lines.

Where the checks ran: the reader and IPC tests in Node; the Large reads section in jsdom (a DOM emulator), not a real browser. Nothing in this story needs native browser behaviour.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-SUITE | team.md Testing Posture | full suite green | 4141 passed, 0 failed | run 2 | build-and-test | Met |
| T-COV | team.md Testing Posture | ≥ 80% lines | 95.63% | run 2 | build-and-test | Met |
| T-LINT | team.md Code Style | ESLint and Prettier clean | clean | run 2 | build-and-test | Met |
| T-FR | requirements.md FR1–FR5, NFR1–NFR4 | all built and tested | 20/20 covered | `cross-unit-traceability.md` | build-and-test | Met |
| T-I18N | team.md Code Style | same keys in sv and en | `i18nKeys.test.js` green | run 2 | build-and-test | Met |
| T-CI | Testing Contract | tests in CI before merge | N/A | the plan runs no CI Pipeline; the pull request's `verify` job runs the suite | — | N/A |

## Run 1, failed

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 1 | 257 files, 4138 passed, 2 failed, 1 skipped |
| `npx vitest run tests/main/opencodePlugin.test.js` | 0 | 44 passed (rerun of the second failure on its own) |

1. `tests/renderer/noNativeTitle.test.jsx` (US-0414 FR2.1): `expected [ 'TokenDetail.jsx:475 <td>' ] to deeply equal []`. The new file cell used a native `title=`. Caused by this story; fixed in loop-back 1.
2. `tests/main/opencodePlugin.test.js` › "three permission.asked in the same millisecond … (SCD7)": failed under the full run, passed alone and in run 2. A timing test under load, not touched by this story.

## Loop-Back Log

### Loop-back 1 — 2026-12-08T09:48:37Z

- **Diagnosis:** `noNativeTitle.test.jsx` fails on `TokenDetail.jsx:475`: the Large reads file cell uses a native `title=` for the full path.
- **Root-cause stage:** code-generation
- **Planned fix:** show the full path through the app's `Tooltip.jsx` instead of `title=`, with a test that the full path is still reachable; no other change.
- **Estimated impact:** effort one line plus a test; no cost; low risk. Chosen by the person ("Retry with fix").
