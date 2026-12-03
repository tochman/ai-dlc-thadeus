# Test Results: US-1307

Run on `feat/US-1307` after merging `origin/main` (d2523322, US-0073) into it (merge cc123ff2), 2026-12-03.

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` (first run) | 1 | 3699 passed, 1 failed, 1 skipped: `featureDocsStatus` said US-1307 is built but still 📋 Planned |
| In-stage fix | — | US-1307 set to 🚧 In progress in the epic, FEATURES.md and the 0.3.40 release table |
| `npx vitest run tests/main/featureDocsStatus.test.js` | 0 | 10 passed |
| `npx vitest run tests/ --coverage --coverage.reporter=text-summary` | 0 | 233 files, 3700 passed, 1 skipped, 0 failed |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | clean |
| `aidlc engine sensor-traceability --stage build-and-test` | 0 | pass, 9/9 covered (after rewriting Code Generation's `traceability.json` in the engine schema) |

Coverage (whole project, v8): lines 95.28 %, statements 93.43 %, branches 86.62 %, functions 91.46 %. Floor 80 % lines: met.

Unit-scoped command from `unit-test-instructions.md` is part of the full run (deduplicated).

Where checks ran: Node (`main` project) and jsdom (`renderer` project). No real-browser run of the Velocity view; the built-app Playwright tests run in CI.

## After merge with main

The merge brought no code conflict; only `.thadeus/` files conflicted and were resolved with ours. The one failure came from this story's own docs, not the merge.
