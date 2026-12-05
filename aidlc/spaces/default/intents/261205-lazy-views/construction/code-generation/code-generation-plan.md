# Code Generation Plan: US-0082, views load when they are first opened

Requirements: `inception/requirements-analysis/requirements.md`. Renderer only, plus one test on the build output. No new dependency.

## Where the views are imported today

- `src/renderer/ProjectView.jsx`: `PulseView` (Astrometrics), `VelocityView`, `PlansView` (which brings `PlanDesigner`).
- `src/renderer/IntentDetail.jsx`: `Waterfall`, `Replay`, `ArtifactReader` (markdown reader), `TokenView`, `TokenDetail`, `IntentVelocity` (a named export of `VelocityView.jsx`).
- `ArtifactReader.jsx`'s `FileContent`/`FileView` are also imported directly by eight small components (dialogs, strips, Spec Kit). Those imports stay, so the markdown code can stay in the main bundle. Step 6 measures whether that matters for the 2 MB target.

## Steps

- [x] **Step 1 (test first, FR2.1, FR1.2):** `tests/renderer/LazyView.test.jsx`. While the loader is pending, `view-loading` shows; once it resolves, the view renders. Opening it again does not call the loader a second time.
- [x] **Step 2 (test first, FR2.2):** in the same file. A rejected loader shows `view-load-error`. Try again calls the loader again, and the view renders when that call succeeds. A sibling outside the view stays rendered.
- [x] **Step 3 (FR2, FR2.3):** `src/renderer/LazyView.jsx`, exporting `lazyView(loader, pick?)`. It returns a component that wraps `React.lazy` in `Suspense` and a small error boundary. Try again builds a fresh `React.lazy`, because a failed one caches its rejection. `pick` selects a named export, for `IntentVelocity`. The loading strip and the error use existing `Lcars.jsx` parts and palette variables. New keys `lazyView.loading`, `lazyView.failed` and `lazyView.retry` go in `sv.json` and `en.json`. The header comment names US-0082 FR1 and FR2.
- [x] **Step 4 (test first, FR3):** `tests/main/bundleSize.test.js`. It finds `out/renderer/assets/index-*.js` and fails when that file is 2 MB (2,097,152 bytes) or more. It uses `it.skipIf` with a clear reason when `out/renderer/assets/` is missing. It goes red after a build of today's code (3.2 MB).
- [x] **Step 5 (FR1.1):** switch the imports listed above to `lazyView(() => import('./X.jsx'))`. `Replay`'s own import of `Waterfall` stays. Nothing else changes in those views.
- [x] **Step 6 (NFR1):** `npx electron-vite build`, then run `tests/main/bundleSize.test.js` and record the main bundle size in `code-summary.md`. If it is still 2 MB or more, stop and report the size and the largest modules still in it. More views would then go lazy only if the person chooses that, per the requirements' assumption.
- [x] **Step 6a (NFR1, the person's choice 2026-12-05):** the main bundle was 2.45 MB after Step 6. Inside `ArtifactReader.jsx`, load the markdown libraries on first use, so every importer of `FileContent`/`FileView` benefits. Use a dynamic `import()` behind `lazyView` or `Suspense`, with the same loading strip and Try again. Test first, in the reader's existing test file. Then build again and run `tests/main/bundleSize.test.js`. If it is still 2 MB or more, stop and report.
- [x] **Step 7 (NFR3, NFR4):** run the renderer tests that render `ProjectView` and `IntentDetail`. A test that now meets the loading strip first may await the view with `findBy…`. No assertion is removed or loosened. Then run the built-app end-to-end tests (`tests/e2e`) unchanged.
- [x] **Step 8 (NFR2):** close other app copies (`pgrep thadeus-probe` is empty), run `npm run perf`, and record startup time and memory against `docs/perf/baseline.md` in `code-summary.md`. The baseline itself is not changed.
- [x] **Step 9:** write `code-summary.md` and `traceability.json` (FR1–FR3, NFR1–NFR4 mapped to files and tests).

## Loop-back 1 (Build and Test, 2026-12-05)

Six renderer tests in 3 files fail, even run alone. They reach views that now load on demand through other components, and they don't wait for them. See `build-and-test/test-results.md`.

- [x] **Step 10:** in `tests/renderer/AppAlerts.test.jsx`, `tests/renderer/TokenDetail.test.jsx` and `tests/renderer/VelocityView.test.jsx`, wait for the view (`findBy…`). Also load the lazy module once in `beforeAll`, as in the 8 files already fixed. No assertion is removed or loosened, and no source code changes.
- [x] **Step 11:** run those 3 files alone, then run every renderer test file once (`npx vitest run --project renderer`) to find any other test that misses the wait. Fix any found the same way and list them in `code-summary.md`.

## Not in this plan

- Lazy loading other views (Q1 answer A).
- A CI step for the size check (Q2 answer B: the test is skipped where there is no build).

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "ultra-express",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Decided at the practices interview (test first for new work), carried over from the baseline. Git history cannot show test-first ordering, so this is not re-proven from evidence.\n- **Ordering**: For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.\n- **Runner**: vitest 5.1.0 with three projects: `main` (node, `tests/main/**`, 98 files), `scripts` (the timed hook-script tests, run after the others, retried twice), and `renderer` (jsdom, `tests/renderer/**`, 53 files, Swedish locale).\n- **End-to-end**: Playwright 1.65 drives the built app through Electron (`tests/e2e`, US-0608). This is new since the baseline.\n- **Test count**: about 1,630 `it`/`test` lines by a static grep (1,136 in `main`, 497 in `renderer`). The baseline's 353 was out of date. Not counted by running the suite.\n- **Coverage floor**: 80% line coverage, v8, over `src/**` and the app's opencode plugin. Some agent and dialog files each hold 80% on their own. Set up in `vitest.config.mjs` and checked in CI. Current percentage not measured here.\n- **Suite green before merge**: the full suite (`npx vitest run tests/ --coverage`) runs in CI on every pull request into `main` and on every version tag.\n- **Manual check**: the built macOS `.dmg` is still checked by hand before a release tag. The built-app Playwright tests in CI do not replace this check."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:d8347a1726267a8894545f9b48ef3b22f5d772b2a0e13fcc736e8c0259713e5d",
  "contract_sha256": "sha256:9e2cfcb01d34805ed1dda6749d90ccfe6f13cb5522926b4a2cbed198e73594ac"
}
```
