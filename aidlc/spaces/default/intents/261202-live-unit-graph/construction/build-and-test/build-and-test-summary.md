# Build and Test Summary: US-0306 Live unit graph

**Verdict: green.** 226 test files, 3567 tests passed (1 skipped), line coverage 95.04%, ESLint, Prettier and the build clean. One failure on the first run (amber in the minimap frame) was fixed in this stage.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T1 Coverage floor | team.md Testing Posture | ≥ 80% lines | 95.04% | test-results.md | build-and-test | PASS |
| T2 Suite green | team.md Testing Posture | all pass | 3567 passed, 1 skipped, exit 0 | test-results.md run 2 | build-and-test | PASS |
| T3 ESLint | project.md Mandated | clean | clean | `npx eslint .` | build-and-test | PASS |
| T4 Prettier | project.md Mandated | clean | clean | `npx prettier --check .` | build-and-test | PASS |
| T5 Build | build-instructions.md | builds | `npm run build` clean | build-instructions.md | build-and-test | PASS |
| T6 CI | team.md Deployment | green on the PR | N/A here: the plan runs no CI Pipeline stage; CI runs `verify` on the PR | — | — | N/A |
| T7 NFR1 | requirements.md | `package.json` unchanged | unchanged | `git diff main -- package.json` empty | code-generation | PASS |
| T8 NFR2 reduced motion | requirements.md | no movement, clock ≤ 1/s | covered in jsdom | `tests/renderer/BoltDag.test.jsx` | code-generation | PASS (jsdom only) |
| T9 Traceability | requirements.md | all IDs covered | 20 of 20 | cross-unit-traceability.md | code-generation | PASS |

## Not checked

Browser behaviour (animation, pan, zoom, minimap) was checked only in jsdom, not in the running app. The failed node state has no data-driven test (see test-results.md).
