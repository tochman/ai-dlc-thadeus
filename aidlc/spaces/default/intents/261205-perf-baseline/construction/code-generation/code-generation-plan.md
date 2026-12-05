# Code Generation Plan: US-0080, measured baseline

Zero-Unit work. Source: `inception/requirements-analysis/requirements.md`. Methodology: TDD (team Testing Contract).

## Summary

Adds: `scripts/perf-lib.mjs` (pure logic), `scripts/perf.mjs` (runs the built app), `tests/main/perfLib.test.js`, the npm script `perf`, and `docs/perf/baseline.md` (the first macOS results). No app code changes and no new dependency. This follows the pattern of the existing tested scripts (`scripts/check-glibc.mjs` with `tests/main/check-glibc.test.js`).

## Steps

- [x] **Step 1: Runner ready.** Verify that `npx vitest run tests/main/perfLib.test.js` runs in the `main` project (node). (NFR3)
- [x] **Step 2: Fixture, Red.** Tests for `makeFixture(dir, { intents, journals, journalBytes, seed })`. It writes about 120 intents (`aidlc-state.md` plus an audit shard each) and 25 journal `.jsonl` files of about 4 MB. The same seed gives byte-identical files, and every journal line is valid JSON. (FR2.1, FR2.2)
- [x] **Step 3: Fixture, Green, then Refactor.** Implement `makeFixture` in `scripts/perf-lib.mjs` with a small seeded random generator. The intent and journal shapes are copied from `tests/fixtures/project` and the journal writer's line format.
- [x] **Step 4: Figures, Red.** Tests for the following functions. (FR1.3, FR3.2–FR3.4)
  - `median([...])`: odd and even lengths; an empty list throws.
  - `memoryOf(metrics)`: main and renderer working set in MB from `app.getAppMetrics()` rows.
  - `cpuOf(samples)`: the average `percentCPUUsage` summed over all processes.
  - `combineRuns(runs)`: the median per figure over three runs.
- [x] **Step 5: Figures, Green, then Refactor.**
- [x] **Step 6: Baseline file, Red.** Tests for these functions. (FR4.1–FR4.3)
  - `renderSection(result, meta)`: date, commit, platform, machine and the figures table.
  - `readBaseline(md, platform)`: finds the `## darwin` or `## linux` section; returns null when it is missing.
  - `writeBaseline(md, platform, section)`: replaces only that platform's section and keeps the other.
  - A malformed section is reported as a clear error, not as NaN.
- [x] **Step 7: Baseline file, Green, then Refactor.**
- [x] **Step 8: Regression check, Red.** Tests for `compare(result, baseline)`. (FR5.1–FR5.3)
  - Startup time or peak memory more than 25% over is listed with the old value, the new value and the percentage.
  - Exactly 25% over passes.
  - Idle CPU and the per-view figures never fail.
  - With no baseline, there are no failures and the result is marked `noBaseline`.
- [x] **Step 9: Regression check, Green, then Refactor.**
- [x] **Step 10: The runner script.** `scripts/perf.mjs` (FR1.1, FR1.2, FR3.1, FR3.2, NFR4):
  - It makes a temporary folder with the fixture, stand-in tools (`tests/e2e/standInTools.js`) and a `settings.json` that opens the fixture.
  - It launches `out/main/index.js` with `_electron` and `THADEUS_E2E_USER_DATA`, as `tests/e2e` does.
  - Startup is measured from launch to the first visible project view element.
  - Memory is sampled after start, after clicking each enabled `arm-*` block, and at the end of 60 s idle. CPU is sampled every 5 s over that idle minute.
  - This runs three times. The script then prints the table, compares, and exits 1 on a regression.
  - Any failure names its step, exits 1 and writes nothing. Temporary folders are removed in `finally`.
  - `--write-baseline` writes the platform's section.
  - The script itself is not unit-tested, since it needs Electron (NFR3). It is checked by the real run in Step 12.
- [x] **Step 11: npm script.** Add `"perf": "electron-vite build && node scripts/perf.mjs"` to `package.json`. (FR1.1, NFR1, NFR2: not added to any CI workflow)
- [x] **Step 12: First baseline.** Run `npm run perf -- --write-baseline` on this Mac. Commit `docs/perf/baseline.md`. Note the run time in `code-summary.md` (NFR5). (FR4.2)
- [x] **Step 13: Docs and traceability.** Write the header comments naming `US-0080` with the FR IDs. Write `code-summary.md` and `traceability.json`. Run ESLint and Prettier on the new files.

## Traceability

| Requirement | Steps |
|---|---|
| FR1.1–FR1.3 | 4, 5, 10, 11 |
| FR2.1–FR2.2 | 2, 3 |
| FR3.1–FR3.4 | 4, 5, 10 |
| FR4.1–FR4.3 | 6, 7, 10, 12 |
| FR5.1–FR5.3 | 8, 9, 10 |
| NFR1–NFR5 | 1, 10, 11, 12 |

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
