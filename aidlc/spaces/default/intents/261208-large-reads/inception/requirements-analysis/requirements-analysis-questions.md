# Requirements Analysis Questions: US-0216 Large reads

The story's acceptance criteria already fix the threshold (350 lines), the token estimate (bytes ÷ 4 × full reads), the sort order, what counts as a full read, and the empty-transcript sentence. These questions cover what the story leaves open. The code today: `src/main/tokenHistory.js` (US-0215) reads only the main session transcripts and never looks at tool calls. Subagent transcripts are not read at all.

## Q1. [Product] Which intents get the list

US-0215 rebuilds from transcripts only for a finished intent with no recorded readings. A live intent shows recorded readings only.

A. Every intent, live or finished: the list is read from the transcripts when the token view opens, and kept in memory
B. Finished intents only, as US-0215 does
X. Other (please specify)

[Answer]: A

## Q2. [Product] How many rows the list shows

A. The 20 largest by estimated tokens, then one line "and N more files"
B. Every file over the threshold, in a list that scrolls
X. Other (please specify)

[Answer]: X. Other: perhaps use pagination and lazy loading?

## Q3. [Developer] Reads made by subagents

The story asks which agent read each file. Claude Code keeps a subagent's calls in its own transcript file beside the session's file, which the app does not read today.

A. Also read the subagent transcripts of the intent's sessions, and name each subagent by its type (for example `aidlc-developer-agent`); the main session is shown as "main session"
B. Read the main session transcripts only, and say in one sentence that subagent reads are not counted
X. Other (please specify)

[Answer]: B

## Q4. [Developer] Where a file's line count and size come from

A. From the read itself in the transcript (the lines and text the agent got back), so a file that has changed or been deleted since is still counted as it was read
B. From the file on disk now; a file that no longer exists is left out
X. Other (please specify)

[Answer]: A

## Q5. [Product] The "by which agents" column with main-session reads only

The story's first criterion names the agents that read each file. With Q3 = B, that column would always say "main session".

A. Drop the column from this story; note it as later work together with subagent reads
B. Read subagent transcripts after all (Q3 becomes A)
C. Keep the column; it says "main session" for now
X. Other (please specify)

[Answer]: A
