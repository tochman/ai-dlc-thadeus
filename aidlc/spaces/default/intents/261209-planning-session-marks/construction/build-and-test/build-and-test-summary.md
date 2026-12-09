# Sammanfattning av Build and Test — US-0089

## Läge

- **Bygget:** ESLint och Prettier är rena.
- **Testtyper:** enhetstester i `main` (Node) och ett vytest i `renderer` (jsdom). Teststrategin är Minimal, så inga integrations-, prestanda- eller säkerhetsinstruktioner skrevs.
- **Täckning:** golvet är 80 % radtäckning. Uppmätt: 95,78 %.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-coverage | Testing Contract / team.md | ≥ 80 % radtäckning | 95,78 % | `test-results.md` | build-and-test | Met |
| TC-suite-green | Testing Contract scope floor | Befintlig svit grön | 4 321 godkända, 0 underkända | `test-results.md` | build-and-test | Met |
| TC-tdd | Testing Contract (tdd) | Test först | Red-utfall sågs | `code-generation/code-summary.md` | code-generation | Met |
| TS-lint-format | team.md Code Style | Rena | rena | `test-results.md` | build-and-test | Met |
| TS-i18n | team.md Code Style | Samma nycklar sv/en | ja | `test-results.md` | build-and-test | Met |
| TC-ci | team.md (CI före merge) | — | — | planen kör ingen CI Pipeline | — | N/A |

## Beredskap

- Byggklar och testklar: ja.
- Klar för merge: ja.

## Begränsningar

- Märket `planning` finns bara på turnivå och syns ännu inte i någon vy; Free flight visar bara `stories`.
- I en berättelsesession visar turer före första skrivningen i en epic-fil ingen kostnad per tur; sessionens summa tar med alla turer (`ponytail:`-kommentar).
- En aidlc-tur utan tidigare Stage-rad i shardet får `sub: null`.
