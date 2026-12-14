# Test Results: US-0095

| Check | Command | Result |
|---|---|---|
| Build | `npm run build` | Pass (universal `.dmg` built) |
| Fix's tests | `npx vitest run tests/renderer/PulseView.test.jsx` | 61 passed |
| Full suite | `npx vitest run tests/ --coverage` | 267 files, 4,447 passed, 1 skipped, 0 failed |
| Line coverage | v8, `src/**` | 95.8% (statements 93.94%, branches 87.35%) |
| ESLint | `npx eslint . --max-warnings 0` | Clean |
| Prettier | `npx prettier --check .` | Clean |

## Red before Green

Before the fix, 4 tests failed and 57 passed in `PulseView.test.jsx` (output in `construction/code-generation/unit-test-instructions.md`). After it, all 61 pass.

## Notes

- The full suite took three runs during Code Generation. The first two had timing and timeout failures (1, then 10) in files this fix does not touch (`freeSessions`, `turnKind`, `AppShell`, `ProjectView`), while the machine's load average was 28 to 40. Each passed on its own, and the third run at low load was fully green.
- `main` had no new code or test commits, so the fix holds against the current base.
- The running app has not been checked by eye.
