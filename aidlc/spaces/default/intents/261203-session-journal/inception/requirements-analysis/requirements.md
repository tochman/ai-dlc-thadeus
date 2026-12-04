# Requirements: US-1501 Session journal

## Intent analysis

- **Request**: US-1501 (EPIC-15 Free flight, v0.4.0). Keep a journal of every agent session the app runs, in every project, so that later stories (US-1502, US-1503) can replay and summarise the work.
- **Type**: new feature, brownfield. **Scope**: main process (`agentEvents.js` feed), one new module, project settings, one settings view. **Complexity**: moderate.
- **Depth**: Minimal. The story's acceptance criteria give most answers; four questions settled the rest (`requirements-analysis-questions.md`, all answered A).

## Functional requirements

**FR1 Journal file per session.** Each agent session that runs in an app tab writes `.thadeus/journal/<harness>-<sessionId>.jsonl` in its project, one JSON object per line.
- FR1.1 A line holds only these fields: `sessionId`, `harness`, `atMs`, `name`, `tool`, `toolId`, `agentId`, `agentType`, `ref`, `reason`, `error`, `final`, `intentId`, plus `turn`, and `command`/`git` where FR2 and FR3 say so. Missing fields are left out.
- FR1.2 The journal never holds prompt text, message or reasoning text, tool input (`detail`), or sub-agent task text (`task`). [Q1]

**FR2 Turns and slash commands.** A turn runs from a `prompt` event to the next `stop` (or `idle`/`error` if no `stop` comes). Every line carries its turn number, counted from 1 per session.
- FR2.1 When the prompt starts with a slash command, the turn's first line has `"command":"/speckit-plan"` (the first word only). Nothing after that word is written anywhere.
- FR2.2 When the prompt has no slash command, there is no `command` field.

**FR3 Git state at turn edges.** At the start and end of each turn the line carries `git: { head, branch, dirty }`, from `git rev-parse HEAD`, the current branch, and whether `git status --porcelain` is non-empty.
- FR3.1 A commit made during the turn gives a different `head` at the turn's start and end.
- FR3.2 A project that is not a git repository, or a git command that fails, gives `git: null` and the journal goes on.

**FR4 Survives a quit.** Lines are appended in batches (at least every second and at each turn end), and a quit flushes the open batch.
- FR4.1 On the next start, a journal whose last line is cut off has that partial line removed before anything new is appended. Whole lines are never changed.

**FR5 Size cap.** A session's file stops at 5 MB: the writer adds one last line `{"name":"capped","atMs":…}` and writes nothing more for that session. [Q2]

**FR6 Retention.** At app start, journal files whose last change is older than the project's retention (default 90 days) are deleted. Only `*.jsonl` files in `.thadeus/journal/` are touched.

**FR7 Share the journal.** A per-project setting in `.thadeus/project.json`, off by default. [Q3, Q4]
- FR7.1 While off, `.thadeus/journal/.gitignore` contains `*`, so git ignores the folder. The project's own `.gitignore` is never changed.
- FR7.2 Turning it on first shows a preview of the change (the nested `.gitignore` is removed, journal files become visible to git); only confirming applies it. Turning it off puts the file back.

**FR8 Settings view.** Configuration's project settings show the Share the journal switch and the retention in days, in the LCARS look, all text through `t()` with keys in `sv.json` and `en.json`. [Q4]

## Non-functional requirements

- **NFR1 Privacy**: a test runs every fixture in `tests/fixtures/agent-events/` (claude/*.json, opencode/*.json) through the feed and asserts that no prompt text, tool input or message text from the fixture appears in any journal line.
- **NFR2 No slowdown**: writing is batched and asynchronous; a failing write is logged and never stops the activity feed or the agent tab.
- **NFR3 Testable time**: cap, batching and retention are tested in `tests/main/journal.test.js` with a fake clock.
- **NFR4 Quality bar**: TDD, line coverage at or above 80%, ESLint and Prettier clean.

## Constraints

- Builds on US-0030 (activity events) and US-0214 (hook events). Uses the existing atomic write helper for `project.json` and the nested `.gitignore`.

## Assumptions

- Only sessions run in an app tab are journaled. Sessions outside the app are US-1504.
- A batch interval of 1 second is close enough for "complete up to the last batch".

## Out of scope

- Reading, replaying or summarising journals (US-1502, US-1503).
- Changing the root `.gitignore`, or journaling sessions started outside the app.

## Open questions

None.
