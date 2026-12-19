# Units of work: v0.4.9 fixes

One unit per story, all inside the one Electron app, shipped together as v0.4.9 (deployment model: embedded in the app). Plan approved in `units-generation-questions.md` (Q1 A).

| Unit ID | Directory | Story | Kind | Size | Components |
|---|---|---|---|---|---|
| U1 | u1-free-membership | US-0098 | library | M | TurnRecorder, TranscriptBackfill, TurnClassifier, FreeQualification, FreeSessionIndex |
| U2 | u2-free-flight-view | US-0099 | ui | M | IntentViewShell, FreeFlightView, VisualTestSuite (setup + Free flight screenshots) |
| U3 | u3-astrometrics | US-0100 | ui | M | PulseFeed, AstrometricsView, VisualTestSuite (Astrometrics screenshots) |

## U1 u1-free-membership

- **Owns**: per-turn facts in live and rebuilt journal lines (paths, turn-edge heads, `writesProject` from the known write list), opencode path resolution, turn kinds without the shard rule and with forward-only framework carry, the project-work and mostly-free rules, index version 4 with one rebuild, commits per turn, tokens per turn kind.
- **Delivers**: FR1.1 to FR1.7, NFR2, NFR3.
- **Notes**: Files `src/main/journal.js`, `agentAdapters.js`, `journalBackfill.js`, `freeSessions.js`, `src/shared/turnKind.js`, `freeQualification.js`. The write list carries a `ponytail:` comment (ADR-003). Keep `freeflight:list` within the US-0430 budget (NFR1). The list's data gains framework turn marks and intent/feature links for U2.

## U2 u2-free-flight-view

- **Owns**: exported `IntentRow`, a `DetailShell` cut out of `IntentDetail`, Free flight rows and detail built on them (tabs Waterfall, Replay, Cost, Timeline, Turns, Files, Commits, token arm), deletion of the look-alike markup, the Playwright screenshot setup (baseline folder, compare settings, one npm script, run locally only) and the Free flight screenshots (list; free detail next to an intent detail on one fixture).
- **Delivers**: FR2.1 to FR2.3, FR4.1 and FR4.2 for Free flight, NFR4.
- **Notes**: `IntentDetail` tests stay green unchanged. LCARS look; text through `t()` in sv and en.

## U3 u3-astrometrics

- **Owns**: stage fit so the ring fills the view and is never cut off (full screen and window), readable labels at 100% zoom, Busiest as name and tool on one line, filled legend boxes, free-session touches added to `pulse:list` from the index, the Astrometrics screenshots (full screen and window, live agents) that fail on a cut-off or shrunken ring.
- **Delivers**: FR3.1 to FR3.5, FR4.1 for Astrometrics.
- **Notes**: Files `src/renderer/PulseView.jsx`, `src/renderer/pulse/`, `src/main/pulse.js`. Uses U1's index and U2's screenshot setup.
