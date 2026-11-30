# Test results (US-0423)

## Targeted run on `feat/US-0423`
- `npx vitest run --project renderer tests/renderer/PulseView.test.jsx tests/renderer/pulseScene.test.jsx tests/renderer/noNativeTitle.test.jsx`: 92 of 92 pass.
- `npx vitest run --project main tests/main/i18nKeys.test.js tests/main/theme.test.js`: 41 of 41 pass.
- ESLint: clean. Prettier: "All matched files use Prettier code style!".
- `npm run build`: built `dist/THADEUS-0.3.36-universal.dmg`.

## CI found a failure
- First CI run on PR #208 (d38d4ffa): `verify` failed. 1 of 224 test files: `tests/renderer/noNativeTitle.test.jsx` found `title=` on the two HUD `li` elements (US-0414 FR2.1 bans native tooltips).
- Cause: FR7 asked for a `title` tooltip, and the targeted run did not include the renderer-wide check.
- Fix (d64809fd): the names show in the shared `Tooltip` instead. The FR7 test was made to fail first, then passed. FR7's intent is kept: the name stays in the accessible text, and hover or focus shows it.
- Lesson: a targeted run for a renderer change also runs `noNativeTitle.test.jsx`.

## CI
- PR #208 `verify` on d64809fd: full suite with coverage (80% line floor), ESLint, Prettier, gitleaks, built-app e2e. Result: pass (run 46532054926, 7m30s).

## Not run here
- The full suite locally (CI runs it). The eye check in the built app (owed, see the summary).
