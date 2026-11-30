# Code Summary: US-0068

- `src/main/planningSync.js`
  - `olderCopy` now judges each changed story block (`splitChange` + `storyBlocks`) instead of the whole file. A block is stale when it is blank, when it matches that block in one of the last 20 commits of the file, or when the target's block arrived in a commit made after the entry was queued.
  - `replayStep` checks entries already in `conflict` on every cycle and drops the stale ones, before the early return.
- `tests/main/planningSync.test.js`: three tests (AC1 older blocks dropped, AC2 target moved past dropped, AC3 new block stays a conflict).

Result: `npx vitest run tests/main/planningSync.test.js` 53/53 passed; ESLint and Prettier clean.
