# Cross-unit traceability (US-0423)

One unit, so this is the requirement-to-test map.

| Requirement | Story | Covered by |
|---|---|---|
| FR1 | US-0423 | `PulseView.test.jsx` (legend in the tools HUD) |
| FR2 | US-0423 | `PulseView.test.jsx` (activity HUD, idle has none) |
| FR3 | US-0423 | `theme.test.js` (HUD panels) |
| FR4 | US-0423 | `PulseView.test.jsx` (fittedHeight) |
| FR5 | US-0423 | `PulseView.test.jsx` (FR5, panels inside the stage) |
| FR6 | US-0423 | `pulseScene.test.jsx` (US-0423 FR6, ring inset) |
| FR7 | US-0423 | `PulseView.test.jsx` (FR7, compact) |
| NFR1 | US-0423 | `PulseView.test.jsx` (list label, hidden key) |
| NFR2 | US-0423 | `i18nKeys.test.js` (same keys in sv and en) |
| NFR3 | US-0423 | Diff review: no new files or dependencies |
| NFR4 | US-0423 | `theme.test.js` (no motion in `.pulse-hud`) |
