# Kodplan — US-0089: Märk planeringssessioner och sessioner som skapar berättelser

## Summary

- Builds: AI-DLC-turer får undermärket `planning` eller bygge (`null`) från stegets slug; fria sessioner som skriver `docs/features/epic-*.md` märks `stories`, deras kostnad flyttas ur Free flight till en egen post och ett märke visas i Free flight
- Touches: `src/main/auditTurns.js`, `src/shared/turnKind.js`, `src/main/freeSessions.js`, `src/main/ipc.js`, `src/main/tokenReadings.js`, `src/main/speckitTokens.js`, `src/renderer/FreeFlightView.jsx`, `src/shared/locales/{sv,en}.json` och deras tester
- Tests: cirka 8 tester i `tests/main/{auditTurns,turnKind,freeSessions,tokenReadings}.test.js` och `tests/renderer/FreeFlightView.test.jsx`

## Bakgrund

Berättelse: US-0089 i `docs/features/epic-00-fixes.md`. Omfång valt av personen (beslut 13d55f28): "Båda, lätt". `classifyTurns` (`src/shared/turnKind.js:78`) ger `aidlc|speckit|free` men skiljer inte planering från bygge. HUMAN_TURN-rader saknar `**Stage**`, men andra rader i samma shard (STAGE_STARTED m.fl.) har det; `auditTurns.turnsOf` (`src/main/auditTurns.js:30`) ger i dag bara `{session, atMs, intent}`. Fria sessioner behåller sina skrivna filer i `s.changed` (`freeSessions.js:140`). En fri turs kostnad går till hinken `free-<harness>-<sid>` (`ipc.js:706`), som summeras med prefixet `free-` (`tokenReadings.js:93–107`) och matchas av regexen i `speckitTokens.js:180`.

## Steg

- [x] **Step 1** — Verifiera testkörningen: kommandot i `unit-test-instructions.md` går grönt före ändringen. (US-0089)
- [x] **Step 2 — Red** — `auditTurns.test.js`: en HUMAN_TURN efter en STAGE_STARTED med `**Stage**: requirements-analysis` i samma shard får `stage: 'requirements-analysis'`; utan tidigare Stage-rad blir `stage` `null`. (AC1)
- [x] **Step 3 — Green** — `turnsOf` bär med sig senast sedda `fields.Stage` i shardet till varje tur. (AC1)
- [x] **Step 4 — Red** — `turnKind.test.js`: en aidlc-tur från byAudit med stage `requirements-analysis` får `sub: 'planning'`, med `user-stories` `sub: 'stories'`, med `code-generation`/`build-and-test` `sub: null`; en `free`- och en `speckit`-tur behåller sitt kind och får `sub: null`. (AC1, AC2, AC4)
- [x] **Step 5 — Green** — I `turnKind.js`: en liten mängd `BUILD_STAGES` och en funktion `subOf(stage)`; `classifyTurns` lägger till `sub` på varje tur (bara aidlc-turer kan få annat än `null`). (AC1, AC2)
- [x] **Step 6 — Red** — `freeSessions.test.js`: en fri session som skrev `docs/features/epic-00-fixes.md` får `sub: 'stories'`; en fri session utan sådana filer får `sub: null` och listas som i dag. (AC2, AC4)
- [x] **Step 7 — Green** — `listFreeSessions` sätter `sub: 'stories'` när `s.changed` matchar `^docs/features/epic-[^/]*\.md$`. (AC2)
- [x] **Step 8 — Red** — `tokenReadings.test.js` (eller `ipc`-testet där hinken väljs): en tur i en `stories`-session hamnar i hinken `stories-<harness>-<sid>`, räknas inte i Free flight-summan och syns som egen post. (AC3)
- [x] **Step 9 — Green** — `ipc.js:706` väljer `stories-` för sådana sessioner; `tokenReadings.js` summerar `stories-` separat; regexen i `speckitTokens.js:180` tar också `stories-`. (AC3)
- [x] **Step 10 — Red** — `FreeFlightView.test.jsx`: en session med `sub: 'stories'` visar `data-testid="free-flight-kind"` med texten från `freeFlight.kind.stories`; en session utan `sub` visar inget märke. (AC3, AC5)
- [x] **Step 11 — Green** — LCARS-märke i sessionsraden i `FreeFlightView.jsx`; nycklarna `freeFlight.kind.planning` och `freeFlight.kind.stories` i `sv.json` och `en.json`. (AC3, AC5)
- [x] **Step 12 — Refactor** — Städa medan testerna är gröna; doc-kommentarer nämner `US-0089`. (US-0089)
- [x] **Step 13** — Kör de berörda testfilerna, ESLint och Prettier på de ändrade filerna. (AC6)

En tur utan Stage-rad före sig i shardet räknas som planering endast om ett steg är känt; okänt steg ger `sub: null`. Planerings-AI-DLC-turer ligger redan i AI-DLC-reskontran, så för dem är märket det som ändras, inte kostnaden.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "quick-fix",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Decided at the practices interview (test first for new work), carried over from the baseline. Git history cannot show test-first ordering, so this is not re-proven from evidence.\n- **Ordering**: For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.\n- **Runner**: vitest 5.1.0 with three projects: `main` (node, `tests/main/**`, 98 files), `scripts` (the timed hook-script tests, run after the others, retried twice), and `renderer` (jsdom, `tests/renderer/**`, 53 files, Swedish locale).\n- **End-to-end**: Playwright 1.65 drives the built app through Electron (`tests/e2e`, US-0608). This is new since the baseline.\n- **Test count**: about 1,630 `it`/`test` lines by a static grep (1,136 in `main`, 497 in `renderer`). The baseline's 353 was out of date. Not counted by running the suite.\n- **Coverage floor**: 80% line coverage, v8, over `src/**` and the app's opencode plugin. Some agent and dialog files each hold 80% on their own. Set up in `vitest.config.mjs` and checked in CI. Current percentage not measured here.\n- **Suite green before merge**: the full suite (`npx vitest run tests/ --coverage`) runs in CI on every pull request into `main` and on every version tag.\n- **Manual check**: the built macOS `.dmg` is still checked by hand before a release tag. The built-app Playwright tests in CI do not replace this check."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:32f9485a07127186cb8a28b5e4ab3f6097bce5fdab89160d784fab8409d5b3ea",
  "contract_sha256": "sha256:f31d9aafeda74c38ba8466c86aae1bb4de2c82c3874b84513c12f063b38daa8c"
}
```
