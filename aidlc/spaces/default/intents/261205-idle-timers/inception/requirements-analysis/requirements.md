# Requirements: US-0083, no work while nothing happens

## Intent analysis

Four components redraw once a second while they are shown, whether anything runs or not: `Waterfall.jsx`, `BoltDag.jsx`, `Replay.jsx` and `AgentProgress.jsx`. With motion set to full, Astrometrics (`PulseView.jsx`) redraws its canvas on every animation frame, about 60 times a second. The aim is no timer while nothing is running, none while the window is hidden, and Astrometrics capped at 30 frames a second.

Type: performance. Scope: renderer only. Complexity: small. Source: story US-0083 [desc].

## Functional requirements

**FR1: Timers only while something runs**
- FR1.1: `Waterfall`, `BoltDag` and `AgentProgress` run their one-second timer only while a stage, turn or Bolt they show is open (has a start and no end). With nothing open, they run no timer: with fake timers, no redraw happens over 5 seconds.
- FR1.2: `Replay` runs its timer only while it is playing. When it is paused or stopped, it runs none.
- FR1.3: When something opens, the timer starts. When the last open item ends, it stops.

**FR2: Nothing while the window is hidden**
- FR2.1: While `document.visibilityState` is `hidden`, none of the four timers runs.
- FR2.2: On `visibilitychange` back to `visible`, each component redraws at once with the current time, then resumes its timer if FR1 still applies.

**FR3: Astrometrics frame rate**
- FR3.1: With motion set to full, `PulseView` draws at most 30 frames a second: a frame within 33 ms of the last drawn one is skipped.
- FR3.2: While the window is hidden, `PulseView` draws no frames and requests no animation frames. When the window is shown again, it draws at once.

## Non-functional requirements

- NFR1: With a project open and nothing changing for 60 seconds, the average CPU of all the app's processes is under 2%, measured with `npm run perf` on macOS (US-0080 baseline: 1.5%). The figure is recorded in `code-summary.md`.
- NFR2: TDD with vitest in the `renderer` project, using fake timers and a stubbed `requestAnimationFrame`/`visibilityState`. The built-app end-to-end tests pass unchanged. No new dependency.
- NFR3: The times shown stay correct: after a timer was stopped (FR1, FR2), the next draw shows the real elapsed time, not a count of ticks.

## Assumptions

- One small shared hook (for example `useTicker(active)`) carries the "only while active and visible" rule for the four components, instead of four copies [assumption].
- The perf script's idle CPU figure covers all of the app's processes. If it covers only some, Code Generation reports that and measures the rest the same way [assumption].

## Out of scope

- The Linux polling watcher (`watchProjectFiles`, US-0077), as the story notes.
- Motion settings other than full. Those already draw less.

## Open questions

None.
