# Build Instructions

## Prerequisites

- Run from the repository root with the project's installed npm dependencies.
- No additional environment variables or services are required for the renderer build or tests.

## Build and Verification Commands

Run the production Electron bundle build:

```bash
npx electron-vite build
```

Run the focused Spec Kit renderer tests from the Code Generation test instructions:

```bash
npx vitest run --project renderer tests/renderer/SpeckitFeatures.test.jsx tests/renderer/SpeckitShell.test.jsx
```

Run the Spec Kit built-app layout and interaction checks after the bundle build:

```bash
npx playwright test tests/e2e/speckitLayout.spec.js
```

Run the complete test suite with the configured project coverage thresholds:

```bash
npx vitest run tests/ --coverage
```

Run project lint and formatting checks:

```bash
npm run lint
```

```bash
npm run format:check
```

## Troubleshooting

- Playwright launches the built Electron app. If launch fails, confirm the `electron-vite build` completed and inspect the first reported launch or fixture error.
- Preserve the configured coverage thresholds; investigate any failure rather than lowering the floor.
