# Code Generation Test Cycles — US-0420

## Pulse session metadata

- **Red:** `npx vitest run tests/main/pulse.test.js` — 1 failed, 15 passed. The new working-agent test expected `harness: "opencode"` and `intentId: "intent-b"`; the snapshot omitted both.
- **Green:** same command — 16 passed after `setAgents()` retained both fields in the known-agent record.

## Main-process association boundary

- **Red:** the focused nine-file command — `agentIpc.test.js` failed because an invalid intent was allowed through when hooks were unavailable; the spawn promise resolved to `pty-1`.
- **Green:** same focused command — 9 files passed, 274 tests, after validating the association before the hook-availability fallback.

## Final focused verification

- `npx vitest run tests/main/agentEvents.test.js tests/main/agentIpc.test.js tests/main/pulse.test.js tests/main/pulseObserver.test.js tests/renderer/AppShell.test.jsx tests/renderer/IntentDetail.test.jsx tests/renderer/TerminalPanel.test.jsx tests/renderer/PulseView.test.jsx tests/renderer/pulseScene.test.jsx` — 9 files passed, 275 tests.
- `npm run format:check` — passed.
- `npm run lint` — passed.

## Build and Test loop-back repair

- **Red:** `npx vitest run tests/main/theme.test.js` — 1 failed, 34 passed. The US-0417 test identified `.pulse-harness--claude` and `.pulse-harness--claude i` as unauthorized amber uses.
- **Green:** the same command — 35 passed after both harness rules switched to the existing `--slate-5` token.
- **Traceability:** `aidlc engine sensor-traceability --stage code-generation --output-path aidlc/spaces/default/intents/261128-project-astrometrics/construction/code-generation/traceability.json --write-upstream` — upstream IDs confirmed; no upstream changes were needed. Each `OK` coverage row now names one exact workspace-relative file.
- **Build and Test sensor:** `aidlc engine sensor-traceability --stage build-and-test` — `pass: true`, no uncovered requirements; FR1–FR4 and NFR1–NFR2 each resolve to the recorded existing target.
