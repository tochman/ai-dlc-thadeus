# Unit test instructions: US-0095

Minimal strategy plus a targeted regression, TDD ordering (team posture).

## Runner

vitest 5.1, project `renderer` (jsdom, Swedish locale, `tests/renderer/setup-i18n.js`). No configuration change.

## Unit-scoped command (Red/Green loop)

```
npx vitest run tests/renderer/PulseView.test.jsx
```

Verified 2026-12-14 before any change: 1 file, 58 tests passed (vitest 5.1.0, `renderer` project).

Red, 2026-12-14 (step 2): `Tests 4 failed | 57 passed (61)`.
- AC1 same layout: `expected false to be true` (live short, idle tall at 740 px)
- AC1 slot: `Unable to find an element by: [data-testid="pulse-hud-activity"]`
- AC2 idle to live: `expected true to be false` (the layout flipped to short after a refit)
- US-0419 empty ring (changed to assert the block is hidden): `Unable to find an element by: [data-testid="pulse-hud-activity"]`

## Expected coverage

The 80% line floor over `src/**` is a project-wide floor. Build and Test checks it on the full suite; this file's run does not judge it.

## Mocking and test data

Reuse the file's existing render helpers and snapshot fixtures. Give the view the same measured window size in both cases (the same stubbed `getBoundingClientRect` / `clientHeight` the file already uses for `fit()`). Vary only whether the snapshot has touches. Do not mock `fit()` itself.

## Tests this fix adds

- live and idle at the same size give the same `pulse-view--short` state (AC1)
- the activity block's slot is in the arm in both states (AC1)
- going from idle to live in an open view does not toggle the layout (AC2)
- a short window still gives `pulse-view--short` (AC3), unless an existing test already covers it
