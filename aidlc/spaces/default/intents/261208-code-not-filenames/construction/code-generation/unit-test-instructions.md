# Unit test instructions: US-0091

- **Framework:** vitest (existing `main` project, node environment). No setup beyond `npm ci`.
- **Run this work's tests:** `npx vitest run tests/main/pulse.test.js`
- **Tests:** about 3, all in `tests/main/pulse.test.js`: the reported fragments give no paths (AC1, the regression), real paths in commands still give paths (AC2), and Read/Edit/Write paths are unchanged.
- **Coverage:** the project's 80% line floor over `src/**` is checked by Build and Test on the full suite, not by this command.
- **Mocking:** none; `pulsePaths` is a pure function. Test data is inline command strings.
