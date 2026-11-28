# Test Results — US-0807

## Build

- `npm run build`: passed; Electron Vite production output, third-party license report, and universal macOS DMG packaging completed.

## Tests

- `npx vitest run tests/main/intentPark.test.js tests/main/projectService.test.js tests/main/ipc.test.js tests/main/harness.test.js tests/main/auditCost.test.js tests/main/velocity.test.js tests/main/agentActivity.test.js tests/renderer/ResumeButton.test.jsx tests/renderer/IntentDetail.test.jsx tests/renderer/AgentDialog.test.jsx tests/renderer/AgentProgress.test.jsx`: 11 files and 376 tests passed.
- `npx vitest run tests/main/opencodeUsage.test.js`: 1 file and 7 tests passed, including the regression for a database without `part.type`.
- `npx vitest run tests/ --coverage`: 215 files passed; 3,353 tests passed and 1 skipped. Lines: 94.51%; statements: 92.73%; branches: 86.18%; functions: 90.47%.
- The initial full-suite attempts timed out at 300 seconds; the same command completed successfully with a 600-second timeout in 394.43 seconds.
- `npm run lint`: passed.
- `npm run format:check`: passed.

## Coverage

Coverage completed successfully at 94.51% lines, above the team's 80% floor.

## Quality Targets

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| QT1 | `aidlc/spaces/default/memory/team.md` — Testing Posture | At least 80% line coverage | 94.51% lines | `npx vitest run tests/ --coverage` | Build and Test | Met |
| QT2 | `aidlc/spaces/default/memory/team.md` — Testing Posture | Full test suite passes | 3,353 passed, 1 skipped | `npx vitest run tests/ --coverage` | Build and Test | Met |
| QT3 | `aidlc/spaces/default/memory/team.md` — Code Style | ESLint passes with no warnings | Passed | `npm run lint` | Build and Test | Met |
| QT4 | `aidlc/spaces/default/memory/team.md` — Code Style | Prettier check passes | Passed | `npm run format:check` | Build and Test | Met |

## Loop-Back Log

### Loop-back 1 — 2026-11-28T16:43:59Z

- Diagnosis: OpenCode activity loading selects and filters on `part.type`; the active database schema has no such column. The console reports `Kunde inte läsa opencodes aktivitet: no such column: p.type`.
- Root-cause stage: Code Generation.
- Planned fix: Read/filter the part type from the JSON in `part.data`, and retain only tool records.
- Estimated impact: effort low (one query and a regression test); financial cost none; risk low (read-only query, covered by a schema-faithful SQLite test).
