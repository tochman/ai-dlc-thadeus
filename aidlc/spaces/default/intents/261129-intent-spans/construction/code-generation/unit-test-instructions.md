# Unit Test Instructions: US-0304 Intent spans

## Test framework
Vitest 5.1.0, `main` project (node environment).

## How to run this unit's tests
```bash
npx vitest run tests/main/spans.test.js
```

## Expected coverage targets
- NFR2: at least 90% line coverage for `src/main/parsers/spans.js`
- NFR4: at least 80% line coverage (project floor, checked on full suite by Build and Test)
- The 90% floor for this module is a Unit-scoped target; Build and Test checks it here.
- The 80% project floor is measured by Build and Test on the full test suite of the assembled project, not on this Unit-scoped run.

## Mocking/stubbing guidance
- No mocking needed: the module is pure (no fs, no Electron).
- Tests use fixture files loaded via `fs.readFileSync` in the test file (test-side I/O is fine).

## Test data management
- Fixtures under `tests/fixtures/audit/spans/` provide audit shard text.
- Tests call `parseAudit` and `mergeAudits` from `src/main/parsers/audit.js` to produce events, then pass to `buildSpans`.
- Expected outputs are compared against computed spans.

## Test strategy (standard)
- 5-8 tests per component, with key behavior coverage.
- Unit tests plus integration tests for key boundaries.
path: aidlc/spaces/default/intents/261129-intent-spans/construction/code-generation/unit-test-instructions.md