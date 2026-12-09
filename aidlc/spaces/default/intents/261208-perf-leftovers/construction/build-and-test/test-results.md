# Test Results: US-0430

Run on `feat/US-0430`, 2026-12-09. `origin/main` gained only `.thadeus` sync commits since the branch started, so no merge was needed before these runs.

| Check | Command | Result |
|---|---|---|
| Unit and component tests | `npx vitest run tests/ --coverage` | 260 files, 4,272 passed, 1 skipped, 0 failed; lines 95.72% |
| Lint | `npx eslint .` | clean |
| Format | `npx prettier --check .` | clean |
| Perf budgets | `npm run perf:check` (hidden) | all 14 budgets ok on the second run |

## Perf budget runs

First run, straight after the full suite, load average 4.9, the person's installed THADEUS running: over on `viewSwitchP95Ms` 103.1 (88), `pulseFrameMs` 11.3 (11.1), `pulseFrameP95Ms` 32 (21.3), `freeFlightShowMs` 68.9 (64). Startup flagged +30% against the last recorded run, still within budget.

Second run, same tree, right after: every budget ok — startup 302 ms, view switch 17.8 / 53.3 ms, frame 9.2 / 18.7 ms, Free flight show/reload/detail 53.9 / 48.1 / 419 ms, 0 gh calls per reload, main heap 10.0 MB.

Lesson: the budgets are tight on a loaded machine; take perf figures on their own, not straight after the suite.
