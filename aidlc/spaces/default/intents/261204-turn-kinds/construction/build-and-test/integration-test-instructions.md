# Integration Test Instructions — US-1502 Turn kinds

The story has one integration seam: the journal writer (`src/main/journal.js`) records the audit shard's byte size on turn start and end lines, and the classifier (`src/shared/turnKind.js`) reads those lines.

| Seam | Test | What it proves |
|---|---|---|
| Journal → shard size | `tests/main/journal.test.js` | start and end lines carry `shard` as a byte size only, no prompt text (FR4.1, NFR1) |
| Journal lines → classifier | `tests/main/turnKind.test.js` | lines shaped like the journal's give the right kind per rule (FR1–FR6) |
| Locale keys | `tests/main/i18nKeys.test.js` | new labels exist in `en.json` and `sv.json` (FR7) |

Run them together:

```
npx vitest run --project main tests/main/turnKind.test.js tests/main/journal.test.js tests/main/i18nKeys.test.js
```

No hand-run end-to-end check is needed for this story: nothing in the UI shows turn kinds yet.
