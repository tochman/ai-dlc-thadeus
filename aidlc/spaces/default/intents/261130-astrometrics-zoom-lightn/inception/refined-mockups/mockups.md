# Refined mockups: Astrometrics zoom, stronger pulses, lightning and default tilt

## Sources
- `ideation/rough-mockups/wireframes.md` (W1 to W4, approved), `user-flow.md`
- `inception/requirements-analysis/requirements.md` (FR1 to FR10, NFR1 to NFR5)
- `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`

One screen: the Astrometrics view. Everything outside `.pulse-stage` stays as it is.

## M1. Default view, opened (FR8, US-0422)

```
+-- ASTROMETRICS ---------------------------- LIVE · 2 AGENTS  [ BACK ] -+
| LAST MINUTE 51 |  ACTIVITY FOCUS [ All activity v ]                    |
| FILES      110 |                                        ( +  )         |
| BUSIEST  ...   |      _.-‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾-._          ( -  )         |
|                |   .-‾  ring seen from slightly    ‾-.     ( 1:1)         |
|                |  (    above (pitch +15, yaw -5)      )     [ 100 % ]     |
|                |   '-._   words in the middle    _.-'                    |
|                |       ‾‾-----------------------‾‾                       |
| LAST 15 MINUTES ▁▁▇▁          ■ READ  ■ WRITE  ■ DELETE                 |
+-------------------------------------------------------------------------+
```

- The zoom block is a vertical stack of three LCARS pills, top-right inside the stage, under the focus field. The readout below it is a dark readout chip, like the left readouts.
- At 100 % `-` and `1:1` are dimmed (`disabled`); at 400 % `+` is dimmed.

## M2. Zoomed in to 250 % (FR1, FR2)

```
|                |        report.md ▓            ( +  )                   |
|                |     ●plan ━━ ━━ ━━●━━▶ ▓ scene.js   ( -  )              |
|                |          ╲ bead ↑            ( 1:1)                     |
|                |      ●test ━ ━ ━ ━▶ ▓ PulseView.jsx  [ 250 % ]          |
|                |   ┌──────────────────────────────┐                     |
|                |   │ WRITE · CLAUDE CODE [CLD] ·  │  callout, same size  |
|                |   │ developer · scene.js         │  as at 100 %         |
|                |   └──────────────────────────────┘                     |
```

- The ring and lines grow. Text and the callout keep their 100 % size on screen (FR2).
- The pointer shows `grab` over empty space when zoomed in (pan), and the normal pointer over the ring (tilt). The cursor shows `grabbing` while dragging.

## M3. Pulse lines (FR3)

```
 read    ●━━━ ━━━ ━━━ ━━━●━━▶   steel blue (--lcars-steel), dash 10/6
 write   ●━━━━━━  ━━━━━━  ●━▶   white (--lcars-text), dash 18/6
 delete  ●━ ━ ━ ━ ━ ━ ━ ●━━▶    coral (--lcars-coral), dash 4/4
          ↑ glow: same colour, shadowBlur 6      ● bead, 3 px, full alpha
```

## M4. Lightning (FR5, FR6, FR7, FR9)

```
            ●plan
             \_/\_
                  \__/\____         file flash: 3-4 forks, 2 px core,
               __/        \_/\__ ▓  glow in the kind's colour, 0 → 1 s fade
      ·⁎·  ●test                    soft flash: 1 px, no forks, about 25 px
                                    around the word, half the alpha, 0.4 s
```

- The flash path is seeded per event, so it does not jitter from frame to frame.
- The side forks fade out first, then the core. The file's cell flashes once at the end.

## M5. Reduced motion (FR10)

M1 or M2, still: the lines are drawn with their dashes and colours, with no bead and no flashes. Tilt and zoom still work, and each change is one redraw.
