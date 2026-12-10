# Test Results: US-1505

Run on 2026-12-10, branch `feat/US-1505`, uncommitted working tree.

## Build

`npx electron-vite build`: exit 0, built in 3.13 s. One `INEFFECTIVE_DYNAMIC_IMPORT` notice (see build-instructions.md).

## Story tests (unit-test-instructions.md, each command once)

| Command | Files | Tests | Result |
|---|---|---|---|
| `--project main` spans, journal, freeSessions, ipc, i18nKeys (plus the two scripts-project files, which the filter skips) | 5 | 296 | passed |
| agentPermissionAdapter, git (no `--project`) | 2 | 87 | passed |
| `--project renderer` Waterfall, AgentTree, Replay, replayHelpers, FreeFlightView | 5 | 88 | passed |

## Full suite with coverage

`npx vitest run tests/ --coverage`: exit 0.
- 261 files passed; 4,363 tests passed, 1 skipped (skipped before this story), 0 failed.
- Coverage (v8, `src/**` and the opencode plugin): lines 95.81%, statements 93.94%, branches 87.33%, functions 91.81%. Floor 80% lines: met. Report: `coverage/` (local, not committed).

## Lint and format

- `npx eslint . --max-warnings 0`: exit 0.
- `npx prettier --check .`: all files pass.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-METHOD | plan Testing Contract | TDD: failing test before code | Red runs recorded per step (spans missing module; 8 data-access; 5 ipc; 12 renderer) | code-summary.md, developer report | code-generation | Met |
| TC-COV80 | team.md Testing Posture; `vitest.config.mjs` | ≥ 80% lines | 95.81% | full-suite run above | build-and-test | Met |
| TC-GREEN | team.md Testing Posture | full suite green | 4,363 passed, 0 failed | full-suite run above | build-and-test | Met |
| TC-LINT | project.md Mandated | ESLint and Prettier clean | both clean | commands above | build-and-test | Met |
| TC-CI | team.md "suite green before merge" in CI | CI runs before merge | n/a | the plan runs no CI Pipeline | — | N/A |
| NFR3-BUILD | requirements.md NFR3 | 5 MB journal into spans < 500 ms | under 500 ms | `tests/main/spans.test.js` timing test (Node) | build-and-test | Met |
| NFR3-UI | requirements.md NFR3 | 2,000 bars stay responsive | not measured | no virtualisation; `ponytail:` ceiling | manual check | Unverified (see note) |
| NFR4 | requirements.md NFR4 | only whitelisted fields | spans carry no prompt or file content | `tests/main/spans.test.js` | build-and-test | Met |

Note on NFR3-UI: the "stays responsive" half needs the real app (Chromium), which no test here runs. The 2,000-bar render itself passes in jsdom. This is a browser-only gap, said at the gate, not a failure.

## Browser evidence

All renderer checks ran in jsdom, not a real browser. The Timeline tab has not yet been seen in the running app.
