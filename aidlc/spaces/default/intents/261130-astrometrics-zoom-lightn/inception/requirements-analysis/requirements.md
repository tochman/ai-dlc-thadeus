# Requirements: US-0421 and US-0422, Astrometrics zoom, stronger pulses, lightning and default tilt

## Intent analysis

The person wants Astrometrics to feel more alive and to be easier to follow up close. There are two stories on the one canvas (`src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`):
- **US-0421** adds zoom and makes the pulse lines stronger.
- **US-0422** adds lightning flashes for activity and makes the ring open tilted.

The approved wireframes W1 to W4 (`ideation/rough-mockups/wireframes.md`) set the look. Each story ships on its own branch and pull request, US-0421 first.

## Functional requirements

### US-0421: zoom and stronger pulse lines

- **FR1** Zoom.
  - **FR1.1** Scroll or pinch on the canvas zooms around the pointer, from 100 % to 400 %.
  - **FR1.2** On-screen `+` and `-` controls zoom around the centre. A `1:1` control resets zoom and pan in one step. All three sit in an LCARS block top-right, under the focus picker, and the block shows the current level.
  - **FR1.3** With the canvas focused, the keys `+`, `-` and `0` do the same as the controls.
  - **FR1.4** When zoomed in, dragging empty space pans. Dragging on the ring still tilts. Pan is clamped so the ring cannot leave the view.
  - **FR1.5** Hit-testing (hover callout, click to open) stays correct at every zoom level and pan.
- **FR2** Labels (file names, words, callout) are drawn at a fixed size on screen at every zoom level. The hover callout still names the agent, the file and the harness.
- **FR3** Pulse lines.
  - **FR3.1** Lines are about twice today's width (about 2.5 px), brighter and with a soft glow.
  - **FR3.2** A bead travels along each line from the word to the file.
  - **FR3.3** Read, write and delete differ by colour and by dash pattern.
- **FR4** No emojis in the ring's labels, marks or tooltips.

### US-0422: lightning and default tilt

- **FR5** A read, write or delete sends one branching flash from the agent's word to the file's place on the ring. It uses the action's colour and fades within about 1 s.
- **FR6** Token use, or activity with no file, gives a short, thinner, softer flash near the agent. It is clearly weaker than a file flash.
- **FR7** Flashes are capped at about 8 per second, and extra ones are dropped. Flash alpha is capped, so the ring, labels and callouts stay readable.
- **FR8** The ring opens at a default tilt matching the 2026-11-30 screenshot, about pitch +15° and yaw −5°, tuned against the built view. Dragging stays within ±25°, and a double-click on the ring restores the default tilt without changing zoom.
- **FR9** Flashes are drawn in the ring's tilted space. Hit-testing stays correct at the default tilt.
- **FR10** Under reduced motion there are no flashes, no bead and no sweep. The view is one still frame, still tilted and zoomable.

## Non-functional requirements

- **NFR1** Every new text goes through `t()`, with the same keys in `sv.json` and `en.json`. This covers the control `aria-label`s and the zoom readout.
- **NFR2** No new dependency. Everything is drawn on the existing canvas, in the LCARS look.
- **NFR3** Nothing flashes more than 3 times per second at any one place. This follows the US-0402 comfort rule; the per-second cap applies across the whole ring.
- **NFR4** The frame stays smooth: no extra work per frame grows with the event history. Flashes live in a bounded list, at most the cap times their lifetime.
- **NFR5** Coverage stays at or above 80%. Existing pulse tests stay green, apart from tests that pin the old default tilt, which are updated on purpose.

## Constraints

- TDD: the geometry, the caps and the state logic are tested first in `tests/renderer/`. The drawing itself is checked by eye in the running app.
- ESLint and Prettier pass. Each story is merged through its own squash-merged pull request.

## Assumptions

- The confirmed rough-mockup assumptions hold: the range is 100 % to 400 %, dragging empty space pans, the cap is about 8 flashes per second, and double-click resets the tilt only.
- Token-use events are already in the data the view gets, through the agent activity feed. If they are not, FR6 falls back to non-file activity only.

## Out of scope

- Sound, new views, and saving the zoom or tilt between sessions.

## Open questions

None.
