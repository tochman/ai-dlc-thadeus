# Code Generation Plan: US-0083, no work while nothing happens

Requirements: `inception/requirements-analysis/requirements.md`. Renderer only. No new dependency.

## What is there today

- `BoltDag.jsx` (`useNow(live && running)`) and `AgentProgress.jsx` (`useNow(rows.length > 0)`) each have their own `useNow` with a one-second `setInterval`. Neither stops while the window is hidden. `AgentProgress` ticks whenever it has rows, even when none is open.
- `Waterfall.jsx` (line 63) and `Replay.jsx` (line 36) run a one-second `setInterval` while shown.
- `PulseView.jsx` (line 266) runs `requestAnimationFrame` on every frame, with no frame cap and no stop while hidden.

## Steps

- [x] **Step 1 (test first, FR1.3, FR2, NFR3):** `tests/renderer/useTicker.test.jsx`, using fake timers and a stubbed `document.visibilityState`. Cases:
  - `useTicker(true)` returns the current time and updates it every second.
  - `useTicker(false)` starts no interval: `vi.getTimerCount()` is 0 and nothing redraws over 5 s.
  - Going from active to inactive clears the interval.
  - A `hidden` window clears it. A `visibilitychange` back to `visible` returns the real current time at once and restarts the interval while it is still active.
- [x] **Step 2 (FR1.3, FR2):** `src/renderer/useTicker.js`, exporting `useTicker(active, ms = 1000)`. It ticks only while `active` is true and the document is visible, and it listens to `visibilitychange`. The header names US-0083 FR1 and FR2.
- [x] **Step 3 (test first, FR1.1, FR1.2):** extend the existing tests of `Waterfall`, `BoltDag`, `AgentProgress` and `Replay`:
  - With nothing open, or Replay paused, no interval is pending and nothing redraws over 5 s.
  - With one item open, or Replay playing, the times move each second.
  - In `AgentProgress`, rows that have all ended run no timer.
- [x] **Step 4 (FR1.1, FR1.2):** replace the four local timers with `useTicker`. `active` means a stage, turn or Bolt that is shown has a start and no end; in `Replay` it means playing. Remove the two local `useNow` copies. The times are still computed from `Date.now()`, never by counting ticks (NFR3).
- [x] **Step 5 (test first, FR3):** `tests/renderer/PulseView.test.jsx`, with a stubbed `requestAnimationFrame` and a controlled clock. Cases:
  - With motion full, frames 16 ms apart draw at most every second frame (no two draws less than 33 ms apart).
  - A `hidden` window requests no further frames.
  - Showing the window again draws at once.
- [x] **Step 6 (FR3):** in `PulseView.jsx`'s animation loop, skip the draw when less than 33 ms have passed since the last one. Stop the loop while hidden, and restart it with an immediate draw on `visibilitychange`. Add a `ponytail:` note: a fixed 30 fps cap, made adaptive if a slower machine needs it.
- [x] **Step 7 (NFR2):** run the existing renderer tests for these five components once, then the built-app end-to-end tests (`tests/e2e`), unchanged.
- [x] **Step 8 (NFR1):** check that `cpuOf` in `scripts/perf-lib.mjs` sums all the app's processes, and say so in `code-summary.md`. Close other app copies (`pgrep thadeus-probe` is empty), run `npm run perf`, and record idle CPU against the 1.5% baseline. The target is under 2%.
- [x] **Step 9:** write `code-summary.md` and `traceability.json` (FR1–FR3, NFR1–NFR3 mapped to files and tests).

## Not in this plan

- The Linux polling watcher (US-0077 follow-up).
- Motion settings other than full.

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
