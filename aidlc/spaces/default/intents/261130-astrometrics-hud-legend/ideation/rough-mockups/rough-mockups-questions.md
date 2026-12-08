# Rough Mockups Questions

## Assumptions & Open Questions
- [assumption] Entry point, screen, look and form factor are already set: the one Astrometrics view, LCARS, desktop app. The story's acceptance criteria and the 2026-11-30 screenshot answer the stage's standard questions.
- [assumption] The four dark corners of the ring field hold the HUD. Top-left keeps the readouts (Last minute, Files, Busiest), top-right keeps the Activity Focus picker and the zoom block. Bottom-left gets the tool legend (CLD, OPN, CDX, KRO, CUR, CPL, UNK), stacked one per line. Bottom-right gets the "Last 15 minutes" bars with the READ / WRITE / DELETE key under them.
- [assumption] HUD style: an L-shaped corner bracket in a thin LCARS line (amber for the tools, steel blue for activity), a small uppercase title, no filled bars or pill backgrounds, semi-transparent so the stars show through.
- [assumption] Both bottom bars go away; the ring's stage takes the full height of the field.
- [assumption] The HUD is plain HTML laid over the canvas, not drawn on it: it stays fixed while the ring zooms, pans and tilts, and it ignores the pointer so hover, drag and click on the ring still work.
- [assumption] At the app's smallest window the ring's radius is kept small enough to clear the corner panels; if the window is too narrow for both, the tool legend shrinks to tags only (names hidden, kept in the tooltip).
- [assumption] Accessibility: the tool legend keeps its `aria-label` and a list role; the activity panel keeps its key hidden from screen readers as today. Reduced motion changes nothing here.

## Assumption Confirmation
A. Accept assumptions
B. Convert to follow-up questions
X. Other (please specify)

[Answer]: A (confirmed in chat: split bottom corners, brackets and thin lines, tags only when narrow)
