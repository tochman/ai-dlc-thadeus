# Test Results — US-0420

## Build

- Command: `npm run build`
- Exit code: 0
- Result: Electron Vite main, preload, and renderer builds succeeded; third-party licenses generated; macOS universal packaging completed and created `dist/THADEUS-0.3.31-universal.dmg`.
- Build warnings: electron-builder reported duplicate dependency references during packaging. They did not fail the build.

## Tests

- Focused unit/regression command: `npx vitest run tests/main/agentEvents.test.js tests/main/agentIpc.test.js tests/main/pulse.test.js tests/main/pulseObserver.test.js tests/renderer/AppShell.test.jsx tests/renderer/IntentDetail.test.jsx tests/renderer/TerminalPanel.test.jsx tests/renderer/PulseView.test.jsx tests/renderer/pulseScene.test.jsx`
  - Exit code: 0; 9 files passed, 275 tests passed.
- Integration/boundary command: `npx vitest run tests/main/agentIpc.test.js tests/main/agentEvents.test.js tests/main/pulse.test.js tests/renderer/TerminalPanel.test.jsx tests/renderer/PulseView.test.jsx`
  - Exit code: 0; 5 files passed, 175 tests passed. Main-process checks ran in Node and renderer checks in jsdom, not a real browser engine.
- Full-suite coverage command: `npx vitest run tests/ --coverage`
  - Rerun exit code: 0; 215 files passed; 3,364 tests passed, 1 skipped, 0 failed.
  - Coverage: 94.53% lines overall (13,885/14,688), above the 80% project floor. The report includes `src/**` and the configured `.opencode` plugin.
- Formatting: `npm run format:check` passed.
- Lint: `npm run lint` passed with zero warnings.
- Whitespace validation: `git diff --check` is recorded after the final artifact updates.

## Target verification

| Target | Expected | Actual / evidence | Owning stage | Verdict |
|---|---|---|---|---|
| Project build | `npm run build` exits 0 | Rerun exit 0; Electron Vite, license report, and macOS universal package completed | Build and Test | Met |
| Focused regressions | All selected tests pass | Rerun: 9 files, 275 passed | Build and Test | Met |
| Integration boundaries | All selected boundary tests pass | Rerun: 5 files, 175 passed; Node + jsdom | Build and Test | Met |
| Full-suite coverage floor | ≥80% lines across `src/**` | Rerun: 215 files; 3,364 passed, 1 skipped; 94.53% lines overall (13,885/14,688) | Build and Test | Met |
| CI before merge | CI test execution when CI Pipeline is in the plan | This plan skips CI Pipeline | CI Pipeline | N/A — the plan runs no CI Pipeline |
| Requirement traceability | Every direct FR/NFR has a valid existing target | `aidlc engine sensor-traceability --stage build-and-test` passed; all six IDs covered by exact existing targets | Code Generation | Met |

## Failure diagnosis and estimated repair

- Root cause: Code Generation added amber to the Claude harness tag despite the existing US-0417 rule and test reserving amber for the mark and focus ring. A small CSS change can use the existing steel/slate palette instead. Effort: approximately 5 minutes; financial cost: $0; risk: low, with the existing theme test and focused US-0420 tests verifying the revised color.
- Separate traceability defect: the six `OK` rows in Code Generation `traceability.json` use multi-path prose rather than one existing workspace-relative target per row. Correcting each target to a single existing file is a small record-only change. Effort: approximately 5 minutes; financial cost: $0; risk: low, checked by rerunning the traceability sensor.
- Both issues originate in Code Generation outputs. No source or test configuration was changed during Build and Test.

## Loop-back re-verification

- Repair evidence: Code Generation changed the Claude tag to `--slate-5`, corrected each traceability row to one exact existing file, and the theme regression test passed (35 tests).
- Build rerun: `npm run build` exited 0; Electron Vite, license generation, and universal macOS packaging completed. electron-builder emitted duplicate dependency-reference warnings, which did not fail packaging.
- Focused reruns: the nine-file unit/regression command passed 275 tests; the five-file integration/boundary command passed 175 tests (Node and jsdom).
- Full suite and coverage rerun: `npx vitest run tests/ --coverage` exited 0; 215 files passed, 3,364 tests passed and 1 skipped, with 94.53% line coverage overall (13,885/14,688).
- Traceability rerun: `aidlc engine sensor-traceability --stage build-and-test` returned `pass: true`, with FR1–FR4 and NFR1–NFR2 covered.
- `npm run format:check` and `npm run lint` passed after the repair.

## Loop-Back Log

### Loop-back 1 — 2026-11-28T21:14:21Z

- **Diagnosis:** The full suite fails because the new Claude harness tag violates the existing LCARS amber-only palette rule. The cross-stage traceability sensor also reports all six direct requirements uncovered because each Code Generation target combines multiple paths or explanatory prose instead of one exact file path.
- **Root-cause stage:** Code Generation.
- **Planned fix:** Replace amber on the Claude harness tag with existing steel/slate tokens; rewrite each affected traceability target as one existing workspace-relative file path and rerun the traceability sensor.
- **Estimated impact:** About 10 minutes; $0; low risk. Rerun full coverage and the traceability sensor after the repair.
- **Outcome:** Repair was applied in Code Generation and approved. The Build and Test rerun passed: build, focused unit/regression tests, integration/boundary tests, full-suite coverage, formatting, lint, and traceability. The 80% line-coverage floor is met at 94.53% overall.
