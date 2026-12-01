# Test results (US-0062), 2026-12-01

| Check | Command | Result |
|---|---|---|
| Releases unit tests | `npx vitest run --project main tests/main/releases.test.js` | 23 passed |
| Every main test that uses the release list | `npx vitest run --project main tests/main/releases.test.js tests/main/platforms.test.js tests/main/storyCost.test.js tests/main/ipc.test.js` | 191 passed (4 files) |
| Renderer release tests | `npx vitest run --project renderer tests/renderer -t "release"` | 25 passed (5 files) |
| ESLint | `npx eslint src/main/parsers/releases.js tests/main/releases.test.js` | clean |
| Prettier | `npx prettier --check` on the same files | passes |

Red before the fix: v0.3.4 came before v0.3.33 (1 failed, 22 passed). The full suite with coverage (80% floor) runs in CI on the pull request.
