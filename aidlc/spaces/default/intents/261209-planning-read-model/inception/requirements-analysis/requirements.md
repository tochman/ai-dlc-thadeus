# Requirements: US-0610 planning views show every change at once

Story: `docs/features/epic-06-feature-docs.md` US-0610, for v0.4.5. Builds on US-0036 (read side), US-0059 (previews), US-0606–US-0608 (record, `dash/planning`, protected main).

## Functional requirements

**FR1 Layered read model, in memory.** [desc]
- FR1.1 Base layer: `origin/<target>` (the docs branch when `main` is protected, found as `planningSource`/`targetOf` find it today), falling back as today.
- FR1.2 Record layer: every planning action in the record that the base does not hold yet (`pending`, `committed`, `pushed`) is applied on top in memory. It leaves the layer once the base holds the same text.
- FR1.3 Own layer: the checked-out branch's own story blocks stay on top, as `overlayOwn` does today. Nothing is written into the checkout beyond them.
- FR1.4 A change saved in a planning view shows in the views within 1 second.
- FR1.5 [Q4 A] US-0059's in-memory previews are removed; waiting changes come only from the record, so they survive a restart. Adding a story to a release on a story branch still shows at once (US-0059 test kept, now through this model).

**FR2 Pushed state kept.** [Q1 A]
- FR2.1 After a push the record entry stays, as `pushed`, with the pull request's number and URL when one is open or offered.
- FR2.2 A `pushed` entry is dropped only when the base holds the same text.

**FR3 Live updates.** [desc]
- FR3.1 The views read again when the record changes, and when a git ref moves: local `main`, `dash/planning`, the docs branch, `origin/*`.
- FR3.2 [Q2 A] A background `git fetch` runs every 5 minutes for the open project while the app is open and online, whether or not anything waits to push. A teammate's pushed change shows within 5 minutes without a restart or branch switch.
- FR3.3 When the remote cannot be reached, the views keep the last read and show when it was last fetched.

**FR4 Sync state per row.** [Q3 A]
- FR4.1 Each changed release plan row and story row shows one LCARS chip: saved here (`pending`), committed, pushed or waiting on a pull request, or on main (shown until the next read after the base holds it, then the chip goes).
- FR4.2 The planning sync block carries a short legend of the four chips.

**FR5 Conflicts.** [Q5 A]
- FR5.1 A change that conflicts with the base flags its row.
- FR5.2 Opening the flagged row opens the existing conflict panel with both versions, as the record keeps them (Use mine / Keep theirs).

## Non-functional requirements

- NFR1 Every text through `t()`, in Swedish and English; LCARS look. [memory:M1]
- NFR2 No new dependency. [desc]
- NFR3 TDD, suite green, line coverage at or above 80%. [memory:M2]
- NFR4 The fetch and ref watching cost no more than today's idle CPU budget (`npm run perf:check` passes, no budget raised). [assumption]

## Out of scope

A teammate's changes that are not pushed yet (git carries only what is pushed).

## Sources

- `Initial description:` US-0610 request, as recorded for this intent [desc]
- `[Q1]`–`[Q5]` answers in `requirements-analysis-questions.md`, all A
- `[memory:M1]` project.md LCARS rule; team.md `t()` rule
- `[memory:M2]` team.md Testing Posture
- Code facts: `src/main/planningRecord.js`, `planningSync.js`, `features.js`, `ipc.js`, `renderer/FeaturesView.jsx`, `useFeatures.js`

## Assumptions & Open Questions

- `[assumption]` NFR4: the 5-minute fetch is a single `git fetch --quiet --prune origin` with the existing 30 s timeout, so it fits the idle budget.
