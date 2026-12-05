# Requirements: US-0084, US-0085, US-0086 (v0.4.2)

Three EPIC-00 fixes in one workflow. Each story is built on its own branch and merged through its own pull request. Sources: the stories in `docs/features/epic-00-fixes.md` [desc], the code read, and the answers Q1–Q5.

## US-0084: the Linux update with a password

Facts: on Ubuntu with the `.deb` [Q1], the app's own password box came up and the update failed after a correct password [Q2]. That box is the `sudo -S -k -p '' dpkg -i` fallback in `src/main/updater.js`, which runs when `pkexec` cannot show the system's own window. The notice's "Update", "Install" and "Restart" buttons are all unclear [Q3].

- **FR1.1:** First find the root cause of the failure after a correct password, and record it in `code-summary.md`. Reproduce it with a test on the install path: the exact command, how the password reaches sudo's stdin, and how the exit status and stderr are read. The fix addresses that cause.
- **FR1.2:** With a correct password, the `.deb` installs and the notice shows that it is installed.
- **FR1.3:** With a wrong password, the box says so and lets the person try again. When the person cancels it, or closes the system's password window, the update stops, shows that it was cancelled, and never reports success.
- **FR1.4:** Any other failure shows the real reason in one line, plus the manual command `sudo apt install <file>`.
- **FR1.5:** The notice shows one clear next step at a time, with a label that says what it does: download the update, install it (naming that a password may be asked for), restart into the new version. Steps that don't apply in the current state are not shown. The texts go through `t()`, in `sv.json` and `en.json`.
- **NFR1.1:** The password is never written to a log, an error message, the argv or stored state; a test checks this.
- **NFR1.2:** The fix is checked by hand on Ubuntu with the `.deb` before the release tag. This is added to the release's manual checks.

## US-0085: Fresh session that works every time

Facts: the trigger is not known [Q4]. The code read found a race in "Fresh session" on the handoff page. `/clear` (Claude Code) or `/new` (OpenCode) is typed before the app starts waiting for the new session's start signal. A signal that comes first is missed, the page waits 30 s, reports "not ready" and never types `/aidlc --resume`.

- **FR2.1:** The app starts waiting for the start signal before it types the first command, so a signal that comes at once is not missed. This holds for Claude Code and OpenCode.
- **FR2.2:** One click or key press starts exactly one handoff. A second one while it runs does nothing, and the guard does not depend on a React re-render.
- **FR2.3:** While the handoff runs, the page shows that it is starting. When it fails (the tab is gone, the tool is not ready within the time limit, or the write fails), it shows the real reason and a Try again button. It never fails silently.
- **FR2.4:** A second terminal command sent before the first has run is not lost: each command resolves.
- **FR2.5:** In OpenCode, only the session that the handoff started counts as the new session.
- **NFR2.1:** Tests cover a start signal that comes before and after the wait begins, a slow start, a failure followed by a retry, and a double click.

## US-0086: two tests that fail under load

- **FR3.1:** The 200-session test reads the files once to warm up, then times a second run against the same 500 ms limit [Q5].
- **FR3.2:** The SpeckitRules constitution test loads the on-demand markdown code before it renders, the way the US-0082 tests do. No timeout is raised and no assertion is loosened.
- **NFR3.1:** Both tests pass in three full-suite runs in a row.

## Assumptions

- The cause found under FR1.1 lies in the app's install path, not in Ubuntu's sudo set-up. If it lies in the system, the fix is a clear error message and the manual command [assumption].
- The race under FR2.1 is the main cause of "works sometimes" [assumption].

## Out of scope

- The update flow on macOS.
- Packaging formats other than the `.deb`.

## Open questions

None.
