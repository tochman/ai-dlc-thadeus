# Integration Test Instructions: US-0080

The key boundary is the built app started through Playwright's Electron launcher. That is the `npm run perf` run itself:

```bash
npm run perf
```

- It must start the app with the generated fixture, open each enabled arm view, idle for 60 s, run three times, and print the figures table.
- It exits 0 when it is within 25% of the baseline for startup and peak memory, and 1 with the figure named when it is not.
- It runs locally only (NFR2), not in CI. The existing built-app suite (`npx playwright test`) is unchanged, because no app code changed.
