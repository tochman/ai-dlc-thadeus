# Cross-unit traceability (US-0062)

One unit. AC1 and AC2 go to `byVersionDesc` in `src/main/parsers/releases.js`; AC3 is the Red run in `code-summary.md`. All three are tested by `tests/main/releases.test.js` "lists versions by number, newest first (US-0062)". Callers of the list (`src/main/ipc.js`, `FeaturesView.jsx`, `storyFilter.js`) are covered by their own tests, which pass.
