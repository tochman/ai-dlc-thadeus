# Code summary (US-0423)

## What changed
- `src/renderer/PulseView.jsx`: the foot bar and the harness legend row are gone. Two HUD panels now sit inside `.pulse-stage`:
  - `pulse-hud-tools` in the bottom-left corner: a "Tools" title and a `ul` of tag + name (FR1, NFR1).
  - `pulse-hud-activity` in the bottom-right corner: the window title, the bars and an aria-hidden key. It shows only while there are touches (FR2).
  - The stage fit no longer subtracts a row under the stage (FR4).
  - Under 640 px stage width, `pulse-hud--compact` hides the names (they stay as screen-reader text and `title`), and the key uses `pulse.kindShort.*` (FR7).
  - The view measures the larger panel and passes it to `fitRing` (FR6).
- `src/renderer/pulse/scene.js`: `fitRing(w, h, hud)`. When the ring reaches the corner panels, it stops 12 px above the taller one, still centred (FR6). The `ponytail:` note says why: it tests the bounding box, not the ellipse.
- `src/renderer/theme.css`: `.pulse-hud*` rules give 1 px corner brackets with no fills. The key is drawn as outlines. `.pulse-foot*`, `.pulse-harness-legend` and the filled pills are removed (FR3, FR5, NFR4).
  - Deviation: the tools corner uses `--coral-soft`, not `--amber`. US-0417 keeps amber for the mark and the focus ring, and `theme.test.js` enforces that.
- `src/shared/locales/{en,sv}.json`: new keys `pulse.tools` and `pulse.kindShort.read|write|delete`.

## Tests
- Red: `PulseView.test.jsx` failed 4 and passed 35; `theme.test.js` failed 1. The FR6 test in `pulseScene.test.jsx` was red before `fitRing` took the HUD.
- Green: the renderer files pass 90 of 90; `theme.test.js` and `i18nKeys.test.js` pass 41 of 41. ESLint and Prettier are clean.
