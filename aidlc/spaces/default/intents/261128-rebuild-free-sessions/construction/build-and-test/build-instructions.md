# Build Instructions — US-1504

No build changes. There are no new dependencies and no new configuration.

- Install: `npm ci` (Node per `.nvmrc`)
- Run the app in development: `npm run dev`
- Tests: `npx vitest run tests/ --coverage`
- Lint and format: `npx eslint .` and `npx prettier --check .`
- Package: unchanged. A release PR runs `build-mac` and `build-linux` in `.github/workflows/release.yml`.

To try the feature by hand: open a project that has Claude Code transcripts from sessions run outside the app, then open Free flight. Those sessions appear with a "rebuilt" badge. Continue one of them in a terminal: when its transcript grows, the list updates without a restart.
