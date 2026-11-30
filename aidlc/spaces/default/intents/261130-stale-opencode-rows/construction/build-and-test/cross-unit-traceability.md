**Collaborator:** aidlc-quality-agent

# Cross-Unit Traceability: US-0064

Single unit (quick-fix, no Unit DAG).

| AC | Code | Test (`tests/main/agentEvents.test.js`) |
|---|---|---|
| AC1 old imported session has no row | `activityOf` filter, `imported: true` in `ingestActivity` | "leaves out an imported opencode session whose last event is GONE_MS old" |
| AC2 recent imported session shows | `activityOf` keeps rows inside `GONE_MS` | AC2 test in "order and lifecycle" |
| AC3 tab session keeps its row | `startSession` replaces the session, dropping the flag | AC3 test in "order and lifecycle" |
| AC4 red then green | n/a | `code-summary.md` red and green runs |
