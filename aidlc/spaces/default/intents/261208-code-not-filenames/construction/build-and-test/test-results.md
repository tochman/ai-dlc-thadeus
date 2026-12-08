# Test Results: US-0091

Run on 2026-12-08, branch `fix/US-0091`. `origin/main` is 2 commits ahead, both `chore: sync .thadeus` (token and usage logs only, no code), so no merge was needed before this run.

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 0 | 256 files, 4124 passed, 1 skipped, 0 failed |
| `npx eslint src/main/pulse.js tests/main/pulse.test.js` | 0 | clean |
| `npx prettier --check src/main/pulse.js tests/main/pulse.test.js` | 0 | clean |

Coverage (all files, v8): statements 93.81%, branches 87.14%, functions 91.77%, lines 95.63%. The 80% line floor is met.

All tests ran in Node (main project) or jsdom (renderer project). The fix is main-process logic, so no target needs a real browser.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-AC1 | US-0091 AC1 | code fragments give no file marks | test passes | `tests/main/pulse.test.js` (US-0091 block) | build-and-test | Met |
| T-AC2 | US-0091 AC2 | real paths keep their marks | 2 tests pass | `tests/main/pulse.test.js` (US-0091 block) | build-and-test | Met |
| T-AC3 | US-0091 AC3 | existing suite stays green | 4124 passed, 0 failed | full suite run above | build-and-test | Met |
| T-COV | team.md Testing Posture | ≥ 80% lines | 95.63% | full suite run above | build-and-test | Met |
| T-LINT | team.md Code Style | ESLint and Prettier clean | clean | commands above | build-and-test | Met |
| T-CI | Testing Contract | tests in CI before merge | N/A | the plan runs no CI Pipeline; the existing `verify` job runs on the pull request | — | N/A |
