# Integration Test Instructions: US-1501 Session journal

Main-process tests run in node. Renderer tests run in jsdom.

| Seam | Test | What it proves |
|---|---|---|
| agent events → journal | `tests/main/journalPrivacy.test.js` | Every Claude and opencode fixture goes through the real feed. No prompt, tool input or message text reaches a journal line (NFR1). |
| hook adapter → slash command | `tests/main/journal.test.js` | `UserPromptSubmit` carries `command`, first word only (FR2.1). |
| journal → git | `tests/main/journalGit.test.js` | A temporary repo gives `{head,branch,dirty}`. With no repo, or when git fails, the result is `null` (FR3.1, FR3.2). |
| ipc → journal and setting | `tests/main/ipc.test.js` (+3) | The `journal:*` channels are wired, and `shutdown()` calls `flushAll()`. |
| renderer → bridge | `tests/renderer/projectJournalSection.test.jsx` | The share switch, retention days, preview with confirm or cancel, and the status line (FR8). Runs in jsdom, not a real browser. |

Run:
- `npx vitest run --project main tests/main/journal*.test.js tests/main/ipc.test.js`
- `npx vitest run --project renderer tests/renderer/projectJournalSection.test.jsx`

Not automated: the built app writing a journal during a live agent session. Check it by hand:
1. Start an agent and send two prompts.
2. Confirm `.thadeus/journal/<session>.jsonl` holds turns 1 and 2.
3. Confirm those turns carry git state and no prompt text.
