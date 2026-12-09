# Test Results: US-0610 (run 1)

Branch `feat/US-0610`, uncommitted build. `origin/main` has not moved since the branch was cut, so no merge with `main` is needed.

## Commands

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 1 | 260 files: 259 passed, 1 failed. 4,305 tests: 4,303 passed, 1 failed, 1 skipped. No coverage report was printed because the run failed. |
| `npx eslint .` | 0 | clean |
| `npx prettier --check src tests` | 0 | all files formatted |
| `aidlc engine sensor-traceability --stage build-and-test` | 0 | pass, nothing uncovered |

## Failure

- Test: `tests/main/theme.test.js` › "the US-0417 LCARS language" › "keeps amber for the mark, the focus ring and the Astrometrics writes only".
- Assertion: `expected [ '.lcars-chip--sync-pending' ] to deeply equal []`.
- Cause: the new "saved here" sync chip class in `src/renderer/theme.css` uses the reserved amber. The rule is US-0417's LCARS colour language. Root cause stage: Code Generation (generated source).
- Candidate fix: give `.lcars-chip--sync-pending` a non-amber LCARS colour from the existing palette. One CSS line, no behaviour change.

## Run 2 (after loop-back 1)

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 0 | 260 files passed. 4,304 tests passed, 1 skipped. Lines 95.77%, statements 93.88%, branches 87.28%, functions 91.77%. |
| `npm run lint` | 0 | clean |
| `npx prettier --check src tests` | 0 | all files formatted |
| `npx electron-vite build && npx playwright test` (real Electron/Chromium) | 1 | 32 passed, 2 failed, 3 skipped |

### End-to-end failures

- Failing tests: `tests/e2e/planning.spec.js:143` (FR9.1, on main) and `:150` (FR9.2, on a story branch).
- Both fail at `pushAndCheck` (spec :124). The assertion `expect(epic).toContain('**US-0102: Second story** 📋 Planned\n')` fails: origin/main still shows US-0102 in a release.
- Cause: `dropHeld` (`src/main/planningSync.js` around 974-1006) tests each open action on its own against `origin/<target>`. It resets between actions and does not filter by state. A pending "remove US-0102 from its release" changes nothing on a base where US-0102 has no release, so it counts as held and is dropped before it is committed. The earlier "add to v1.0.0" is then pushed alone. The same flaw causes the known ceiling (a reversed action is never dropped).
- Candidate fix: in `dropHeld`, apply every open release action in record order on the base, with no reset between them. Drop them as a group only when the tree is then unchanged; otherwise drop none. Write a failing unit test first: two pending entries, add to v1.0.0 and then remove, on a base where the story has no release. Both must stay.

## Run 3 (after loop-back 2): final

`origin/main` has no commits ahead of the branch, so no merge with `main` is needed.

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 0 | 260 files passed. 4,306 tests passed, 1 skipped. Lines 95.77%, statements 93.88%, branches 87.28%, functions 91.75%. |
| `npm run lint` | 0 | clean |
| `npx prettier --check src tests` | 0 | all files formatted |
| `npx electron-vite build && npx playwright test` (real Electron/Chromium) | 0 | 33 passed, 1 failed, 3 skipped. The failure: `motion.spec.js:117` US-0050 (b) at CPU 6×. |
| `npx playwright test tests/e2e/motion.spec.js` (rerun) | 0 | All passed. US-0050 (b) median p95 is 18.6 ms at CPU 6× and 18.5 ms at CPU 1×, against a budget of 20 ms. |
| `npm run perf:check` (Code Generation Step 11, second run) | 0 | Every budget passed. viewSwitchP95Ms 19.5 (budget 88), freeFlightMainHeapMb 11.63 (budget 12), startupMs 324 (budget 330). |

- The planning e2e tests (FR9.1, FR9.2) that failed in run 2 now pass.
- The US-0050 frame test measures the intent list and Timeline, which this story does not touch. It passed on the rerun, so the failure is recorded as flaky. It is the known flaky frame test, US-0057.

## Loop-Back Log

### Loop-back 1 — 2026-12-09T14:10:00Z

- Diagnosis: `.lcars-chip--sync-pending` in `src/renderer/theme.css` uses the reserved amber, so `tests/main/theme.test.js` (US-0417) fails.
- Root-cause stage: code-generation (zero-Unit).
- Planned fix: give that chip a non-amber colour from the existing LCARS palette, then rerun `theme.test.js` and the full suite.
- Estimated impact: effort is one CSS line; no financial cost; risk is low (look only). The person chose "Retry with fix".

### Loop-back 2 — 2026-12-09T15:30:00Z

- Diagnosis: `dropHeld` checks each open action on its own and drops a pending "remove from release" whose effect depends on an earlier pending "add". That fails two end-to-end planning tests (FR9.1, FR9.2).
- Root-cause stage: code-generation (zero-Unit).
- Planned fix: test first, with a unit test that has two pending entries (add, then remove) on a base where the story has no release; both must stay. Then apply the open release actions together, in record order, on the base, and drop them only as a group when the tree is unchanged. Rerun the unit suite and e2e.
- Estimated impact: small effort; no financial cost; low to medium risk. The person chose "Retry with fix".
