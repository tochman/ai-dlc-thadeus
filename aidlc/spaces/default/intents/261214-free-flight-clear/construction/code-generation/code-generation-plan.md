## Summary

- Builds: each Claude session in an app tab's hook journal counts on its own, so work after `/clear` shows in Free Flight (US-0096)
- Touches: `src/main/freeSessions.js`, `src/main/journalBackfill.js`, `src/shared/turnKind.js` if needed, their tests, `docs/features/epic-00-fixes.md`
- Tests: 4 new unit tests in `tests/main/freeSessions.test.js` and `tests/main/journalBackfill.test.js`

# Code Generation Plan: US-0096

**Story:** US-0096 (EPIC-00), for v0.4.8. Fix option B, chosen by the person.

**Cause (proven by a probe on the visinv journal):** one hook journal per app tab holds two Claude sessions (`/aidlc` session, then `/clear`, then a session without AI-DLC). `classifyTurns` (`src/shared/turnKind.js:77,84,107-111`) carries the last `/aidlc` over the whole file, so `allTurnsFree` (`src/main/freeSessions.js:428,440`) drops the journal. And `journalKind` (`src/main/journalBackfill.js:162,191`) reads only the first `harnessSessionId`, so the later session is also rebuilt into a duplicate journal without paths or git heads.

## Steps

- [x] **Step 1 — Runner.** Check that `npx vitest run --project main tests/main/freeSessions.test.js tests/main/journalBackfill.test.js` runs. (US-0096)
- [x] **Step 2 — Red: split by harness session.** In `tests/main/freeSessions.test.js`, a fixture hook journal with an `/aidlc` session, then a second `harnessSessionId` with no `/aidlc` that changed a file. Expect `listFreeSessions` to list the second session as its own free session with its own key, and not the first. Record the failing output. (AC1, AC2)
- [x] **Step 3 — Green.** In `readJournals` (`src/main/freeSessions.js:186`), a change of `harnessSessionId` starts a new session with its own key (journal key plus the harness session id), so classification and qualification see one Claude session each. A journal with one harness session keeps its current key. (AC1, AC2)
- [x] **Step 4 — Red/Green: titles, timeline and promotions.** Test that a split session's title, timeline and promotion lookup resolve through its new key (the IPC callers that take a free-session key). Fix the callers that assume one session per journal file. (AC4)
- [x] **Step 5 — Red: backfill sees every session.** In `tests/main/journalBackfill.test.js`, a hook journal naming two `harnessSessionId`s, the second past the first 4 KB. Expect the backfill not to rebuild a transcript for either. Record the failing output. (AC3)
- [x] **Step 6 — Green.** `journalKind` / `planBackfill` (`src/main/journalBackfill.js`) collect every `harnessSessionId` in a hook journal, not only the first in 4 KB. (AC3)
- [x] **Step 7 — Refactor** with the touched tests green; ESLint and Prettier clean on touched files. Doc comments name `US-0096`. (AC5)
- [x] **Step 8 — Real data check.** Rerun the probe on the visinv journal: the session after `/clear` qualifies as free flight. (AC1)
- [x] **Step 9 — Docs.** Tick met criteria in US-0096 (`docs/features/epic-00-fixes.md`). (AC5)

No data-model change. No new dependency.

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
