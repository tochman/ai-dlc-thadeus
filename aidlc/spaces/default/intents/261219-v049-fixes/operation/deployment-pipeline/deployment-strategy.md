# Deployment strategy: v0.4.9 fixes (US-0098, US-0099, US-0100)

This is a desktop app, released by tag. There is no staging, no blue/green or canary, and no feature flag.

1. Squash-merge the story PR from `fix/v049-fixes` into `main` once `verify` is green.
2. The three stories ship in v0.4.9.
3. The gates, in order: the `.dmg` hand check, green CI on the release PR, the merge, then the tag `v0.4.9`.
4. Before the release PR: `npm run test:visual` locally (macOS only) and `npm run perf:check`. The person accepted the perf breaches from this branch as noise; recheck `freeFlightMainHeapMb` and `pulseFrameP95Ms` if the `.dmg` feels slower.
5. Smoke test after publishing:
   - All three files are present.
   - An earlier install is offered the update.
   - About shows 0.4.9.
   - Free flight lists only sessions whose free turns did the project's work, in the intent list's row and detail.
   - Astrometrics keeps one layout (tiles in the left arm) in the window, full screen, with the terminal open and at 1280×720; the ring is never cut off; Busiest names a real agent.
