# Requirements Analysis Questions: US-0428

US-0428 asks for a real profile of Astrometrics before any fix, fixes aimed at the top costs, a perf scenario for each, and measured before and after figures. The code scan found likely costs (a loop that never settles while an agent works, heavy canvas drawing, full snapshots every 2 s, per-snapshot rebuilds) and found that `npm run perf` cannot see GPU or main-process cost. These questions settle what the story leaves open.

## Q1. How should the real-session profile be recorded?

The story says the profile comes from a real session where Astrometrics is slow, recorded hidden or on your say-so.

A. Hidden and automatic: record a real session's activity once, then replay it into a hidden built app with Playwright and capture a Chromium trace (renderer, GPU and main). Repeatable, never on your screen.
B. On your say-so: a switch in the dev app (environment variable) records a trace while you use it in a real slow session, then saves it in the project for analysis.
C. Both: B first to catch the real slowdown, then A to reproduce it in the perf scenarios.
X. Other (please specify)

[Answer]: B (after the person asked "are we recording sessions? why?": profile live, switched on by the person in the dev app; no activity stream is saved)

## Q2. What counts as "measurably faster"?

The story asks for before and after figures at the same device scale: median and p95 frame time, and CPU.

A. A fixed target: the heavy scenario holds 30 fps (p95 frame time at or below 33 ms) at device scale 2, and renderer plus GPU CPU drops by at least 30%.
B. A relative gain: median and p95 frame time and CPU each at least 30% lower than the before build, on the scenario that reproduces each cost.
C. A and B: meet the fixed target and show the relative gain per fix.
X. Other (please specify)

[Answer]: C (the person: "it is painfully slow. so sooth animations. so C")

## Q3. How many of the costs found should this story fix?

A. The top three costs the profile ranks, whatever process they are in; the rest are written down for US-0429.
B. Every cost the profile shows above a share you set (for example 10% of frame or CPU time).
C. Only Astrometrics renderer and GPU costs; main-process costs (snapshot pushes while the view is closed, touch handling) go to US-0429.
X. Other (please specify)

[Answer]: C

## Q4. Should the loop keep animating while an agent is active but nothing new happens?

Today the 30 fps loop never stops while any agent is active, which looks like the largest steady cost. Lowering it changes how the view looks.

A. Keep the look: keep animating, but make each frame cheaper (cached layers, fewer blurs).
B. Allow a calmer idle: drop to a lower frame rate (for example 10 fps) when no new touch has arrived for a few seconds, and back to 30 fps on the next touch.
C. Decide after the profile: let the figures show whether the loop or the per-frame work costs more, and ask you again then.
X. Other (please specify)

[Answer]: C
