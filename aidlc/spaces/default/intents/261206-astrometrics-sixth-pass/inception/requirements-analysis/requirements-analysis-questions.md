# Requirements Analysis — Questions (US-0427)

Context from a look at the code: a sphere's name is wrapped into flat, centred lines inside the sphere (`fitSphere`, `drawSphere`) and never tilts. The network is one geodesic wireframe: lines join its nodes, and a bright dot sits on each front node. Nodes, lines and dots all turn together about one axis (`sphereNet`, once in 20 s). The phase depends only on time, so all spheres turn in lockstep.

## Q1. [Product owner] How should the name sit on the sphere?

A. Curved along the sphere's equator, in the ring's tilt: a line of text that bends round the surface and squashes with the ring's pitch; a long name wraps onto one or two lines of latitude just above and below
B. Kept as today's centred lines, but each line is bent onto its own latitude and squashed vertically by the ring's pitch (a lighter version of A)
C. Up to you
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] AC 3 says dots and lines move in different directions; AC 4 says the lines stay attached to their dots. How should these fit together?

A. Two layers: the wireframe (its lines and their node points) turns one way, and a separate scatter of free dots turns the other way about a different axis; the wireframe's nodes also wander a little and the lines stretch with them
B. One network: the dots wander on their own (AC 4), the lines follow them, and the whole net turns about a different axis per sphere; no separate counter-turning layer
C. Up to you
X. Other (please specify)

[Answer]: A

## Q3. [Developer] Order of the work: the story asks to profile first.

A. Run `npm run perf` before any change, record the figures, then do the performance work, then names and networks, and run perf again at the end
B. Do the visual changes first, then profile and do the performance work
C. Up to you
X. Other (please specify)

[Answer]: A
