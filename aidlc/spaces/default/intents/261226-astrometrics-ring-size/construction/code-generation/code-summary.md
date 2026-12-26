# Code Summary: US-9903

## What changed

| File | Change |
|---|---|
| `src/renderer/PulseView.jsx` | The stage keeps room for a ring at 75% of full size; the lowest zoom follows from it; the folders reach the ring; the arm's tiles scale to stay above the open terminal |
| `src/renderer/pulse/scene.js` | `RING_FLOOR` (0.75), `floorHeight`, `minZoom`, `ringLift` (the tilted ring is centred by its tilt); text at least 10 px and lines at least 1 px; every sphere has a name |
| `src/renderer/pulse/vendor/components/ring.js` | The ring is painted at the size and pixel scale it is shown at; zoomed in, only the visible part; cells hold the project's folders |
| `src/renderer/pulse/vendor/components/callouts.js` | Text at least 10 px |
| `src/main/fileWrite.js`, `src/main/ipc.js` | `projectFolders` (at most 1,000), sent with `pulse:list` |
| `docs/` | The story, its row and status line, and `docs/releases/0.4.11.md` |

## Decisions

- The person set the floor to 60%, then to 75%, asked for a sharp ring when zoomed in hard, and for real folder names on the ring (all 2026-12-26).
- With the terminal at its default height the whole 75% ring fits above it; it goes in under a taller terminal.
- During a zoom, pan or tilt the ring is softer; it is sharp once the view settles.
- Folders come from the existing `listTree`, not `git ls-files` as the brief said: untracked files that are not ignored count too, and a project without git is walked.

## Measurements (2x screen)

| | Before | After |
|---|---|---|
| Ring radius, 1015 px window: terminal closed / open / lowest zoom | 318 / 207 / 159 | 318 / 238.5 / 238.5 |
| Ring canvas at 400% | 236 MB | 15 MB |
| Frame time at 400%, tilted: pan / tilt / zoom (mean ms) | 50-73 / 135-170 / 67-73 | 62-71 / 37-72 / 17-28 |
| Frame time at 400%, flat: pan / zoom (mean ms) | 18 / 43-45 | 18-23, 37 in two runs / 17 |

Tilt and zoom are faster. Pan at 400% is not clearly better and may be slightly slower.

## Tests

- 317 tests pass in the four touched files (`pulseSprites`, `pulseScene`, `PulseView`, `fileWrite`); each new behaviour was seen failing first. The screenshot tests pass against new baselines.
- Existing expectations changed on purpose: the 50% lowest zoom; names and rims that stop shrinking at 10 px and 1 px; the ring's centre, which follows the tilt; a sphere's name may stand once beside the sphere instead of inside it.
- Not executed here: the full suite with coverage (Build and Test runs it).
- No unit test covers the `pulse:list` handler; only the built-app runs do.

## Known limits

- Zoomed in with the terminal open, the ring ends at the stage's edge, about 22 px above the terminal.
- A folder with no subfolders repeats its own name in every cell.
- The folder names are too small to read at 100%; they are readable from about 200%.
- In a 760 px high window with the terminal open, the last tile is still cut, as before.
- One screenshot run once saved a 400% view under the wrong name; it did not happen again and the cause is unknown.
