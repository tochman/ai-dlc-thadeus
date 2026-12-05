# Requirements: US-0082, views load when they are first opened

## Intent analysis

The main renderer bundle (`out/renderer/assets/index-*.js`) is 3.2 MB, and the app loads all of it at startup. Only the editor (`MonacoPane`, through `React.lazy` in `src/renderer/editor/EditorPanel.jsx`) loads on demand. Every large view is imported directly by `src/renderer/ProjectView.jsx` or the views it renders. The aim is a smaller startup bundle, a faster first view, and less memory for views never opened.

Type: performance, with no change to behaviour once a view is open. Scope: renderer only. Complexity: small.

## Functional requirements

**FR1: Named views load on demand** [Q1]
- FR1.1: These views load through `React.lazy` with a dynamic `import()`, as `MonacoPane` does: Astrometrics (`PulseView`), Velocity (`VelocityView`, with the visx charts), Replay, the waterfall, the token view, the plan views (`PlansView`) and the markdown reader. Other views keep their direct imports.
- FR1.2: A view's code loads the first time it is opened. Opening it again uses the loaded code.

**FR2: Loading and failure states**
- FR2.1: While a view loads, an LCARS loading strip shows in its place (existing `Lcars.jsx` parts, `data-testid="view-loading"`), never a blank area.
- FR2.2: If a view fails to load, an error shows in its place with a Try again button (`data-testid="view-load-error"`). Try again loads the view again. The rest of the app keeps working.
- FR2.3: All text goes through `t()` in Swedish and English.

**FR3: Bundle size check** [Q2]
- FR3.1: A vitest test reads `out/renderer/assets/` and fails when the main entry chunk (`index-*.js`) is 2 MB or more.
- FR3.2: The test is skipped, with a clear skip reason, when `out/renderer/assets/` does not exist.

## Non-functional requirements

- NFR1: The main renderer bundle is under 2 MB after `npx electron-vite build`. It is 3.2 MB today.
- NFR2: Startup time to the first view, from `npm run perf`, is lower than the US-0080 baseline (910 ms in `docs/perf/baseline.md`, a noisy figure). The memory figures are recorded too.
- NFR3: The built-app end-to-end tests (`tests/e2e`) pass unchanged.
- NFR4: TDD with vitest. The loading and error states are tested in the `renderer` project. No new dependency.

## Constraints

- LCARS look, and only existing components and palette variables (project rule).
- Header comments name `US-0082` with FR IDs.

## Assumptions

- Lazy loading only the named views gets the main bundle under 2 MB. If the build shows it doesn't, Code Generation reports the size, and the person decides whether more views go lazy (Q1 option B).
- Shared code (`Lcars.jsx`, i18n, React) stays in the main bundle. The bundler splits the rest.
- With Q2 answer B, the size check only runs where a build exists. Locally that means after a build; in CI it depends on whether `verify` builds before the unit tests.

## Out of scope

- Lazy loading every other view (Q1 answer A).
- Changing the Monaco workers, which are already separate chunks.

## Open questions

None.
