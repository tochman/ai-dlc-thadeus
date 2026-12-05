# Build and Test Results: US-0080 perf baseline

Zero-Unit work (scope ultra-express). Build and Test verified the Code Generation output for US-0080.

## Build status: success
- Command: `electron-vite build` (from workspace root)
- Exit code: 0
- Output: `out/main/index.js` plus renderer bundle built successfully

## Test results
- `npx vitest run tests/main/perfLib.test.js` — 30 passed, 0 failed (TDD: happy path plus at least two edge/error cases per part)
- `featureDocsStatus.test.js` — passes (feature docs kept current: US-0080 marked 🚧 in progress, for v0.4.2)
- Full suite (`vitest run tests/`): 1 pre-existing failure unrelated to US-0080 — `freeSessions.test.js` NFR2 ("200 sessions with 5 MB in total list in under 500 ms"), a load-dependent timing test that ran at ~501–609 ms (>500 ms). My change touches only `scripts/`, `tests/main/perfLib.test.js`, `docs/perf/` and `package.json`, none of which `freeSessions.test.js` loads, so this is not a US-0080 regression. All US-0080 targets are Met.

## Coverage
- `vitest run tests/ --coverage` — Lines 95.37% (v8, over `src/**` and the opencode plugin). Floor 80% met. `scripts/` is outside the `src/**` coverage floor and is unchanged by coverage.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|-----------|--------|----------|--------|----------|--------------|---------|
| FR1.1–FR1.3 | scripts/perf.mjs | build then run app, 3 runs, medians | Built + runs | `out/main/index.js` built; perfLib green | code-generation | Met |
| FR2.1–FR2.2 | scripts/perf-lib.mjs | seeded fixture, byte-identical, valid JSON | makeFixture tested | perfLib (fixture part) | code-generation | Met |
| FR3.1–FR3.4 | scripts/perf-lib.mjs + scripts/perf.mjs | startup, memory, idle CPU, peak memory | measured & compared | perfLib (figures part); baseline run | code-generation | Met |
| FR4.1–FR4.3 | scripts/perf-lib.mjs + docs/perf/baseline.md | table, baseline write/compare | table printed; darwin section written | perfLib (baseline part); docs/perf/baseline.md | code-generation | Met |
| FR5.1–FR5.3 | scripts/perf-lib.mjs | 25% regression check on startup & peak memory; no-baseline exit 0 | compare() tested | perfLib (compare part) | code-generation | Met |
| NFR1 | scripts/perf.mjs | no new dependency | none added | package.json unchanged deps | code-generation | Met |
| NFR2 | scripts/perf.mjs | runs locally only, not in CI | `perf` script not in CI | package.json | code-generation | Met |
| NFR3 | tests/main/perfLib.test.js | vitest, no Electron start | 30 tests, no Electron | perfLib runs in node | code-generation | Met |
| NFR4 | scripts/perf.mjs | failure names step, exits 1, temp removed in finally | implemented | perfLib; real run completed | code-generation | Met |
| NFR5 | code-summary.md | full run under 6 minutes | completed under 6 min | code-summary.md NFR5 | code-generation | Met |

## Loop-Back Log
None. No Build-and-Test failure loop-back was needed; no code-generation re-entry.
