# Kodplan — US-0092: en session från appens terminal visas en gång i Free flight

## Summary

- Builds: hook-journalen sparar Claude Codes eget sessions-id, och transkriptombyggnaden hoppar över sessioner som en hook-journal redan har
- Touches: `src/main/agentAdapters.js`, `src/main/journal.js`, `src/main/journalBackfill.js` och deras tester
- Tests: 4 enhetstester i `tests/main/agentAdapters.test.js`, `tests/main/journal.test.js` och `tests/main/journalBackfill.test.js`

## Bakgrund

Berättelse: US-0092 i `docs/features/epic-00-fixes.md`. Hooksen nycklar journalen med appens kanal-id (`src/main/agentChannel.js:241–251`, `src/main/journal.js:142–143`). Claude-adaptern bortser från `p.session_id` (`src/main/agentAdapters.js:310–314`). `planBackfill` i `src/main/journalBackfill.js:149–165` jämför bara journalnycklar, så varje session från appens terminal byggs om som en kopia.

Journalen behåller kanal-id:t som nyckel: kostnadsposten (`src/main/ipc.js:706`) och kanalens routning använder det.

## Steg

- [x] **Step 1** — Verifiera testkörningen: `npx vitest run --project main tests/main/agentAdapters.test.js tests/main/journal.test.js tests/main/journalBackfill.test.js` går grön före ändringen. (US-0092)
- [x] **Step 2 — Red (adapter)** — Test: en Claude-hookhändelse med `session_id` i datan ger en rad med `harnessSessionId` lika med det id:t. Kör och spara det misslyckade utfallet. (US-0092 AC1)
- [x] **Step 3 — Green (adapter)** — Sätt `harnessSessionId` från `p.session_id` i Claude-adaptern. (US-0092 AC1)
- [x] **Step 4 — Red (journal)** — Test: `harnessSessionId` finns kvar i den skrivna journalraden (fältlistan i `journal.js:17` släpper inte igenom det i dag). (US-0092 AC1)
- [x] **Step 5 — Green (journal)** — Lägg till `harnessSessionId` i journalens fältlista. (US-0092 AC1)
- [x] **Step 6 — Red (ombyggnad)** — Två tester i `journalBackfill.test.js`: (a) ett transkript vars id en hook-journal under ett annat namn redan anger i `harnessSessionId` planeras inte för ombyggnad; (b) ett transkript som ingen hook-journal anger byggs om som i dag. Kör och spara det misslyckade utfallet för (a). (US-0092 AC2, AC3)
- [x] **Step 7 — Green (ombyggnad)** — `planBackfill` samlar de `harnessSessionId` som hook-journalerna anger och hoppar över de transkript vars id finns bland dem. Ombyggda rader (`rebuilt: true`) räknas inte. Kontrollen ligger i `planBackfill`, som alla ombyggnadsvägar går igenom. (US-0092 AC2, AC3)
- [x] **Step 8 — Refactor** — Städa medan testerna är gröna; modulhuvud och doc-kommentarer nämner `US-0092`. (US-0092)
- [x] **Step 9** — Kör de tre testfilerna, ESLint och Prettier på de ändrade filerna. (US-0092 AC4)

Kopior som redan har skrivits rörs inte (står i berättelsen). Ingen ändring i användargränssnittet och ingen ny text, så `t()` berörs inte.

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
