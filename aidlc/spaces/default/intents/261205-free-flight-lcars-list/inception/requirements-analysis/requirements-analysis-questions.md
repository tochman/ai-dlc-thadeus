# Requirements Analysis Questions: US-1507

What the code shows today: Free flight draws each session as a full card, with a right-aligned head. Its section has no height limit, so it grows over the terminal. The default title is "date time · branch", so the branch shows twice and sessions from the same minute look identical. The intents list is a drawer on the left (`ListDrawer`, 340 px) of LCARS rows (`intent-row`: coloured elbow tab, title, cost on the right, a meta line) with the chosen intent's details beside it.

## Q1. Layout
How should the Free flight view be laid out?

A. Like the intents view: session rows in the left drawer, the chosen session's details (turns, files, commits) beside it
B. Intent-style rows across the full width, with details opening under the chosen row
X. Other (please specify)

[Answer]: A

## Q2. Sessions without a saved title
What should the row title be when a session has no saved title?

A. Its start time to the second ("14:03:27"), with the date, coding tool, turns and first changed file on the meta line
B. Its first changed file, with the start time on the meta line
X. Other (please specify)

[Answer]: A

## Q3. No cost yet
The intents list shows "–" with a tooltip when there is no cost. What should a session with no cost show?

A. Nothing in the cost place
B. "no cost yet", muted, through `t()`
C. The same as intents: "–" with the tooltip
X. Other (please specify)

[Answer]: C
