# Test Results: US-0087

Run on `fix/US-0087`, 2026-12-06. Main is 3 commits ahead in docs and `.thadeus` only (no code), so these results hold against current main.

| Command | Exit | Result |
|---------|------|--------|
| unit-test-instructions command + `tests/main/parsers.test.js` | 0 | 8 files, 318 passed (Code Generation run) |
| `npx vitest run tests/ --coverage` | 0 | 249 files; 4,040 passed, 1 skipped, 0 failed |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | all files formatted |

**Coverage:** lines 95.55% (16,717 / 17,495), statements 93.72%, branches 87.11%, functions 91.7%.

**Failures:** none.

Renderer tests run in jsdom, not a real browser engine.
