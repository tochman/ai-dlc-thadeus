# Code summary: US-9902

## Cause

Every open project stays mounted in its own hidden `.project-pane`. Astrometrics' stage fit looked up `.terminal-footbar` / `.terminal-panel` on the whole document, so in any project opened after the first it measured the first project's hidden terminal as 0 px and the stage fell to its 160 px floor. Idle, the ring collapsed into needle lines; with an agent at work, US-0100's terminal-top cut shrank it further and a sphere got a negative radius (`IndexSizeError`, "The view could not be loaded"). Fulcrum worked only because it was opened first. Reproduced on the installed v0.4.9.

## Fix

- The fit looks up the terminal in its own pane (`closest('.project-pane')`); the stage ends 14 px above the foot bar or the open terminal.
- Every radius in `scene.js` has a 2 px floor (ring, the six `arc` calls, glow gradients).
- `PulseView.jsx`, `pulse/scene.js` and the Astrometrics rules in `theme.css` restored from v0.4.5, as the person chose; re-added: shared LCARS frame lines and BACK height, whole labels without emojis, Busiest on one line, reduced-motion wake fix, Last 15 minutes always shown.
- One layout always: v0.4.5's row layout removed; in short rooms Tools goes to two columns and the arm scales, never below 60 %. Last 15 minutes fills the column to the lower elbow; its legend stays on one line; the quiet note clears the upper elbow.
- Left out from v0.4.6–v0.4.9: tilt-fit `ringBox`, the global terminal-top cut, container queries, US-0095's hidden activity block, filled legend boxes, the `data-ring-*` attributes.

## Tests

Failing first: two-pane fit (160 px instead of 786), radius clamp on 60/20/0 px stages, `fitRing` crash cases. Visual spec: project opened second, live and idle with no files, window, window + terminal, 1680×1050, 700 px short. Full suite 4,526 passed, 93.97 % lines; ESLint and Prettier clean; `test:visual` 4/4.

## Known limit

A 640 px window with the terminal open has about 360 px for a frame that needs about 420 px: the lower elbow sits under the terminal; the ring stays whole and nothing crashes.
