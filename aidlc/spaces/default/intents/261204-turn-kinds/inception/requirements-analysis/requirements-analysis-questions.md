# Requirements Analysis Questions: US-1502 Turn kinds

Spike result (already in the story): for Claude Code the audit `Session` equals the hooks' `session_id`. For opencode it is the `ses_…` id when AI-DLC's opencode plugin wrote the entry, but many opencode sessions never appear in the log.

## Question 1
When is a turn's kind worked out?

A. When it is read: `classifyTurns` runs over the journal and the audit log each time, and nothing new is stored (recommended: pure, and old journals get kinds too)
B. When the turn ends: the kind is written into the journal line
C. Both: written at the end, and worked out again when missing
X. Other (please specify)

[Answer]: A

## Question 2
The opencode rule needs to know whether this machine's audit shard grew during a turn. How should that be known?

A. The journal records the shard's size at each turn's start and end, as one more allowed field (recommended: exact and cheap)
B. Compare the shard's last-change time with the turn's start and end times
C. Count the shard's entries at read time and match them to the turn's time window
X. Other (please specify)

[Answer]: A

## Question 3
Where should the kind and its tooltip show in this story?

A. Nowhere yet: this story delivers the classification and the tooltip texts in Swedish and English, and US-1503 (Free flight view) shows them (recommended: no screen without its view)
B. A small LCARS badge on each turn in the existing session view
C. A count per kind on the agent tab
X. Other (please specify)

[Answer]: A

Note: the first answer was B, but no screen lists a session's turns yet (US-1501 only writes the journal). Asked again, the person chose to leave the display to US-1503.

## Question 4
For a `/speckit-*` turn, which feature is its reference?

A. The feature the app already treats as active for Spec Kit (the same one the Spec Kit view shows) (recommended)
B. The feature named in the command's argument, else the active one
C. The feature on the current git branch's name
X. Other (please specify)

[Answer]: A
