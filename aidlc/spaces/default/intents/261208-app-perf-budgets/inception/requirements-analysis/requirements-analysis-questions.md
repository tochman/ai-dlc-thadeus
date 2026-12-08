# Requirements Analysis Questions: US-0429 (app-wide performance budgets)

Story: US-0429, "The whole app stays fast and light, with Astrometrics as the first proof" (EPIC-04, for v0.4.4).

## Q1. [Product owner] How much of the story this piece of work delivers

The story is Large and its notes allow splitting it once the profile shows where the cost is. Six criteria: profile every view, written budgets, a fix plus perf scenario per top cost, Astrometrics meets its budget, a perf check that fails a pull request, nothing opened visibly.

A. All of it in this one piece of work, however many fixes the profile turns up
B. Profile every view, set the budgets, build the perf check, and fix the known causes (the project watcher and the lightning stutter); every other top cost found becomes its own new story for v0.4.4 or later
C. Only Astrometrics and the project watcher now; the other views get their own story
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] How the budgets are set

The budgets (idle CPU, memory after an hour, startup time, view-switch time, Astrometrics median and p95 frame time) need numbers.

A. From the measured figures after the fixes, plus a fixed margin (for example 20%), so the check catches a real regression but not noise
B. Fixed targets I propose up front (for example idle CPU under 2%, memory under 500 MB after an hour, startup under 3 s, view switch under 300 ms, frame time p95 under 33 ms), and the fixes must reach them
C. Measured figures plus margin, but never looser than the fixed targets in B
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] What "a long real project history" means for the idle profile

The idle profile must run against a long real history. Your own projects are real but not in the repository, so CI cannot use them.

A. This repository itself (its many intents, audit logs and token logs) for both the profile and the check
B. A generated fixture of a long history (for example 150 intents, large audit logs) checked into the tests, so every machine runs the same data
C. This repository for the one-off profile, the generated fixture for the repeatable check
X. Other (please specify)

[Answer]: A

## Q4. [Developer] How "memory after an hour" is measured

A real hour is too long for a check on every pull request.

A. One real hour, run hidden once, recorded as the baseline; the repeatable check measures memory growth over a short run (for example 5 minutes) and fails when it grows faster than the hour budget allows
B. A real hour every time the check runs (local only)
C. Only the short growth run; no hour-long run at all
X. Other (please specify)

[Answer]: A

## Q5. [Developer] Which build the profiles and the check run against

React's development mode inflates the screen-side figures, so the story asks for a production-build trace first.

A. The production build (built, then launched hidden) for every profile, budget and check
B. Production build for the profiles and budgets; development mode for the quick check, with its own looser budgets
X. Other (please specify)

[Answer]: B

## Q6. [Developer] Replacing the project watcher on Linux

The first fix replaces chokidar with one recursive `fs.watch`. On macOS recursive watching is native; on Linux it is supported by newer Node versions, which Electron ships, but it walks the tree itself.

A. One recursive `fs.watch` on both macOS and Linux, with the same ignore list
B. Recursive `fs.watch` on macOS, keep chokidar on Linux
X. Other (please specify)

[Answer]: B

## Q7. [Release engineer] Where the perf check runs

A pull request that breaks a budget must fail. CI runners are shared and noisy, which can make timing checks flaky.

A. In CI, in the `verify` job, blocking the merge; budgets get enough margin to stay stable
B. A required local step before the pull request (for example `npm run perf:check`), with the reason recorded; CI does not run it
C. Both: CI runs it and reports, but only blocks on the steady figures (memory and CPU); timing figures are a required local step
X. Other (please specify)

[Answer]: C
