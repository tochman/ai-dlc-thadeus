# Code Summary: US-1501 Session journal

## What was built

- `src/main/journal.js`, built by `createJournal({root, now, exec, log})`, writes one JSONL file per session under `.thadeus/journal/`.
  - It keeps only whitelisted fields; prompts, messages, reasoning, `detail` and `task` never reach the file (FR1, FR1.1, FR1.2).
  - It counts turns from 1. A turn runs from a prompt to stop, idle or error. A leading slash command gives `command`, first word only (FR2, FR2.1, FR2.2).
  - It records `git:{head,branch,dirty}` at the start and end of each turn. With no repo, or when git fails, it records `git:null` (FR3, FR3.1, FR3.2).
  - It writes in batches with `fs.appendFile`: at least every 1 s and at each turn's end. `flushAll()` writes everything at quit. A write failure is logged and the feed goes on (FR4, NFR2, NFR3).
  - On open, a cut-off last line is trimmed (FR4.1).
  - At 5 MB it writes a `capped` line once and stops (FR5).
  - At start it deletes files older than the retention period, 90 days by default (FR6).
- `projectFile.js` gains `readJournalSetting`, `writeJournalSetting` and `previewJournalShare`.
  - Sharing is off by default. While it is off, `.thadeus/journal/.gitignore` holds `*`.
  - The root `.gitignore` is never touched (FR7, FR7.1, FR7.2).
- `agentEvents.js` gains `onEvent(fn)`.
  - `agentAdapters.js` passes on the slash `command` from `UserPromptSubmit`.
  - `ipc.js` connects the journal per known project root and calls `flushAll()` in `shutdown()`.
- The renderer gets a `project-journal` section in Configuration project settings: a share switch, retention days, a preview of the `.gitignore` change with confirm or cancel, and a status line.
  - It uses the IPC calls `journal:get-setting`, `journal:preview` and `journal:set-setting`, with keys `settings.project.journal.*` in `sv.json` and `en.json` (FR8).

## Where the build differs from the plan

- The git state comes from `rev-parse HEAD`, `currentBranch` and `git status --porcelain`, not from `getGitStatus`.
- `agentAdapters.js` was changed, though the plan did not list it; FR2.1 needs it.
- The journal is saved at quit in `shutdown()` in `ipc.js`, not in `index.js`.
- Saving the share setting is refused until `.thadeus/project.json` names a framework. A `ponytail:` comment marks this limit.

## Tests

| File | Tests |
|---|---|
| `tests/main/journal.test.js` | 13 |
| `tests/main/journalGit.test.js` | 6 |
| `tests/main/journalSetting.test.js` | 8 |
| `tests/main/journalPrivacy.test.js` | 3, run over every agent-event fixture |
| `tests/renderer/projectJournalSection.test.jsx` | 7 |
| `tests/main/ipc.test.js` | +3 |

- The scoped runs pass: 306 tests in main and 24 in renderer.
- ESLint and Prettier are clean on the changed files.
- The full suite and coverage run in Build and Test.
