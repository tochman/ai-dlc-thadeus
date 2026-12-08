# Code Generation Plan: US-1509 Free flight overhaul

## Summary

- Builds: a new Free flight list and detail in the intents list's LCARS design (behind a switch until you approve the screenshots), plus read/write marks and per-turn data in the session summary
- Touches: `src/main/freeSessions.js`, `src/main/journalBackfill.js`, `src/renderer/FreeFlightView.jsx`, `src/renderer/ProjectView.jsx`, `src/renderer/App.jsx` (arm), `src/renderer/theme.css`, the locales, the tests for each, `tests/e2e/freeFlight.spec.js`
- Tests: about 24 new or changed tests: 6 main-process unit tests, 16 renderer tests, 1 off-screen e2e screenshot run, 1 arm test

Methodology: TDD (Red, Green, Refactor per behaviour), brownfield, no new dependency. Inputs: `requirements.md` (FR1–FR8, NFR1–NFR4) and the codekb gap table "Free flight vs the intents list".

## Steps

### Setup
- [x] **Step 1: Runner check.** Run the unit-scoped command from `unit-test-instructions.md` on the unchanged tree and record the baseline (passing count). Story: all.

### Main process: session summary (data)
- [x] **Step 2: Red.** In `tests/main/freeSessions.test.js` and `tests/main/journalBackfill.test.js`, write failing tests:
  - a summary's `changedFiles` lists only written paths (Write, Edit, MultiEdit, opencode `patch`), never reads (FR4.3);
  - `turnList` holds one entry per turn with `at`, `prompt` (shortened, markdown and emojis stripped) and `costUsd` when the token log has a reading for that turn, else no cost (FR6.4, FR8.2);
  - `firstPrompt` is set for every session, and a rebuilt session gets its prompts from the transcript (FR4.4);
  - a session's `costUsd` still comes only from its `free-<key>` bucket (FR7.1).
- [x] **Step 3: Green.** In `src/main/freeSessions.js`, add the summary fields `changedFiles`, `turnList` and `firstPrompt`, and keep `files` for compatibility. In `src/main/journalBackfill.js`, keep each turn's prompt and time for rebuilt sessions. No new IPC channel: `freeflight:list` returns the extra fields.
- [x] **Step 4: Refactor** with these tests green.

### Renderer: the new view (behind a switch)
- [x] **Step 5: Red.** In `tests/renderer/FreeFlightView.test.jsx` (new `describe` for the new view), write failing tests:
  - the switch: without it the old view renders; with it the new view renders (FR2.1);
  - mounting: the view renders inside `.project-mode` / `.project-body` with `aside.intents-col` and `section.content` (FR1.1, FR3.1);
  - rows: `intent-row status-live` / `status-done`, the turn count and `Dots` on the right, newest first, "Rebuilt" as `intent-badge`, no borrowed classes (FR1.2, FR1.4, FR4.1, FR5.1, FR5.2);
  - row text: saved title, else first changed file plus turn count, else first prompt; two same-minute sessions on one branch render different rows (FR4.2, FR4.4, FR4.5);
  - filters: live/finished and rebuilt/recorded narrow the list (FR5.3);
  - detail: `DiagonalFrame` with readouts started, duration, turns, cost and branch; files tile items call the open-in-editor bridge; commits link to their PR with `lcars-pill`; turn list rows show time, prompt and cost; rename works through the intents rename control; rebuilt sessions show the "not recorded" note instead of empty tiles (FR1.3, FR6.1–FR6.6);
  - empty and loading states use the intents empty `Frame` and loading text (FR1.2, FR1.3);
  - cost: the shown total equals the sum of the listed sessions (FR7.2);
  - texts: no emoji or markdown characters in rendered labels; keys exist in sv and en (FR8).
- [x] **Step 6: Red (arm).** In the App arm test, the Free flight block shows the session count `figure` and a `live` strip while a session is live (FR5.4).
- [x] **Step 7: Green.** Rebuild `src/renderer/FreeFlightView.jsx` from the intents parts (`ListDrawer` with sort and `live`, `div.filters`, `memoByValue` rows with `Tooltip`, `DiagonalFrame`, `Block` tiles, `ReadoutTable`, `RenameControl`, `useEntrance`). Mount it in `ProjectView.jsx` the way the intents view is mounted. Add the arm count and live strip in `App.jsx`. Remove the Free flight-only rules in `theme.css` that the shared classes replace. The switch is the setting `freeFlightV2` (renderer `localStorage`, default off); `ponytail:` comment says it is removed in Step 11.
- [x] **Step 8: Refactor** with Steps 5–6 green; add the new texts to `sv.json` and `en.json`.

### Design pass (your approval)
- [x] **Step 9: Screenshots.** Extend `tests/e2e/freeFlight.spec.js` with a screenshot run that starts the built app hidden (`THADEUS_PERF_HIDDEN=1`, never on your screen), with `freeFlightV2` on and fixture sessions (many sessions, two in the same minute, one rebuilt, one with commits and a PR). It saves retina (scale factor 2), full-window PNGs to `aidlc/spaces/default/intents/261208-free-flight-overhaul/construction/code-generation/design/`: the list with many sessions, a selected session's detail, a rebuilt session's detail, the empty state, and the intents view beside it for comparison (FR2.2, NFR2).
- [x] **Step 10: Approval stop.** The build stops; I show you the pictures. Changes you ask for go back through Steps 5–9. Nothing below runs until you approve.

### After approval
- [x] **Step 11: Switch on.** Remove the switch and the old view code, its old tests and its CSS; update the e2e spec and the `free-flight-*` test ids to the new view (FR2.3, NFR3).
- [x] **Step 12: Checks.** Run the unit-scoped command, ESLint and Prettier on the touched files (NFR1).
- [x] **Step 13: Docs and traceability.** Write `code-summary.md` and `traceability.json` (FR1–FR8, NFR1–NFR4 to steps and tests).

## Out of scope

The reload cost (pull-request lookup and one `git` call per session per reload) stays as it is; US-0430 handles it (Q5: B, NFR4).

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "express",
  "test_strategy": "minimal",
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
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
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
  "input_sha256": "sha256:69f379cebd5ca4b75e835b90fe767b456f268de999216aa4c513059b9b9c56ad",
  "contract_sha256": "sha256:9610e5b6c60ac5fe7395208364d0615da66d1754d147b83b89d68ad5d47e98e3"
}
```
