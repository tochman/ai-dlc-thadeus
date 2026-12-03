# Code Summary: US-1306 The AI share of delivered code

All 19 plan steps are done. The work followed TDD and used fixtures only.

## Files

| File | What | Traces to |
|---|---|---|
| `src/main/settings.js` | optional `aiShare` boolean in `sanitizeProject`; non-booleans are dropped | FR1, US1.1 |
| `src/main/git.js` | `mergedPrLog` (first-parent numstat) and `catFileBatch` (one `cat-file --batch`) | FR2, FR4, NFR5 |
| `src/main/aiShare.js` (new) | cache `.thadeus/ai-share.json` by merge sha; `parseMergedPrs`, `blobsAt`, `claudeWrites`, `readClaudeSessions`, `opencodeWrites`, incremental `loadAiShare` | FR2, FR3, FR5, FR7, NFR1, NFR3, NFR5; US1.2, US1.3, US1.5 |
| `src/main/parsers/aiShare.js` (new) | pure `classifyFile`, `spanOf`, `prShare`, `rollUp`; Codex/Kiro "not read yet" | FR3–FR6; US1.2, US1.3, US1.4 |
| `src/main/ipc.js` | `project:aiShare`: `{off:true}` and no reads while off, `{prs}` while on | FR1, FR7, NFR2; US1.1 |
| `src/preload/index.js` | bridge `getAiShare(projectId, space)` | FR6 |
| `src/renderer/StoryCost.jsx` | `useAiShare`, the off line with its link to the setting, `AiShareDetail` (split, no-evidence count, method, PR list) | FR1.3, FR5, FR6.1; US1.4, US1.5 |
| `src/renderer/FeaturesView.jsx` | split in story and epic details; share badge per release | FR6.1; US1.4, US1.5 |
| `src/renderer/VelocityView.jsx` | AI share section: by week, share of PRs with agent work, harness/model, not read yet, no evidence | FR5.2, FR6.2, FR6.3; US1.4 |
| `src/renderer/ProjectView.jsx` | wires `onAiShareSettings` to the Docs section of project settings | FR1.3 |
| `src/renderer/ProjectSettingsView.jsx` | `project-settings-ai-share` toggle | FR1; US1.1 |
| `src/shared/locales/sv.json`, `en.json` | `aiShare.*`, `settings.project.aiShare*` | NFR4 (i18n) |

Tests: `tests/main/{aiShare,aiShareParser,settings,git,ipc}.test.js` and `tests/renderer/{StoryCost,ProjectSettingsView,VelocityView,FeaturesView}.test.jsx`.

## Results

- Main + i18n: 6 files, 235/235 passing. Renderer (including ProjectView): 5 files, 127/127 passing.
- ESLint is clean on 20 files. Prettier is clean on those files and the two locales.
- NFR3: 200 fixture PRs finish in under 10 s (a test).

## Deviations from the plan

- `aiShare` is optional rather than set in `PROJECT_DEFAULTS`, since a missing value already means off.
- The pure rules are in `parsers/aiShare.js`. The renderer rolls up with the epics and releases it already holds.
- A span starts at the intent's creation time (UUID v7), not `WORKFLOW_STARTED`. `estimate` is always true.
- The bridge is `getAiShare(projectId, space)`. The UI lives in StoryCost, FeaturesView and VelocityView; CostPanel is unchanged.
- The toggle is in the Docs section. Epic and release views show nothing while the setting is off.
- US-1306 was already marked 🚧 in the feature docs.
