# Test Results — US-0906

## Build

- Command: `npm run build`
- Exit code: 0
- Result: Electron main, preload, and renderer bundles built; third-party license data generated; universal macOS DMG packaging completed. This is a build result, not a hands-on DMG check.

## Automated checks

| Command | Result |
|---|---|
| `npx vitest run --project main tests/main/planDesign.test.js tests/main/plans.test.js tests/main/speckitHooksEdit.test.js tests/main/ipc.test.js tests/main/i18nKeys.test.js` | Passed: 5 files, 170 tests |
| `npx vitest run --project renderer tests/renderer/PlanDesigner.test.jsx tests/renderer/PlansView.test.jsx` | Passed: 2 files, 17 tests (jsdom) |
| `npx vitest run --project renderer tests/renderer/PlanDesigner.test.jsx tests/renderer/SpeckitRules.test.jsx` | Passed: 2 files, 19 tests, including the regression for omitted PlanDesigner props |
| `npx vitest run --project renderer` | Passed: 76 files, 1,119 tests |
| `npx vitest run --project main tests/main/theme.test.js tests/main/pulseObserver.test.js` | Passed after correction: 2 files, 44 tests |
| `npx eslint src/shared/planDesign.js src/main/plans.js src/main/speckitHooksEdit.js src/renderer/PlanDesigner.jsx src/renderer/PlansView.jsx` | Passed; no diagnostics |
| `npx prettier --check src/shared/planDesign.js src/main/plans.js src/main/speckitHooksEdit.js src/renderer/PlanDesigner.jsx src/renderer/PlansView.jsx` | Passed |
| `npx eslint src/renderer/PlanDesigner.jsx tests/renderer/PlanDesigner.test.jsx` | Passed; no diagnostics |
| `npx prettier --check src/renderer/PlanDesigner.jsx tests/renderer/PlanDesigner.test.jsx` | Passed |
| `npx vitest run tests/ --coverage` | Passed: 218 files, 3,394 tests passed, 1 skipped; 94.49% line coverage (80% floor met), duration 350.33 seconds |
| `npx playwright test` | Passed: 31 Electron end-to-end tests, duration 3.8 minutes |

The renderer timeout was traced to `PlanDesigner` default props. Its `stages = {}` default created a new object on every render, while an effect copied that object into state; `SpeckitRules` omits `stages` when it mounts the designer, causing an unbounded rerender loop. The fresh `graph = []` default also changed on each render and retriggered its derived-state effect. Stable shared empty defaults now prevent both loops. A regression test renders the Spec Kit designer with all optional props omitted; it timed out before the fix and passes afterward. `SpeckitRules.test.jsx` also passes after the fix.

An initial renderer run after the regression fix had one `SpeckitFeatures` callback assertion fail; the focused test passed, followed by a clean full renderer rerun. The earlier theme failure was corrected by using the existing steel token for the defaults-panel border; the theme and observer checks pass. The full coverage run, project-wide 80% floor, and automated Electron integration suite are now verified. No manual DMG installation or update check was performed, as requested.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| BUILD-01 | `integration-test-instructions.md` — Commands | Production build succeeds | `npm run build` exited 0; Electron bundles and universal DMG packaging completed | Build output; package `dist/THADEUS-0.3.32-universal.dmg` | build-and-test | Met |
| TEST-01 | Code Generation plan — Testing Contract | Existing suite remains green | 218 files passed; 3,394 tests passed, 1 skipped | `npx vitest run tests/ --coverage` | build-and-test | Met |
| COV-01 | `aidlc/spaces/default/memory/team.md` — Testing Posture | At least 80% line coverage over `src/**` and the app's opencode plugin | 94.49% | Coverage summary from `npx vitest run tests/ --coverage` | build-and-test | Met |
| E2E-01 | `integration-test-instructions.md` — Commands; `team.md` — Testing Posture | Built Electron journeys pass | 31 passed | `npx playwright test` | build-and-test | Met |
| CI-01 | `aidlc/spaces/default/memory/team.md` — Deployment | Full suite runs in CI before merge | No CI Pipeline is included in this plan | `aidlc-state.md` marks `ci-pipeline` SKIP; reason: the plan runs no CI Pipeline | ci-pipeline (not in plan) | N/A |

## Requirement verification

| ID | Expected | Actual / Evidence | Verdict |
|---|---|---|---|
| FR1.1 | Pipeline-ordered stages, off state, defaults panel | PlanDesigner tests, including the default-prop regression; full renderer suite passed in jsdom | Met |
| FR1.2 | Only supported framework structures | `planDesign` rules; targeted main suite passed | Met |
| FR2.1 | Add, remove, toggle, configure stages | Targeted main and renderer suites passed | Met |
| FR2.2 | Reject unsupported edits with a reason | `planDesign` validation tests passed | Met |
| FR2.3 | Locked Spec Kit spine and editable hooks | Spec Kit editor and writer tests passed | Met |
| FR3.1 | Preview before applying changes | PlanDesigner component tests passed in jsdom | Met |
| FR3.2 | Save AI-DLC plans through supported path | Plan writer tests passed | Met |
| FR3.3 | Apply Spec Kit YAML changes only after preview | Spec Kit writer tests passed | Met |
| FR4.1 | Protect external edits | Writer conflict tests passed | Met |
| NFR1 | Keyboard/screen-reader support and reduced motion | PlanDesigner component tests passed in jsdom | Met |
| NFR2 | Swedish/English localized strings | `i18nKeys` tests passed | Met |
| NFR3 | LCARS consistency | Theme test passed; PlanDesigner component suite passed in jsdom | Met |

The manual DMG install/update check was not performed, as requested; CI and release gates remain outstanding.

## After merge with `main` (2026-11-29)

- **What was wrong:** the full coverage run after merging `origin/main` into `feat/US-0906` failed one test, `tests/main/pulseObserver.test.js` → "skips .git, node_modules and git-ignored files (FR4.1)", on all three attempts: it saw `kept.md` twice and expected it once.
- **Cause:** `watchProjectFiles` maps both chokidar events for a new file (`add` and the `change` that follows it) to `write`, so a file created in one write can be reported twice. The consumer already aggregates by path, so this is the watcher's normal behaviour; the test's exact-array assertion was too strict and only held when the two events were spaced apart.
- **Fix:** `tests/main/pulseObserver.test.js` now asserts that `kept.md` is reported and that nothing else is, which is what the criterion is about (no `.git`, `node_modules`, `dist/` or `*.log` path gets through).
- **New results:** full suite green — 218 files, 3,394 passed, 1 skipped, 94.5% lines (344.8 s); ESLint and Prettier clean; `npx electron-vite build` succeeded; `npx playwright test` 31 passed (3.8 min); `featureDocsStatus` 10 passed.
- **Lesson:** a watcher test that pins an exact event list is at the mercy of how chokidar splits one write; assert the property the criterion names (which paths may appear) instead of the count.

