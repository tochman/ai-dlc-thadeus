# Test results: US-9902

Commit on `fix/US-9902` after Code Generation approval.

| Check | Result |
|---|---|
| Full suite with coverage (`npx vitest run tests/ --coverage`, developer, final build) | 4,526 passed, 1 skipped; 93.97 % lines (floor 80 %) |
| Astrometrics tests rerun on the commit (`PulseView.test.jsx`, `pulseScene.test.jsx`) | 259 passed |
| ESLint, Prettier (rerun on the commit) | clean |
| `npm run test:visual` | 4/4 passed |

Regression tests written first and seen failing on v0.4.9: two-pane stage fit (160 px instead of 786), radius clamp on 60/20/0 px stages with agents, `fitRing` crash cases, short-layout refit.

Real-app check (`tests/.tmp/real/shots/r2-*`, examined element by element): aidlc-dash opened second, live and idle, window, terminal open; fresh project with notice row, idle; Fulcrum opened first. No crash, one layout, ring whole, frame flush.

Known limit: 640 px window with the terminal open puts the lower elbow under the terminal; ring whole, no crash.
