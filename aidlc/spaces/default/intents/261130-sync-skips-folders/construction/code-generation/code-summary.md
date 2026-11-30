# Code Summary: US-0070

The app-file sync now skips folders, so a folder in the waiting list no longer stops the sync.

## Changes

- `src/main/thadeusSync.js`
  - `readOrNull` returns null on `EISDIR` as well as `ENOENT`. `copyIn` then sees the folder as gone and drops its entry, the same way US-0047 drops a file that is on neither side.
  - `watchThadeus` ignores `addDir` and `unlinkDir` events, so no new folder is recorded again.
- `tests/main/thadeusSync.test.js`: two new tests (US-0070 AC1, AC2).

## Test-first evidence

- Red: `npx vitest run tests/main/thadeusSync.test.js -t "US-0070"` gave 2 failed. AC1 failed with `EISDIR` from `readOrNull`, and AC2 failed because `seen` included `.thadeus/fresh`.
- Green: `npx vitest run tests/main/thadeusSync.test.js` gave 15 passed. ESLint and Prettier are clean on both files.
