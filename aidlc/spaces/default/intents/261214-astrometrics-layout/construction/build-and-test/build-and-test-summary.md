# Build and Test Summary: US-0095

**Status: ready.** The build passes. The full suite is green (4,447 passed, 1 skipped). Line coverage is 95.8%, against a floor of 80%. ESLint and Prettier are clean.

## Test types

Minimal strategy plus a targeted regression: renderer tests (jsdom) in vitest's `renderer` project. No integration, performance or security instructions were generated: the strategy asks for none, and the fix adds no NFR.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T1 coverage floor | team.md | ≥ 80% lines | 95.8% | `test-results.md` | build-and-test | Met |
| T2 suite green | Testing Contract | 0 failures | 0 failed | `test-results.md` | build-and-test | Met |
| T3 regression for the defect | Testing Contract | failing before, passing after | 4 red, then 61 green | `test-results.md` | build-and-test | Met |
| T4 lint and format | project.md | clean | clean | `test-results.md` | build-and-test | Met |
| T5 CI before merge | team.md | CI on the PR | — | — | none | N/A: the plan runs no CI Pipeline; CI runs on the PR |

## Outstanding

- US-0423 FR2 now holds visually only: an idle project's activity block is hidden, not removed.
- A look in the running app is still owed (live and idle projects at the same window size).
- The story is marked ✅ Done for v0.4.7 at the delivery step.
