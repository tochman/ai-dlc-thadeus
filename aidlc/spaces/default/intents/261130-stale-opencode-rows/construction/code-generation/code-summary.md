**Collaborator:** aidlc-developer-agent

# Code Summary: US-0064

## Files changed

- `src/main/agentEvents.js`: imports `GONE_MS`. The session object that `ingestActivity` creates carries `imported: true`. `startSession` replaces the whole object, so an agent tab clears the flag. `activityOf` leaves out all of an imported session's rows once its main row's `lastMs` is `GONE_MS` old or older. Nothing new is exported.
- `tests/main/agentEvents.test.js`: three tests in `order and lifecycle`, for AC1, AC2 and AC3.
- `docs/features/epic-00-fixes.md`, `docs/FEATURES.md`: US-0064 went to 🚧 and then to ✅ Done, for v0.3.35. Its four acceptance criteria are ticked.

## Red (before the fix)

`npx vitest run --project main tests/main/agentEvents.test.js tests/main/agentActivity.test.js`: 1 failed, 99 passed (100).

- `leaves out an imported opencode session whose last event is GONE_MS old` fails with `AssertionError: expected [ { sessionId: 'oc1', …(18) } ] to deeply equal []`.
- The AC2 and AC3 tests pass.

## Green (after the fix)

The same command: 2 files, 100 passed (100).

## Lint

- `npx eslint` on the two code files: clean.
- `npx prettier --check` on the two code files and the two docs: clean.

## Left out

The old sessions are not pruned from `activityState`, which is out of scope. The rows are filtered when they are read, and a `ponytail:` comment marks this.
