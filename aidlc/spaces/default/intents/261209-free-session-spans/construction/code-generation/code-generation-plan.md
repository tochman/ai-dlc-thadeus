# Code Generation Plan: US-1505 Journal spans for free sessions

## Summary

- Builds: a pure journal span builder, permission waits with tool ids, a one-session timeline call, and a Timeline tab (waterfall, agent tree, Replay) for free sessions
- Touches: `src/main/parsers/journalSpans.js` (new), `src/main/parsers/spans.js`, `src/main/agentAdapters.js`, `src/main/git.js`, `src/main/freeSessions.js`, `src/main/ipc.js`, `src/preload/index.js`, `src/renderer/Waterfall.jsx`, `src/renderer/Replay.jsx`, `src/renderer/replay.js`, `src/renderer/AgentTree.jsx` (new), `src/renderer/FreeFlightView.jsx`, `sv.json`, `en.json`, `theme.css`
- Tests: about 40 new tests: 18 span-builder tests with a journal fixture in `tests/main/spans.test.js`, 8 adapter, git, reader and IPC tests, and 14 renderer tests

Story: US-1505 (EPIC-15). Requirements: `inception/requirements-analysis/requirements.md`. Every step follows TDD: the Red step records the failing run's output before Green.

## Steps

### Setup
- [x] Step 1: Create branch `feat/US-1505` from the pushed `main`. On the branch, set US-1505 to 🚧 In progress (story marker, epic Status line, `FEATURES.md` row).
- [x] Step 2: Check the runner with `npx vitest run --project main tests/main/spans.test.js` (green before any change).

### Business logic: span builder (FR1, FR2.2, NFR3, NFR4)
- [x] Step 3 (Red): Add the fixture `tests/fixtures/journal/spans/two-turns.jsonl` and its expected spans (two turns, one subagent with tools, one permission wait, one commit edge). Add tests to `tests/main/spans.test.js` for `buildJournalSpans(lines, nowMs)`:
  - fixture gives exactly the expected spans; kinds `turn`, `tool`, `agent`, `wait-permission` (FR1.1, FR1.2);
  - 300 consecutive `Read` calls under 500 ms give one span with `count: 300`; a call of exactly 500 ms, another tool, another agent, or the next turn starts a new span (FR1.3);
  - a running session's last turn, an unfinished tool and an unfinished wait are `open` with `endMs = nowMs`; a finished session uses its last line's time (FR1.4);
  - an unpaired `toolEnd`, a `toolEnd` before its start and a malformed line are skipped and counted; output is ordered by start, then line order (FR1.5);
  - a wait ends at the next line from the same agent, never after its tool's end, and at the turn's end when denied (FR2.2);
  - `timeShare` counts `wait-permission` as waiting;
  - a generated 5 MB journal builds in under 500 ms (NFR3);
  - no span carries a field outside the journal whitelist (NFR4).
- [x] Step 4 (Green): Write `src/main/parsers/journalSpans.js` (pure, no fs; header names US-1505 FR1, FR2.2). Extend `timeShare` in `spans.js` for `wait-permission`.
- [x] Step 5 (Refactor): Tidy with the tests green.

### Data access: journal, git, reader (FR2.1, FR3, FR4.3)
- [x] Step 6 (Red): Tests that the permission line carries `toolId` for Claude and opencode (`tests/main/agentPermissionAdapter.test.js`) and that the journal keeps it (`tests/main/journal.test.js`); that the session commits carry their commit time (`tests/main/git.test.js`); that a new `readSessionLines(root, key)` in `freeSessions.js` returns all of one session's lines, skips a half-written last line, and reports a missing file as an error, distinct from an empty file (`tests/main/freeSessions.test.js`).
- [x] Step 7 (Green): Add `toolId` to the permission mapping in `agentAdapters.js`. Change the commit format in `git.js` to include `%ct` and return `time` (ms). Add `readSessionLines` to `freeSessions.js`.
- [x] Step 8 (Refactor): Tidy with the tests green.

### API: timeline call (FR3, FR4.5)
- [x] Step 9 (Red): Test in `tests/main/ipc.test.js` that `freeflight:timeline` with a session key returns `{status: 'ok' | 'empty' | 'error', spans, commits, rebuilt}` and refuses a key that is not a journal of that project.
- [x] Step 10 (Green): Add the handler in `ipc.js` (reads the lines, calls `buildJournalSpans`, reads the commits) and `freeFlight.timeline(key)` in `src/preload/index.js`.
- [x] Step 11 (Refactor): Tidy with the tests green.

### Frontend: Timeline tab (FR4, NFR2)
- [x] Step 12 (Red): Renderer tests:
  - `Waterfall.test.jsx`: turn, agent and tool rows on one axis; a permission wait marked on its tool row; a merged bar reads "Read ×300" and its readout gives the total; the header gives agent time and waiting time; the intent rows are unchanged (FR4.1);
  - new `AgentTree.test.jsx`: the main agent with its subagents (type, status, time); a subagent added in new props appears; no subagents renders nothing (FR4.2);
  - `Replay.test.jsx` / `replayHelpers.test.jsx`: commit markers at their times on the scrubber; Replay plays journal spans (FR4.3);
  - `FreeFlightView.test.jsx`: a Timeline tab for recorded and rebuilt sessions, with the rebuilt note (FR4.4); "no activity recorded" for an empty journal and a read error message for a failed read (FR4.5); the timeline reloads on the session's activity (at most once a second, as the list does).
- [x] Step 13 (Green): Extend `Waterfall.jsx` with the row kinds `turn`, `tool`, wait marks and merged labels, keeping the intent rows. Extend `replay.js` / `Replay.jsx` with commit markers and the new row kinds. Add `AgentTree.jsx` with LCARS components. Add the Timeline tab to `FreeFlightView.jsx`. Add the keys to `sv.json` and `en.json`; styles only from existing palette variables in `theme.css`.
- [x] Step 14 (Refactor): Tidy with the tests green.

### Finish
- [x] Step 15: Run ESLint, Prettier and `tests/main/i18nKeys.test.js`; doc comments name US-1505 and its requirements.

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
