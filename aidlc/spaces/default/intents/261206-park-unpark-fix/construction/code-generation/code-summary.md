# Code Summary: US-0087 Park and unpark audited and fixed

## Files changed

- `src/main/parsers/state.js`: `parseState` reads `Parked` and `Parked At Stage` from `## Runtime State` (AC2, AC3).
- `src/main/intentPark.js`: `withParkStatus` takes the parked stage from the state file, never the current stage, and never marks a finished intent (AC3, AC4).
- `src/main/projectService.js`: the parked stage comes from the state file first; a finished intent drops its parked mark (AC3, AC4).
- `src/main/ipc.js`: park and unpark read a fresh list and park status; park refuses an already parked intent and types the US-0039 park request into a working agent's tab; unpark refuses a not-parked intent and an unpark while an agent works (AC2, AC3, AC5).
- `src/renderer/IntentDetail.jsx`: one shared `parkBusy` flag for Park and Resume, cleared when the parked mark flips; no Park on a finished intent; the Mode readout and the token view say parked, not live; a refusal with no reason shows fallback text (AC2, AC4, AC5, AC6).
- `src/renderer/ResumeButton.jsx`: the label names the parked stage first; a double-click unparks once; waits while Park runs (`aria-busy`); absent on a finished intent; fallback refusal text (AC3, AC4, AC5, AC6).
- `src/shared/locales/sv.json`, `en.json`: `intents.parkAlready`, `intents.parkFailed`, `intents.unpark.{notParked,agentWorking,failed}`, `intents.resume.parkRunning`, `intents.mode.parked` (AC6).
- Tests: `tests/main/parsers.test.js`, `intentPark.test.js`, `ipc.test.js`, `projectService.test.js`, `tests/renderer/IntentDetail.test.jsx`, `ResumeButton.test.jsx` (AC7).
- Docs: `docs/features/epic-00-fixes.md` (US-0087 🚧, audit notes, Status line), `docs/FEATURES.md` (EPIC-00 row).

## Deviations from the plan

- The park keys are `intents.parkAlready` and `intents.parkFailed`, not `intents.park.*`: `intents.park` is already the button's string.
- The finished check sits inside ParkControls and ResumeButton (`isFinished(intent)`), not in a `finished` prop, so the intent list's Resume is covered too. `isFinished` already counted a Completed state file.
- Finding #2 (a team Unit park writes no audit event) is engine-owned and left to AI-DLC.

## Tests

`npx vitest run tests/main/intentPark.test.js tests/main/ipc.test.js tests/main/projectService.test.js tests/main/i18nKeys.test.js tests/renderer/IntentDetail.test.jsx tests/renderer/ResumeButton.test.jsx tests/renderer/IntentList.test.jsx tests/main/parsers.test.js`: 8 files, 318 tests passed. ESLint clean and Prettier applied on the changed files. The full suite was not run here; Build and Test runs it.
