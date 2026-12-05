# Integration Test Instructions: US-0081

- **IPC:** `npx vitest run tests/main/ipc.test.js`. The Free flight block (US-1503) covers `freeflight:list` and the turn-end path, both wired with `indexDir`.
- **Whole suite:** `npx vitest run tests/ --coverage`, run on a quiet machine with no other app copies or test runs.
- **By hand, in the built app:**
  1. Open a project with a journal, then open Free flight. The list should match the last release's list.
  2. Run one agent turn, then open Free flight again. The new turn should be there.
  3. Quit, start again and open Free flight. The list should appear without a long pause.
