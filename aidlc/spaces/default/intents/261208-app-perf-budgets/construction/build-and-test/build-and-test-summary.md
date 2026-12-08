# Build and Test Summary: US-0429

**Status:** passed. The build succeeds, the full suite is green, coverage is 95.66% of lines, ESLint and Prettier are clean, and every perf budget passes locally.

**Test types:**
- Unit tests (Node)
- Component tests (jsdom)
- Perf integration checks (the built Electron app, hidden)
- Built-app end-to-end tests (Playwright, which run in CI)

Strategy: Standard.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-COV | team.md Testing Posture | ≥ 80% lines | 95.66% | test-results.md, coverage run | build-and-test | Met |
| T-SUITE | team.md Testing Posture | Full suite green | 4,184 passed, 0 failed | test-results.md, second run | build-and-test | Met |
| T-LINT | project.md Mandated | ESLint and Prettier clean | Clean | test-results.md | build-and-test | Met |
| T-TDD | code-generation-plan.md Testing Contract | Test first for each behaviour | Red outputs recorded | code-generation/tdd-log.md | build-and-test | Met |
| T-CI | code-generation-plan.md Testing Contract | Tests in CI before merge | — | the plan runs no CI Pipeline | — | N/A |
| T-BUDGET | requirements FR3, `docs/perf/budgets.json` | Every budget passes | All 9 pass | test-results.md, perf check | build-and-test | Met |
| T-STEADY | requirements FR4.2, NFR4 | Steady check stable and passing | 2 runs agreed, exit 0 | code-summary.md | build-and-test | Met |
| T-LOOK | requirements NFR3 | LCARS look unchanged while visible | Pause only while hidden; shown CPU unchanged | profile-2026-12.md | build-and-test | Met |

## Notes

- **One flaky test:** `ProjectView.test.jsx` failed once under full-suite load, then passed alone and on the second full run. It touches no file this story changed.
- **Tight startup budget:** startup was 297 ms against a 330 ms budget, and the heavy-frame p95 varied from 17 to 38 ms between runs. Expect the local timing check to fail now and then on a busy machine.
- **Linux budgets:** they still copy the macOS figures. Recalibrate them from the first CI run.
