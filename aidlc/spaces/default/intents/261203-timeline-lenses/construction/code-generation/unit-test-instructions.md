# Unit Test Instructions: Timeline lenses (US-0307)

Run only these files while building:

```bash
npx vitest run --project main tests/main/eventGroups.test.js tests/main/settings.test.js
npx vitest run --project renderer tests/renderer/Timeline.test.jsx
npx eslint src/shared/eventGroups.js src/renderer/Timeline.jsx src/main/settings.js
npx prettier --check src/shared/eventGroups.js src/renderer/Timeline.jsx src/main/settings.js src/shared/locales/sv.json src/shared/locales/en.json
```

- The NFR1 timing test in `eventGroups.test.js` reads `aidlc/spaces/default/intents/261119-spec-kit-framework/audit/macbookpro-95cba7b6a821.md`; no other setup.
- `tests/main/i18nKeys.test.js` checks that sv and en carry the same keys: run it after step 9.
- The 80% coverage floor is checked by Build and Test on the full suite, not here.
