# Unit Test Instructions: US-0070

Run: `npx vitest run tests/main/thadeusSync.test.js`

- A folder waiting in the list is dropped, and the other files are pushed and cleared (AC1).
- The watcher does not report a new folder under `.thadeus/` (AC2).
- Both tests fail before the fix and pass after it (AC3).
- Existing app-file sync tests stay green.
