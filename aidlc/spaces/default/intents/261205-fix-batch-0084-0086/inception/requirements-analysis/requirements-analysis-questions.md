# Requirements Analysis Questions: US-0084, US-0085, US-0086

What the code shows, from a read of the source:
- **US-0084:** the update on Linux installs the `.deb` with `pkexec dpkg -i`. When pkexec cannot show its own prompt, the app asks for the password in its update dialog and runs `sudo -S dpkg -i`; this fallback is from US-0034. The password is never logged or stored. The update dialog has no "Push" or "Upgrade" text. The only "Push" in the app is "Push now" in the Features view, which pushes the release planning.
- **US-0085:** "New session" is the handoff page's "Fresh session" choice. The likeliest cause of "works sometimes": the app types `/clear` (or `/new` in OpenCode) before it starts listening for the new session's start signal. When that signal comes first, it is missed, the page waits 30 s, reports "not ready" and never types `/aidlc --resume`. A double click can also send the handoff twice.
- **US-0086:** the timing test measures 200 real journal files on disk against 500 ms. The SpeckitRules test waits only 1 s for the markdown code that now loads on demand.

## Q1 (US-0084): Which Linux system was the update on?
A. Ubuntu (22.04 or later), the `.deb`
B. Debian or another Debian-based system, the `.deb`
C. Another system (Fedora, Arch …)
X. Other (please specify)

[Answer]: A

## Q2 (US-0084): What happened with the password?
A. The password box in the app's own dialog came up, and the update failed after a correct password
B. The app's password box kept saying the password was wrong
C. The system's own password window came up (not the app's), and the update still failed
D. Not sure
X. Other (please specify)

[Answer]: A

## Q3 (US-0084): Where did you see "Push" and "Upgrade"?
A. In the app's update notice
B. In the Features view ("Push now" for the release planning)
C. Outside the app (the system's software updater, apt, or GitHub)
X. Other (please specify)

[Answer]: A. Follow-up: the notice reads "Update", "Install" and "Restart"; all three were confusing. Show one clear next step at a time.

## Q4 (US-0085): Which New session fails, and with which coding tool?
A. "Fresh session" on the handoff page, with Claude Code
B. "Fresh session" on the handoff page, with OpenCode
C. "Fresh session" on the handoff page, with both
D. Another button (please name it)
X. Other (please specify)

[Answer]: X. Not known. Fix the race found in "Fresh session" on the handoff page, for both Claude Code and OpenCode.

## Q5 (US-0086): How should the 200-session test stay at 500 ms without being loosened?
A. Warm up once (read the files a first time), then time a second run against 500 ms
B. Time three runs and compare the fastest against 500 ms
C. Move the timing to `npm run perf` and keep a behaviour-only test in the suite
X. Other (please specify)

[Answer]: A
