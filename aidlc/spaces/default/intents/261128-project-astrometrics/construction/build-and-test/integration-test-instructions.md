# Integration Test Instructions — US-0420

## Framework and command

Vitest exercises the agent-session IPC boundary, event propagation, Pulse snapshots, and renderer integration using the project's existing Node and jsdom test projects. Run the focused boundary set:

```bash
npx vitest run tests/main/agentIpc.test.js tests/main/agentEvents.test.js tests/main/pulse.test.js tests/renderer/TerminalPanel.test.jsx tests/renderer/PulseView.test.jsx
```

These tests run in Node and jsdom, not a real browser engine. No deployed service or external test environment is required.

## Coverage and test data

- Verify explicit intent association and free-session defaults at session startup.
- Verify context and originating harness survive event handling and Pulse aggregation.
- Verify project-level activity, intent focus, per-action harness identity, and the unknown-attribution fallback in the renderer.
- Fixtures are deterministic and synthetic; they contain no transcript content or private agent input.
- The project's 80% line-coverage floor is evaluated by the separate full-suite command in `test-results.md`, not by this focused integration command.
