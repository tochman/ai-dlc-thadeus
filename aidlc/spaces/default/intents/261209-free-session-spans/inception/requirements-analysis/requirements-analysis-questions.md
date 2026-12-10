# Requirements Analysis Questions: US-1505 Journal spans for free sessions

The story's acceptance criteria already set most of the behaviour. These questions cover what the code survey showed is open.

## Q1. [Product] How the free session detail shows the new views

The Free flight detail today has the tabs Turns, Files and Commits (only Turns for a rebuilt session). The waterfall, the subagent graph and Replay need a place.

A. Three new tabs beside the others: Waterfall, Graph (only when the session has subagents) and Replay, as in the intent detail
B. One new Timeline tab holding the waterfall, with the graph and Replay below it
C. Replace the Turns tab with the waterfall, and add Graph and Replay tabs
X. Other (please specify)

[Answer]: B

## Q2. [Developer] When a permission wait ends

The journal records when a permission wait starts (`waiting`, reason `permission`), but not when it ends, and the line carries no tool id. The waterfall has to show where the wait stops.

A. Add the tool id to the permission line, and end the wait at the next line from the same agent (usually that tool's end, or the turn's end if it was denied); the wait is never longer than the tool's own bar
B. Leave the journal as it is, and end the wait at the next line from the same agent
C. Also journal the hook that fires when the person answers, so the end is recorded, not inferred
X. Other (please specify)

[Answer]: A

## Q3. [Product] Sessions rebuilt from transcripts

Sessions run outside the app are rebuilt from transcripts. Those journals have no permission waits, no git state, and no agent on the tool lines inside a subagent.

A. Show the waterfall, graph and Replay for them too, with what they have, and a note that waits and commits are not known for a rebuilt session
B. Show the new views only for sessions recorded in the app
C. Show them, and also improve the rebuild so tool lines inside a subagent name their agent
X. Other (please specify)

[Answer]: A

## Q4. [Developer] Placing commits on the Replay scrubber

The commits a session made have no time today (`git log` reads only hash and subject).

A. Read each commit's time from git (`%ct`) and place it there; this also works for rebuilt sessions
B. Place each commit at the turn edge where `HEAD` changed (hook sessions only)
X. Other (please specify)

[Answer]: A

## Q5. [Product] What the subagent graph shows

The intent graph (`BoltDag`) draws Units and their dependencies. A free session has a main agent and subagents it starts.

A. A tree in the same LCARS look: the main agent at the top and each subagent below it, with its type, status (running or done) and time; a new subagent appears while the session runs
B. Swimlanes: one lane per agent along the time axis, aligned with the waterfall
X. Other (please specify)

[Answer]: A

## Q6. [Product] A merged bar of short calls

The story merges consecutive short calls of the same tool (for example 300 `Read` calls under 500 ms) into one bar with a count.

A. The merged bar shows the tool and the count (for example "Read ×300") and its readout gives the total time; it does not expand
B. Same, and clicking it expands it into the single calls
X. Other (please specify)

[Answer]: A

## Q7. [Product] Size of the story

The story is Large: a new span builder, a full journal reader for one session, a new data call, waterfall rows for three new kinds with merging, a new subagent graph, and Replay with commit markers.

A. Build it as one story and one pull request, as planned
B. Split it: US-1505 keeps the spans and the waterfall; a new story in EPIC-15 takes the subagent graph and Replay, also for v0.4.6
X. Other (please specify)

[Answer]: A
