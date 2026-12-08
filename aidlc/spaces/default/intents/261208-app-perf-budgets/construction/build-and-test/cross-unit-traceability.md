# Cross-Unit Traceability: US-0429

This is a zero-Unit scope (ultra-express), so there is no cross-unit interaction. Requirements map to evidence as follows:

| Requirement | Evidence | Status |
|---|---|---|
| FR1.1–FR1.3: profile before fixing | `docs/perf/profile-2026-12.md`, `perfLib.test.js` | OK |
| FR2.1: fix the top costs at their cause | Audit heap fix (Step 11a); Bridge pause when hidden (Step 11b, `pauseWhenHidden.test.jsx`) | OK |
| FR2.2: watcher on macOS | `pulseObserver.test.js` (6 tests); churn CPU 1.08% to 0.42% | OK |
| FR2.3: lightning stutter | `pulseScene.test.jsx` (7 tests); no measurable frame gain, recorded in the profile | OK |
| FR2.4: US-0428 carry-in | `profile-2026-12.md` | OK |
| FR2.5: perf scenario per fix | `--only watcher-churn`, `--only bridge-hidden` | OK |
| FR3.1–FR3.3: budgets | `docs/perf/budgets.json` and `budgets.md`; local check passed | OK |
| FR4.1–FR4.3: PR check | `perf:check` script; CI step in `release.yml`; a regression fails the run (`perfLib.test.js`) | OK |
| NFR1: hidden runs | `THADEUS_PERF_HIDDEN=1`; xvfb in CI | OK |
| NFR2: suite green, 80% coverage | 4,184 passed; lines 95.66% | OK |
| NFR3: LCARS look unchanged | Animations pause only while hidden; shown CPU unchanged (6.22% to 6.17%) | OK |
| NFR4: CI stability | CI runs only the steady figures; two steady runs agreed | OK |
| NFR5: watcher still sees changes | `pulseObserver.test.js` | OK |

Where the checks ran: unit tests in Node, component tests in jsdom, and perf runs in the real built Electron app (Chromium) with the window hidden.
