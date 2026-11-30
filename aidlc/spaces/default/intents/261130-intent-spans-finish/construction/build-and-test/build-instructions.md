# Build Instructions: US-0309

No build step is needed for this change. `src/main/parsers/spans.js` is plain Node code, loaded as is by the main process and by vitest.

- Install: `npm ci` (Node from `.nvmrc`).
- Check: `npx eslint src/main/parsers/spans.js tests/main/spans.test.js` and `npx prettier --check` on the same files.
- The packaged app (`npm run dist`) is built in the release workflow, not here.
