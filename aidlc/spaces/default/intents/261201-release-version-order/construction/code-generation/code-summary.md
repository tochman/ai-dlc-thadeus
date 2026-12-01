# Code summary (US-0062)

## What changed
- `src/main/parsers/releases.js`: `buildReleases` sorts release labels with the numeric `byVersionDesc` (major, minor, patch), so v0.3.33 sits above v0.3.4. The text comparator `byReleaseLabelDesc` (US-0419) and its comment are gone.
- `tests/main/releases.test.js`: the US-0419 text-order test is replaced by "lists versions by number, newest first (US-0062)".

## TDD record
- Red: expected `[v1.0.0, v0.4.0, v0.3.33, v0.3.32, v0.3.4, v0.3.3]`, received v0.3.4 before v0.3.33. 1 failed, 22 passed.
- Green: 23 passed. ESLint clean, Prettier passes.

## Docs
- US-0062 ✅ Done for v0.3.38 in `docs/features/epic-00-fixes.md` (criteria ticked, Status line), `docs/FEATURES.md` and the Progress table in `docs/releases/0.3.38.md`.
