# Build Instructions: US-0310

- Install: `npm ci` (no new dependency; `package.json` unchanged, NFR1).
- Run the app: `npm run dev`; open an intent and its Waterfall tab.
- Lint and format: `npx eslint <changed files>` and `npx prettier --check <changed files>`.
- Packaging (`.dmg`, `.deb`) is not touched by this story; it runs in the release PR.
