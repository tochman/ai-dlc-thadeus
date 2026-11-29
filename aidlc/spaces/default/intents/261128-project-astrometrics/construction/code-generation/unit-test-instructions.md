# Unit Test Instructions — US-0420

## Runner and command

Vitest 5.1.0 is already configured with `main` and `renderer` projects. Verify it before the first test-first cycle by running the exact focused command below; it selects only tests for this change and is runnable before editing source.

```bash
npx vitest run tests/main/agentEvents.test.js tests/main/agentIpc.test.js tests/main/pulse.test.js tests/main/pulseObserver.test.js tests/renderer/AppShell.test.jsx tests/renderer/IntentDetail.test.jsx tests/renderer/TerminalPanel.test.jsx tests/renderer/PulseView.test.jsx tests/renderer/pulseScene.test.jsx
```

Use the same command after each Red/Green/refactor cycle. Record the failing output for each Red step before changing implementation. The full project command is not part of this stage-scoped test command.

## Test coverage

- Main-process event/model tests: validate intent association at agent-session creation; classify a missing association as free; preserve session context and harness through tool events, Pulse touches and snapshots; retain distinct harnesses within one context; keep unknown attribution visible and preserve existing project/window behavior.
- Renderer tests: choose an intent when opening a session or leave it free; project-arm entry and intent-arm removal; project-wide view grouped/focused by intent or free session; supported-harness names/tags in segments, callouts and latest-action text; legend contents; unknown-harness fallback; localized labels and existing Pulse navigation/interaction behavior.
- Use the existing Vitest, Testing Library, fake-timer, event fixtures, and canvas-stub patterns in the named test files. No new test dependency or test configuration is planned.

## Targets and test data

Keep the existing suite green. The project's 80% line-coverage floor applies to `src/**` and is checked by Build and Test against the full suite with `npx vitest run tests/ --coverage`; do not change its thresholds. The focused command above is for this feature's test cycles, not a project-wide coverage judgment.

Use deterministic activity fixtures representing two explicitly associated intents, a free/unassociated session, at least two supported harnesses, and one event with missing harness attribution. Verify that session context stays fixed when the project selection changes, and that imported sessions lacking an explicit association remain visible as free sessions. Keep the test data project-relative and avoid transcript content or other private agent input.
