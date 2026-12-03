# Code Summary: US-1307 Insights for a team

## What was built

- Velocity has a "Group by" choice: Team, Machine, Me, and Person. Person is shown only when the project setting "Show figures per person" is on. Each group shows intents, cost, rework, cost per story, savings hints and AI share (FR1, FR1.3, FR2).
- A Good patterns panel shows the models and scopes of the lowest third of finished intents. It also shows whether the cost rule pack is on, and never names a person. Below three finished intents it says there is not enough data yet (FR3).
- Everything is worked out when the view is read. Nothing is written to disk (FR4). The look is LCARS, with Block pills (FR5).

## Files

- New: `src/main/parsers/teamInsights.js` (`intentRows`, `groupRows`, `goodPatterns`)
- Changed:
  - `src/main/git.js`: author in `mergedPrLog`, and `userEmail`
  - `src/main/aiShare.js`: author in `parseMergedPrs`
  - `src/main/settings.js`: `teamPerPerson`
  - `src/main/ipc.js`: `project:teamInsights`
  - `src/preload/index.js`
  - `src/renderer/VelocityView.jsx`
  - `src/renderer/ProjectSettingsView.jsx`
  - `src/renderer/theme.css`
  - `src/shared/locales/sv.json` and `en.json`
- Tests:
  - New: `tests/main/teamInsights.test.js`, `tests/renderer/TeamInsights.test.jsx`
  - Changed: `tests/main/git.test.js`, `aiShare.test.js`, `settings.test.js`, `ipc.test.js`

## Results

- Unit-scoped vitest: 9 files, 276 tests, all passing.
- ESLint and Prettier are clean on the touched files.

## Deviations and shortcuts

- The i18n keys are named `settings.project.teamPerPerson*` to follow the existing convention. The plan named them `projectSettings.teamPerPerson*`.
- `ponytail:` the rule pack state is shown once per space, not per intent.
- `ponytail:` an intent that ran on two machines counts its whole cost in both machine groups.
- `ponytail:` the insights are read once each time the view opens.
