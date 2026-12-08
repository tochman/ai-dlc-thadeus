# Code Summary: US-0091 Astrometrics shows pieces of code as file names

## Files changed

- `src/main/pulse.js`: `pathLike` is stricter. It rejects words holding code characters (`$ ( ) { } + ' " `` ` `` = ; , …`). A word with no `/` needs a short lowercase extension that starts with a letter, on a stem longer than one character. Only the shell branch of `pulsePaths` uses it; Read, Edit, Write and Grep/Glob path fields are untouched. `US-0091` comment with a `ponytail:` limit.
- `tests/main/pulse.test.js`: new block "pulsePaths for shell commands (US-0091)", 3 tests (AC1 fragments, AC2 real shell paths, AC2 Read/Edit/Write paths).
- `docs/features/epic-00-fixes.md`: US-0091 criteria ticked, decision in its Notes.

## Decisions

- No known-extension rule, so folders like `src/main` and paths with `/` keep working.
- One-character stems with no `/` (`g.map`, `x.ch`) are rejected as member access.

## Tests

- Red: AC1 failed before the fix (`expected [ …(3) ] to be null`). The AC2 tests passed before the fix by design: they guard behaviour that must not change.
- Green: `tests/main/pulse.test.js` 26 passed; with `tests/main/agentAdaptersPulse.test.js`, 38 passed. ESLint and Prettier clean on the changed files.
- Not run here: the full suite (AC3, "existing suite stays green"), left to Build and Test by the project's TDD rule.

## Deviations from the plan

- The extension must start with a letter (kept from the old rule), so version numbers like `0.3.41` give no mark.
- An empty stem still counts, so `.env` keeps its mark.
- Known limit: a member call shaped like a file name (`console.log`) still gives a mark. Noted in the code and the story.
