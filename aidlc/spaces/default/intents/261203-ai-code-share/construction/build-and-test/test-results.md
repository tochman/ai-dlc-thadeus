# Test Results: US-1306

Run on 2026-12-03 on `feat/US-1306`, after merging `origin/main` (only `.thadeus` syncs and a docs update came in).

## Full suite with coverage

`npx vitest run tests/ --coverage`, exit code 0.

| | Result |
|---|---|
| Test files | 229 passed (229) |
| Tests | 3,630 passed, 1 skipped (3,631) |
| Duration | 362 s |
| Lines | **95.13%** (15,205/15,983); floor 80% |
| Statements | 93.30% |
| Branches | 86.50% |
| Functions | 91.27% |
| `src/main/aiShare.js` | 98.02% lines |
| `src/main/parsers/aiShare.js` | 100% lines |

## Lint and format

- `npx eslint .`: clean.
- `npx prettier --check .`: all files match.

## Fixed in this stage (attempt 1 of 2)

The first full run had 1 failure: `tests/main/fileWrite.test.js`, the list of modules allowed to call `writeAtomic`, did not name `main/aiShare.js`. The module writes only `.thadeus/ai-share.json`, so it was added to the list with a comment naming US-1306 FR7. That file now passes 17/17, and the rerun above is green.

## Not covered here

- Renderer tests run in jsdom, not a real browser. The built-app Playwright tests run in CI.
- No real `~/.claude` transcripts or real repositories were read. Every test uses fixtures.
