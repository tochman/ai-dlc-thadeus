# Code Summary: US-1506

## Files

New:
- `src/shared/promoteRequest.js`: `promoteText` and `orderFrameworks` (FR1.2–FR1.5, FR2, NFR1)
- `src/shared/freeShare.js`: `freeShareByWeek`, `turnsOfSession`, `costTurns` (FR4)
- `src/main/promotions.js`: `.thadeus/promotions.json` `{ pending, promoted }`, `markPending`, `resolvePromotions` with the 2-hour window (FR3.1, FR3.3, FR3.4, NFR4)
- `tests/main/promoteRequest.test.js`, `tests/main/promotions.test.js`, `tests/main/freeShare.test.js`

Changed:
- `src/main/freeSessions.js`: exports `KEY`, adds `promotedTo` through a `promoted` option
- `src/main/ipc.js`: `freeflight:promote`, `freeflight:frameworks`, `freeflight:share`; resolves promotions on intent and Spec Kit changes; watches Spec Kit whenever `.specify` exists (FR3.5)
- `src/preload/index.js`, `src/renderer/FreeFlightView.jsx` (promote menu on each row and in the detail, "Promoted to" link, free share section), `src/renderer/ProjectView.jsx` (`onOpenIntent`)
- `sv.json`, `en.json`; `tests/main/freeSessions.test.js`, `tests/main/ipc.test.js`, `tests/renderer/FreeFlightView.test.jsx`
- `docs/FEATURES.md`, `docs/features/epic-15-free-flight.md`: US-1506 set to 🚧 on `feat/US-1506`

## Key decisions

- With under 7 days of data, `freeShareByWeek` returns `{ partial, days, weeks }`, and `[]` when there is no data.
- Token readings go in as cost-only entries (time 0). `stories-` logs count as framework cost.
- "Promoted to" for a Spec Kit feature opens its `spec.md` in the editor; for an intent it opens the intent.
- List look (FR5.1): the frame, spacing, elbow, colours and row classes already matched `IntentList`, so nothing changed. Promote shows under every row, as the plan asks.

## Tests

- Main: 280 of 280 passing across 6 files. Renderer `FreeFlightView.test.jsx`: 39 of 39 passing. Every Red step failed first.
- ESLint and Prettier are clean on the changed files.
- Coverage was not measured here. Build and Test checks the 80% floor on the full suite.

## Not run or not done

- NFR2: see "Loop-back 1" below.
- Spec Kit commands cap their text at 1000 characters, so a very long list of paths can be cut off.
- The UI has not been checked by eye in the running app.

## Deviations from the plan

- `freeShare.js` gained two helpers (`turnsOfSession`, `costTurns`) and imports the pure parsers from `src/main/parsers`.
- The IPC test's `fileWrite` mock now uses the real `writeAtomic`, writing to the test's temp folder.

## Loop-back 1: free share speed (NFR2)

- New `src/main/freeShareCache.js` (`cachedTurns`): turns per journal in memory per project root, `{ size, mtimeMs, turns }`, reread only when the file changes. `freeShare()` in `ipc.js` uses it. No file writes, so no `fileWrite.test.js` SD36 entry.
- Refactor: `turnsOfSession` passes `timeShare` only the wait and park spans, not every span. Same result; this cut the per-turn scan (cold first call 23 s to 7.6 s).
- New `tests/main/freeShareCache.test.js`, 5 tests. The Red run failed because the module did not exist.
- Measured on this repository's journal (248 sessions, 57,594 turns), after the list has loaded the journals as it does in the app: first call 1.4 s, repeated call 0.09 s. The list's own journal load took 5.3 s before that.
- The first call is still over the 1 s target. About 1.1 s of it is parsing 466,627 journal lines. Getting under 1 s needs the file index the `ponytail:` note names. The threshold was not lowered.
- The probe used an empty context (no audit turns), so the classification cost with a real context was not measured.

## Loop-back 2: the free share's first load after a restart (NFR2)

- `src/main/freeShareCache.js`: `cachedTurns(root, journals, context, now, { indexDir })` saves its `{ size, mtimeMs, turns }` entries to `share-<sha1 of root>.json` (version 1) in the list's `free-flight` folder in user data, written with `writeAtomic`, only when an entry changed or was dropped. A fresh cache loads it first; a missing, broken or other-version index is ignored and rebuilt; a failed write is logged and the turns are still returned. The `share-` prefix keeps it apart from the list's own `<sha1>.json` index in the same folder.
- `freeShare()` in `ipc.js` passes `indexDir`. `main/freeShareCache.js` added to the SD36 list in `tests/main/fileWrite.test.js`.
- `tests/main/freeShareCache.test.js`: 7 new tests (a restart is `vi.resetModules()` plus a fresh import). Red: 7 failed, 5 passed (no index read or written, so the journal was read twice and no index file existed). Green: 12 passed.
- Probe on this repository's journal (248 sessions, 57,597 turns, empty context, temporary `indexDir`, after the list loaded the journals in 6.2 s): (a) first load ever, no index: 1.72 s; (b) first load in a fresh cache with the index saved (a simulated restart): 0.046 s. The first load after a restart is now under the 1 s target. The very first load ever stays over it, since every journal must be parsed once; the threshold was not lowered.
- Named main suite: 8 files, 309 tests passed. ESLint clean; Prettier reformatted the test file once.
