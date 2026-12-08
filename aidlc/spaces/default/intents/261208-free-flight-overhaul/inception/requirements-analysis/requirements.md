# Requirements: US-1509 Free flight overhaul

## Intent analysis

The person called the Free flight view "a damn joke" (2026-12-06). The goal is trust: Free flight must look and behave like the intents list and every other LCARS view, so it reads as part of THADEUS rather than an add-on. This is a rebuild of the list and the detail, not a patch, and it takes over US-0088. Type: enhancement of one view (renderer, plus a small change to the session record). Complexity: large in UI, small in data.

Sources: the story US-1509 in `docs/features/epic-15-free-flight.md` [desc], the code scan (`developer-scan.md`, codekb `component-inventory.md`), and the answers Q1–Q5 in `requirements-analysis-questions.md`.

## Functional requirements

**FR1 Same design as the intents list** (story AC1)
- FR1.1 The view sits inside the project's normal layout (`.project-mode` / `.project-body`), like the intents view, so it keeps its state across switches and the row entrance plays.
- FR1.2 Rows use the intents row shape, colours, type, spacing and states: hover, selected, empty and loading.
- FR1.3 The detail uses the intents detail frame (`DiagonalFrame`) with its readouts, chips, tiles and entrance, and the empty state uses the same empty frame.
- FR1.4 No borrowed classes from other views (setup actions, refresh list, plain buttons and inputs) remain in the view.

**FR2 Design pass before the switch** (story AC2, Q1: A)
- FR2.1 The new view is built behind a switch; the old view stays the default until the person approves.
- FR2.2 Retina, full-size screenshots of the real app (list with many sessions, a selected session's detail, the empty state) are rendered off-screen, never on the person's screen, and shown for approval.
- FR2.3 After approval the switch is turned on and the old view and its switch are removed.

**FR3 Scrolling and width** (story AC3)
- FR3.1 With many sessions the list scrolls inside the view and never draws over the terminal or the Quick commands bar.
- FR3.2 Every row uses the full width of the list.

**FR4 Rows tell sessions apart** (story AC4, Q2: A)
- FR4.1 Rows are sorted newest first.
- FR4.2 A row shows the session's saved title; without one, the first file the session changed and its turn count.
- FR4.3 The session record marks each touched file as read or written, so "changed" means written; reads are never shown as changed.
- FR4.4 A rebuilt session (no file record) shows its first prompt, shortened, instead of a file.
- FR4.5 Two sessions that start in the same minute on the same branch never show identical rows unless their title, first changed file (or first prompt) and turn count are all the same.

**FR5 List behaviour like the intents list** (Q3: A)
- FR5.1 Each row has a status strip: live or finished.
- FR5.2 Each row shows its turn count on the right, the way intent rows show theirs.
- FR5.3 The list offers the intents list's filters where they apply to free sessions (at least live/finished and rebuilt/recorded).
- FR5.4 The Free flight block on the navigation arm shows the session count and a live strip while a free session is running, like the intents block.

**FR6 The detail shows what a session did** (story AC5, Q4: A)
- FR6.1 Readouts: started, duration, turns, cost and branch.
- FR6.2 A files tile lists the changed files; each opens in the editor.
- FR6.3 A commits tile lists the session's commits, each linked to its pull request when there is one.
- FR6.4 A turn list shows each turn's time, prompt (shortened) and cost, replacing the identical "Free" chips.
- FR6.5 The title can be renamed in place, as today.
- FR6.6 A rebuilt session says plainly that files, branch and commits were not recorded, instead of showing empty tiles.

**FR7 Cost counts only free turns** (story AC6)
- FR7.1 A session's cost comes only from its own free-turn bucket.
- FR7.2 The costs of all listed free sessions add up to the Free flight total shown in the view.

**FR8 Texts** (story AC7)
- FR8.1 Every text goes through `t()` with keys in both `sv.json` and `en.json`.
- FR8.2 No emojis or raw markdown appear in labels, titles, prompts or file names shown in the view.

## Non-functional requirements

- **NFR1 Tests first:** each behaviour gets a failing test before its code; the existing suite stays green; line coverage stays at or above 80% (story AC8, team TDD rule).
- **NFR2 Never on screen:** no test, screenshot or perf run opens the app visibly on the person's screen (story AC8).
- **NFR3 LCARS only:** all new UI follows the LCARS interface (project rule); existing `free-flight-*` `data-testid`s that tests and e2e read are kept or updated together with those tests.
- **NFR4 No slower than today:** the overhaul adds no extra platform or `git` calls per reload beyond what the list makes now (Q5: B).

## Constraints

- Electron + React 19, the app's own LCARS components (`Lcars.jsx`); no new dependency.
- Express plan: no separate design stage, so the design pass runs inside Code Generation (Q1).
- Ships in v0.4.5; US-0430 follows it.

## Assumptions

- [assumption] The token log holds readings per turn, so a turn's cost can be shown (FR6.4); where a turn has no reading, its cost is left out rather than guessed.
- [assumption] The journal's tool events say whether a file was read or written, so FR4.3 needs no new hook, only a mark in the session summary.
- [assumption] "Filters where they apply" means the intents list's filter control with free-session values; filters that only make sense for intents (stage, phase) are left out.

## Out of scope

- The reload cost (platform pull-request lookup and one `git` call per session on every reload): left for US-0430 (Q5: B).
- Recovering files, branch or commits for rebuilt sessions (transcripts do not record git state).
- Changes to how free sessions are detected or rebuilt (US-1504).

## Open questions

None.
