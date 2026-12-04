# Build instructions: US-1503 Free flight

- Install: `npm ci` (Node from `.nvmrc`).
- Build: `npx electron-vite build`. Output goes to `out/` (build output, not committed).
- Package (release only): `npm run dist:mac` / `npm run dist:linux`, run by `release.yml`.
- Result on 2026-12-04, after merging `origin/main` (be84c6bf): build green in 3.3 s.
