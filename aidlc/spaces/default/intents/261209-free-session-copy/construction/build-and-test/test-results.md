# Testresultat — US-0092

## Bygget

Electron-paketet byggs inte i den här ändringen, eftersom den bara rör main-processens moduler. ESLint (`npm run lint`): exit 0. Prettier (`npm run format:check`): alla filer följer stilen.

## Testerna för ändringen

`npx vitest run --project main tests/main/agentAdapters.test.js tests/main/journal.test.js tests/main/journalBackfill.test.js`: 3 filer och 88/88 tester gröna.

## Hela sviten

`npx vitest run tests/ --coverage`

- **Första körningen:** 1 underkänt test, 4 310 godkända och 1 överhoppat. Det underkända var `tests/main/journalPrivacy.test.js` med meddelandet "every fixture through every kind writes only whitelisted keys": `harnessSessionId: expected false to be true`.
  - Orsak: testets lista över tillåtna fält (`ALLOWED`) saknade det nya fältet.
  - Lagning inom steget (försök 1 av 2): `harnessSessionId` lades till i `ALLOWED` med en kommentar om US-0092. Fältet är ett id utan blanksteg, så kontrollen att ingen fri text skrivs gäller som förut.
- **Andra körningen:** exit 0. 260 filer, 4 311 godkända och 1 överhoppat test, 0 underkända.

## Täckning (v8, alla filer)

| Satser | Grenar | Funktioner | Rader |
|---|---|---|---|
| 93,89 % | 87,29 % | 91,77 % | 95,77 % |

Golvet på 80 % radtäckning håller.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-coverage | Testing Contract / team.md Testing Posture | ≥ 80 % radtäckning | 95,77 % | `npx vitest run tests/ --coverage`, andra körningen, exit 0 | build-and-test | Met |
| TC-suite-green | Testing Contract scope floor | Befintlig svit grön | 4 311 godkända, 0 underkända | samma körning | build-and-test | Met |
| TC-tdd | Testing Contract (tdd) | Underkänt test före koden för varje beteende | 4 Red-utfall sparade i kodsammanfattningen | `construction/code-generation/code-summary.md` | code-generation | Met |
| TS-lint-format | team.md Code Style | ESLint och Prettier rena | båda rena | `npm run lint`, `npm run format:check` | build-and-test | Met |
| TC-ci | team.md Testing Posture (CI före merge) | Sviten körs i CI | — | planen kör ingen CI Pipeline-fas | — | N/A: planen kör ingen CI Pipeline. Pull requesten kör `verify` i GitHub Actions. |

Alla tester körs i Node. Ändringen rör inget beteende i webbläsaren.
