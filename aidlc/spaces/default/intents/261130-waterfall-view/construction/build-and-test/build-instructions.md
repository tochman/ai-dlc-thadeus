# Build Instructions: US-0305 Waterfall View

## Dependency Installation

Dependencies already installed (`@visx/*` packages present in package.json).

## Build Commands

```bash
npm run build  # electron-vite build + electron-builder
```

For development:
```bash
npm run dev  # electron-vite dev
```

## Build Verification

- `npm run lint` — ESLint passes with 0 errors
- `npm run format:check` — Prettier passes
- `npm run test` — Vitest passes

## Troubleshooting

- If `@visx/*` imports fail, run `npm install`
- If locale keys are missing, check `tests/main/i18nKeys.test.js`