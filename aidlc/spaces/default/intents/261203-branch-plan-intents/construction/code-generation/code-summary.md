# Code Summary: US-0059 and US-0060

## What changed

| File | Change | Requirement |
|---|---|---|
| `src/main/parsers/intents.js` | `mergeIntents` takes an optional set of folders holding `aidlc-state.md`; a folder with no row is listed only when it is in the set. | FR3.1, FR3.2 |
| `src/main/projectService.js` | `loadIntentList` builds that set with one `stat` per disk-only folder. | FR3.1 |
| `src/main/planningSync.js` | `subjectOf` keeps a `Set` per release and one for take-outs, so a story is named once. | FR2.1 |
| `src/main/planningSync.js` | `applyAction` returns the `files` it changed. `planAction` off the target replays the stored previews into the worktree, runs the action and keeps the texts it wrote (`{base, text}` per file). New exports `previewText` and `previewList`. In memory only, with a `ponytail:` note (US-0610 replaces it). | FR1.1, FR1.2, NFR3 |
| `src/main/features.js` | `loadPlanningFeatures` reads and lists through `previewText` and `previewList`. | FR1.1, FR1.2 |
| `docs/features/epic-00-fixes.md`, `docs/FEATURES.md` | US-0059 and US-0060 marked ✅ done for v0.3.40, criteria ticked, and the cause written in US-0059's Notes. | Docs |

No change to `ipc.js`, the UI, texts or the stored formats. A preview is used only while the file at `origin/main` still has the hash it was written over. Once the push lands the hash changes and the entry is dropped. Reads add no worktree and no network call. The story branch's working tree is never written (FR1.3).

## Red runs (before the fix)

- **FR3:** `intents.test.js` gave 2 failed and 4 passed. The disk-only folder without a state file was still listed.
- **FR2:** `planningSync.test.js` gave 1 failed. The subject named US-0058 twice.
- **FR1:** `planningSync.test.js` gave 3 failed and 55 passed: `Expected "Planned, for v1.0.0", Received "Planned"`.

## Green

- `npx vitest run --project scripts tests/main/planningSync.test.js` gives 58 passed. Coverage of `planningSync.js`: 97.7% lines.
- `npx vitest run --project main tests/main/features.test.js tests/main/intents.test.js tests/main/projectService.test.js` gives 42 passed.
- ESLint and Prettier are clean on every touched file.

## Tests added

There are 2 tests in `intents.test.js` (FR3.1, FR3.2), 1 in `planningSync.test.js` for FR2.1, and 4 for FR1 in a new describe block in `planningSync.test.js`:

- a pick shows at once, with status clean (FR1.1, FR1.3);
- two picks both show (FR1.1);
- take-out, plan create and plan remove (FR1.2);
- the preview is dropped after the ref moves (NFR3).
