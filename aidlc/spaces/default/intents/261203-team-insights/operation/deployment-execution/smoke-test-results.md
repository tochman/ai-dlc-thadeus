# Smoke Test Results: US-1307

- **Story level:** the local full suite after merging `main` stands in for the smoke test: 233 files, 3700 tests passed, 1 skipped, lines 95.28 %, ESLint and Prettier clean. `tests/main/featureDocsStatus.test.js` passed again after the docs went to ✅ (10 tests).
- **Not run yet:** the manual release smoke test in `deployment-strategy.md` (the three files, the update offer, About, and the three Velocity checks). It runs after the v0.3.40 tag. The Velocity view has so far only been checked in jsdom.
