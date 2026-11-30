# Unit Test Instructions: US-0064

**Collaborator:** aidlc-developer-agent

Test strategy: Minimal (one test per acceptance criterion).

- Run: `npx vitest run --project main tests/main/agentEvents.test.js tests/main/agentActivity.test.js`
- Before the fix, the AC1 test fails (the old row is listed); AC2 and AC3 pass before and after.
- After the fix all three pass, and the rest of both files stays green.
- Fake timers move the clock past `GONE_MS` (600000 ms).
