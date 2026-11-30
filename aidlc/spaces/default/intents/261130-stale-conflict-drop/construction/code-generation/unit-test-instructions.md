# Unit Test Instructions: US-0068

Run: `npx vitest run tests/main/planningSync.test.js`

- Conflict entry with only older blocks: dropped on the next cycle (AC1).
- Conflict entry whose block changed on the target after it was queued: dropped (AC2).
- Conflict entry with a genuinely new block: stays a conflict (AC3).
- Existing US-0036 tests stay green.
