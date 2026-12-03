# Code Generation Plan: US-0059 and US-0060

## Summary

- **Builds:** a preview of waiting release actions over the `origin/main` read (US-0059 FR1), one id per story in the planning commit subject (FR2), and a filter that drops intent folders without `aidlc-state.md` and without a row (US-0060 FR3).
- **Touches:** `src/main/planningSync.js`, `src/main/features.js`, `src/main/parsers/intents.js`, `src/main/projectService.js`, `docs/features/epic-00-fixes.md`, `docs/FEATURES.md`.
- **Tests:** `tests/main/planningSync.test.js`, `tests/main/features.test.js`, `tests/main/intents.test.js`, written failing first.

## Design

- **FR1 preview.** `planAction` off the target already runs the action in a worktree made from the target ref. It now keeps the texts it wrote: `previews: Map root → Map file → {base, text}`, where `base` is the hash of the file at the target ref when the action ran and `text` is `null` for a deleted file.
  - Before the action runs, the stored previews are written into the worktree, so a second pick inside the 30 s window builds on the first.
  - `applyAction` returns the `files` it changed, so `planAction` knows what to store.
  - `features.js` reads through two new exports: `previewText(ctx, ref, file, refText)` and `previewList(ctx, ref, dir, entries)`. A preview is used only while the file at the ref still has its `base` hash. Once the push lands, the hash changes and the entry is dropped. No new worktree or network call per read (NFR3).
  - `ipc.js` already sends "features changed" after any action that is not a conflict, so the view reloads.
  - The worktree change is never written to the story branch's working tree (FR1.3), so commit and push stay as they are.
  - `ponytail:` the preview lives in memory and is lost on restart until the push lands; US-0610 replaces the read side.
- **FR2.** `subjectOf` dedupes the ids per release with a `Set`, for plan picks and for take-outs.
- **FR3.** `mergeIntents` gets an optional set of folders that hold `aidlc-state.md`. When it is given, a folder with no row is listed only if it is in the set. `loadIntentList` builds the set with one `stat` per disk-only folder. Indexed folders are unchanged.

## Steps

1. [x] Project structure: no new files beyond the tests; confirm the touched modules above.
2. [x] Verify the runner: `npx vitest run --project main tests/main/planningSync.test.js tests/main/features.test.js tests/main/intents.test.js` runs green before changes; record it in `unit-test-instructions.md`.
3. [x] Data model: none (no stored format changes). Skipped.
4. [x] Repository / data access, FR3 - Red: tests in `intents.test.js` for a disk-only folder without a state file (left out, FR3.1) and with one (tagged, FR3.2); record the failing output.
5. [x] Repository / data access, FR3 - Green: add the state-file set to `mergeIntents` and build it in `loadIntentList`.
6. [x] Repository / data access, FR3 - Refactor with tests green.
7. [x] Business logic, FR2 - Red: test in `planningSync.test.js` that two waiting picks of the same story give `plan US-0058 for v0.3.32`, and two take-outs name it once; record the failing output.
8. [x] Business logic, FR2 - Green: dedupe in `subjectOf`.
9. [x] Business logic, FR1 - Red: tests that, on a story branch, after a pick the release list (via `loadPlanningFeatures`) shows the story (FR1.1); a take-out, a plan create and a plan remove show too (FR1.2); two picks in a row both show; the preview goes once the ref's file changes; the story branch's working tree is untouched (FR1.3). Record the failing output.
10. [x] Business logic, FR1 - Green: `applyAction` returns `files`; `planAction` stores and replays previews; export `previewText` and `previewList`; use them in `loadPlanningFeatures`.
11. [x] Business logic - Refactor with tests green.
12. [x] API / endpoint: `ipc.js` already reloads on a non-conflict result. No change. Skipped.
13. [x] Frontend behaviour: no UI change, no new text. Skipped.
14. [x] Environment/build configuration: none. Skipped.
15. [x] Run ESLint and Prettier on the touched files and the scoped tests with coverage.
16. [x] Documentation and traceability: US-0059 and US-0060 to ✅ Done with the criteria ticked in `epic-00-fixes.md` and `FEATURES.md`; write `code-summary.md` and `traceability.json`.

## Traceability

| Requirement | Steps |
|---|---|
| FR1.1, FR1.2, FR1.3 (US-0059) | 9, 10, 11 |
| FR2.1 (US-0059) | 7, 8 |
| FR3.1, FR3.2 (US-0060) | 4, 5, 6 |
| NFR1 | 4, 7, 9 |
| NFR2 | 15 |
| NFR3 | 10 |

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
  "input_sha256": "sha256:62e0e9fa98cd86fbefaed196456b1ab91473689ff98919dd339561dd96d35b90",
  "contract_sha256": "sha256:b4ae8e1ec7217b124511fee47f9c29395d19f01a4e3b3abd23c00abd3e6afb59"
}
```
