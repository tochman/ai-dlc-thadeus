# Code Summary: US-0083, no work while nothing happens

## What changed

- `src/renderer/useTicker.js` (new): `useTicker(active, ms = 1000)` returns `Date.now()` and moves it every `ms` only while `active` is true and `document.visibilityState` is not `hidden`. Each start reads the clock again, so the time shown after a stop is the real time, never a count of ticks (FR1.3, FR2, NFR3).
- `Waterfall.jsx`: the local interval is now `useTicker(!finished && anyOpen)`.
- `BoltDag.jsx`: the local `useNow` copy is removed; `useTicker(live && running)`.
- `AgentProgress.jsx`: the local `useNow` copy is removed; the clock runs only while a shown row is open, meaning it is neither `idle` nor ended in an `error`.
- `Replay.jsx`: `useTicker(live && (playing || following))`.
- `PulseView.jsx`: with motion full, a frame within 33 ms (`FRAME_MS`) of the last drawn one is skipped. While the window is hidden, the loop stops and asks for no frames. When the window shows again, it draws at once and starts the loop again. A `ponytail:` note marks the fixed 30 fps cap (FR3).

## A choice the plan left open

FR1.2 says Replay ticks "only while playing". The existing US-0308 FR6 test needs the live playhead to follow now while it is paused at the live edge, and no assertion may be loosened. So Replay also ticks while it is live **and** following the live edge. It runs no timer when it is not live, or when it is paused away from the live edge.

## Tests

- New: `tests/renderer/useTicker.test.jsx` (6 cases).
- Added beside the existing cases (no assertion changed): Waterfall (+2), BoltDag (+2), AgentProgress (+2), Replay (+4), PulseView (+3).
- The five component files and `useTicker` pass on their own (114 tests).
- `npx vitest run --project renderer`, run twice: 1,353 of 1,355 pass. The failures come and go: on the first run, `ArtifactReader` (on-demand markdown), `ProjectView` (Spec Kit setup) and `SpeckitRules` (constitution) failed; on the second, `ArtifactReader` and `SpeckitRules` failed again. All three pass when run on their own. None of them render the changed components. They wait on lazily loaded modules (US-0082), so they look like timing failures when the whole project runs under load.
- `tests/e2e` (Playwright on the built app): 33 of 34 passed. `speckitLayout` L6 failed in its `afterEach` teardown (closing the app). It passes when run on its own.

## NFR1: idle CPU

`cpuOf` in `scripts/perf-lib.mjs` adds up `percentCPUUsage` over every row of `app.getAppMetrics()`. Those rows are every Electron process of the app: main, renderer, GPU and utility. Child processes the app starts itself (for example terminal shells) are not in those rows, but nothing like that runs during the idle window.

`npm run perf` on macOS (MacBookPro15,1, `pgrep thadeus-probe` empty) gave an idle CPU of **1.15%**, against the 1.5% baseline from US-0080. The target was under 2%. The script reported "No regression vs baseline". The baseline was not rewritten.
