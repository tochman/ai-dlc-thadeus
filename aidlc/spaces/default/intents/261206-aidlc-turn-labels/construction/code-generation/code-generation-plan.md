# Code Generation Plan: US-1508

## Summary

- Builds: a `session` turn rule, an audit-turn reader cached per file, and audit turns passed to the list and the turn end
- Touches: `src/shared/turnKind.js`, new `src/main/auditTurns.js`, `src/main/ipc.js`, `src/main/freeSessions.js`, `src/shared/locales/{sv,en}.json`, tests
- Tests: about 14 unit tests (7 turnKind, 4 auditTurns, 3 freeSessions), test first

Methodology: TDD (team.md). Branch `feat/US-1508` from `main`. Each step: failing test, code, refactor green; only the test file being worked on runs.

## Steps

### Part A: the `session` rule (FR2, FR3)

- [x] Step 1 (Red, FR2.1, FR2.2, FR3.1): in `tests/main/turnKind.test.js`, add tests: a plain reply after `/aidlc` is `aidlc` by rule `session`; a turn several turns after the work finished is `aidlc`; two plain turns before `/aidlc` are `aidlc`; a plain turn after `/speckit-plan` is `speckit` with the active feature; with `/aidlc` then `/speckit-plan`, each plain turn takes the nearest earlier command, and one before both takes the first; a session with no command, audit or shard stays all `free`. Update `TURN_RULES` expectation to `['command','audit','shard','carry','session','free']`.
- [x] Step 2 (Green, FR2.1, FR2.2): in `src/shared/turnKind.js`, add `bySession`: before the loop, list each turn's framework command kind (`/aidlc` → aidlc + activeIntent, `/speckit-` → speckit + activeFeature); a turn the earlier rules leave undecided takes the nearest earlier command's kind, else the first command's. Insert `session` after `carry` in `TURN_RULES` and `RULES`. Stays pure.
- [x] Step 3 (FR2.3): add `turnKind.rule.session` to `sv.json` and `en.json` ("Decided by the session: it ran a framework command" / Swedish equivalent); `tests/main/i18nKeys.test.js` stays green.

### Part B: audit turns (FR1)

- [x] Step 4 (Red, FR1.1, FR1.2): new `tests/main/auditTurns.test.js` with a temp space: two intents with audit shards give every `HUMAN_TURN` and `HOST_TURN` that has a `Session` as `{session, atMs, intent}` (other events and rows without `Session` left out); a second read with no change does not reread (spy on the read function passed in); a grown file is reread; a missing intents folder or unreadable file gives `[]` without throwing.
- [x] Step 5 (Green, FR1.1, FR1.2): new `src/main/auditTurns.js` exporting `createAuditTurns({ readFile = fs.readFile } = {})` with `read(root, space)`: lists `aidlc/spaces/<space>/intents/*/audit/*.md`, stats each, keeps `{size, mtimeMs, turns}` per path in a `Map`, parses changed files with `parseAudit` (`src/main/parsers/audit.js`), drops paths that disappeared, returns the flat list. Errors per file are logged with `console.warn` and give no turns.

### Part C: wiring (FR1.3, FR4)

- [x] Step 6 (Red, FR1.3, FR4.1): in `tests/main/freeSessions.test.js`: a session whose only framework sign is an audit turn is left out of `listFreeSessions`; `lastTurnFree` with a matching audit turn gives `false`; `lastTurnFree` for a plain last turn in a session that ran `/aidlc` earlier gives `false`.
- [x] Step 7 (Green, FR4.1): `lastTurnFree` in `src/main/freeSessions.js` takes `auditTurns` and passes it to `classifyTurns`.
- [x] Step 8 (FR1.1, FR4.1): in `src/main/ipc.js`, one module-level `createAuditTurns()`; `turnContext(p)` adds `auditTurns: await auditTurns.read(p.root, p.space)` (caught, `[]` on error); remove the `ponytail:` shortcut comment at the turn end, which now gets the same context.
- [x] Step 9: refactor while green; ESLint and Prettier on the changed files; tick the boxes.

### Part D: feature docs

- [x] Step 10: on the branch, set US-1508 to 🚧 In progress, for v0.4.3, in its status marker, the epic's `**Status (…)**` line and its `docs/FEATURES.md` row.

## Traceability

| Step | Requirement |
|---|---|
| 1, 2 | FR2.1, FR2.2, FR3.1 |
| 3 | FR2.3 |
| 4, 5 | FR1.1, FR1.2, NFR1 |
| 6, 7, 8 | FR1.3, FR4.1 |
| all | NFR2 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "ultra-express",
  "test_strategy": "standard",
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
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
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
  "input_sha256": "sha256:d8347a1726267a8894545f9b48ef3b22f5d772b2a0e13fcc736e8c0259713e5d",
  "contract_sha256": "sha256:9e2cfcb01d34805ed1dda6749d90ccfe6f13cb5522926b4a2cbed198e73594ac"
}
```
