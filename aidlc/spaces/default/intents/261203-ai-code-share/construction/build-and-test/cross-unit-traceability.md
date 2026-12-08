# Cross-Unit Traceability: US-1306

One unit. The coverage check (`sensor-traceability --stage build-and-test`) passes: every FR, NFR and acceptance criterion AC1.1.1–AC1.5.3 is linked to the file that builds it.

| Story | Criteria | Built in |
|---|---|---|
| US1.1 setting, off by default | AC1.1.1–4 | `ProjectSettingsView.jsx`, `ipc.js`, `aiShare.js` |
| US1.2 split per PR | AC1.2.1–6 | `git.js`, `parsers/aiShare.js`, `aiShare.js`, `StoryCost.jsx` |
| US1.3 no evidence | AC1.3.1–3 | `parsers/aiShare.js`, `aiShare.js` |
| US1.4 story, epic, release | AC1.4.1–3 | `StoryCost.jsx`, `FeaturesView.jsx`, locales |
| US1.5 Velocity section | AC1.5.1–3 | `VelocityView.jsx`, `parsers/aiShare.js` |
| NFR3 speed | 200 PRs < 10 s | test in `tests/main/aiShare.test.js` |
| NFR6 TDD, 80% | coverage run | see `test-results.md` |

The Code Generation table was left with every row `GAP`. It was filled in at this stage with the files from `code-summary.md`.
