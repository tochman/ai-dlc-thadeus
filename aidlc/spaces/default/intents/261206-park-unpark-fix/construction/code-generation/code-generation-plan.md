# Code Generation Plan: US-0087 Park and unpark audited and fixed

## Summary

- Builds: one source of truth for parked state and stage, guarded Park/Unpark (no doubles, no races), neither offered on finished intents, honest labels
- Touches: `src/main/parsers/state.js`, `src/main/intentPark.js`, `src/main/ipc.js`, `src/main/projectService.js`, `src/shared/intentArchive.js`, `src/renderer/IntentDetail.jsx`, `src/renderer/ResumeButton.jsx`, locales
- Tests: about 12 unit tests (main + renderer), test first

Source: US-0087 in `docs/features/epic-00-fixes.md` (no requirements stage on `quick-fix`). AC1–AC7 below are its acceptance criteria in order.

## Audit findings (AC1, before any fix)

1. Park only sets a marker; the running agent is not told and Park runs while the agent is busy (`IntentDetail.jsx:129-135`, `ipc.js:1228-1232`). AC2
2. A team Unit park writes no audit event, so the app never shows it (`aidlc-state.ts:2663-2678` vs `intentPark.js:11`). AC2. **Out of scope:** engine-owned; noted in the story.
3. When parked comes from `aidlc engine status`, `parkedStage` is set to `currentStage` (`intentPark.js:69`); `parseState` ignores the `Parked At Stage` field park writes. AC2, AC3
4. The Resume label prefers the current stage over `parkedStage` (`ResumeButton.jsx:26`). AC3
5. `intents:unpark` reads a cached list without `withParkStatus`, so a just-parked intent is refused with a misleading handoff text (`ipc.js:1236,1252`). AC3, AC2
6. Park/Resume check only intents.json `in-flight`, not the state file's Completed (`IntentDetail.jsx:129`, `ResumeButton.jsx:72`). AC4
7. A leftover parked mark is cleared only for archived intents (`IntentDetail.jsx:409`, `IntentList.jsx:295`, `projectService.js:182`). AC4
8. `unparkThenResume` has no busy flag; a double-click unparks twice and types resume twice (`ResumeButton.jsx:96-127`). AC5
9. Park's `busy` clears before the list shows parked; a second click parks again and writes a second `WORKFLOW_PARKED` (`IntentDetail.jsx:139-140`). AC5
10. Park and Resume share no in-flight state, so they can race (`IntentDetail.jsx:382-383`). AC5
11. Main allows unpark while the old agent session still runs (`ipc.js:1244-1247`). AC5
12. Mode readout and TokenView stay "live" while parked (`IntentDetail.jsx:85-92, 322`). AC2, AC6
13. A refusal with no error text renders an empty alert (`IntentDetail.jsx:136`, `ResumeButton.jsx:120`). AC6

## Steps

- [x] Step 1: Verify the runner. `npx vitest run tests/main/intentPark.test.js` runs green before any change.
- [x] Step 2 (Red, AC2/AC3, #3): `tests/main/stateParser.test.js` (or the existing state parser test): `parseState` returns `parked` and `parkedStage` from `## Runtime State`. `tests/main/intentPark.test.js`: with a status-only parked mark, `withParkStatus` gives the state file's `Parked At Stage`, not the current stage.
- [x] Step 3 (Green): `parseState` reads `Parked` / `Parked At Stage`; `intentPark.js` takes `parkedStage` from it before the audit event, and never from `currentStage`.
- [x] Step 4 (Red, AC3/AC5, #5 #9 #11): `tests/main/ipc.test.js`: `intents:unpark` on a just-parked intent reads fresh park status and succeeds. A not-parked refusal returns the new `intents.unpark.notParked` key. `intents:park` on an already-parked intent is refused (no second event). `intents:unpark` is refused while that intent's agent session is still working.
- [x] Step 5 (Green): the `intents:park` / `intents:unpark` handlers use `withParkStatus` on a fresh load, and refuse park-when-parked and unpark-while-working.
- [x] Step 6 (Red, AC2, #1): `tests/main/ipc.test.js`: `intents:park` with a busy live agent also sends the existing park request (`sessionHandoff.parkRequest`), so the agent stops at its next step boundary.
- [x] Step 7 (Green): `intents:park` reuses `parkRequest` when that intent's agent tab is live.
- [x] Step 8 (Red, AC4, #6 #7): `tests/main/projectService.test.js`: an intent whose state file says Completed is finished and carries no parked mark. `tests/renderer/IntentDetail.test.jsx`: a finished intent shows neither Park nor Resume/Unpark.
- [x] Step 9 (Green): `isFinished` (`src/shared/intentArchive.js`) also counts a Completed state file. `summarizeIntent` drops the parked mark for finished intents. `IntentDetail` passes `finished` to ParkControls and ResumeButton.
- [x] Step 10 (Red, AC3/AC5, #4 #8 #10): `tests/renderer/ResumeButton.test.jsx`: the label names `parkedStage` when parked; a double-click makes one unpark call and types resume once. `tests/renderer/IntentDetail.test.jsx`: while Park runs, Resume is disabled and vice versa; Park stays disabled until the intent shows parked.
- [x] Step 11 (Green): `resumeLabel` prefers `parkedStage` when parked. `IntentDetail` holds one `parkBusy` state passed to both controls (`disabled` + `aria-busy`), cleared when the intent's parked flag flips or on error.
- [x] Step 12 (Red, AC2/AC6, #12 #13): `tests/renderer/IntentDetail.test.jsx`: a parked intent's Mode readout shows parked (text, not colour only), not "live". A refusal with no error shows the fallback text, never an empty alert.
- [x] Step 13 (Green): `headReadouts` shows a parked mode. Refusals fall back to `t('intents.park.failed')` / `t('intents.unpark.failed')`.
- [x] Step 14 (Refactor): tidy with the targeted tests green; ESLint and Prettier on the changed files.
- [x] Step 15: new keys in `src/shared/locales/sv.json` and `en.json` (`intents.unpark.notParked`, `intents.park.alreadyParked`, `intents.unpark.agentWorking`, `intents.park.failed`, `intents.unpark.failed`, the parked mode readout); `tests/main/i18nKeys.test.js` green.
- [x] Step 16: write the audit findings (short) into US-0087's **Notes:** in `docs/features/epic-00-fixes.md`, with #2 named as left to the engine. Set the story 🚧 In progress (marker, EPIC-00 Status line, FEATURES.md row).

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "quick-fix",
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
  "input_sha256": "sha256:32f9485a07127186cb8a28b5e4ab3f6097bce5fdab89160d784fab8409d5b3ea",
  "contract_sha256": "sha256:f31d9aafeda74c38ba8466c86aae1bb4de2c82c3874b84513c12f063b38daa8c"
}
```
