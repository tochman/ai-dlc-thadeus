# Unit Test Instructions — US-0807

## Runner

- Framework: Vitest 5.1 with the repository's `main` (Node) and `renderer` (jsdom) projects.
- Verify the runner before the first TDD Red run. No runner/config changes are planned.
- Exact focused command, runnable before changes and after each Red/Green/Refactor cycle:

```bash
npx vitest run tests/main/intentPark.test.js tests/main/projectService.test.js tests/main/ipc.test.js tests/main/harness.test.js tests/main/auditCost.test.js tests/main/velocity.test.js tests/main/agentActivity.test.js tests/renderer/ResumeButton.test.jsx tests/renderer/IntentDetail.test.jsx tests/renderer/AgentDialog.test.jsx tests/renderer/AgentProgress.test.jsx
```

Add coverage to these existing test files where practical; if implementation creates a new test file, add its exact path to this command before running it. The command selects only the tests for the affected behavior rather than rerunning the full repository suite for each cycle.

## Coverage and Test Data

- Minimal strategy: one verifiable test per requirement and a happy-path unit/component test for each changed component; target approximately 10–15 focused tests, including failure and edge cases.
- Keep existing behavior green, including the opencode activity path from US-0058.
- Use temporary project/intent fixtures and mocked terminal/CLI or IPC boundaries; do not modify a real workflow record in tests.
- Exercise both park→resume directions, all configured destinations (including custom commands), active-source blocking, missing command handling, preserved stage/answers/artifacts, audit and intent status agreement, and per-harness Cost/Velocity/Activity attribution.
- No database, migration, or new test-runner configuration is expected. Do not lower existing coverage thresholds.
- Run the full existing suite and coverage command during final Build and Test; it is not the per-cycle command above.
