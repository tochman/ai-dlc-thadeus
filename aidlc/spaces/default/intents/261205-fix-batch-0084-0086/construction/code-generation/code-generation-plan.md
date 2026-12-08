# Code Generation Plan: US-0084, US-0085, US-0086

Requirements: `inception/requirements-analysis/requirements.md`. Three independent tracks, built in parallel by three developers. Each track has its own git worktree and branch, cut from the current `main`: `feat/US-0084`, `feat/US-0085` and `feat/US-0086`. Each ends in its own pull request. No new dependency. The orchestrator ticks the boxes from each developer's report.

## Track A: US-0084, the Linux update (`src/main/updater.js`, `src/main/exec.js`, `src/renderer/UpdateNotice.jsx`)

- [x] **A1 (FR1.1, test first):** in `tests/main/updater*.test.js`, reproduce the failure after a correct password. Drive the `sudo -S -k -p '' dpkg -i` path through a faked `exec` and check the exact argv, that the password plus a newline reaches stdin, and how the exit code and stderr are read. Find the root cause and write it in `code-summary.md`. Candidates to check: the stdin write, sudo's own messages on stderr counted as failure, the `.deb` path, and how a successful exit code is read.
- [x] **A2 (FR1.1–FR1.4):** fix that cause. Then: a correct password installs and reports installed. A wrong password returns `needs-password` with `wrong: true`. Cancelling, or closing the pkexec window (exit 126), returns `cancelled`, never success. Any other failure returns the real reason in one line plus `sudo apt install <file>`. Each case gets a failing test first.
- [x] **A3 (NFR1.1, test first):** a test asserts that the password appears in no `console.*` call, no error message, no argv and no returned object.
- [x] **A4 (FR1.5, test first):** in `tests/renderer/UpdateNotice.test.jsx`, the notice shows one action at a time: "Download update" → "Install update" (with the hint that a password may be asked for) → "Restart into the new version". Actions that don't apply in the current state are not rendered. Then change `UpdateNotice.jsx` and the keys in `sv.json` and `en.json` (`i18nKeys.test.js` stays green), in LCARS style.

## Track B: US-0085, Fresh session (`terminalControl.js`, `agentEvents.js`, `AgentDialog.jsx`, `TerminalContext.jsx`, `App.jsx`, `.opencode/plugins/thadeus-dialog.js`)

- [x] **B1 (FR2.1, test first):** a test in which the start signal comes right after `/clear` (or `/new`) is typed, before the wait would have begun today. It fails now. Fix: register the `waitReady` waiter before the first line is written, in `terminalControl.js`, for Claude Code and OpenCode.
- [x] **B2 (FR2.2, test first):** a double click or key press starts one handoff. Use a ref-based guard in `AgentDialog.jsx` that does not wait for a re-render.
- [x] **B3 (FR2.3, test first):** a missing tab, a failed write or no start signal within the time limit each gives the real reason and a Try again button, never silence. `TerminalContext.jsx` reports a dropped write instead of `?.write` swallowing it. The `noCommands` message is used only when there really are no commands.
- [x] **B4 (FR2.4, test first):** two terminal commands sent before the first has run both resolve: a small queue replaces the single state slot in `App.jsx`.
- [x] **B5 (FR2.5, test first):** in the OpenCode plugin, only the session that the handoff started counts as the new session, not every `session.created` without a parentID.

## Track C: US-0086, the two tests (tests only)

- [x] **C1 (FR3.1):** `tests/main/freeSessions.test.js`, NFR2: call `listFreeSessions` once to warm up, then time a second call against the same 500 ms.
- [x] **C2 (FR3.2):** `tests/renderer/SpeckitRules.test.jsx`: load the on-demand markdown module in `beforeAll`, the same way the US-0082 tests do. No timeout raised, no assertion loosened.
- [x] **C3 (NFR3.1):** run `npx vitest run tests/ --coverage` three times in that worktree. Both tests pass every time.

## Every track

- [x] **D1:** run the track's own test files, then `npx vitest run --project renderer` (Tracks A and B), ESLint and Prettier on the changed files. Commit in the worktree. Do not push.
- [x] **D2:** the orchestrator writes `code-summary.md` and `traceability.json` from the three reports.

## Not in this plan

- The update flow on macOS. Package formats other than the `.deb`.
- Feature docs: they are updated when each story merges.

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
