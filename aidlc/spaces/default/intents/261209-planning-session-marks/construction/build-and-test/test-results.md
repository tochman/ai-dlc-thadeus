# Testresultat — US-0089

## Bygget

ESLint (`npx eslint .`): exit 0, inga fynd. Prettier (`npx prettier --check .`): alla filer följer stilen.

## Testerna för ändringen

Från kodsteget: 288 gröna i `main` (`auditTurns`, `turnKind`, `freeSessions` plus `ipc`, `speckitTokens`, `i18nKeys`) och 25 gröna i `renderer` (`FreeFlightView.test.jsx`). Varje nytt test föll först.

## Hela sviten

`npx vitest run tests/ --coverage` på `fix/US-0089` (i nivå med `origin/main`): exit 0. 260 filer, 4 321 godkända och 1 överhoppat test, 0 underkända.

## Täckning (v8, alla filer)

| Satser | Grenar | Funktioner | Rader |
|---|---|---|---|
| 93,9 % | 87,31 % | 91,79 % | 95,78 % |

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-coverage | Testing Contract / team.md | ≥ 80 % radtäckning | 95,78 % | hela sviten, exit 0 | build-and-test | Met |
| TC-suite-green | Testing Contract scope floor | Befintlig svit grön | 4 321 godkända, 0 underkända | samma körning | build-and-test | Met |
| TC-tdd | Testing Contract (tdd) | Underkänt test före koden | Red sågs för varje nytt test | `code-generation/code-summary.md` | code-generation | Met |
| TS-lint-format | team.md Code Style | ESLint och Prettier rena | rena | `npx eslint .`, `npx prettier --check .` | build-and-test | Met |
| TS-i18n | team.md Code Style | Samma nycklar i `sv.json` och `en.json` | `freeFlight.kind.*` i båda | `tests/main/i18nKeys.test.js` grön | build-and-test | Met |
| TC-ci | team.md (CI före merge) | — | — | planen kör ingen CI Pipeline | — | N/A: planen kör ingen CI Pipeline. Pull requesten kör `verify`. |
