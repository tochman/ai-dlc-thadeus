# Build Instructions: US-0306

- Install: `npm ci` (no new dependency; `package.json` unchanged, NFR1).
- Run the app: `npm run dev`; open an intent with units and its Units tab.
- Build: `npm run build` (bundles and packages a universal `.dmg`; ran clean 2026-12-03).
- Lint and format: `npx eslint .` and `npx prettier --check .`.
- Troubleshooting: if the `.dmg` step fails locally, the bundle step before it is what this story touches; packaging is proven again in the release PR.
