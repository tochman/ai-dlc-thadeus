# Requirements Analysis: questions for US-1501 (session journal)

Depth: Minimal. The story's acceptance criteria answer most things. These four points are open or in conflict.

## Q1. Tool and agent text in the journal

The live activity view already copies a short piece of each tool call's input (`detail`, for example a shell command or a file path) and the first words of a sub-agent's task (`task`). The story says the journal holds only what activity copies, and also that it must hold no tool input and no message text. Those two rules clash. What should the journal keep?

A. Tool names and agent types only; drop `detail` and `task` (recommended: meets the "no tool input" rule, and a later story can add more)
B. Keep `detail` but drop `task`
C. Keep both, cut to the same short length activity uses
D. Keep both, but only when Share the journal is off
X. Other (please specify)

[Answer]: A

## Q2. What happens when a session reaches the 5 MB cap

A long session can reach the 5 MB limit for its journal file.

A. Stop writing and add one last "capped" line (recommended: the file stays append-only and nothing written is lost)
B. Drop the oldest lines to make room
C. Start a second file for the same session
D. Keep writing turn starts and ends only, and drop the events inside turns
X. Other (please specify)

[Answer]: A

## Q3. How the journal is kept out of git while sharing is off

The journal must be ignored by git by default. Turning sharing on shows the change before it is made.

A. A `.gitignore` containing `*` inside `.thadeus/journal/`; turning sharing on removes it (recommended: the project's own `.gitignore` is never touched)
B. A `.thadeus/journal/` line in the project's root `.gitignore`
C. An entry in `.git/info/exclude` (local only, nothing committed)
D. Ignore it in the root `.gitignore` only when that file already exists
X. Other (please specify)

[Answer]: A

## Q4. Where the share and retention settings live

The story needs a Share the journal switch (off by default) and a retention period (90 days by default).

A. In the project's `.thadeus/project.json`, edited in Configuration under the project settings in the LCARS look (recommended: per project, like the other project settings)
B. In the app's global settings, the same for every project
C. Share per project, retention global
D. No settings view yet; defaults only, editable in the file
X. Other (please specify)

[Answer]: A
