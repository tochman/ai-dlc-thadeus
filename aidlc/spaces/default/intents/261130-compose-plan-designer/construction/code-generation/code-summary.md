# Code Summary: US-0907 compose and --skip in the plan designer

**Collaborator:** aidlc-developer-agent

## What was built

- **Command bar** in the plan designer's side panel: a text input labelled "Describe the plan you want", a Compose button, and Cmd/Ctrl+K to focus. Compose types `<aidlc command> compose "<request>"` into the agent tab without submitting it (FR1, FR2).
- **Before/After**: on Compose the current stages are kept as "before". When `plan:composed` arrives for this project, stages are marked added (green, `--go`), removed (red, `--alert`) or changed (amber), and a toggle switches between the before and after views (FR3).
- **--skip for running intents**: when the plan has users, turning a stage off types `--skip <slug>` instead of previewing a change. The stage shows a dashed coral border (amber is kept for the mark and the focus ring) until `plan:recomposed` clears it (FR4).
- **Main process**: `watchConfig` sends `plan:composed` and `plan:recomposed` with `{ projectId, paths }` when a changed path is under `scopes/`. The preload exposes `onPlanComposed` and `onRecomposed` (FR3, FR4.2).
- **Reduced motion**: with `prefers-reduced-motion` the marks appear at once, otherwise they animate in (NFR1).
- All new text goes through `t()`, with keys in `en.json` and `sv.json`.

## Shortcut

- `ponytail:` in `ipc.js`: any write to a plan file counts as composed or recomposed, including a hand edit. Switch to a composer event if that gives false marks.

## Files changed

- `src/main/ipc.js`, `src/preload/index.js`
- `src/renderer/PlanDesigner.jsx`, `src/renderer/PlansView.jsx`, `src/renderer/theme.css`
- `src/shared/locales/en.json`, `src/shared/locales/sv.json`
- `tests/main/ipc.test.js` (1 new test), `tests/renderer/PlanDesigner.test.jsx` (7 new tests)

## Test results

- `tests/renderer/PlanDesigner.test.jsx`: 15 passed
- `tests/main/i18nKeys.test.js`: passed (19 passed together with the designer file)
- `tests/main/ipc.test.js`: 143 passed
- ESLint: clean. Prettier: clean on all touched files.
- TDD: the 8 new tests were red before the code was written, then green.
