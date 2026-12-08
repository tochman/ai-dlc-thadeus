# Requirements: US-0424, Astrometrics third pass

Source: the story in `docs/features/epic-04-branding-and-desktop.md` (8 acceptance criteria) and the person's words: "I want the lines gone and REPLACED by lightning bolts … whatever lines represent now, should be represented by lightning." Reference for the effect: reactbits Lightning (https://reactbits.dev/backgrounds/lightning).

## Intent analysis

- **Request type:** enhancement of an existing view (brownfield). **Scope:** one view, `src/renderer/PulseView.jsx` and `src/renderer/pulse/scene.js`, plus its CSS and locale strings. **Complexity:** medium.
- **What the code does today:**
  - The legend (tools) and the activity panel ("Last 15 minutes" bars and the read/write/delete key) are `.pulse-hud` panels laid over the stage. `fitRing` shrinks the ring to keep clear of them.
  - The tilt is orthographic: `projectTilt` shears and scales by yaw and pitch, and the ring plane is also squashed by a fixed `TILT = 0.62`. That is why it looks squashed, and why it never reaches flat.
  - Lines in the ring: `drawTraces` (dashed, coloured word-to-file curves with a bead, for the last minute) and the asteroid trail in `drawAsteroids` (a faint curve behind each touch). `drawFlashes` already draws short-lived bolts beside them.
  - Under reduced motion none of these are drawn.

## Functional requirements

- **FR1** The legend and the activity strip move into the LCARS elbow (AC1).
  - **FR1.1** The tool legend, the read/write/delete key and the "Last 15 minutes" bars are shown in the view's LCARS elbow (the `DiagonalFrame` arm), not over the stage.
  - **FR1.2** The ring is fitted to the whole stage again: `fitRing` no longer reserves room for HUD panels.
- **FR2** The tilted ring is drawn in true perspective (AC2).
  - **FR2.1** A tilted ring is projected with a perspective projection: the near edge is larger than the far edge.
  - **FR2.2** Ring, scope, marks, file names, agent words, bolts and the callout anchor are all placed by that one projection. Text and marks scale with their depth.
  - **FR2.3** The fixed `TILT` squash is replaced by the projection itself, so pitch 0 and yaw 0 show the ring flat, as a circle.
- **FR3** The mouse straightens and tilts the ring (AC3).
  - **FR3.1** Dragging the ring changes pitch and yaw down to 0° (flat, seen from above) and back up to the existing bounds (±25°).
  - **FR3.2** A double-click on the ring still returns it to the default tilt; zoom and pan stay.
- **FR4** Every line in the ring becomes a lightning bolt (AC4).
  - **FR4.1** No line, solid or dashed, is drawn between a word and a file: the trace lines, their beads and the asteroid trails are gone.
  - **FR4.2** Each link a line shows today (agent to file for read, write, delete, token use and other activity) is drawn instead as a lightning bolt between the same two points, for the same time the line was shown.
  - **FR4.3** A bolt has a bright core and a soft glow, and its shape flickers: it is redrawn with a new jagged path a few times per second and its brightness wavers.
- **FR5** Each bolt keeps what its line meant (AC5).
  - **FR5.1** A bolt takes its line's colour: read, write and delete keep the legend colours; other kinds keep their current colour.
  - **FR5.2** File actions (read, write, delete) are thicker and brighter than token use and other activity.
- **FR6** Hit-testing stays correct (AC6).
  - **FR6.1** `hitTest` and `isOnRing` invert the new projection, so a file, an agent and the hover callout are found at the right place at every tilt, zoom and pan.
- **FR7** Reduced motion (AC7).
  - **FR7.1** Under reduced motion each link is drawn as a still bolt with a steady glow (a fixed path, no flicker), and the ring is a still frame redrawn only on change.
- **FR8** Look and text (AC8).
  - **FR8.1** Drawn on the existing canvas in the LCARS palette, with no new dependency.
  - **FR8.2** Any new text goes through `t()`, with the same keys in `sv.json` and `en.json`.

## Non-functional requirements

- **NFR1** Test first: the projection and its inverse, the bolt path and its flicker, bolt style by kind, and the elbow placement each get a failing test before the code.
- **NFR2** Line coverage stays at or above 80%; ESLint and Prettier stay clean.
- **NFR3** Comfort and cost: a bolt changes shape at most 3 times per second per link (US-0402: nothing flashes more than 3 times per second), its alpha stays at or below 0.8 (no full white), and the existing flash cap still limits how many bolts are drawn at once.

## Constraints

- Canvas 2D only, as today. No WebGL shader like the reactbits component; it is a reference for the look (core plus glow, noisy flicker), not code to copy.
- Keep the US-0421 zoom and pan and the US-0422 flashes; the flashes and the new link bolts share one bolt drawer.

## Assumptions

- "Lines in the ring" means the links between words and files. The ring's own rims, the scope ticks and the callout's leader line are part of the instrument, not links, and stay. [assumption]
- In a compact (narrow) view the elbow holds the short key, as the HUD did in US-0423. [assumption]

## Out of scope

- Changes to what the snapshot contains, or to how activity is attributed.
- New legend entries or new kinds of activity.

## Open questions

None.
