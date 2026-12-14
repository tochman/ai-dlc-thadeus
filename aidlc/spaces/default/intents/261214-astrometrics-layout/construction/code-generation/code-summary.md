# Code Summary: US-0095

## Change

- `src/renderer/PulseView.jsx`: the "Last 15 minutes" activity block is always in the arm. With no touches it gets `pulse-hud--idle` and `aria-hidden="true"`. The arm is then just as tall when the project is live as when it is idle, so `fit()` (US-0063 FR10) picks the layout from the window height alone. `US-0095` comments are at the block and in `fit()`.
- `src/renderer/theme.css`: `.pulse-hud--idle { visibility: hidden; }` keeps the block's space but hides it.
- No user-facing text or i18n keys changed.

## Tests (`tests/renderer/PulseView.test.jsx`)

- The `fittedHeight` helper's stubbed arm is now as tall as its blocks (240 px, plus 60 px while the activity block is in it). It also takes a `during` callback, so a test can push a snapshot while the layout is still stubbed.
- New: a live and an idle project get the same layout at 740 px (AC1).
- New: an idle view keeps the block in the arm, hidden; a live one shows it (AC1).
- New: an open idle view that goes live does not change layout after a refit (AC2).
- Changed: the US-0419 empty-ring test asserted that the activity block was absent (US-0423 FR2). It now asserts that the block is hidden (`aria-hidden="true"`). FR2 still holds for the eye, but not for the DOM.
- AC3: the existing US-0063 FR10 short-window tests still pass, so no new test was added.

## Verification

- Red: 4 failed, 57 passed. Green: 61 passed (see `unit-test-instructions.md`).
- Full suite `npx vitest run tests/ --coverage`: 267 files, 4447 passed, 1 skipped. Lines 95.8%, statements 93.94%, branches 87.35%. The first two runs had unrelated timing and timeout failures (1, then 10, in `freeSessions`, `turnKind`, `agentEvents`, `AppShell`, `ProjectView` and others) while the load average was 28 to 40. All of them passed alone and in the final run at low load.
- `npx eslint . --max-warnings 0`: clean. `npx prettier --check .`: clean.
