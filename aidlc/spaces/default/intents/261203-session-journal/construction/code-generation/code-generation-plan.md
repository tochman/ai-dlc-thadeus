# Code Generation Plan: US-1501 Session journal

## Summary

- Builds: a per-session journal writer (`src/main/journal.js`) fed by the agent event store, with turn and git state, batching, a 5 MB cap, retention cleanup, a share setting and a Journal section in Configuration project settings.
- Touches: `src/main/agentEvents.js`, `src/main/projectFile.js`, `src/main/ipc.js`, `src/main/index.js`, `src/preload/*`, `src/renderer/ProjectSettingsView.jsx`, `sv.json`, `en.json`, `docs/features/epic-15-free-flight.md`, `docs/FEATURES.md`.
- Tests: `tests/main/journal.test.js`, `tests/main/journalGit.test.js`, `tests/main/journalSetting.test.js`, `tests/main/journalPrivacy.test.js`, `tests/renderer/projectJournalSection.test.jsx`.

## Steps

- [x] **Step 1: Runner.** Confirm vitest projects `main` and `renderer` in `vitest.config.mjs`; record the scoped command (see `unit-test-instructions.md`). Feature docs: US-1501 to 🚧 in `docs/features/epic-15-free-flight.md` (marker and Status line) and its `docs/FEATURES.md` row. (NFR4)
- [x] **Step 2: Journal writer, Red → Green → Refactor.** `tests/main/journal.test.js` first, with fake timers and a temp dir, then `src/main/journal.js` (`createJournal({root, now, exec, log})`):
  - field whitelist, missing fields left out, no prompt/message/reasoning/`detail`/`task` (FR1, FR1.1, FR1.2)
  - turns from prompt to stop/idle/error, counted from 1; leading slash command gives `command` (first word only), none gives no field (FR2, FR2.1, FR2.2)
  - async batched `fs.appendFile` at least every 1 s and at turn end; `flushAll()` for quit; a write failure is logged, the feed goes on (FR4, NFR2, NFR3)
  - on open, trim a cut-off last line (FR4.1)
  - at 5 MB write `{"name":"capped","atMs"}` once and stop (FR5)
  - at start delete `*.jsonl` older than retention days, default 90 (FR6)
- [x] **Step 3: Git state, Red → Green.** `tests/main/journalGit.test.js` with an injected `exec`: `git:{head,branch,dirty}` at turn start and end, using `currentBranch`/`getGitStatus` from `git.js` plus `rev-parse HEAD`; head changes after a commit; no repo or git error gives `git:null`. (FR3, FR3.1, FR3.2)
- [x] **Step 4: Share setting, Red → Green.** `tests/main/journalSetting.test.js`: `readJournalSetting` / `writeJournalSetting(root, {share, retentionDays})` in `projectFile.js`, reusing its symlink checks and `writeAtomic`; off by default; while off, `.thadeus/journal/.gitignore` holds `*`, on removes it, off restores it; the root `.gitignore` is never touched; `previewJournalShare(root, share)` returns the file change for the preview. (FR7, FR7.1, FR7.2)
- [x] **Step 5: Wire the feed, Red → Green.** Add `onEvent(fn)` in `agentEvents.js` inside `feedFields` (every parsed event, with sessionId, harness, intentId, atMs, projectId); connect journal to the store in `ipc.js` (per project root, only when the project is known); `flushAll()` on `will-quit` in `index.js`. `tests/main/journalPrivacy.test.js` runs every fixture in `tests/fixtures/agent-events/{claude,opencode}/*.json` through the store and journal and asserts only whitelisted keys and no prompt text reach the file. (FR1, NFR1)
- [x] **Step 6: Journal section, Red → Green.** `tests/renderer/projectJournalSection.test.jsx` first. Then a `project-journal` Section next to handoff in `ProjectSettingsView.jsx`: share switch, retention days, preview of the `.gitignore` change with confirm/cancel, status line. LCARS styles as the handoff section; `data-testid` `project-journal-<role>`; keys `settings.project.journal.*` in `sv.json` and `en.json`; IPC `journal:get-setting`, `journal:preview`, `journal:set-setting` plus preload. (FR8, FR7.2)
- [x] **Step 7: Check and docs.** Scoped tests green, ESLint and Prettier clean on changed files; header comments name `US-1501 FRx`; tick the met acceptance criteria. (NFR4)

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

Layer mapping: no database or repository layer here. The journal file writer (Steps 2 to 4) is the data and business layer, the IPC handlers (Step 6) the API layer, the Journal section the frontend layer. Each runs Red, Green, Refactor.
