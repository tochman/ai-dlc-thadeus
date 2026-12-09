# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan?

- Builds: five perf fixes at their cause (Astrometrics per-frame allocation, Bridge glow on the compositor, Cost view loads, chokidar watchers on recursive `fs.watch`, Free flight reload cache), each...
- Touches: `src/renderer/pulse/scene.js`, `src/renderer/theme.css`, `src/main/ipc.js`, `src/main/savings.js`, `src/main/opencodeDb.js`, `src/main/watcher.js`, `src/main/freeSessions.js`, `src/main/pl...
- Tests: about 35 new unit tests across 7 test files, 1 hidden Playwright screenshot spec, 4 new perf scenarios
- **Testing Contract:** TDD (team). For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green. Standard strategy, 5 to 8 tests per component...

Full plan: aidlc/spaces/default/intents/261208-perf-leftovers/construction/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261208-perf-leftovers/construction/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:6a5695bf8f0b210f9821b24fa70f7aebfe9aeca2120e80a22d9c2e7a02783471
[Planned Source]: unbindable

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
