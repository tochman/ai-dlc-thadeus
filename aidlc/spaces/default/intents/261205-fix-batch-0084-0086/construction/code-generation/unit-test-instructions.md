# Unit Test Instructions: US-0084, US-0085, US-0086

- **Framework:** vitest, already configured. Use the `main` project (node) for `updater`, `exec`, `terminalControl`, `agentEvents` and the OpenCode plugin, and the `renderer` project (jsdom, Swedish locale) for `UpdateNotice`, `AgentDialog`, `TerminalContext` and `App`.
- **During the TDD loop, run one file at a time**, for example `npx vitest run tests/main/updater.test.js`.
- **External commands:** never run real `pkexec`, `sudo` or `dpkg`. Fake the `exec` layer: assert the argv, the stdin written, and the handling of the exit code and stderr. Use a recognisable fake password and assert it appears nowhere except stdin.
- **Races (US-0085):** use fake timers and a fake bridge whose start signal can fire before, at, or after the wait begins. Double clicks are two `fireEvent.click` calls in the same tick.
- **Existing tests stay.** New cases are added beside them, and no assertion is loosened. For US-0086, the 500 ms limit and the timeouts stay as they are.
- **Then, once per worktree:** `npx vitest run tests/ --coverage` (three times for Track C), ESLint and Prettier. The 80% line-coverage floor holds.
