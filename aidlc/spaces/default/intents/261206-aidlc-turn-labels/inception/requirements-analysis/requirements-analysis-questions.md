# Requirements Analysis: Questions (US-1508)

The story's acceptance criteria already settle most of the work. These three questions cover what they leave open.

## Q1. Which audit files are read for human turns?

The space holds 129 pieces of work with about 8 MB of audit files. Free flight lists sessions on open, and the free token log checks each turn as it ends.

A. Every piece of work's audit files, kept in memory and reread only when a file grows (recommended: finds turns of finished work too, and costs little after the first read)
B. Only the active piece of work's audit files (cheap, but misses turns of work that has finished)
C. Every audit file, read again on every list and turn end (simple, but slow)
X. Other (please specify)

[Answer]: A

## Q2. Turns before the first framework command in a session

Example: two plain prompts, then `/aidlc`. The story says turns "before the work is created" count as framework work. Free flight already hides the whole session; this changes the turn labels and the tooltips.

A. Label them with the framework too, so the whole session counts as framework work (recommended: matches the story)
B. Keep them free; only turns from the command on are framework work
X. Other (please specify)

[Answer]: A

## Q3. The free token log at each turn's end

Today the turn end decides "free or not" without the audit turns (a known shortcut in `src/main/ipc.js`), so an AI-DLC turn can be credited to the free log. Tokens already credited are never moved back.

A. Use the new rules at turn end too: audit turns and "a session that ran a framework command stays framework" (recommended)
B. Leave the turn end as it is; only the labels in Free flight change
X. Other (please specify)

[Answer]: A
