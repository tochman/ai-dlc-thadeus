# Requirements: US-1503 Free flight view

Source: story US-1503 in `docs/features/epic-15-free-flight.md` (GitHub #109) and the answers in `requirements-analysis-questions.md`. Builds on the session journal (US-1501), turn kinds (US-1502), the framework choice (US-1406) and the Spec Kit token log (US-1409).

## Intent analysis

A view in every project that lists the agent sessions whose turns ran outside the framework, with the files they touched, the commits they made and what their free turns cost. The journal and `classifyTurns` exist. Three things are missing: a journal reader, file paths, and cost per session. Session titles are missing too.

## Functional requirements

**FR1 Read free sessions.** The main process lists the project's journal files and runs `classifyTurns` over each one with the audit turns and the active intent and feature. A session shows in Free flight when at least one of its turns is `free`.
- FR1.1 Given a session with three `/aidlc` turns and two free turns, the view shows the session with its two free turns. The `/aidlc` turns show linked to their intent and are not counted as free.
- FR1.2 Each turn shows its kind and the tooltip of the rule that decided it (the `turnKind` keys from US-1502).
- FR1.3 A file that cannot be read, or a broken line, is skipped, and the other sessions still show.

**FR2 File paths in the journal.** When a tool edits a file, the journal line records that file's path relative to the project root, as one more allowed field. Only the path is kept, never the content or any other tool input (Q1).
- FR2.1 A path outside the project is not recorded.
- FR2.2 The session detail lists each distinct file once. Clicking it opens the file in the app's editor.

**FR3 Commits and pull requests.** A session's commits are those in `git log <first HEAD>..<last HEAD>`, taken from the `git` values at its turn edges (Q5).
- FR3.1 Each commit shows its short hash and subject, linked to its merged pull request when the app's existing merged-pull-request data matches it. With no network, or no match, no link is shown and nothing fails.
- FR3.2 A session with no `HEAD` change shows no commits.

**FR4 Cost per free session.** At each turn's end, the code that already writes the Spec Kit token log (US-1409) also writes the tokens of a free turn to `.thadeus/tokens/free-<harness>-<sessionId>.json` (Q2).
- FR4.1 A session's cost counts only its free turns. An `aidlc` or `speckit` turn's tokens go where they go today.
- FR4.2 The sum of every free session, every intent and every Spec Kit feature equals the project total the view shows. A test checks this with recorded readings.

**FR5 Rename a session.** A session shows a default title (its start date and time, and its branch). The person can rename it. The title is saved in `.thadeus/sessions.json`, keyed by `<harness>-<sessionId>`, and shows after a restart (Q3).

**FR6 Live update.** While a session runs, its row and detail update when the journal gets new lines, using the activity push the app already has. No manual refresh is needed.

**FR7 Neither, just free flight.** The setup choice (US-1406) offers a third option, "Neither, just free flight". Choosing it saves `framework: "none"` in `.thadeus/project.json`. The project then opens with the shared shell (terminal, dialogs, editor, git, Features view, settings) and Free flight, and no AI-DLC or Spec Kit views (Q4).
- FR7.1 Free flight shows in every project, whatever its framework.
- FR7.2 The journal setting can be saved in a project with `framework: "none"`.

**FR8 Look and texts.** Every text goes through `t()` with keys in `sv.json` and `en.json`. The view follows the LCARS look and is a block on the arm, like the other views.

## Non-functional requirements

- **NFR1 Privacy.** No prompt text, file content, tool input or agent message is written. The only new journal field is a project-relative path.
- **NFR2 Speed.** Listing 200 sessions with 5 MB of journal in total takes under 500 ms on a developer laptop.
- **NFR3 Tests.** Tests are written first. Renderer tests run in Swedish. A Playwright test opens a plain folder, chooses Neither and sees Free flight. Line coverage stays at or above 80%. ESLint and Prettier are clean.

## Constraints

- The journal format stays backward compatible: old lines without a path still read.
- The cost and title files live under `.thadeus/` and are committed, as the project rules ask.

## Assumptions

- The harnesses' tool events carry the edited file's path in their input (Claude Code `file_path`, opencode `filePath`). A harness that does not send it records no path.

## Out of scope

Rebuilding sessions from transcripts (US-1504). The bridge visuals and promoting a session to an intent (US-1505, US-1506). Cost for sessions from before this story.

## Open questions

None.
