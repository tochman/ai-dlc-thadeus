# Code Generation Plan: US-1506

## Summary

- Builds: promote a free session to AI-DLC or Spec Kit (filled, unsent agent request, "Promoted to …" link), the weekly free share in Free flight, and a check of the list's look
- Touches: new `src/shared/promoteRequest.js`, `src/shared/freeShare.js`, `src/main/promotions.js`; changes `src/main/freeSessions.js`, `src/main/ipc.js`, preload, `src/renderer/FreeFlightView.jsx`, `sv.json`, `en.json`
- Tests: about 35 new tests: 4 main unit files (one for the free share cache, from loop-back 1), an IPC test, and renderer tests in `FreeFlightView.test.jsx`
- Adds: 1 data-model element no requirement asks for: the free share turn index (one file per project in the app's user data, outside the repository); see Assumptions

Requirements: `inception/requirements-analysis/requirements.md`. TDD: each Red step records its failing run before Green. Header comments name `US-1506` and the FR they serve.

## Steps

- [x] Step 1: Runner check. Run `npx vitest run --project main tests/main/freeSessions.test.js` and record that it passes (the baseline).

**Request text (FR1.2–FR1.5, FR2, NFR1)**
- [x] Step 2: Red. `tests/main/promoteRequest.test.js`: `promoteText({ framework: 'aidlc' | 'speckit', harnessId, title, paths, commits })` gives `/aidlc` + quoted title + paths + commits (short hash and subject); the Spec Kit form uses `speckitCommand(harnessId, 'specify', …)`; at most 20 paths and 10 commits, with "and N more"; a title holding a newline, a quote or a control character becomes one quoted line (`oneLine`, `quoted`); no prompt text field is read. `orderFrameworks({ found, chosen, newestAidlc, newestSpeckit })`: only installed ones; the chosen one first; otherwise the newest; neither installed gives `[]`.
- [x] Step 3: Green. `src/shared/promoteRequest.js` with `promoteText` and `orderFrameworks`. Reuses `quoted.js` and `speckitCommands.js`.
- [x] Step 4: Refactor while green.

**Promotion record (FR3.1, FR3.3, FR3.4, NFR4)**
- [x] Step 5: Red. `tests/main/promotions.test.js`, using a temporary folder and a fake clock: `markPending(root, key, framework, at)` writes `.thadeus/promotions.json`; `resolvePromotions(root, { intents, features }, now)` links the first intent or feature created after `at` and within 2 hours, then clears the pending entry; one past 2 hours is never linked and the pending entry is dropped; an intent that existed before `at` is not linked; a broken or missing file reads as empty; a write error is logged and returned, never thrown.
- [x] Step 6: Green. `src/main/promotions.js`. File shape: `{ pending: { <sessionKey>: { framework, at } }, promoted: { <sessionKey>: { framework, name, at } } }`. "Created" means intent folders and Spec Kit feature folders that were not there when the session was marked pending (a list of names stored with the pending entry).
- [x] Step 7: Refactor while green.

**Free share (FR4.1–FR4.5)**
- [x] Step 8: Red. `tests/main/freeShare.test.js`: `freeShareByWeek(turns)` with each turn `{ kind, start, workingMs, cost }`. It gives one row per ISO week (`isoWeek`) with free/all time and free/all cost; with less than 7 days of data it gives `{ partial: true, days }`; with no turns it gives `[]`; a week with zero total cost has share `null`, not NaN.
- [x] Step 9: Green. `src/shared/freeShare.js`.
- [x] Step 10: Refactor while green.

**Main process and IPC (FR3.1, FR3.2, FR3.5, FR4.1)**
- [x] Step 11: Red. In `tests/main/freeSessions.test.js`: `listFreeSessions` returns `promotedTo` from `promotions.json`. In `tests/main/ipc.test.js`: `freeflight:promote` marks the session pending; `freeflight:frameworks` returns the ordered frameworks; `freeflight:share` returns the weekly share; after `project:changed` or a Spec Kit change, promotions are resolved and `freeflight:changed` is sent.
- [x] Step 12: Green. Wire the handlers in `src/main/ipc.js` and the preload bridge. Build the turns for the share from the journal spans (`buildJournalSpans`, `timeShare` working part, `classifyTurns`) and token readings. Start the Spec Kit watcher whenever `.specify` exists, not only for Spec Kit projects (FR3.5).
- [x] Step 13: Refactor while green.

**Renderer (FR1.1, FR1.6, FR3.2, FR4, FR5.1, FR6.1)**
- [x] Step 14: Red. In `tests/renderer/FreeFlightView.test.jsx`, Swedish locale: a promote button on each row (`free-row-promote`) and in the detail (`free-detail-promote`); with both frameworks, both choices, the first one first; choosing one lets you edit the title, then calls `terminal.type('agent', text, { submit: false })` and `freeflight:promote`; with the agent busy or missing, the button is disabled and its tooltip gives the reason; a promoted session shows "Promoted to …" as a link that opens the intent or feature; the share section (`free-share`) shows weekly rows, the partial-data note, or the empty note, without warning colours.
- [x] Step 15: Green. Add a `PromoteMenu` inside `FreeFlightView.jsx` and a `FreeShare` section above the list, built only from existing LCARS pieces (`Pill`, `Dots`, the `ListDrawer` frame) and palette variables. Add the keys to `sv.json` and `en.json`.
- [x] Step 16: List look (FR5.1). Compare the `FreeRow` frame, spacing and elbow with `IntentList.jsx` rows, and fix only what differs, using the shared `intent-row*` classes. Note each difference found in the code summary.
- [x] Step 17: Refactor while green. Run `npx vitest run --project main tests/main/i18nKeys.test.js`.

**Docs and traceability**
- [x] Step 18: Set US-1506 to 🚧 In progress in `docs/features/epic-15-free-flight.md` (marker and Status line) and its `docs/FEATURES.md` row (on the story branch, not `main`).
- [x] Step 19: Run ESLint and Prettier on the changed files.

**Loop-back 1: free share speed (NFR2, FR4.1)**. Build and Test measured about 29 s against 1 s (`construction/build-and-test/test-results.md`, Loop-Back Log).
- [x] Step 20: Red. A new `tests/main/freeShareCache.test.js` with a temporary folder: `cachedTurns(root, journals, context, now)` reads a journal once and returns the same turns from the cache on a second call (prove it with a read counter or a spy); reads it again when its size or modified time changes; reads a new journal; drops the turns of a removed journal; and a journal it cannot read gives `[]` and is not cached.
- [x] Step 21: Green. `src/main/freeShareCache.js`, an in-memory cache per project root keyed by journal key, holding `{ size, mtimeMs, turns }`. `freeShare()` in `src/main/ipc.js` uses it in place of reading every journal. `// ponytail:` memory only, rebuilt after a restart; add a file index if the first load after a restart is too slow.
- [x] Step 22: Refactor while green. Check the time with the NFR2 probe on this repository's journal (first call and a repeated call) and write both times in the code summary. ESLint and Prettier on the changed files.

**Loop-back 2: the free share's first load after a restart (NFR2)**. After loop-back 1 the first load took 1.4 s against 1 s; about 1.1 s was parsing journal lines (`construction/build-and-test/test-results.md`, Loop-back 2).
- [x] Step 23: Red. In `tests/main/freeShareCache.test.js`, with a temporary `indexDir`: after `cachedTurns(..., { indexDir })`, a fresh cache (simulate a restart by clearing memory) returns the same turns from the saved index without reading the journal (spy or read counter); a journal whose size or modified time changed is parsed again and the index updated; a removed journal is dropped from the index; a broken, missing or older-version index is ignored and rebuilt; a failed index write is logged and the turns are still returned.
- [x] Step 24: Green. `src/main/freeShareCache.js` saves its `{ size, mtimeMs, turns }` entries to an index in the list's existing index folder (`path.join(app.getPath('userData'), 'free-flight')`, the same `indexDir` that `readJournals` uses, outside the repository), one file per project root named by a hash of the root, with a version number, written with `writeAtomic`. `freeShare()` in `ipc.js` passes the `indexDir`. Add `main/freeShareCache.js` to the SD36 list in `tests/main/fileWrite.test.js`.
- [x] Step 25: Refactor while green. Time the first load with the probe in a fresh process with a warm index, and the first load ever with no index, and write both in the code summary. ESLint and Prettier on the changed files.

## Assumptions

- The free share's turn index (Step 24) is a new file that no requirement names: one file per project root in the app's own `free-flight` folder in its user data, holding each journal's `{ size, mtimeMs, turns }` and a version. It is outside the repository and never committed. NFR2 needs it to load fast after a restart.

- The 2-hour window starts when the request is placed in the agent tab (Step 12). The app cannot see when the person presses Enter, and placing the request is the nearest moment it can see.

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
