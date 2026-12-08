# Code Summary: Timeline lenses (US-0307)

## What was built

- `src/shared/eventGroups.js` (new): `groupEvents(events)` makes one pass over the time-ordered events and returns gate, review and jump groups `{kind, stage, events, startMs, endMs, summary}`. Events outside a group are left to the caller. (FR1, NFR3)
- `src/main/settings.js`: re-exports `TIMELINE_LENSES = ['compact','timeline','full']`; `sanitize()` keeps `timelineLens` only when it is one of them. (FR3)
- `src/renderer/Timeline.jsx`: LCARS lens switch (`timeline-lens-<id>`), read with `getSettings` and saved with `setSettings({timelineLens})`; a failed read keeps Timeline and logs. Compact shows `timeline-group` rows that open to their events; Full marks grouped rows with an `in-group` gutter. Filters stay across lens changes; a group shows whole when one of its events matches (A2); `focusKey` in Compact opens the holding group; the scroll anchor is kept. Still one virtualizer. (FR2, FR3, FR4, A2, NFR2)
- `src/shared/locales/{en,sv}.json`: `intents.timeline.lens.*` and `intents.timeline.group.*` with ICU select and plural. (FR4)
- `src/renderer/theme.css`: LCARS styles for the switch, group rows and the Full gutter. (FR4)

## Tests (TDD, Red then Green per layer)

| File | New tests | Result |
|---|---|---|
| `tests/main/eventGroups.test.js` | 7 + NFR1 timing on the spec-kit audit | green |
| `tests/main/settings.test.js` | 2 | green (51 in the two main files) |
| `tests/renderer/Timeline.test.jsx` | 7 | green (17) |
| `tests/main/i18nKeys.test.js` | — | green (4) |

ESLint and Prettier are clean on the changed files.

## Known limits

- The noise checkbox shows only in the Timeline lens (hidden in Compact and Full).
- The saved lens is read with only a mounted guard: a very slow read could overwrite a lens picked before it returns.
- Two `eslint-disable-line react-hooks/exhaustive-deps` comments in `Timeline.jsx`.
- The CSS is not yet checked in the running app; Build and Test covers the full suite and coverage.
