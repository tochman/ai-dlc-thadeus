# Requirements: US-0430 perf costs left after US-0429, and Free flight profiled

**Story:** US-0430 (EPIC-04), High, Large, for v0.4.5. One story, one pull request [Q3].
**Sources:** `docs/features/epic-04-branding-and-desktop.md` US-0430; `docs/perf/profile-2026-12.md` (Still open); `docs/perf/budgets.md`; US-1509 requirements (reload cost deferred here).

Every figure is measured with `node scripts/perf.mjs` in a hidden window, before and after, and written to a new section of `docs/perf/profile-2026-12.md`.

## Functional requirements

**FR1 Astrometrics heavy scenario**
- FR1.1 Profile the heavy scenario and name the cause of the garbage collection (15.6%) and `drawImage` (8.9%) renderer time.
- FR1.2 Cut both at that cause; record before and after figures for GC share, `drawImage` share and heavy frame median/p95.
- FR1.3 `pulseFrameMs` and `pulseFrameP95Ms` stay within budget.

**FR2 Bridge idle CPU while shown** [Q1: A]
- FR2.1 Replace the animated `drop-shadow` filter (`lcars-glow-steel` on `.token-seg`) and any other non-compositor endless animation with a pre-drawn glow animated only by `opacity`/`transform`.
- FR2.2 The look stays the same: retina screenshots before and after, taken off screen, are shown to the person and approved before merge.
- FR2.3 Bridge idle CPU while shown drops from 6.17%, with before and after figures; pausing while hidden still works.

**FR3 View switch**
- FR3.1 Measure the switch to Cost (67.5 ms) and Intents (40 ms) and name the cause (process spawning on open).
- FR3.2 Bring both within the view-switch budget (`viewSwitchMs` 21 ms median, `viewSwitchP95Ms` 95 ms), with the data still correct when the view opens.

**FR4 Other file watchers**
- FR4.1 Name the chokidar watchers that hold the remaining 4,430 `FSEventWrap` handles.
- FR4.2 Cut their handles (for example the recursive `fs.watch` on macOS that the project watcher already uses); every change they saw before is still seen, on macOS and Linux.

**FR5 Free flight**
- FR5.1 Profile the reworked Free flight view (CPU and memory, list and detail, with many sessions) and write down its top costs.
- FR5.2 Reload cost [Q2: A]: cache commits and merged pull requests per session; a reload recomputes only sessions whose files changed; the platform's merged-PR list is fetched at most once a minute.
- FR5.3 Fix the other top costs FR5.1 finds.
- FR5.4 Add a Free flight perf scenario and budget figures to `budgets.json`/`budgets.md`, set the same way (figure plus 20%).

## Non-functional requirements
- NFR1 Every fix has a perf scenario; `npm run perf:check` passes locally before the pull request; CI's `--steady` check passes.
- NFR2 Tests first (TDD) for each behaviour; the full suite stays green; line coverage at or above 80%.
- NFR3 The app is never opened visibly by tests, perf runs or screenshots (`THADEUS_PERF_HIDDEN=1`).
- NFR4 No budget is raised to make a run pass.

## Out of scope
Changing the LCARS look (FR2 keeps it); new features in any view.
