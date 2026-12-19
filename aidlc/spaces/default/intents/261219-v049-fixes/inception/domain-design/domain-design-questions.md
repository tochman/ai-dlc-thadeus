# Domain Design questions: v0.4.9 fixes

## Q1. [Developer] Where the per-turn facts are kept

Free flight must judge each session by its free turns (FR1.1, FR1.2, FR1.7), so it needs per turn: the files changed, the git head before and after, and whether a shell command wrote to the project. Today the saved index keeps these per session only.

A. Keep them per turn in the saved free-session index (new version 4, rebuilt once from the journals, NFR2); the list reads only the index (recommended: keeps opening Free flight inside the perf budget, NFR1)
B. Keep the index as it is and re-read each journal on every list to work them out
C. Keep them per contiguous run of free turns instead of per turn (smaller index, but a run must be re-split when a turn's kind changes)
X. Other (please specify)

[Answer]: A

## Q2. [Developer] What to do with the shared audit-shard rule

A free turn is marked AI-DLC today when the clone's shared audit shard grows during it, which any AI-DLC tab or hook does (FR1.3).

A. Drop the shard rule; a turn is AI-DLC only by its own `/aidlc` command, its own audit rows, or the framework run it is in (recommended: the only evidence that belongs to the session)
B. Keep the shard rule but count only shard rows that name this session's id
X. Other (please specify)

[Answer]: A

## Q3. [Developer] How a shell command counts as changing the project

FR1.1 counts a turn that ran a shell command that changes the project. The journal may not keep the command text (NFR3), so the decision must be made when the turn is written.

A. At write time, mark a shell call as "writes" from a known list (package installs, migrations, git commands that write, redirection into a project path) and keep only that flag; a head change between turns also counts (recommended)
B. Count only a git change: the head moved or the working tree status differs after the turn
C. Both A and B
X. Other (please specify)

[Answer]: A

## Q4. [Developer] How free sessions reach Astrometrics

FR3.5: under "All project activity" the ring must show the files free sessions touched, including rebuilt sessions. Today the ring holds only live hook touches.

A. The main process adds the free sessions' touched files to what the ring already receives, from the same index Free flight reads (recommended: one source of truth, no new renderer fetch)
B. The Astrometrics view asks for the Free flight list itself and merges the files in the renderer
X. Other (please specify)

[Answer]: A
