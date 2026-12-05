# Integration Test Instructions: US-0084, US-0085, US-0086

- **Combined check:** merge the three branches onto current `main` and run `npx vitest run tests/ --coverage` once.
- **By hand, US-0084:** on Ubuntu, install the earlier `.deb`, then let the app update itself. Check four cases: the system's password window appears and the update installs; cancelling it shows "cancelled"; a wrong password asks again; where the app cannot gain rights, it shows the clear reason and the `apt` command.
- **By hand, US-0085:** start a handoff with "Fresh session" in Claude Code and in OpenCode, several times in a row and with a quick double click. Each time exactly one new session starts and `/aidlc --resume` is typed.
