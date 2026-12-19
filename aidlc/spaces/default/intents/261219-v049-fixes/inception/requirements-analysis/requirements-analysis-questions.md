# Requirements Analysis Questions: v0.4.9 fixes (US-0098, US-0099, US-0100)

## Question 1
US-0098: what is the least work that makes a session part "project work" (shown in Free flight), so small questions do not count?

A. At least one changed project file or one commit (today's rule)
B. At least one commit, or two or more changed files
C. At least one changed file, one commit, or one shell command that changes the project (install, migration, script)
X. Other (please specify)

[Answer]: C

## Question 2
US-0098: when one session mixes AI-DLC or Spec Kit work and free work (no `/clear` between), how should Free flight show it?

A. Split it: the free turns before and after the framework work form their own Free flight entry; the framework turns stay with their intent or feature
B. Show the whole session in Free flight, with the framework turns marked and linked
C. Show it only if most of its work was free
X. Other (please specify)

[Answer]: C. Follow-up: "most" is measured by changes (more than half of the session's changed files and commits came from free turns); the entry holds the whole session, with framework turns marked and linked.

## Question 3
US-0098: which coding tools must have their free sessions show, with files and commits, in v0.4.9?

A. Claude Code (app tabs and outside terminals) and opencode
B. A, plus Codex
C. Only Claude Code in app tabs; the rest later
X. Other (please specify)

[Answer]: A

## Question 4
US-0099: the intent detail has tabs that do not fit a free session (pipeline, units, velocity, resume/park/archive). Which tabs should a free session's detail have?

A. The intent's header, arm and tab bar with Waterfall, Replay, Cost and Timeline, plus Turns, Files and Commits; no pipeline, units, velocity or intent actions
B. Exactly the intent's tabs, with the ones that do not apply shown empty
C. Keep today's four tabs, only restyled
X. Other (please specify)

[Answer]: A

## Question 5
Visual tests: where should the Playwright screenshot baselines run and be compared?

A. In CI on every pull request (one platform, fixed fonts and window size), baselines committed in the repo
B. Only locally before a release, not in CI
C. In CI, but reported without blocking the merge for the first release
X. Other (please specify)

[Answer]: B
