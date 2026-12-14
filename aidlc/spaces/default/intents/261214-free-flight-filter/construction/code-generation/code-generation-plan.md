# Code Generation Plan: US-1510 Keep incidental activity out of Free flight

Zero-Unit, stage-level build on the express plan. Requirements: `inception/requirements-analysis/requirements.md`. Test posture: TDD (team), Minimal strategy, existing suite green. No user stories (express skips them), so every step maps to FR/NFR ids.

Where the change lands (`inception/reverse-engineering/developer-scan.md`): the one membership rule is `turns.length > 0 && turns.every((t) => t.kind === 'free')` at `src/main/freeSessions.js:429-432`. The new qualification sits beside it, in a pure module testable like `src/shared/turnKind.js`. It must not enter `turnKind.js`, `shared/freeShare.js`, or the renderer's `filterSessions`.

## Steps

- [x] **Step 1 — Runner ready** (NFR4). Verify `vitest.config.mjs` projects `main`/`renderer` and run the unit-scoped command in `unit-test-instructions.md` once before the first Red. Record it there. No configuration change is expected.

- [x] **Step 2 — Business logic, Red** (FR2.1–FR2.5, FR1.1, FR1.2). Write `tests/main/freeQualification.test.js` against a not-yet-existing `src/shared/freeQualification.js`:
  - a session with no commits and no changed files does not qualify (FR2.4);
  - a session with a commit qualifies (FR2.1);
  - a session with a changed project file qualifies (FR2.1);
  - `aidlc/…`, `.thadeus/…`, `node_modules/…`, `out/…`, `dist/…`, `coverage/…` paths never qualify (FR2.2);
  - a path outside the project root never qualifies, and does not count as a project file (FR2.3);
  - a session whose turns include an `aidlc` or `speckit` turn does not qualify, whatever its files (FR1.1, FR1.2).
  Run it and record the failing output.

- [x] **Step 3 — Business logic, Green** (FR2.1–FR2.5, FR1.1, FR1.2). Add `src/shared/freeQualification.js`: a pure module, no imports of `node:fs`, exporting `isProjectFilePath(relativePath)` and `qualifiesFreeSession(session)`. A project file is a path inside the project root (no `..` escape, not absolute) and not under the app-owned or build folders of FR2.2. The session qualifies when `commits.length > 0` or any changed path is a project file. Binary rule, no threshold and no setting (FR2.5). Run the new test file until green.

- [x] **Step 4 — Business logic, Refactor.** Keep the predicate readable in the style of `turnKind.js`: one expression per rule, a `ponytail:` note where a rule is deliberate, the module header naming `US-1510 FR2`. Tests stay green.

- [x] **Step 5 — Session reader, Red** (FR1.3, FR3.1, FR3.3). Extend `tests/main/freeSessions.test.js` (the exclusion boundary at `:111-139` is the place): an all-free session that changed a project file is listed; an all-free session with no changes and no commits is left out with no row; a session with `promotedTo` is left out even when its turns are free. Run and record the failing output.

- [x] **Step 6 — Session reader, Green** (FR1.3, FR3.1, FR3.2). In `src/main/freeSessions.js`, after the all-free rule, keep a session only when `qualifiesFreeSession(session)` is true and `promotedTo` is unset. Do not touch the summary fields, `compactLine`, `RULE_FIELDS` or `INDEX_VERSION` (NFR3): the changed paths and commits are already in the summary. Nothing new is returned on the session and no text is added (FR3.3).

- [x] **Step 7 — Session reader, Refactor.** Keep the two rules as two named predicates so the reason a session left the list is readable from the code. Tests stay green.

- [x] **Step 8 — The share stays as it is, Red/Green** (FR5.1). Add one case in `tests/main/freeShare.test.js` (or `freeShareCache.test.js` where the all-free rule is exercised): an all-free session with no changes and no commits still counts in the weekly share. It passes today; it exists so a later change that routes the share through the new predicate fails loudly.

- [x] **Step 9 — Full verification** (NFR4). Run the full suite with coverage, ESLint and Prettier once: `npx vitest run tests/ --coverage`, `npx eslint .`, `npx prettier --check .`. A failure is fixed, never waived.

- [ ] **Step 10 — Documentation and traceability** (NFR1, story AC5). Module header comments name `US-1510 FR2.1`-style ids per rule; write `code-summary.md` and `traceability.json` for the stage. No user-facing text and no i18n keys change, because the story adds no UI.

## Verification command

`npx vitest run tests/main/freeQualification.test.js tests/main/freeSessions.test.js tests/main/freeShare.test.js tests/main/freeShareCache.test.js` while working, then the full suite once in Step 9.

## Coverage and risk

- Coverage floor stays 80% (team rule); the new module is small and fully exercised by Step 2's cases.
- `freeflight:share` keeps today's rule, so list and share may differ. That is required by FR5.1 and pinned by Step 8.
- Hiding a session changes the list's total, which Free flight defines over what it lists; accepted in the requirements.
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
