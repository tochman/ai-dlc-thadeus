# Test Results — US-0426

Run on 2026-12-06 on `feat/US-0426` after the person approved the final look. Tests were run only after that approval, as the person asked.

## Build
- `npx electron-vite build`: success (one known warning about `ArtifactReader.jsx` being imported both dynamically and statically, from before this story).
- `npx eslint . --max-warnings 0`: exit 0.
- `npx prettier --check .`: exit 0.

## First full run (before the test update)
`npx vitest run tests/ --coverage`: 6 failed, 4001 passed, 1 skipped. All 6 failures were in `tests/renderer/pulseScene.test.jsx` and were out of date with the look approved live (thick root drawn in pieces, crescendo brightness from 0.5, soft glow patches, fade-in on a new sphere, bolt growth timing). None was a code bug: `src/` was not changed. The tests were updated to check the approved behaviour just as strictly. Two tests were added: sphere size by activity (85–100%) and the 120 ms stagger across snapshots (checked to fail without the guard).

## After merge with main
`main` (5 commits: app syncs and US-1508/US-1507 docs) was merged into the branch. The `.thadeus` conflicts were resolved by keeping the branch's version. The app had reverted `.opencode/plugins/thadeus-dialog.js` on `main` again (41146ef7, losing US-0085 FR2.5). The branch restores the #248 version, so the diff against cefb0820 is empty.

## Final full run
`npx vitest run tests/ --coverage`, exit 0:
- Test files: 248 passed (248)
- Tests: 4009 passed, 1 skipped (4010)
- Coverage (v8, all files): lines 95.51%, statements 93.7%, branches 87.04%, functions 91.7%. Floor 80% lines: met.

Where checks ran: Node (`main`), and jsdom with a mocked 2D canvas (`renderer`). The glow, rims and colours on a real canvas were checked by the person's eye in the running app (screenshots in `../code-generation/`), not by a test.
