# Unit Test Instructions: US-0094

vitest as it is already set up. Nothing to install.

```bash
npx vitest run --project main tests/main/freeShareCache.test.js
```

```bash
npx vitest run --project renderer tests/renderer/FreeFlightView.test.jsx
```

Perf, a measurement and not a unit test (it builds the dev bundle first):

```bash
npm run perf:check -- --steady
```

Coverage: the project's 80% line floor is checked by Build and Test on the full suite. The Linux memory budget (381 MB) is checked by CI's perf step on Linux and must not be changed.

Mocking: a temporary folder for journals and the index; set a journal's old size and modified time back with `fs.utimes` and truncate or pad the file as needed. Renderer: mock `window.api.freeFlight` as the existing tests do.
