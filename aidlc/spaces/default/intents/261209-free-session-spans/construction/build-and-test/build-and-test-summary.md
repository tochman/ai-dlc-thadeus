# Build and Test Summary: US-1505

## Status

Build passes; full suite green (4,363 passed, 0 failed); line coverage 95.81% against an 80% floor; ESLint and Prettier clean.

## Test types

- Unit and integration tests in vitest (Node for main, jsdom for renderer). See integration-test-instructions.md.
- No performance or security instruction files: the strategy is Standard, and this story adds no network surface. The 5 MB build-time check lives in `tests/main/spans.test.js`.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-METHOD | plan Testing Contract | TDD | Red before Green, each step | code-summary.md | code-generation | Met |
| TC-COV80 | team.md, `vitest.config.mjs` | ≥ 80% lines | 95.81% | test-results.md | build-and-test | Met |
| TC-GREEN | team.md | full suite green | 0 failed | test-results.md | build-and-test | Met |
| TC-LINT | project.md | ESLint and Prettier clean | clean | test-results.md | build-and-test | Met |
| TC-CI | team.md | CI before merge | n/a | the plan runs no CI Pipeline | — | N/A |
| NFR3-BUILD | requirements.md | < 500 ms for 5 MB | under 500 ms | `tests/main/spans.test.js` | build-and-test | Met |
| NFR3-UI | requirements.md | 2,000 bars responsive | not measured | needs the real app | manual check | Unverified (browser only) |
| NFR4 | requirements.md | whitelisted fields only | met | `tests/main/spans.test.js` | build-and-test | Met |

## Readiness

- Build-ready: yes.
- Test-ready: yes. The pull request's `verify` job reruns the suite, ESLint, Prettier and the Playwright tests.
- Deployment-ready: after the manual check of the Timeline tab in the running app.

## Open items

- Check the Timeline tab in the app: a running session with subagents, the permission-wait markers, Replay with commits.
- Confirm the opencode permission field names (`tool.callID` / `callID`).
- `ponytail:` ceilings: no waterfall virtualisation; `readSessionLines` reads the whole file on each call; reloads on other sessions' activity.
