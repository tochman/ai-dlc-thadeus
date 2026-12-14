# Requirements Analysis Questions: US-1510 Free flight filtering

The story (`docs/features/epic-15-free-flight.md`, US-1510) already fixes AC1 — any AI-DLC or Spec Kit turn hides the whole session — and the code satisfies it today with the all-free rule at `src/main/freeSessions.js:429-432`. AC4 also holds today: Activity, cost and history read the journal directly, and this story does not stop journal recording. These questions cover what the story leaves open: what makes work meaningful, what the measure may look at, what a hidden session does, whether the weekly share follows the list, and whether the threshold is a setting.

What the code gives us (`inception/reverse-engineering/developer-scan.md`): the session summary already holds turn count, per-turn `atMs`, changed paths, commits and per-turn cost. `tool`/`toolId` are on disk in the journal but dropped by `compactLine`/`RULE_FIELDS`, so a tool-based measure needs new summary fields and `INDEX_VERSION` raised from 3. `freeflight:share` never passes the all-free gate.

## Q1. [Product] What makes a session's work meaningful

A. Files or commits: the session changed at least one project file, or made at least one commit
B. Files or commits, or substantial investigation: changed a project file, made a commit, or ran at least 5 turns across at least 10 minutes with at least 2 distinct tools
C. Turns and time only: at least 5 turns across at least 10 minutes, with or without file changes
X. Other (please specify)

[Answer]: A

## Q2. [Developer] What the measure may look at

A. Only activity in the project: changes to files under the project root, and the session's own commits and branch. A session that only wrote files outside the project, or only ran one shell command, is incidental
B. Every tool call in the session counts, wherever it happened
X. Other (please specify)

[Answer]: B — superseded by Q6: with Q1 A no tool call is counted at all.

## Q3. [Product] What happens to a hidden session

A. It leaves the list, and the list says in one line how many sessions were hidden as incidental activity
B. It leaves the list silently
C. It stays in the list marked as incidental, with a control to hide such sessions
X. Other (please specify)

[Answer]: B

## Q4. [Product] Whether the weekly share uses the same sessions

A. Yes: the share uses the same qualified set as the list, so the two always agree
B. No: the share keeps today's all-free rule
X. Other (please specify)

[Answer]: B

## Q5. [Product] Fixed threshold or a setting

A. Fixed in code, like the 350-line threshold of US-0216; no setting
B. A setting in the Settings view
X. Other (please specify)

[Answer]: B — superseded by Q6: the chosen rule is binary, so there is no threshold to set.

## Q6. [Product] Follow-up: which rule stands

Q1 A leaves no threshold to set and no tool call to count, while Q2 answered B and Q5 answered B. One rule has to win.

A. Files and commits only: the session qualified when it changed a project file or made a commit. No threshold, no setting; Q2 B and Q5 B fall away
B. Investigation also qualifies (5 turns, 10 minutes, 2 tools), every tool call counts, and the thresholds are a setting
C. Investigation also qualifies and every tool call counts, but the thresholds are fixed in code
X. Other (please specify)

[Answer]: A
