# Test Results: US-0308

Branch `feat/US-0308`, based on `92462b49`. `origin/main` is 5 commits ahead, and all 5 only sync `.thadeus`, so no code came in. They are merged before the pull request.

| Run | Result |
|---|---|
| `npx vitest run tests/ --coverage` (after the fixes) | 231/231 files, 3678 passed, 1 skipped |
| Line coverage (v8, `src/**` + plugin) | 95.19% (floor 80%); statements 93.35%, branches 86.53%, functions 91.35% |
| `Replay.jsx` / `replay.js` | 100% / 100% lines |
| ESLint, Prettier (whole project) | exit 0 |

## Fixed during this stage

The first full run had 4 failures out of 3674 tests:
- `noNativeTitle`: the scrubber markers had a `title=` tooltip. Removed; the marker keeps its `aria-label`.
- `theme` (no amber): `.replay-ghost` and `.replay-marker--question` used amber. They now use `var(--steel-light)`.
- `featureDocsStatus`: US-0308 still said Planned. It is now marked 🚧 In progress, for v0.3.40.
- `agentHooksGuard`: an ETIMEDOUT under load. It passed on the targeted rerun and in the second full run. This is a timing flake, not a change from this story.

The code-generation `traceability.json` was reshaped to the engine's format (`upstream_ids`, `coverage`, `ids`). The traceability check now passes.

All tests run in jsdom with fake timers and a stubbed `requestAnimationFrame`, not a real browser.
