# Smoke Test Results: US-1501 Session journal

There is no deployed environment to smoke-test. The smoke test for this app runs at the v0.4.0 release (all three files present, update offered, version in About).

Before the merge:
- `featureDocsStatus.test.js`: 10 passed.
- Build and Test: 3756 passed, 0 failed, 95.27% lines, ESLint and Prettier clean.

Still owed, by hand, in the built app (see `construction/build-and-test/integration-test-instructions.md`): start an agent and send two prompts. Then check that `.thadeus/journal/<session>.jsonl` holds turns 1 and 2, with git state and no prompt text.
