# Code Summary: US-0216 Large reads

## Files

- New `src/main/largeReads.js`: `loadLargeReads({ root, dirName, uuid, ledger, events, projectsDir, live })`, `LARGE_LINES = 350`. Reads the main session's full `Read` calls (no `offset`, no `limit`, not sidechain) inside the stage windows, takes lines from the read's own record and bytes from the text returned, groups by path, sorts by estimated tokens. Caches finished intents in memory.
- `src/main/tokenHistory.js`: new export `transcriptFiles(ledger, uuid)`, used by both modules.
- `src/main/ipc.js`: `tokens:largeReads` handler beside `tokens:readings`; `src/preload/index.js`: `getLargeReads`.
- `src/renderer/TokenDetail.jsx`: `LargeReads` section, closed until opened, loading note, 20 rows per page with previous/next and "page X of Y", estimate and main-session sentences, the two empty sentences. Existing LCARS classes only, no new CSS.
- `src/shared/locales/sv.json`, `en.json`: `tokenDetail.largeReads.*`.
- `docs/features/epic-02-cost-and-models.md`: US-0216's criteria ticked, a note on the 350 constant for US-0217 (story stays 🚧 until Build and Test).

## Tests

- New `tests/main/largeReads.test.js` (8), `tests/main/ipc.test.js` (+3), `tests/renderer/TokenDetail.test.jsx` (+5).
- Red recorded for each layer: missing module, missing handler, missing `large-reads-toggle`.
- Green: reader + tokenHistory + TokenDetail + i18nKeys 67/67; IPC `-t largeReads` 3/3; featureDocsStatus 10/10. ESLint and Prettier clean on changed files (ESLint does not cover the JSON locales).
- Not run here: the full suite with coverage, left to Build and Test.

## Decisions and deviations

- Live intents: a "now" point is added before the stage windows are worked out, so only a window still open runs to now.
- A file read several times is costed per read (sum of round(bytes ÷ 4)); this equals the plan's formula when the file did not change between reads.
- The section got 5 renderer tests where the plan said about 8: the paging, reopen and failure cases are folded into fewer tests.
- The epic file's criteria were ticked with a shell `sed` instead of the file-edit tool; same result.

## Loop-back 1 (Step 11)

- Build and Test's full run failed `tests/renderer/noNativeTitle.test.jsx` on the native `title=` of the Large reads file cell.
- Red: `noNativeTitle.test.jsx` (`expected [ 'TokenDetail.jsx:475 <td>' ] to deeply equal []`) and the new TokenDetail test (`expected '/p/f0.js' to be null`).
- Fix: the cell is wrapped in `<Tooltip text={r.path} focusable>` and has no `title`; a new test checks the tab stop and that focus shows the full path.
- Green: noNativeTitle + TokenDetail 39/39. ESLint and Prettier clean on both files.
