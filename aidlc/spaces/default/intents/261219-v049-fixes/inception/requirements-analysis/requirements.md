# Requirements: v0.4.9 fixes (US-0098, US-0099, US-0100)

## Intent analysis

After v0.4.8 the person still cannot see their free agent work. Free flight lists 5 sessions here and 5 in visinv, while 45 and 8 sessions that did project work are dropped. The Free flight view does not look like the intent view. Astrometrics draws a small, cut-off ring with raw labels and no free sessions. The goal is that every piece of project work done outside an intent or a spec shows in Free flight and Astrometrics, looks like an intent, and that the look is checked by visual tests. Small questions still do not count. Sources: the person's report and screenshot (2026-12-19), stories US-0098 to US-0100 in `docs/features/epic-00-fixes.md`, the code knowledge base's "v0.4.9 focused scan addendum", and answers Q1 to Q5.

## Functional requirements

**FR1 (US-0098): Free flight counts project work done outside a framework.**
- FR1.1: A session part counts as project work when its free turns changed at least one project file, made at least one commit, or ran a shell command that changes the project (an install, a migration, a script that writes files) [Q1 C]. A part with only questions, reads and read-only commands does not show.
- FR1.2: A session whose turns mix AI-DLC or Spec Kit work and free work shows in Free flight when more than half of its changed files and commits came from its free turns [Q2 C]. Its entry holds the whole session, with the framework turns marked and linked to their intent or feature.
- FR1.3: A turn is marked AI-DLC only by its own session's evidence. The shared audit shard growing because of another tab or hook does not change a turn's kind.
- FR1.4: A `/aidlc` or `/speckit-` command marks its own turns and the turns that follow it in that framework run. The turns before it, and the free turns after the framework run ends, keep the kind `free`.
- FR1.5: Claude Code sessions rebuilt from transcripts (terminals outside the app) carry the file paths their Edit and Write calls touched, and their git heads where the transcript allows [Q3 A].
- FR1.6: opencode sessions record the file paths they change, made relative to the project, so they qualify the same way as Claude Code sessions [Q3 A].
- FR1.7: A session's commits are the commits its own turns made, not everything between its first and last HEAD.

**FR2 (US-0099): Free flight looks and works like the intent view.**
- FR2.1: Each Free flight row is the intent list's row component, with the same shape, colours, spacing and chips. It shows the title, tool, branch, files, commits and cost.
- FR2.2: A free session's detail uses the intent detail's header, arm and tab bar, with these tabs: Waterfall, Replay, Cost, Timeline, Turns, Files and Commits. It has no pipeline, units or velocity tabs, and no resume, park or archive actions [Q4 A].
- FR2.3: The token arm and token detail show a free session's tokens and cost as they do for an intent.

**FR3 (US-0100): Astrometrics fills its view and reads well.**
- FR3.1: In full screen and in the window, the ring takes the free space of the view and is never cut off by the frame or the terminal.
- FR3.2: The ring's labels are readable at 100% zoom, without emojis or raw markdown.
- FR3.3: The Busiest tile shows the agent's name and its tool on one line, without an id fragment.
- FR3.4: Each READ / WRITE / DELETE legend box shows the colour it stands for in the chart.
- FR3.5: Under "All project activity", the files a free session touches show in the ring like those of an intent, including sessions that were rebuilt.

**FR4: Visual tests.**
- FR4.1: Playwright screenshot tests cover the Free flight list, a free session detail next to an intent detail on the same fixture, and Astrometrics in full screen and in the window with live agents. They fail when the layout changes, when the ring is cut off or when it shrinks.
- FR4.2: The baselines are committed and compared locally before a release, not in CI [Q5 B]. One npm script runs them.

## Non-functional requirements

- NFR1: Opening Free flight with the real journals of this project stays within the perf budget set by US-0430 (`docs/perf/budgets.json`).
- NFR2: The saved free-session index moves to a new version, and an index in the old format is rebuilt once without errors.
- NFR3: No prompt text, tool input or agent message is written to the journal or index; only paths, heads, kinds and counts (EPIC-15 privacy rule).
- NFR4: All new text goes through `t()` in Swedish and English, in the LCARS look; no new dependency.
- NFR5: TDD: a failing test shows each cause before its fix; line coverage stays at or above 80%.

## Constraints

- Desktop Electron app; the free-session rules live in `src/shared/turnKind.js`, `src/shared/freeQualification.js` and `src/main/freeSessions.js`, the view in `src/renderer/FreeFlightView.jsx`, and Astrometrics in `src/renderer/PulseView.jsx` and `src/renderer/pulse/`.
- Released as v0.4.9; one story per unit.

## Assumptions

- A shell command "changes the project" when it is a known write command (package install, migration, `git` commands that write, redirection into a project file) or when the git state differs after it. [assumption] The exact list is set in design.
- Turns can be attributed to commits through the HEAD before and after each turn. [assumption]

## Out of scope

- Codex sessions (Q3 A).
- Visual tests in CI (Q5 B).
- The Astrometrics performance items still open in EPIC-04 (US-0427 to US-0429).

## Open questions

- The US-0098 criterion "its free turns … show as free flight" is changed by FR1.2 (whole session, shown when it is mostly free). The story's criteria are updated to match at delivery.
