# Requirements: US-0423, Astrometrics legend as a HUD around the ring

## Intent analysis

The person wants the Astrometrics legend out of the two bars under the ring and into the dark corners around it, HUD-style, so the ring gets more room and the legend sits where the eye already is. One view changes (`src/renderer/PulseView.jsx`, `src/renderer/theme.css`). The approved wireframes W2 and W3 and the user flow (`ideation/rough-mockups/`) set the look.

## Sources
- `docs/features/epic-04-branding-and-desktop.md` → US-0423 acceptance criteria [desc]
- `ideation/rough-mockups/wireframes.md` (W2, W3, Accessibility)
- `ideation/rough-mockups/user-flow.md`
- `ideation/rough-mockups/rough-mockups-questions.md` (answer A) [Q1]

## Functional requirements

- **FR1** Tools panel, bottom-left: an amber corner bracket, the title `TOOLS` (small, uppercase), then one tool per line with its tag in its colour and its name in dim text, for every tool shown today (CLD, OPN, CDX, KRO, CUR, CPL, UNK). Two columns when the panel is short of height. (W2)
- **FR2** Activity panel, bottom-right: a steel-blue corner bracket, the title `LAST 15 MINUTES`, the bars, and the READ / WRITE / DELETE key in their colours under them. Shown only when there are touches, as today. (W2)
- **FR3** HUD style: thin 1 px lines, no filled bars or pill backgrounds, the stars show through. (W2)
- **FR4** The two bottom bars (`pulse-foot`, `pulse-harness-legend` row) are gone; the stage fills the whole field and the ring gets their height. (W2, AC2)
- **FR5** The panels are laid over the canvas and ignore the pointer: hover, drag, click, wheel and double-click on the ring work as before, and the panels stay fixed while the ring zooms, pans and tilts. (W2, user flow, AC5)
- **FR6** The ring's radius leaves room for the panels, so the HUD never covers the ring, its labels, the callout, the readouts or the Activity Focus picker and zoom block, at the smallest window and larger ones. (W2, AC3)
- **FR7** Narrow window: the tools panel shows tags only; each tag keeps its name as a `title` tooltip and in its accessible name. The activity key shortens to R / W / D. (W3)

## Non-functional requirements

- **NFR1** Accessibility: the tools panel is a list with the existing `aria-label` (`pulse.harnessLegend`); the activity key stays `aria-hidden`; no new keyboard stop. (W2 Accessibility)
- **NFR2** Every new text goes through `t()`, with the same keys in `sv.json` and `en.json`. (AC6)
- **NFR3** LCARS look, no new dependency. (AC6, project rule)
- **NFR4** Reduced motion: same layout, nothing in the HUD moves. (user flow)

## Out of scope
- The readouts (top-left), the focus picker and zoom block (top-right), the ring's drawing, flashes and callout.
