# Code Summary: US-0084, US-0085, US-0086

Built in parallel; one commit per branch, none pushed yet: `feat/US-0084` e378efc3, `feat/US-0085` 5a648f41, `feat/US-0086` 7fd42182.

## US-0084: the Linux update (`updater.js`, `UpdateNotice.jsx`, locales)

- **Root cause (FR1.1), worked out from the code and tool output, not yet seen on a real machine:** the app's own password box opens only when `/usr/bin/pkexec` says "must be setuid root". At that full path, that means the app's process cannot gain privileges at all: `no_new_privs` is set, or the program sits on a nosuid mount. `sudo` is setuid too, so in that state it stops before it reads the password. The notice then showed only sudo's last stderr line. The password was never the problem; the fallback cannot work in that state. The argv, the password-plus-newline on stdin, the `.deb` path and the exit-0 handling were checked and are correct.
- **Fix:**
  - When `NoNewPrivs` is set in `/proc/self/status`, the app shows a clear reason (`update.noPrivileges`) plus `sudo apt install <file>`, with no password box. sudo's own "no new privileges" and setuid messages lead to the same reason, never "wrong password".
  - dpkg's real reason is shown.
  - sudo-rs's wrong-password wording (Ubuntu 25.10 and later) is recognised.
  - Exit 126 returns `cancelled`.
  - A password echoed into an error is masked.
- **Notice:** one action at a time: "Download update", then "Install update" (a password may be asked for), then "Restart into the new version". It no longer restarts by itself after installing; the busy-tab question comes at the restart. Cancelling shows "The installation was cancelled" and the manual command.
- **Tests:** `updater.test.js` 34 (8 new), `UpdateNotice.test.jsx` 18 (2 new). Existing expectations changed on purpose: exit 126 now gives `cancelled`, and the flow tests click Download, then Install.

## US-0085: Fresh session (`terminalControl.js`, `AgentDialog.jsx`, `TerminalContext.jsx`, `App.jsx`, `ProjectView.jsx`, `agentChannel.js`, `sessionHandoff.js`, `ipc.js`, `agentAdapters.js`, OpenCode plugin)

- **B1:** `waitReady` starts before the first line is typed, over the same ordered IPC channel.
- **B2:** a ref guard means one click starts one handoff.
- **B3:** "Starting…" while it runs. On failure, the real reason (`noTab`, `writeFailed`, `error`) and Try again.
- **B4:** a queue of terminal commands (last 20, `ponytail:`) replaces the single slot.
- **B5:** main writes a `handoff-new` marker before `/new`. The plugin takes it and tags that one session, and the OpenCode wait accepts only that session.
- **Tests:** 2 new files and new cases in 6 existing ones. The renderer run passes 1372 of 1373; the only failure is the SpeckitRules test that US-0086 fixes.
- **Not covered:** no test drives ProjectView's new command loop directly, and OpenCode's `/new` timing was not checked against the real tool.

## US-0086: the two tests

- **C1:** the 200-session test warms up, then times a second call against 500 ms. The second call reads mostly from US-0081's cache.
- **C2:** SpeckitRules loads `Markdown.jsx` in `beforeAll`.
- **C3:** three full runs, with the machine loaded by the other two worktrees. Both target tests passed in all three. Other tests failed: in run 1, 6 tests (the 100 ms hook-guard and dialog-script cases, an ipc token-log test, ArtifactReader); in run 2, 2 tests (ArtifactReader, PlansView); run 3 had none. `ArtifactReader.test.jsx` failed in 2 of 3 runs and even alone in Track A's run: the same markdown-loading cause.
