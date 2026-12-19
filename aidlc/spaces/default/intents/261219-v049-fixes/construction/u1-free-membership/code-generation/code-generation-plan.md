# Code Generation Plan: U1 u1-free-membership (US-0098)

## Summary

- Builds: per-turn facts in journal lines (live and rebuilt), turn kinds from the session's own evidence, the project-work and mostly-free rules, free-session index version 4 with commits and tokens per turn
- Touches: `src/main/journal.js`, `src/main/agentAdapters.js`, `src/main/journalBackfill.js`, `src/main/freeSessions.js`, `src/shared/turnKind.js`, `src/shared/freeQualification.js`, their tests in `tests/main/`
- Tests: about 12 new or changed unit tests in 6 existing `tests/main/` files (one per requirement, TDD)

Brownfield, TDD (Testing Contract: team, minimal strategy). Each Red step records the failing output of the command in `unit-test-instructions.md`. Design: `inception/domain-design/components.md`, ADR-001 to ADR-003 in `decisions.md`. No database; the "data model" layer is the journal line and the saved index.

## Steps

- [x] Step 1: Runner check. Run the unit command from `unit-test-instructions.md` on the unchanged tree; it must pass before the first Red. (all)
- [x] Step 2: Journal line, Red. In `journal.test.js` and `agentAdapters.test.js`: a turn line carries `paths` (project-relative), `headBefore`/`headAfter`, and `writesProject` true for a known write command (`npm install`, a migration, `git commit`, `> src/x`) and false for a read (`ls`, `git status`); no command text is stored. opencode tool starts with absolute paths get project-relative `paths`. (FR1.1, FR1.6, NFR3)
- [x] Step 3: Journal line, Green. Add the known write list as one small matcher in `src/main/journal.js` (or a helper beside it) with a `ponytail:` comment naming the list as its ceiling (ADR-003); fill `paths`, heads and `writesProject` in `journal.js`; resolve opencode paths against the project root in `agentAdapters.js`. Refactor while green.
- [x] Step 4: Rebuilt lines, Red. In `journalBackfill.test.js`: a Claude transcript with Edit/Write calls and an opencode session with edit/write calls rebuild into lines with the same `paths`, `writesProject` and, where present, heads as live lines; no prompt or tool input text in the output. (FR1.5, FR1.6, NFR3)
- [x] Step 5: Rebuilt lines, Green. Implement in `journalBackfill.js`, reusing the Step 3 matcher. Refactor while green.
- [x] Step 6: Turn kinds, Red. In `turnKind.test.js`: shard growth from another tab no longer marks a turn (byShard removed); `/aidlc` or `/speckit-` marks its own turn and carries forward only while the framework run lasts; turns before it and free turns after the run stay `free`. (FR1.3, FR1.4)
- [x] Step 7: Turn kinds, Green. Remove `byShard` and make the carry forward-only in `src/shared/turnKind.js`. Refactor while green.
- [x] Step 8: Membership, Red. In `freeQualification.test.js`: a free turn counts when it changed a project file, made a commit, or has `writesProject`; a questions-and-reads session does not show; a mixed session shows only when more than half its changed files and commits came from free turns, and its framework turns are kept and marked. (FR1.1, FR1.2)
- [x] Step 9: Membership, Green. Implement the per-turn and mostly-free rules in `src/shared/freeQualification.js`. Refactor while green.
- [x] Step 10: Index v4, Red. In `freeSessions.test.js`: the saved index has `version: 4` with per-turn `paths`, heads, kind and `writesProject`; a version-3 index is rebuilt once without errors; a session's commits are those between its own turns' heads, not first-to-last; tokens and cost are credited per turn kind; entries carry framework turn marks with their intent or feature link; a rebuilt (transcript) session qualifies. (FR1.2, FR1.5, FR1.7, NFR2)
- [x] Step 11: Index v4, Green. Raise `INDEX_VERSION` to 4 in `src/main/freeSessions.js`, keep per-turn facts, attribute commits per turn, split tokens per kind, add `frameworkLinks` to the entry for U2. Keep `freeflight:list` reading only the index (NFR1). Refactor while green.
- [x] Step 12: Run the full unit command, ESLint and Prettier on the touched files; all green.
- [x] Step 13: Code summary, traceability and source manifest (Step 5 files).

## Story traceability

| Requirement | Steps |
|---|---|
| FR1.1 | 2, 3, 8, 9 |
| FR1.2 | 8, 9, 10, 11 |
| FR1.3, FR1.4 | 6, 7 |
| FR1.5 | 4, 5, 10, 11 |
| FR1.6 | 2, 3, 4, 5 |
| FR1.7 | 10, 11 |
| NFR2 | 10, 11 |
| NFR3 | 2, 4 |

Test configuration: the existing `vitest.config.mjs` (`main` project) is used unchanged; no new dependency.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "express",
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
  "input_sha256": "sha256:69f379cebd5ca4b75e835b90fe767b456f268de999216aa4c513059b9b9c56ad",
  "contract_sha256": "sha256:9610e5b6c60ac5fe7395208364d0615da66d1754d147b83b89d68ad5d47e98e3"
}
```
