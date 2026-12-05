# Build Instructions: US-0081

- **Prerequisites:** Node from `.nvmrc`, then `npm ci`. No new dependency.
- **Build:** `npx electron-vite build`. `npm run perf` also builds first.
- **Changed files:** `src/main/freeSessions.js`, `src/main/ipc.js`, `tests/main/freeSessions.test.js`.
- **New at run time:** the app writes one index file per project to `<userData>/free-flight/<sha1 of root>.json`. Deleting it is safe: the next Free flight load reads the journal whole once and writes the index again.
