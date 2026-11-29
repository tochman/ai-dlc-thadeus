# Code Summary — US-0807

Resume now validates the parked intent, source inactivity, and destination resume command before changing the active intent. Installed selectable harnesses are offered in a keyboard-operable LCARS control; custom resume invocations are saved per project and harness, separately from agent-launch commands. Unsupported destinations stay parked, and the main process revalidates the choice at the IPC boundary. The agent dialog can route a matching parked intent to its owning project, where the same destination controls are available. Successful cross-harness resumes append one audit note with source and destination; intent status is derived from the newest such note, which also remains visible in the timeline.

Cost audit rows are assigned to the harness active at their stage completion and are summarized per harness, including the existing opencode cost source. Velocity reports active time per harness while excluding parked intervals. Activity retains the harness on its existing per-session rows. New visible labels are translated in English and Swedish.

The existing opencode activity reader now selects and filters tool parts using `part.data`'s JSON `type`, matching the observed schema where `part.type` is absent. Its returned records still expose `type` for the existing parser contract.

## Changed Areas

- `src/main/intentPark.js`, `src/main/ipc.js`, `src/main/settings.js`, `src/shared/harnesses.js`: validate and execute the handoff through existing process and IPC boundaries; persist validated custom resume invocations separately from terminal launch commands.
- `src/main/parsers/audit.js`, `src/main/projectService.js`: retain audit provenance and derive latest-switch status.
- `src/main/parsers/auditCost.js`, `src/main/parsers/velocity.js`: attribute cost and active time by harness.
- `src/renderer/ResumeButton.jsx`, `src/renderer/AgentDialog.jsx`, `src/renderer/App.jsx`, `src/renderer/ProjectView.jsx`, `src/renderer/ProjectSettingsView.jsx`, `src/renderer/IntentDetail.jsx`, `src/renderer/CostTab.jsx`, `src/renderer/VelocityView.jsx`: destination choice, project routing from the agent dialog, settings, status, and attribution presentation.
- `src/shared/locales/en.json`, `src/shared/locales/sv.json`: localized strings.

The directive has zero Units; `source-manifest.json` is not applicable. No feature-status documentation was changed in this stage.

## Verification

- Focused Code Generation command: 11 test files passed, 376 tests passed.
- Opencode activity regression: `npx vitest run tests/main/opencodeUsage.test.js` passed after the query was updated to read the part type from JSON. Before the fix, the regression failed with `no such column: p.type` and returned no sessions.
- Additional targeted settings, ProjectSettingsView, and ProjectView tests: 3 files passed, 88 tests passed. The renderer emitted jsdom's expected `HTMLCanvasElement.getContext()` not-implemented notices.
- Prettier `--check` passed for all changed JavaScript/JSX source and test files plus locale JSON; ESLint passed for changed JavaScript/JSX source and test files.
- Traceability sensor completed for FR1–FR7 and NFR1–NFR3; artifact was already current (`written: false`).
- The prior full `npx vitest run tests/ --coverage` attempt exceeded the 300-second timeout without a completion summary; the full suite was not rerun during this resumed pass.
