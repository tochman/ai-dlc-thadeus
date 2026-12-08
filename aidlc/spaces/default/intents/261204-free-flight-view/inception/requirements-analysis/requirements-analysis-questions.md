# Requirements Analysis Questions: US-1503 Free flight view

What the code has today: the journal (US-1501) writes one file per session, with turn numbers, the leading slash command, and `HEAD`, branch and dirty state at each turn's start and end. `classifyTurns` (US-1502) works out each turn's kind, but nothing calls it yet. Nothing reads the journal back. Three things the story needs are not recorded anywhere yet: file paths (the journal keeps only tool names), cost per session or per turn, and session titles.

## Question 1
The journal keeps tool names but no file paths. Where should a session's file list come from?

A. The journal records the project-relative path of each file a tool edits, as one more allowed field. Only the path is kept, never the content or other tool input (recommended: it also covers edits that are never committed)
B. The files changed in the session's commits, read from git between the first and last `HEAD`. The journal stays as it is
C. Both: paths from the journal, and the commits' files added
X. Other (please specify)

[Answer]: A

## Question 2
Nothing records cost per session. How should a free session's cost be counted?

A. At each turn's end, the app already reads the turn's tokens from the transcript for Spec Kit (US-1409). It does the same for free turns, writing them per session to `.thadeus/tokens/free-<harness>-<sessionId>.json`. The project total becomes intents + Spec Kit features + free sessions (recommended: it reuses the code that already runs)
B. Work it out when the view opens, by reading the transcripts again. Nothing new is stored
C. Leave cost out of this story and move it to a later one
X. Other (please specify)

[Answer]: A

## Question 3
Where should a renamed session's title be kept?

A. In `.thadeus/sessions.json`, committed with the project, so the whole team sees the same title (recommended: it follows the `.thadeus/` pattern)
B. In the app's own settings on this machine only
C. As a line in the session's journal file
X. Other (please specify)

[Answer]: A

## Question 4
What does a folder with no framework do when it opens?

A. It shows the setup choice with a third option, "Neither, just free flight". Choosing it saves `framework: "none"` in `.thadeus/project.json`, and the project then opens with the shared shell and Free flight (recommended: the person's choice is saved, as for the other two)
B. It opens straight into the shared shell and Free flight. The choice moves to project settings
X. Other (please specify)

[Answer]: A

## Question 5
Which commits belong to a session, and how is a commit's pull request found?

A. The commits between the session's first and last `HEAD` (`git log first..last`). A commit links to its pull request through the merged pull requests the app already reads (`loadAiShare` and the platform APIs). With no network or no match, no link is shown (recommended)
B. Only the commits made during free turns, so a commit made in an `/aidlc` turn is left out
X. Other (please specify)

[Answer]: A
