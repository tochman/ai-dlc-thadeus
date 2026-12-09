# Code Generation Plan: US-0610 planning views show every change at once

## Summary

- Builds: a layered planning read model (base, then record, then own blocks), kept pushed entries with their pull request, live re-reads with a 5-minute fetch, and one LCARS sync chip per row
- Touches: `src/main/planningRecord.js`, `src/main/planningSync.js`, `src/main/features.js`, `src/main/ipc.js`, `src/preload/index.js`, `src/renderer/FeaturesView.jsx`, `src/renderer/locales/{sv,en}.json`
- Tests: about 30 new or changed vitest tests (main and renderer), test first; the US-0059 suite kept, rewired through the record

Zero-Unit work: one implementation pass for the whole story. Methodology: TDD (team Testing Posture). Each step is Red, then Green, then Refactor with the targeted tests green. No new dependency (NFR2). No new data-model fields beyond what the requirements name.

## Steps

- [x] **Step 1 (runner check).** Run the targeted commands in `unit-test-instructions.md` on the unchanged tree and confirm they pass. No config change is needed: `vitest.config.mjs` already has the `main` and `renderer` projects and the 80% floor.
- [x] **Step 2: `pushed` state in the record (FR2.1).** Red, in `tests/main/planningRecord.test.js`: `readRecord` keeps an entry whose state is `pushed`, and `markPushed(root, ids, pr)` sets `state:'pushed'` and stores `pr: {number, url}` when given. Green, in `planningRecord.js`: add `'pushed'` to `STATES` and add `markPushed` through the existing `update()` queue.
- [x] **Step 3: push marks entries instead of dropping them (FR2.1, FR2.2).** Red, in `tests/main/planningSync.test.js`: after a push, the entries are `pushed`, not removed, and they carry the pull request's number and URL when one is opened or offered (with `gh` mocked). Green: `pushStep` calls `markPushed` where it now calls `dropCommitted` (around lines 889 and 915). `openPull` keeps the URL that `gh pr create` prints and asks `gh pr view <branch> --json number,url` for the number. A failed `gh` call leaves `pr` unset and is logged, never thrown.
- [x] **Step 4: drop only what the base holds (FR1.2, FR2.2).** Red: `dropHeld(ctx)` removes a `pending`, `committed` or `pushed` entry once `origin/<target>` holds the same text, keeps it while the base differs, and leaves `conflict` entries alone. Green: replace `dropCommitted` with `dropHeld`. For each entry, apply it to the base text with the same apply the replay step uses. The base holds it when nothing changes. It runs in `pushStep` and after every fetch.
- [x] **Step 5: the record layer in the read model (FR1.1–FR1.3, FR1.5).** Red, in `tests/main/features.test.js` and the US-0059 suite at `planningSync.test.js:516`, rewired: a waiting record entry shows on top of the base, survives a fresh module load (the record is on disk, not in memory), leaves once the base holds it, and the own story blocks still win over both. Green: in `planningSync.js`, replace `previews`, `previewText`, `previewList`, `replayPreviews` and `keepPreviews` with `recordText(ctx, file, baseText)` and `recordList(ctx, dir, entries)`, which read `readRecord`. `loadPlanningFeatures` uses them in place of the preview calls, then `overlayOwn` as today. Remove the preview calls in `planAction`.
- [x] **Step 6: sync state per row (FR4.1).** Red: `loadPlanningFeatures` returns `sync: {stories: {<id>: state}, releases: {<version>: state}}`, where state is `pending`, `committed`, `pushed` (with `pr`), `onMain` or `conflict`. `onMain` is reported once, for entries `dropHeld` removed since the last read, then it goes. Green: build the map from the record and from a per-root set of the ids `dropHeld` last removed. `// ponytail:` in-memory `onMain` set, lost on restart, which only costs one chip.
- [x] **Step 7: live updates (FR3.1, FR1.4).** Red, in `tests/main/ipc.test.js`: a change to the record file, to `.git/refs/heads/main`, `dash/planning`, the docs branch, `.git/refs/remotes/origin/**`, `packed-refs` or `FETCH_HEAD` sends `features:changed` once (debounced 300 ms). A planning write sends it within 1 s. Green: in `ipc.js`, add `watchPlanningRefs(projectId)` beside `watchGitHead`, with `fs.watch` on those paths and the record file. Close it where `watchGitHead` closes. A watch error is logged and the watch is dropped.
- [x] **Step 8: 5-minute background fetch (FR3.2, FR3.3).** Red: while online, a fetch tick every 5 minutes runs one `git fetch --quiet --prune origin` with the existing 30 s timeout, whether or not anything waits to push. It then runs `dropHeld` and sends `features:changed` when the read ref moved. Offline or failed, it keeps the last read and leaves `fetchedAt` unchanged. `planningStatus()` returns `fetchedAt`. Green: a second `createScheduler` in `ipc.js` (`intervalMs` 5 min, `idle = net.isOnline()`), driven by the existing 60 s `planningTimer`. It reuses `git()` from `planningSync.js`.
- [x] **Step 9: chips, legend, last fetch, conflict link (FR4, FR5, NFR1).** Red, in `tests/renderer/FeaturesView.test.jsx`: a release row and a story row with a sync state show one `lcars-chip` (`features-sync-chip`, with a modifier for each state). The pushed chip shows the PR number and links to its URL. The planning sync block shows a four-chip legend (`planning-sync-legend`) and the last-fetched time. A flagged (`conflict`) row's chip opens and scrolls to that entry's `PlanningConflict` panel (`planning-conflict-<id>`). Green: add a small `SyncChip` component in `FeaturesView.jsx`, used in `ReleaseRows` (:486, :505) and the epic story rows (:711). Give `PlanningSync` the legend, `fetchedAt` and an `openEntryId` state. Add the `t()` keys to `sv.json` and `en.json` (`tests/main/i18nKeys.test.js`).
- [x] **Step 10: refactor and checks.** Remove dead preview code and its tests, keeping the US-0059 cases. Prettier and ESLint on the touched files. Header and doc comments name `US-0610 FRx`.
- [x] **Step 11: perf (NFR4).** Run `npm run perf:check`. It must pass with no budget raised. If it fails, stop and report the figure; never raise a budget.

- [x] **Step 12: loop-back 1, chip colour (FR4.1, NFR1).** Red: `tests/main/theme.test.js` (US-0417) fails because `.lcars-chip--sync-pending` uses the reserved amber. Green: in `src/renderer/theme.css`, give that chip a non-amber colour from the existing LCARS palette, and keep each state's chip distinct. Rerun `npx vitest run --project main tests/main/theme.test.js` and the renderer command.

- [x] **Step 13: loop-back 2, drop held actions as a group (FR1.2, FR2.2).** Red, in `tests/main/planningSync.test.js`: on a base where US-0102 has no release, a record with two pending entries, `setRelease US-0102 v1.0.0` and then `setRelease US-0102 null`, makes `dropHeld` return `[]` and keep both entries. A second test: once both are pushed and the base matches, both are dropped together, which closes the "reversed action never held" ceiling. Green: in `dropHeld` (`src/main/planningSync.js`), apply all open non-content actions in record order on the base, with no reset between them. Drop them as a group only when `git status --porcelain` is empty afterwards; otherwise drop none. Content entries keep their per-file check. Remove the old `ponytail:` ceiling note. Rerun the planningSync tests, then `npx electron-vite build && npx playwright test tests/e2e/planning.spec.js`.

## Traceability

FR1 → Steps 4, 5, 7 · FR2 → Steps 2, 3, 4 · FR3 → Steps 7, 8 · FR4 → Steps 6, 9 · FR5 → Step 9 · NFR1 → Step 9 · NFR2 → all · NFR3 → every Red/Green step and Build and Test · NFR4 → Steps 8, 11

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
