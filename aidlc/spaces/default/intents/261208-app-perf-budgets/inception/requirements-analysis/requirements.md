# Requirements: US-0429, the whole app stays fast and light

Source: story US-0429 in `docs/features/epic-04-branding-and-desktop.md` (EPIC-04, for v0.4.4), answers Q1–Q7 in `requirements-analysis-questions.md`.

## Intent analysis

The person keeps THADEUS open all day beside their agents and wants to trust that it never slows their machine or itself. Earlier work fixed single causes as they appeared (US-0079, US-0427, US-0428); nothing app-wide is measured and nothing stops a slowdown from coming back. Goal: measure every main view, fix the top costs at their cause, write budgets from the measured figures, and fail a pull request that breaks one. The whole story is delivered in this piece of work (Q1: A).

## Functional requirements

**FR1 Profile before fixing**
- FR1.1 With the app idle on this repository's own history (Q3: A), record a production-build profile of the main and renderer processes: CPU, heap and retained objects. Write the top costs down before any fix.
- FR1.2 Do the same for each main view: Bridge, Astrometrics, Features, Free flight, Configuration.
- FR1.3 Record one real hour, run hidden, as the memory baseline (Q4: A).

**FR2 Fix each top cost at its cause**
- FR2.1 Each top cost found in FR1 gets a fix at its cause, however many there are (Q1: A).
- FR2.2 The project watcher (chokidar, `watcher.js`) is replaced on macOS by one recursive `fs.watch` with the same ignore list; Linux keeps chokidar (Q6: B).
- FR2.3 The lightning stutter under agent load (every bolt's drawing replayed each frame) is fixed.
- FR2.4 US-0428's findings and fixes are carried in; the Astrometrics heavy scenario meets its frame-time and CPU budget.
- FR2.5 Each fix gets an `npm run perf` scenario that reproduces its cost, with before and after figures recorded at the same device scale.

**FR3 Written budgets**
- FR3.1 Budgets for idle CPU, memory after an hour, startup time, view-switch time, and Astrometrics median and p95 frame time in a heavy session.
- FR3.2 Each budget is the measured production figure after the fixes plus a fixed margin, for example 20% (Q2: A). Budgets and figures are recorded in one file in the repository.
- FR3.3 The quick check (FR4) runs in development mode and has its own, looser budgets derived the same way (Q5: B).

**FR4 Perf check that fails a pull request**
- FR4.1 CI runs the quick check on every pull request and blocks the merge when a steady figure (memory, memory growth, CPU) breaks its budget (Q7: C).
- FR4.2 Timing figures (startup, view switch, frame time) are a required local step before the pull request (for example `npm run perf:check`); the reason, CI noise, is recorded beside the budgets.
- FR4.3 Memory after an hour is checked by growth over a short run (about 5 minutes) that fails when it grows faster than the hour budget allows (Q4: A).

## Non-functional requirements

- NFR1 Tests and perf runs never open the app visibly on the person's screen.
- NFR2 The existing suite stays green; coverage stays at or above 80%; ESLint and Prettier pass.
- NFR3 The approved LCARS look, hit-testing, callouts, file clicks and lightning keep working unchanged.
- NFR4 The CI check is stable: the same commit passes or fails the same way on repeated runs (the margin in FR3.2 is sized for that).
- NFR5 File changes are still picked up on both platforms after the watcher change.

## Constraints

- TDD for new behaviour; each fix starts with a failing test or perf scenario.
- Extend `scripts/perf.mjs`; no new perf framework.
- The figures depend on the machine; every comparison is at the same device scale on the same machine.

## Assumptions

- This repository's history is large enough to stand for "a long real project history", and CI has it in its checkout (Q3: A).
- Recursive `fs.watch` on macOS sees the same changes chokidar does for the paths the app watches.
- The hour baseline is recorded once on the person's machine; it is not repeated in CI.

## Out of scope

- Recursive `fs.watch` on Linux (Q6: B).
- Running timing checks in CI (Q7: C).
- Splitting the story into smaller ones (Q1: A).

## Open questions

- How many top costs the profile turns up, and so how large Code Generation becomes; known now: the watcher and the lightning stutter.
