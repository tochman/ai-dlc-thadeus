# Code Summary — US-0426 Astrometrics, fifth pass

## Files changed

| File | Change |
|---|---|
| `src/main/pulse.js` | Agent record gets `name` (FR4.2, FR4.3): `<type> · <4>`, else `<harness> · <4>`, `ses_` dropped first; null for a main chat |
| `src/main/agentEvents.js` | A touch from an OpenCode child session (`ref` only) is credited to that child agent, with its type (FR4.2) |
| `src/renderer/pulse/scene.js` | `easeLayout`, `layoutAt`, `sceneAngles` (FR1.1–FR1.4); ring cross-fade in `drawFrame` (FR1.2); `placeCloud` keeps last places (FR1.5); `cloudSpheres`, `fitSphere`, `drawSphere`, harness colours in `lcarsTheme` (FR2); `hitTest` on the sphere (FR2.6); bolts, flashes and asteroids start at the centre (FR3); `isSettled` (FR5.2). Removed: `cloudWords`, `drawWords`, `hubStart`, the radar sweep and the turning tick |
| `src/renderer/PulseView.jsx` | Refs for the eased layout and the fading ring; loop stops once settled and restarts on a new snapshot, hover or drag (FR5, NFR2, NFR3); name is harness-neutral, the sphere callout and the busiest readout add the harness |
| `tests/fixtures/agent-events/claude/subagent-{start,read,stop}.json`, `opencode/child-{created,read,idle}.json` | New child-agent fixtures (FR4.4) |
| Tests | `tests/main/pulse.test.js`, `tests/main/agentAdaptersPulse.test.js`, `tests/renderer/pulseScene.test.jsx`, `tests/renderer/PulseView.test.jsx` |

## Spike: child-agent identity fields (FR4.1)

| Harness | Start | Activity (tool start/end) | End | Name field |
|---|---|---|---|---|
| Claude Code | `SubagentStart` with `session_id`, `agent_id`, `agent_type` | every subagent hook carries `agent_id`, `agent_type` (adapter: `agentId`, `agentType`) | `SubagentStop` with `agent_id` | none; `agent_type` is the closest |
| OpenCode (plugin) | `session.created` with `info.id` (child session), `info.parentID`, `info.agent` | `session.tool.*` carry only `sessionID` = the child's id (adapter: `ref`) | `session.status` idle on the child | none (`info.title` comes from the prompt, never used) |
| OpenCode (database, US-0058) | `session_v2.parent_id`, `agent` → `agentId`, `agentType` | same base on every event | none | none |

Finding: on the OpenCode hook path, a child agent's touches were credited to the main chat, because OpenCode tool events carry no agent id. OpenCode ids start with a time-ordered `ses_`, so the short id drops that prefix.

## Key decisions

- Ease: 600 ms, cubic ease-out, angles take the short way round. Sector edges are not eased one by one: they live in the ring picture, which cross-fades over the same 600 ms.
- Sphere fade state travels in the last frame's placed spheres (`prev`), so the scene stays pure.
- Rim rings are filled bands, not strokes, so "a stroke is a bolt" still holds in the tests.
- Bolts now last 4 s after their touch (as long as the word used to), not tied to a word.
- `ponytail:` a file mark's 10-minute fade only moves on the next redraw (a new snapshot, hover or drag).

## Test coverage

- About 23 new or rewritten tests. Last run of the unit-scoped files plus `tests/main/agentEvents.test.js`: 5 files, 254 tests passing.
- Red runs recorded before each Green: identity 5 failing; easeLayout 3; cross-fade 1; stable placement 1; spheres 6; hit-test 1; centre lightning 2; isSettled 2; view loop 1 (settled) and 1 (sphere callout).
- Replaced tests of removed behaviour: word cloud sizing, hub starts, word labels at their anchor.

## Not run

- The full suite and coverage (`npx vitest run tests/ --coverage`): left for Build and Test, as the phase rule says.
- No visual check in the running app; the look (glow, rims, colours) is only checked through the stub canvas.

## Deviations

- One shell edit (`sed -i`) updated eight expected agent shapes in `tests/main/pulse.test.js` to include `name: null` or the new name; the brief asks for file-tool edits only.
- `src/main/agentEvents.js` changed (not named in the plan's Touches line): it is the adapter that feeds `pulse.js`, which step 4 allows.
- The busiest readout and the sphere callout add the harness to the name, so they read as before.
- No `sv`/`en` keys added: no new user-facing text.

## Glow pass (steps 26–30)

Files: `src/renderer/pulse/scene.js`, `src/renderer/theme.css` (write colour in the legend key and bars), `tests/renderer/pulseScene.test.jsx`, `tests/renderer/PulseView.test.jsx` (stub gains `createRadialGradient`).

What it looks like, from the person's two pictures:
- Tendrils: a seeded cubic Bézier S-curve from the rim of the agent's own sphere to the file mark, in four additive layers (wide faint bloom, blurred halo, coloured body, thin white-hot core), faint shimmering sparks (2 Hz), and a glowing dot on the ring. Writes are now amber (legend and bars too), reads blue, deletes red.
- Strike life, all outward: an eased leader grows over 380 ms with a white-hot head; on landing a return-stroke surge flares the whole channel and a shockwave ring spreads from the mark (450 ms); then the tendril writhes gently (0.4 Hz, ends pinned) and an energy packet travels sphere → ring every 1.3 s. Reduced motion: whole, still tendril, no packets.
- Step 27b, the cause: the old fbm noise phase moved with time (`t * 3 + time * 0.7`), so its bends travelled towards the centre and the bolts read as flowing inwards. The noise is gone.
- Spheres: plasma balls drawn additively (`lighter`): halo gradient to 2.4 r, glowing body (shadowBlur up to 40 while active, 16 idle, times alpha), fresnel edge, a 12-node network that turns slowly while active, rim rings, white-hot core, small highlight, bold name inside. The main agent (`main:` id) keeps its harness colour and is drawn on top; child agents take LCARS palette colours by a stable slot (lowest free).
- Cluster: one agent alone sits on the centre; several cluster round the main one, overlapping by 35% of the smaller diameter (the person allows up to 70%). Spheres are placed on a base ring and scaled with the zoomed ring, names included, so they follow the zoom.

Tests: Red runs recorded for step 26 (7 failing) and step 27c (7 failing). After the person's message ("this is visual work, focus on the effect") no new Red tests were written for 27a, 27b, 28 and 29; existing tests were kept green. Last run: `pulseScene` and `PulseView`, 153 passing; ESLint and Prettier clean.

Tests changed to the new behaviour (not deleted): link-bolt drift → writhes smoothly; flicker → writhes with motion, still without; branching forks → sparks; fbm drift → smooth S-curve; "three strokes, never shadowBlur" → four strokes with a blurred halo; stroked forks → end dot and sparks; "no two spheres overlap" → overlap at most 70%; "bolts from the projected centre" → from the sphere rim; legend write colour `--text` → `--amber`; stroke counts 3 → 4 per tendril.

`ponytail:` one blurred halo stroke per tendril (at most 8); five gradients and about 20 short strokes per sphere each frame; a name under an overlapped sphere can be covered by its neighbour.

Follow-ups from the person, the same day:
- Sphere glow matches the ring's (shadowBlur 18 at 0.45; 18 to 22 while active, 14 idle) and the outer halo is half as bright.
- "Now it just appears": a snapshot reaches the view a few hundred ms after the touch, so a 380 ms strike was mostly over before its first frame. Each strike now starts at the first frame that shows it (`strikeClock`, per canvas; touches already on screen when the view opens keep their own times), lasts 700 ms and eases in and out, so it visibly travels from the sphere's rim to the ring. A file touch no longer draws a second tendril for its flash; flashes remain for activity with no file. One test now draws its frame 800 ms after the touch instead of 500. No new test for `strikeClock`.

Deviations: `theme.css` (an existing file) changed in two lines so the legend matches the amber writes. Not checked in the running app: a browser preview was blocked (two Chrome browsers connected, none selectable from a delegated agent).

### Lightning look (follow-up at the person's request)

The person asked for "less snake like line and more of a lightning effect" and said the glow was "too regular", sharing a reference of real crackling lightning.

- `boltPath` (in `scene.js`) now has 64 samples, up from 28.
  - Path shape: a gentle bow plus a four-octave zig-zag (meander, kinks and a fine crackle), pinned to both ends.
  - Extras: 2 to 4 jagged forks and 2 or 3 hot spots.
  - Re-strikes: the link seeds the path, and the bolt re-strikes in a new shape `RESTRIKE_HZ` (2) times a second. With motion off it stays at frame 0.
- `strokeBolt` draws the glow as a mottled cloud of radial blobs of uneven size that flicker at `GLOW_HZ` (2.5).
  - The cloud replaced the uniform bloom and halo strokes.
  - On top: a body with a tight glow and a white-hot core (`towardWhite` 0.92).
  - Segments are straight with mitre joins; there is no quadratic smoothing.
- Tests updated to the new behaviour:
  - the S-curve test became a zig-zag, forks and re-strike test
  - the four-stroke glow test became a test of the uneven blob cloud and flicker
  - the sampling test now expects 48 to 72 points (it was 24 to 32)
  - the stroke-count tests now expect 2 full-length strokes per bolt (body and core)
  - the "this stroke is a bolt" filter now needs 30 or more points
- Results: 153 tests pass; ESLint and Prettier are clean. Not yet seen in the running app.

### Sphere surface, names, aim, charge and lasting energy (follow-ups at the person's request)

- **Names:**
  - `SPHERE_FONT` is now 5 (was 6.5).
  - `fitSphere` always puts the name inside. It wraps like the ring popups, at spaces and after `/`, `-` and `_`, and breaks a word by characters only as a last resort.
  - It shrinks the type (`fs`, down to 0.6) before breaking a word.
- **Sphere** (reference: `sphere-reference.png`):
  - a 42-node geodesic wireframe, built once per name and cached, with bright front nodes
  - 14 faint rays
  - a thick bright rim and a faint core
- **Aim:**
  - Each bolt is built on screen. It runs from the drawn sphere's rim point nearest the file's dot (`markPoint`, mid-band) to that dot.
  - A kink that swings back inside the sphere is pushed out to the rim, so a bolt never crosses its own sphere, even under tilt.
- **Build-up:** for `CHARGE_MS` (250) the sphere gathers light at the launch point before the bolt fires (`drawCharge`). There is no build-up under reduced motion.
- **Hit dot:**
  - It flares when the strike lands, then settles into a shimmering glow (1.5 Hz) while the bolt fades.
  - The glow lingers `HIT_LINGER_MS` (2 s) after the bolt is gone (`hitGlow`).
  - `isSettled` keeps the loop running until the glow has died away.
- **Animation:**
  - The leader now advances in 10 steps.
  - Each re-strike flashes and then dims, staying within FR4.3's 0.7 to 1.
  - The white-hot leader and energy packets are thinner and shorter.
- **Tests:**
  - updated: the name-fitting test, the white-hot core test (now a faint core), the rim-to-mark test (now on screen, never across the sphere, nearest rim point) and the hit-glow timing
  - added: wireframe and rays, charge, lingering energy, settle with lingering energy, stepped leader with re-strike flash, and thin hot runs
- Results: 159 pass; ESLint and Prettier are clean.
- Afterglow strengthened (the person: "important for the effect"):
  - `HIT_LINGER_MS` is now 3.5 s (was 2 s), and the glow settles at 70% of the landing flare.
  - New details: a wider halo, a breathing corona ring, and 4 crackling sparks.
  - The PulseView settle test now waits 8 s.
- Fix: a dot no longer glows before its bolt lands.
  - The cause: `hitGlow` and `isSettled` timed the dot from the raw touch time, while the bolt starts on the first frame that shows it.
  - Now one strike clock per frame drives the bolts, `drawMarks` (through `fileStrike`) and `isSettled` (through the shared `SHOWN` map).
- Zoom: below 100% the file names (and their gap to the ring), the ring dots with their afterglow, and the sphere rims scale with the zoom (`shrink`). At or above 100% they keep their size.
- New tests: dot timing, plus the zoom tests for the file names, sphere rims and dots.
- Build-up made unmistakable:
  - `CHARGE_MS` is now 450 (was 250).
  - During it: a hot spot grows at the launch point, turning near-white; the rim brightens there; crackling arcs crawl over the sphere toward the spot (they change shape at 3 Hz); and sparks are pulled in.
  - At launch the spot pops (`POP_MS` 160).
  - All of it scales with the zoom below 100%. It stays on the shared strike clock, and there is none under reduced motion.
- Above 125% zoom, the bolts, the build-up and the sphere rims thicken by a factor of zoom/1.25 (`grow`). The bolts' parts are the glow, body, core, forks, sparks and end dot.
  - From 100% to 125% they keep their size.
  - The build-up's crackle now runs along the rim line instead of inside the sphere's face, so the build-up sits on the sphere's edge.
- The build-up was invisible in the app. Its timing was fine (the strike clock was right); how it was drawn was not:
  - It was drawn before the spheres.
  - Its spot sat on the rim, under the sphere's thick near-white rim, which was drawn later and additively and covered it.
  - Its size was fixed in pixels, so it was lost on zoomed-in spheres.
  - Fix:
    - It is now drawn after the spheres.
    - The spot is sized to the sphere (up to 0.45 r) and its centre is at least 0.6 bright.
    - The edge knot at the launch point swells into a white-hot bulge, and the launch flash is as large as the bulge.
- The edge is now an irregular plasma edge instead of the even near-white rim:
  - a thin base line in the sphere's colour
  - 36 pieces whose width, brightness and outer glow follow drifting noise, with a 2 Hz flicker
  - still under reduced motion
- Bolts are clipped out of the other agents' spheres, so they read as passing behind them.
- Tests: the ring-stamp clip count and the build-up rim-arc lookup were adjusted for the new drawing.
- Theme test: it now allows amber for exactly `.pulse-key--write` and `.pulse-bars rect.is-write`, and was renamed to say so (US-0426).
- Build-up, root, stagger and sizes (tests written, not run, by the person's rule):
  - The build-up falls off steeply from a tinted centre to nothing, and its lit edge is 11 tapered pieces, brightest at the launch angle. It swells to a peak, and the bolt leaves in the same frame as the pop. The pop starts at the peak's size and is white only for its first ~80 ms.
  - The bolt's root is its own jagged path, drawn wider: 2x at the edge, tapering smoothly to normal over the first 18%, with half the halo. Its core is a pale tint (alpha at most 0.75), flashing near white for 80 ms at launch. The separate white cone is gone.
  - Strikes queue `STRIKE_GAP_MS` (120 ms) apart across all agents, ordered by touch time and then file; nothing of a queued strike is drawn early.
  - Spheres range from `SPHERE_R` (26) for the most active agent in the last minute down to 0.85 of it for an idle one; one agent alone is full size. Sizes ease over `SPHERE_R_MS` (600 ms), and the settled check waits for them.
  - Tests replaced: the 2.5x root test is now the jagged-root test.
- LCARS elbow: the canvas painted an opaque background (fillRect, plus the CSS `background: var(--bg)`) and a top-left bracket over the elbow inner curve, both from US-0419, not this work. It now clears (`clearRect`) with no CSS background, and the top-left bracket is gone; the two PulseView frame-count tests now count `clearRect`.
- Float slowed twice at the person request: `FLOAT_AMP` 0.16 r, `FLOAT_PERIOD` 30 to 40 s, peak speed at most `FLOAT_SPEED` 0.05 r/s (tested); easing to rest takes `FLOAT_EASE_MS` 5 s so that, too, stays calm.
