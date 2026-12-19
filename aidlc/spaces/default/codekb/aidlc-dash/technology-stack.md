# Technology Stack

The versions are the ones locked in `package-lock.json` at `721e051`. The `39a3dbf` run re-read `package.json`: the ranges below still hold, and no dependency was added. The lock file was not re-read. The `eaa7f031` run (US-0428) did not re-read the dependency list; it only found the `perf` script. The `6ea7890` run (US-1509, Free flight) and this run (US-1510, Free flight filtering) found no new library in this area. Free flight is plain React with the app's LCARS primitives, `react-i18next`, Node `fs`, `path` and `crypto`, `git` through `commitsBetween`/`changedFiles`, and the app's own token log.

## Languages and Runtime

| Item | Version | Notes |
|---|---|---|
| JavaScript (ES modules) and JSX | ES latest | no TypeScript; JSDoc types in places |
| Node.js | 22 (`.nvmrc`) | CI uses `node-version-file` |
| Electron | 45.3.1 | main, preload, sandboxed renderer (Chromium) |
| POSIX sh | n/a | `.thadeus/hooks/dialog.sh` (POSIX plus `sleep 0.1` and `head -c`) |
| CSS | n/a | one stylesheet, `src/renderer/theme.css`, LCARS tokens |
| Canvas 2D | browser | Astrometrics draws with the 2D context only (no WebGL): `shadowBlur`, radial gradients, `lighter` compositing, clips and offscreen canvases |

## Frameworks and Libraries (runtime)

| Library | Version | Purpose |
|---|---|---|
| react, react-dom | 19.3.1 | renderer UI; `createPortal` in `Tooltip.jsx` |
| @xterm/xterm, @xterm/addon-fit | 6.0.0, ^0.11 | terminal tabs |
| node-pty | 1.1.0 | ptys (native, unpacked from asar) |
| chokidar | 4.0.3 | file watching (`watcher.js`), the feature-docs watch and the Astrometrics file observer included |
| i18next, i18next-icu, react-i18next, intl-messageformat | 27.1.1, 2.7.0, 18.0.1, ^12.1 | translation with ICU |
| react-markdown, remark-gfm | 10.1.0, ^4.0 | Markdown in the artifact reader and replies |
| @visx/* | 4.0.0 | token and velocity charts |
| @tanstack/react-virtual | 3.14.24 | the virtualised timeline |
| @fontsource/antonio | ^5.3 | LCARS font |
| pretty-events (vendored) | commit `3f003aad` | Astrometrics ring, callouts and layout code in `src/renderer/pulse/vendor/` (MIT, types stripped); not an npm dependency |

No date library is installed; `Date` and `Intl` are used. Release planning uses only Node built-ins (`node:crypto` for sha1/sha256 and UUIDs, `node:fs`). Free flight's weekly share uses `Intl.NumberFormat` (percent) and `Intl.DateTimeFormat` (through `toLocaleString`), and its ISO week comes from `parsers/velocity.js` `isoWeek`, so no date dependency is added.

## Build and Tooling (dev)

| Tool | Version | Purpose |
|---|---|---|
| electron-vite, vite, @vitejs/plugin-react | 6.0.0, 8.3.8, ^6.3 | bundling of the three processes; `out/` is the build |
| electron-builder | 26.18.0 | dmg and deb packaging |
| vitest, @vitest/coverage-v8 | 5.1.0 | tests and coverage |
| jsdom, @testing-library/react | 29.1.1, ^16.3 | renderer tests; jsdom does no layout and no real canvas drawing |
| eslint (flat), eslint-plugin-react, eslint-plugin-react-hooks, eslint-config-prettier, globals | 9.39.5 | lint |
| prettier | 3.10.1 | formatting (width 160, single quotes, semicolons) |
| monaco-editor, @monaco-editor/react | 0.57.0, ^4.7 | editor, bundled and lazy-loaded |
| @playwright/test | 1.65 (per `team.md`; not re-read here) | `tests/e2e` (US-0608) and `scripts/perf.mjs` drive the built app through `_electron` |

The note from `39a3dbf` that "no end-to-end tool is installed" is out of date: `scripts/perf.mjs` imports `_electron` from `@playwright/test`, and `team.md` records Playwright for `tests/e2e`.

## External Programs Used at Run Time

The app calls `aidlc` (the AI-DLC CLI), `git`, `gh` (the updater's fallback, plus release planning's protection check and pull requests), the agent CLIs `claude` and `opencode`, and the login shell (`$SHELL`). It calls them only through `runFixed` or the pty, with paths from the Tools Registry. Release planning needs `git worktree` and `rebase`; `git merge-tree --write-tree` (US-1201) needs git 2.38 or later. `gh` must be signed in for the protected-`main` path; without it the release list offers the pull request by hand. The Astrometrics file observer calls `git ls-files` once and `git check-ignore` once per changed file, through `execFile` (`watcher.js`).

Free flight calls git through `git.js` only: `commitsBetween(root, from, to)` (`git log --format=… from..to`) and `changedFiles(root, to, from)` (`git diff --name-only`). Both are fixed argument lists through `runFixed`, with `exec` injectable so tests run no git. The journal writes `git rev-parse HEAD`, `git status --porcelain` and `currentBranch` at every turn edge (`journal.js` `gitTurnState`).

Agent progress depends on the hook payloads of Claude Code and of opencode 2.1.4's V2 events (kept from `0ebb196`).

EPIC-14 (read at `90031e2`; `package.json` not re-read):
- The app calls `specify` (Spec Kit's Python CLI, `uv tool install specify-cli`) — it is in the Tools Registry and setup path since US-1405; the `90031e2` note that it is not is out of date.
- No YAML library is installed, and `.specify/extensions.yml` (US-1404) needs either a new dependency or a small reader for the shape Spec Kit writes.
- `.specify/feature.json` and `specs/<feature>/*.md` are read with the existing `readJsonSafe`, `readText` and `listDir`.

## Platforms

macOS universal (unsigned `.dmg`) and Linux x64 `.deb`, built on ubuntu-22.04 to keep the glibc floor at 2.35. Windows is not targeted.

## US-1412 Renderer Stack Notes

The scanned overview is JavaScript/JSX using the repository's existing React and `react-i18next` stack. It relies on the shared LCARS components and CSS, the named `window.bridge` API, and Vitest with Testing Library in jsdom. No package or framework addition is indicated by the scanned renderer paths; that scan did not re-read package manifests or lockfiles.

## US-1412 focused scan addendum

### Focused renderer stack

| Technology | Use in scanned area |
|---|---|
| JavaScript / JSX | React renderer components and tests. |
| React | Component composition and local view state. |
| `react-i18next` | Translated UI strings. |
| Electron named preload bridge | Project data, events and artifact reads. |
| CSS | LCARS layout, palette, typography and responsive styles in `theme.css`. |
| Vitest + Testing Library + jsdom | Renderer behavior tests; no tests were run in this scan. |

No package or framework addition is indicated by the scanned paths. Package manifests and lockfiles were outside this focused scan; versions and broader stack notes remain in the durable CodeKB and are not freshly verified here.

## US-1510 focused scan addendum

### Free flight filter stack

| Technology | Use in scanned area |
|---|---|
| Node.js `fs.promises`, `path`, `node:crypto` (sha1) | Journal reads with a byte offset, the two per-root indexes, titles. |
| JavaScript JSONL | `.thadeus/journal/<harness>-<sessionId>.jsonl`, one object per line, read as raw text and split on `\n`. |
| React 19 + `react-i18next` | `FreeFlightView` (`useState`, `useMemo`, `useCallback`, `useRef`, `useEffect`), `Intl.NumberFormat`/`Intl.DateTimeFormat`. |
| `Intl` | Share percentages, times, dates; no date library. |
| Vitest (node project and jsdom project) + Playwright `_electron` | Main-side tests, renderer tests and the two off-screen e2e checks. |
| `git` through `runFixed` | Commit ranges and their changed files. |

No package or framework addition is indicated by the scanned paths. `package.json` and the lockfile were not re-read in this run; the versions above are the durable store's and are unchanged here.

## v0.4.9 focused scan addendum

### Visual test stack
- @playwright/test ^1.65.1 through `_electron` with electron ^45.3.1; no browser download. Visual baselines would use `expect(page).toHaveScreenshot()` with a committed snapshot folder; nothing of that is set up (`playwright.config.mjs` has no `expect` or `snapshotPathTemplate`). Existing design passes use `--force-device-scale-factor=2` and a hidden window.
