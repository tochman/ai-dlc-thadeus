# Build and Test Summary — US-0427

**Status:** ready for approval. Suite green (4,079 passed, 1 skipped), 95.58% line coverage, ESLint and Prettier clean. Details: `test-results.md`.

**Built:** sphere names drawn on the sphere's surface and turning with the ring and network; a two-layer network (wireframe and free dots turning against each other, wandering nodes) that follows the ring's tilt; touch count cap (`TOUCH_LIMIT` 5000); per-scene lookups and one frame state; cached name fitting; batched sphere strokes without the body blur; cached tilted ring; a render loop that hover, drag, tilt and zoom only wake; device-pixel canvas; the stage refits so the ring no longer shows under the terminal (an older bug); `npm run perf` opens the app hidden and has an Astrometrics scenario; `--only astrometrics-heavy --scale=<n>` runs a heavier one alone.

**Acceptance criteria:** all met except the perf one, which is partly met. Light scenario: p95 and CPU lower, median frame and memory higher from the retina canvas. Heavier scenario (5,000 touches, 8 active agents, hover, zoom and tilt drag): at the same device scale the builds are equal within noise, so no measurable per-frame gain; at scale 2 the after build draws 4× the pixels in the same or less frame time (median 6.5 vs 8.0 ms). The person approved the look.

**Open:** a hidden window gets only 9 to 23 frames a second, so the 30 fps cap is not reached in the perf run; rays now twinkle together (`ponytail:` noted); US-0091 (code fragments shown as file names) is a separate fix story.
