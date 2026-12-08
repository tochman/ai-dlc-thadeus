# Cross-unit traceability (US-0428)

**Verdict: pass.** `aidlc engine sensor-traceability --stage build-and-test` found no uncovered ID. One unit (the whole story), owning stage code-generation.

| ID | Covered | Target |
|---|---|---|
| FR1.1–FR1.4 | yes | `src/main/profileTrace.js` |
| FR2 | yes | `construction/code-generation/cost-ranking.md` |
| FR3 | yes | `src/renderer/pulse/scene.js` |
| FR4.1 | yes | `scripts/perf-lib.mjs` |
| FR5 | yes | `src/renderer/PulseView.jsx` |
| NFR1 | yes | `scripts/perf.mjs` |
| NFR2 | yes (traced; the target itself is not met as written, see the summary) | `construction/code-generation/cost-ranking.md` |
| NFR3 | yes | `scripts/perf.mjs` |
| NFR4 | yes | `tests/renderer/pulseScene.test.jsx` |

Nothing was handed off between units.
