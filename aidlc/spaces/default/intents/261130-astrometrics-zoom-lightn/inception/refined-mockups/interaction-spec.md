# Interaction spec

## Sources
- `mockups.md` M1 to M5; `requirements.md` FR1 to FR10

## View state (in `PulseView.jsx`)

| State | Default | Range | Reset by |
|---|---|---|---|
| `zoom` | 1 | 1 to 4 | `1:1`, key `0` |
| `pan` `{x, y}` (CSS px) | 0, 0 | clamped so the ring centre stays inside the stage | `1:1`, key `0`, zoom back to 1 |
| `tilt` `{yaw, pitch}` | `DEFAULT_TILT` = yaw −5, pitch +15 (tuned in the built app) | ±25° (`MAX_VIEW_TILT`) | double-click on the ring |

## Interactions

| Input | Where | Result |
|---|---|---|
| Wheel (`deltaY`) / trackpad pinch (`ctrlKey` + wheel) | canvas | zoom × `1.1` per step around the pointer; `preventDefault` |
| `+` / `-` pill | zoom block | zoom × / ÷ 1.25 around the stage centre |
| `1:1` pill | zoom block | zoom 1, pan 0 |
| keys `+` or `=`, `-`, `0` | focused canvas | same as the pills |
| Drag from the ring | canvas | tilt (unchanged) |
| Drag from empty space, zoom > 1 | canvas | pan; at zoom 1, empty-space drag tilts as today |
| Click without drag | file cell | opens the file (unchanged) |
| Double-click | ring | tilt back to `DEFAULT_TILT`; zoom and pan stay |
| Hover | file cell | callout (unchanged text) |

Zoom around a point p: `pan' = p − (p − pan) × (zoom' / zoom)`, then clamp. A pure helper (`zoomAt`) in `scene.js`, tested first.

## Hit-testing
- Pointer → scene: `s = (p − centre − pan) / zoom + centre`, then `unprojectTilt` as today. A single helper keeps hover, click and drag start in step at every zoom, pan and tilt (FR1.5, FR9).

## Animation states

| Element | Life | Motion off |
|---|---|---|
| Bead | travels word → file over the trace's life, loops | hidden |
| File flash | about 1 s: forks fade 0–0.6 s, core 0–1 s | none |
| Soft flash | 0.4 s | none |
| Cap | at most 8 new flashes in any 1 s window, the rest dropped; at most 2 per file per second | n/a |

## Edge states
- **Empty ring:** the zoom block is hidden, as the canvas is.
- **Resize:** pan is clamped again.
- **Focus change:** zoom and pan stay, tilt stays.
