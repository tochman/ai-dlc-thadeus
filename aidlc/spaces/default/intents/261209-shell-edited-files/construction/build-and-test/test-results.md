# Testresultat — US-0093

## Bygget

ESLint (`npm run lint`): exit 0. Prettier (`npm run format:check`): alla filer följer stilen.

## Testerna för ändringen

`npx vitest run --project main tests/main/freeSessions.test.js`: 56/56 gröna (från kodsteget).

## Hela sviten

`npx vitest run tests/ --coverage`: exit 0. 260 filer, 4 314 godkända och 1 överhoppat test, 0 underkända.

## Täckning (v8, alla filer)

| Satser | Grenar | Funktioner | Rader |
|---|---|---|---|
| 93,88 % | 87,28 % | 91,77 % | 95,77 % |

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-coverage | Testing Contract / team.md | ≥ 80 % radtäckning | 95,77 % | hela sviten, exit 0 | build-and-test | Met |
| TC-suite-green | Testing Contract scope floor | Befintlig svit grön | 4 314 godkända, 0 underkända | samma körning | build-and-test | Met |
| TC-tdd | Testing Contract (tdd) | Underkänt test före koden | Red-utfall för steg 2, 3 och 5 | `code-generation/code-summary.md` | code-generation | Met |
| TS-lint-format | team.md Code Style | ESLint och Prettier rena | rena | `npm run lint`, `npm run format:check` | build-and-test | Met |
| TC-ci | team.md (CI före merge) | — | — | planen kör ingen CI Pipeline | — | N/A: planen kör ingen CI Pipeline. Pull requesten kör `verify`. |

Alla tester körs i Node. Ändringen rör inget beteende i webbläsaren.
