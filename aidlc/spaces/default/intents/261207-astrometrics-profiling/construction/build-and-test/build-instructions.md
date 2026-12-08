# Build instructions (US-0428)

1. `npm ci`
2. Dev app: `npm run dev`. With a trace: `THADEUS_TRACE=1 npm run dev`, use Astrometrics, then quit with Cmd+Q (not Ctrl+C). The trace is saved to `.traces/` (git-ignored).
3. Checks: `npx vitest run tests/ --coverage`, `npx eslint .`, `npx prettier --check .`
4. Perf (hidden window): `npm run perf -- --only astrometrics-heavy --scale=2`
5. Release packaging is unchanged (`.github/workflows/release.yml`).
