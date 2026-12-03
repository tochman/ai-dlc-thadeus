# Cross-unit traceability: US-0425

Zero Units: one change set on feat/US-0425. Every requirement is built and tested (`../code-generation/traceability.json`; the traceability check passes with nothing uncovered).

| ID | Built in | Tested in |
|---|---|---|
| FR1.1, FR1.2 | `scene.js` `boltPath`, `linkBolt` | `pulseScene.test.jsx` |
| FR2 | `scene.js` `strokeBolt`, `boltStyle`, `strokePath` | `pulseScene.test.jsx` |
| FR3 | `scene.js` `linkBolt` | `pulseScene.test.jsx`, `PulseView.test.jsx` |
| FR4 | `scene.js` `hubStart`, `drawLinks` | `pulseScene.test.jsx` |
| FR5 | `scene.js` `cleanWord`, `drawWords` | `pulseScene.test.jsx` |
| FR6, FR7 | `scene.js` `placeCloud`, `drawWords`, `drawFrame` | `pulseScene.test.jsx` |
| FR8 | `PulseView.jsx`, `theme.css` | `PulseView.test.jsx` |
| FR9 | `scene.js` `MIN_ZOOM`, `clampZoom`; `PulseView.jsx` | `pulseScene.test.jsx`, `PulseView.test.jsx` |
| NFR1 | `scene.js` `FLASH_CAP`, `strokeBolt` | `pulseScene.test.jsx` |
| NFR2 | no new dependency | `package.json` unchanged |
| NFR3 | ESLint, Prettier, coverage | `test-results.md` |
