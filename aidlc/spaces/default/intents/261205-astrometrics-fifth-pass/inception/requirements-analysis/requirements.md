# Requirements — US-0426 Astrometrics, fifth pass

## Intent analysis
Astrometrics jumps when its layout changes, shows agents only as words, and draws file lightning from agent to file. The developer wants a calm, continuous instrument: the ring glides to new layouts with everything on it, agents show as glowing spheres, and file lightning clearly starts at the centre and goes out to the file. The app must stay cheap when nothing happens. Source: story US-0426 in `docs/features/epic-04-branding-and-desktop.md` [desc], answers Q1–Q8 in `requirements-analysis-questions.md`.

Type: enhancement, one view (`src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`) plus the activity boundary in `src/main/pulse.js` for agent names. Complexity: standard.

## Functional requirements

**FR1 Smooth layout transitions** (Q4, Q7: the jump people see is the ring re-laying itself when folders or files change)
- FR1.1 When the sectors change, every file angle, sector edge, file mark, file name and bolt endpoint eases from its shown position to its new one over about 600 ms (ease-out). Pass: in a test, positions half-way through the ease lie between old and new, and at the end equal the new ones.
- FR1.2 The old ring picture cross-fades into the new one over the same time; it is not swapped in one frame.
- FR1.3 A layout change during a running ease starts a new ease from the positions shown at that moment, never from the old start or with a jump. Pass: a test re-targets mid-ease and finds no position step between two frames.
- FR1.4 With no layout change, nothing on the ring moves: no rotation, no drift. Drag, double-click tilt reset, zoom and pan behave as today (Q7 did not pick them).
- FR1.5 The words in the centre cloud do not jump when the set of agents changes; existing words keep their place or ease to their new one.

**FR2 Agent spheres** (Q1, Q2, Q8, message 2af5dd32)
- FR2.1 Each agent in the cloud is a sphere in its harness colour (the colours the legend already uses for Claude Code and OpenCode).
- FR2.2 The agent's name is in small type, word-wrapped inside the sphere when it fits in two lines, otherwise one line under the sphere.
- FR2.3 A sphere has a glow and pulsing edges while its agent is active. The look is a holographic display (the person's reference: "a bit like Jarvis in MCU", message 0a7da13e): a see-through core, one or two thin bright rings at the rim that pulse slowly, and a soft glow around it. Only the style is borrowed: harness colours from the LCARS palette, and no copied assets or trademarks.
- FR2.4 A sphere fades in smoothly when its agent becomes active, and fades out smoothly when it goes inactive or its session ends (driven by `agent.active` and the existing touch timing).
- FR2.5 Several active agents stay distinguishable: spheres do not overlap, and each sphere keeps its own agent's name, harness and touches.
- FR2.6 Hover callouts and hit-testing work on spheres as they do on the words today.

**FR3 Lightning from the centre** (Q3)
- FR3.1 A file read, write or delete sends lightning from the centre of the instrument to that file's mark; agent-to-file bolts are removed.
- FR3.2 The lightning is coloured by kind (read, write, delete) as today.
- FR3.3 Both endpoints stay attached to the centre and the file mark under any tilt, zoom, pan and during a layout ease.
- FR3.4 Simultaneous operations stay distinguishable and keep today's caps, so the ring and its labels stay readable.
- FR3.5 Activity that touches no file (for example token use) stays visibly softer than file lightning.

**FR4 Agent identity across harnesses** (story addition, Q6)
- FR4.1 Before coding, record the identity and name fields that Claude Code and OpenCode actually send for child agents (start, activity, end) in the code plan.
- FR4.2 The activity boundary in `src/main/pulse.js` turns both shapes into one agent record: display name, agent or session id, harness. The same agent shows the same way in both harnesses.
- FR4.3 With no human-readable name, the name is the agent type plus the first 4 characters of its session id (for example `general · a3f9`), or the harness name plus those characters when there is no type. Never prompt or task text.
- FR4.4 Tests use representative Claude Code and OpenCode fixtures for child-agent start, activity and end, and check the shown name and which files it touched.

**FR5 Reduced motion and idle** (Q5)
- FR5.1 With reduced motion, the view draws one still frame: layout changes apply at once with no ease or cross-fade, spheres glow without pulsing or fading, and lightning stands still.
- FR5.2 The draw loop stops when every ease has settled and no fade, pulse or lightning is live, and starts again on a new snapshot, hover or interaction. It draws nothing while hidden (as today).

## Non-functional requirements
- NFR1 Canvas 2D only, in the existing architecture; no new dependency.
- NFR2 Frame rate stays at the existing 30 fps cap while animating; no frame beyond it.
- NFR3 When idle (FR5.2), no animation frames are requested. Pass: a test advances time after settling and counts zero draws.
- NFR4 Any new user-facing text goes through `t()` with Swedish and English keys.
- NFR5 Line coverage stays at or above 80%; new behaviour is written test first.
- NFR6 The look follows LCARS; spheres and glow use the existing palette and never flash more than 3 times a second.

## Constraints
- Keep the perspective projection, zoom and pan model, hit-testing and the activity data model (story implementation notes).
- Do not take over US-0083's 30 fps cap; FR5.2 only adds the stop when settled, which the person chose (Q5).

## Assumptions
- Ease length about 600 ms and ease-out: chosen as a calm default; tunable constant.
- Sphere colour for a harness without a legend colour: a neutral slate from the palette.
- Hovering a bolt is not needed; which agent touched a file shows in the file's hover callout, as today.

## Out of scope
- Easing the drag, the double-click tilt reset, zoom or pan (Q7).
- Any continuous rotation of the ring.
- New event sources; the existing touch snapshot is reused.

## Open questions
None.
