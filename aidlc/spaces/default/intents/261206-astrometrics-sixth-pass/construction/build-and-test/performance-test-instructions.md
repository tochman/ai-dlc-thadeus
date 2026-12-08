# Performance Test Instructions — US-0427

- `npm run perf` runs the built app hidden (1500×950, device scale 2), three runs, and compares with `docs/perf/baseline.md`; it exits 1 on a regression.
- The Astrometrics scenario feeds agent touches and measures renderer frame time (median, p95) and CPU.
- For a before/after, build the base commit in a throwaway `git worktree` inside the project, run perf there, then remove the worktree. Never open the app in a visible window.
- `node scripts/perf.mjs --only astrometrics-heavy --scale=<1|2>` (after `npx electron-vite build`) runs only the heavy scenario, three launches, and prints each run and the medians: about 5,000 touches on 400 files, 8 active agents, new touches every 250 ms, and pointer events (hover sweep, zoom step, tilt drag) dispatched in the page for 15 s. Figures: frame median, p95, max, frames per s, renderer CPU and CPU per frame. It skips the idle window, views and baseline.
- Compare builds at the same `--scale`. Scale 1 is the fair pair for per-frame work (the base commit draws CSS pixels); scale 2 shows the retina cost. For the base build, run the script from the worktree, so `out/main/index.js` is the worktree's, and patch only its `src/main/index.js` for the hidden launch. Interleave before and after runs; the numbers vary a lot between runs.
- Limit: a hidden window gets only about 9 to 23 animation frames a second, so the 30 fps cap is not reached; compare per-frame figures, not total CPU.
