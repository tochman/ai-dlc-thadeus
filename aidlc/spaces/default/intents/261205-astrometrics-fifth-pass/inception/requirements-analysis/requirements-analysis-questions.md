# Requirements Analysis — Questions (US-0426)

Context from a look at the code: the ring turns and tips (yaw and pitch, up to ±25°) when you drag it, and a double-click snaps it back to its default tilt in one jump. The layout also jumps: when a folder is added or removed, every file angle is recomputed and the ring picture is redrawn in one go, so marks, names and lightning snap to new places. Agents are words in the centre cloud (they already fade in and out). Lightning runs from each agent word to the file, not from the centre.

## Q1. [Product owner] What should an agent's sphere be, next to its name?
Agents are drawn today as glowing words in the centre cloud.

A. A sphere beside each name: the name stays, the sphere sits just before it and fades with it
B. The sphere replaces the word; the name shows only on hover
C. A sphere on its own orbit inside the ring, name as a small label under it
X. Other (please specify)

[Answer]: X. i would like to see sphres with naes in sall fonts either word wrapped inside or as a line under the sphere

## Q2. [Product owner] What colour should a sphere have?
Agents are coloured today by what they last did (read, write, delete); harness colours exist only in the legend.

A. The harness colour (Claude Code, OpenCode), so the legend explains it
B. The colour of what the agent last did, as the words are today
C. Harness colour for the sphere, last action for the name
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Lightning from the centre: what happens to today's agent-to-file bolts?
The story says file lightning goes from the centre of the instrument to the file.

A. Replace them: all file lightning starts at the centre, coloured by the agent's harness, so which agent it was shows on hover only
B. Replace them, but the bolt is coloured by kind (read, write, delete) as today
C. Keep both: a quick flash from the centre for each new event, the lasting bolts still from the agent
X. Other (please specify)

[Answer]: B

## Q4. [Developer] How should the ring picture move when the folders change?
The ring's sectors are a picture that is redrawn in one go when they change.

A. Ease every sector edge and file angle to its new place over about 600 ms, and redraw the ring each frame while it moves
B. Ease the file angles, and cross-fade the old ring picture into the new one over the same time
C. Up to you
X. Other (please specify)

[Answer]: B

## Q5. [Developer] When nothing is moving, should the drawing stop?
Today the view redraws 30 times a second while it is visible, even when nothing changes. US-0083 owns the 30 fps cap and idle rendering.

A. Yes: stop drawing once every movement has settled and no glow, pulse or lightning is live; start again on the next change or interaction
B. No: leave the loop as it is and leave idle CPU to US-0083
X. Other (please specify)

[Answer]: A

## Q6. [Developer] What name should an agent get when its tool gives none?

A. Agent type plus the first 4 characters of its session id, for example "general · a3f9"
B. Harness name plus a running number, for example "OpenCode 2"
C. Up to you, as long as it is stable and never the prompt text
X. Other (please specify)

[Answer]: C

## Q7. [Product owner] Which turning or moving of the ring jumps today? (select all that apply)
The story asks for smooth orientation and position changes; this says which ones.

A. The double-click back to the default tilt (it snaps at once)
B. The ring turning or shifting by itself when folders or files change (sectors and marks move to new places)
C. Turning while I drag it (it should glide and settle, not follow the mouse 1:1)
D. Something that turns the ring on its own over time
X. Other (please specify)

[Answer]: B

## Q8. [Product owner] Where does the name go: inside the sphere or under it?
Your answer to Q1 allowed either; the drawing needs one rule.

A. Inside, word-wrapped, when it fits in two lines; otherwise one line under the sphere
B. Always one line under the sphere
C. Always inside, word-wrapped, and the sphere grows to fit
X. Other (please specify)

[Answer]: A
