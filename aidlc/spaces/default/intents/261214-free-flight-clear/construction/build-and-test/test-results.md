# Test Results: US-0096

Run 2026-12-14 on branch `fix/US-0096`.

| Command | Exit | Result |
|---|---|---|
| `npx vitest run --project main tests/main/freeSessions.test.js tests/main/journalBackfill.test.js tests/main/turnKind.test.js` (unit command, Code Generation) | 0 | 120 passed |
| `npx vitest run tests/ --coverage` | 0 | 267 files; 4450 passed, 1 skipped, 0 failed |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | clean |

**Coverage (full suite, v8):** lines 95.81%, statements 93.94%, branches 87.37%, functions 91.78%. Floor 80% lines: met.

**Red/Green (from Code Generation):** split session `expected [] to deeply equal [['claude-tab.h-b','tab',[3,4]]]` → green; split key `ENOENT ... claude-tab.h-b.jsonl` → green; backfill rebuilt duplicate `claude-slash.jsonl` → green.

**Real data:** probe on the visinv journal lists session e9ef2e31 as free flight (13 turns, 10 commits, 16 files); the `/aidlc` session stays hidden.

Where checks ran: Node (vitest `main` project). No browser behaviour is involved.
