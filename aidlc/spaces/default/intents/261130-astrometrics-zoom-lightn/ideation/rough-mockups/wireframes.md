# Wireframes: Astrometrics zoom, stronger pulses and lightning (US-0421, US-0422)

## Sources
- `docs/features/epic-04-branding-and-desktop.md` → US-0421, US-0422 (acceptance criteria) [desc]
- `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js` (current ring, tilt drag, traces, asteroids)
- Screenshot 2026-11-30 22.05.59 (the tilted view the person likes)

One screen changes: the Astrometrics view. Frame, readouts, legend and focus picker stay as they are (LCARS).

## W1. Ring with zoom controls (US-0421)

```
+-- ASTROMETRICS --------------------------------- LIVE · 2 AGENTS  [< BACK] -+
| LAST MINUTE 51 |                                     ACTIVITY FOCUS [All v] |
| FILES      110 |   .-------------------------------.          +-----------+ |
| BUSIEST  ...   |  /   ring, tilted by default       \         | [ + ]     | |
|                | |    words in the middle,            |       | [ - ]     | |
|                | |    pulse lines out to the files    |       | [ 1:1 ]   | |
|                |  \                                  /        | 140 %     | |
|                |   '-------------------------------'          +-----------+ |
| LAST 15 MINUTES  ▁▁ ▁▁ ▇▇ ▁▁                          ■ READ □ WRITE ■ DELETE |
| [CLD] CLAUDE CODE  [OPN] OPENCODE ...                                       |
+-----------------------------------------------------------------------------+
```

- Scroll or pinch zooms around the pointer; `+` / `-` zoom around the centre; `1:1` resets zoom (and pan). Range 100 % to 400 %.
- The zoom block is an LCARS pill stack in the field's top-right corner, under the focus picker, with the level as a readout.
- Labels (file names, words, callout) are drawn at a fixed screen size, so they stay readable at every zoom level. The hover callout keeps naming agent, file and harness.
- Zoomed in, drag on empty space pans; drag on the ring still tilts.
- No emojis anywhere in the ring: kinds are shown by colour and the READ/WRITE/DELETE words.
- Accessibility: h1 stays the view title; the zoom block is a `nav`-free button group with `aria-label`s through `t()`; keyboard: `+`, `-`, `0` when the canvas has focus.

## W2. Stronger pulse lines (US-0421)

```
 word ●━━ ━━ ━━ ━━▶ ▓ file cell      read   = steel blue, solid dashes
 word ●━ ━ ━ ━ ━ ━▶ ▓                write  = white, long dashes
 word ●╍╍╍╍╍╍╍╍╍╍╍▶ ▓                delete = coral, short dashes
```

- Line width about 2.5 px (today 1.25), brighter alpha, a soft glow.
- A bright bead travels along each line from word to file (the motion).
- Read, write and delete differ by colour and dash pattern, so they stay apart without colour too.

## W3. Lightning flashes (US-0422)

```
             agent word ●
                         \__/\
                          \   \_/\__
                           \_      \/\__ ⚡ file's cell lights up
                             \_/\
                                 (side forks fade first)
```

- Each file action sends one branching flash from the agent's word to the file's place on the ring, in the action's colour; it fades within about 1 s.
- Token use or activity without a file: a short, thin, softer flash right around the agent's word.
- At most about 8 flashes per second; extra ones are dropped. The ring stays readable behind them (flash alpha capped).
- Flashes are drawn in the same tilted space as the ring, so they follow the tilt; hit-testing is unchanged.
- Reduced motion: no flashes, no bead, one still frame, still tilted.

## W4. Default tilt (US-0422)

- The ring opens tilted, as in the 2026-11-30 screenshot, instead of flat.
- Dragging still tilts within ±25°; double-click on the ring puts it back to the default tilt (and zoom stays as it is; `1:1` resets zoom).
