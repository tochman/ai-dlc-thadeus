# Unit Test Instructions: US-1307

Run the tests for this story:

```
npx vitest run tests/main/teamInsights.test.js tests/main/aiShare.test.js tests/main/settings.test.js tests/renderer/TeamInsights.test.jsx
```

What they cover:

- `tests/main/teamInsights.test.js`: `intentRows`, `groupRows` for each grouping, and `goodPatterns`. This includes the "not merged yet" group, an intent that ran on two machines, fewer than 3 finished intents, and no author in the patterns. It also has the `project:teamInsights` handler test: setting off, nothing written.
- `tests/main/aiShare.test.js`: `parseMergedPrs` returns the author e-mail and name.
- `tests/main/settings.test.js`: `teamPerPerson` is off by default and accepts booleans only.
- `tests/renderer/TeamInsights.test.jsx`:
  - the Group by pills, with Person shown only when the setting is on
  - one row per group
  - the Good patterns panel and its "not enough data yet" text
  - the Project settings checkbox

Before Build and Test, run ESLint and Prettier on the touched files. The whole suite with coverage runs in Build and Test.
