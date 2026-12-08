# Requirements: US-0428 Astrometrics, find the real slowdown by profiling

## Intent Analysis

Astrometrics is "painfully slow" in real use, and the goal is smooth animation. US-0427 removed causes found by reading code, with no measured gain, and its perf scenario never reproduced the slowdown. This story finds the real cost with a profile of the running app, recorded live while the person uses it, then fixes the drawing costs it shows and proves the gain with numbers. Type: performance fix in one view (Astrometrics), with a small dev-only profiling switch.

## Functional Requirements

**FR1 Live profiling switch.** The dev app can record a performance trace while the person uses Astrometrics in a real slow session. [Q1]
- FR1.1 The switch is off by default. When off, it adds no work to the app.
- FR1.2 The person turns it on with an environment variable when starting the dev app. Recording stops when the app quits or the person stops it, and the trace is saved as a file in a git-ignored folder inside the project.
- FR1.3 The trace covers the screen (renderer), GPU and main processes, so drawing cost on the GPU is visible.
- FR1.4 Recording never opens, moves or changes a window; it only records.

**FR2 Costs written down first.** Before any fix, the top costs in the trace are written down, ranked by their share of frame and CPU time. Each one names the code it comes from. [desc]

**FR3 Fixes aimed at screen and GPU costs.** Each fix targets one of the written-down Astrometrics drawing costs (screen or GPU). Main-process costs found (such as snapshot pushes while the view is closed, touch handling) are written down for US-0429 and not fixed here. [Q3]

**FR4 A perf scenario per fix.** For each fix, `npm run perf` gains a scenario, or changes an existing one, that reproduces the cost. [desc]
- FR4.1 The perf run measures GPU-process CPU next to screen CPU, because today it measures screen CPU only.

**FR5 Idle loop decided on evidence.** Once the profile shows whether the 30 fps loop itself, which never settles while an agent is active, or the work in each frame costs more, the person is asked whether the loop should calm down when nothing new happens. It is changed only if they say so. [Q4]

## Non-Functional Requirements

**NFR1 Smooth at scale.** In the heavy Astrometrics scenario at device scale 2, p95 frame time is at or below 33 ms, which means 30 fps holds. [Q2]

**NFR2 Measured gain per fix.** For each fix, median and p95 frame time, and screen plus GPU CPU, are each at least 30% lower than the before build. Both builds run on the same scenario at the same device scale, and the figures are recorded in the intent. [Q2]

**NFR3 Never visible.** Tests and perf runs never open the app visibly on the person's screen. [desc]

**NFR4 Nothing else changes.** Hit-testing, callouts, file clicks, lightning and the approved LCARS look keep working. The existing suite stays green, line coverage stays at or above 80%, and ESLint and Prettier pass. [desc] [memory]

## Constraints

- TDD: write a failing test before the code for new behaviour. Run only the test being worked on during the loop, and the full suite once before Build and Test.
- Use Electron's own tracing (`contentTracing`) and the existing Playwright perf script. Add no new dependency.
- Every user-facing text goes through `t()` in both `sv.json` and `en.json`. The switch is dev-only, so it may have no visible text.

## Assumptions

- The person can reproduce the slowdown in a normal dev-app session and turns the switch on when it happens. A trace from one or two sessions is enough to rank the costs.
- A trace file of a few minutes stays small enough to keep locally and analyse. It is never committed.

## Out of Scope

- Main-process costs and app-wide performance budgets, both in US-0429.
- A CI perf gate, also in US-0429.
- Saving or replaying real activity streams.

## Open Questions

- Whether to calm the idle loop (FR5), asked after the profile.

## Sources

- `[desc]` Initial description: US-0428 in `docs/features/epic-04-branding-and-desktop.md`
- `[Q1]`–`[Q4]` `requirements-analysis-questions.md`
- `[memory]` `aidlc/spaces/default/memory/team.md` and `project.md` (TDD, 80% coverage, ESLint and Prettier, LCARS)
- Code scan: `aidlc/spaces/default/codekb/aidlc-dash/code-quality-assessment.md` ("Astrometrics Performance Notes")
