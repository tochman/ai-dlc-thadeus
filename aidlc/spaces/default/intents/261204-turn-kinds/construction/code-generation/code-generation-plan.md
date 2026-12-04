# Code Generation Plan: US-1502 Turn kinds

## Summary

- Builds: a pure `classifyTurns` that marks each journal turn `aidlc`, `speckit` or `free` with its rule and reference, plus the shard size at each turn's edges in the journal
- Touches: `src/shared/turnKind.js` (new), `src/main/journal.js`, `src/main/ipc.js`, `src/shared/locales/{sv,en}.json`, the US-1502 feature docs
- Tests: about 12 unit tests in two files (`tests/main/turnKind.test.js` new, `tests/main/journal.test.js` extended), written first

Brownfield: the journal (US-1501, `src/main/journal.js`) already writes turn numbers, the command word and git state at each turn's edges. Nothing reads the journal yet; US-1503 will call `classifyTurns` where it reads it and show the result.

## Design in short

- `classifyTurns(lines, context)` takes the journal lines of one session and returns one entry per turn: `{ turn, kind, ref, rule }`. `rule` is one of `command`, `audit`, `shard`, `carry`, `free` (FR1, FR1.1).
- `context` holds everything that would otherwise need a file read: `{ sessionId, activeIntent, activeFeature, auditTurns: [{ session, atMs, intent }], shardIntent }`. The function reads no files, clocks or network (FR1.2).
- A turn's window is from the `atMs` of its first line to the `atMs` of its last. An audit turn matches when its `session` equals `sessionId` and its `atMs` is inside the window (FR3).
- Shard growth: the turn's start edge and end edge lines carry `shard` (a byte size). Growth means end > start, and the reference is `shardIntent` (FR4).
- Carry-over: a turn with no command keeps the previous turn's kind and reference when the previous turn held a `waiting` line whose `reason` is `question` or `elicitation` (FR5).
- In the journal, `createJournal` takes an optional `shardSize()` (default gives null). At each turn edge it is awaited next to `gitTurnState`, and the line gets `shard` only when the result is a number (FR4.1). `ipc.js` passes a `shardSize` that stats this clone's audit shard of the active intent, and gives null when there is no intent, no clone id or the shard cannot be read.
- Tooltip texts: `turnKind.rule.<rule>` keys in both locale files (FR7). Nothing renders them yet (US-1503).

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
  "input_sha256": "sha256:62e0e9fa98cd86fbefaed196456b1ab91473689ff98919dd339561dd96d35b90",
  "contract_sha256": "sha256:b4ae8e1ec7217b124511fee47f9c29395d19f01a4e3b3abd23c00abd3e6afb59"
}
```

Layers that apply: data access (the shard size in the journal) and business logic (the rules). There is no database, API or screen in this story (screens are US-1503), so those layers are left out.

## Steps

- [ ] **Step 1. Story to 🚧.** Set US-1502 to 🚧 In progress in `docs/features/epic-15-free-flight.md` (status marker and the epic's Status line) and its `docs/FEATURES.md` row. (US-1502 lifecycle)
- [ ] **Step 2. Runner.** Check that `npx vitest run --project main tests/main/journal.test.js` runs green as it stands, and record the command in `unit-test-instructions.md`. (NFR3)
- [ ] **Step 3. Data access, Red.** In `tests/main/journal.test.js`, add tests that fail: (a) with a `shardSize` that gives 120 then 180, the start and end lines of a turn carry `shard: 120` and `shard: 180`; (b) with a `shardSize` that gives null or throws, the edge lines have no `shard` field and the write still happens; (c) lines between the edges carry no `shard`. Record the failing output. (FR4.1)
- [ ] **Step 4. Data access, Green.** In `src/main/journal.js`, take `shardSize` in `createJournal` (default `async () => null`), await it at each edge next to `gitTurnState`, and set `line.shard` only for a finite number, catching errors. (FR4.1)
- [ ] **Step 5. Wiring.** In `src/main/ipc.js` `journalOf`, pass a `shardSize` that stats `aidlc/spaces/<space>/intents/<active intent>/audit/<this clone's shard>.md` (using `activeIntent` and the clone id from `localClone`'s source), giving null on any failure. (FR4, FR4.1)
- [ ] **Step 6. Data access, Refactor.** Tidy while green; header comment names US-1502 FR4.1.
- [ ] **Step 7. Business logic, Red.** Create `tests/main/turnKind.test.js` with failing tests, one or more per rule: (a) FR2.1: three `/aidlc` turns then two free prompts give `aidlc` + active intent three times, then `free` with no reference twice; (b) FR2.2: a `/speckit-plan` turn gives `speckit` + active feature, also when the audit rule would match; (c) FR3: a turn without a command whose window holds an audit turn with the same session gives `aidlc`, rule `audit`, reference the audit's intent, while an audit turn with another session or outside the window does not; (d) FR4: a turn whose end `shard` is larger than its start gives `aidlc`, rule `shard`, reference `shardIntent`, and equal sizes or a missing size do not; (e) FR5: a free prompt after a turn that ended `waiting` with reason `question` keeps that turn's kind and reference, rule `carry`, while after a plain turn it is `free`; (f) FR1.1: when command and audit both match, the rule is `command`; (g) FR1.2: the same input gives deep-equal output twice and the input is not changed; (h) empty input gives `[]`. Record the failing output. (FR1–FR6)
- [ ] **Step 8. Business logic, Green.** Write `src/shared/turnKind.js` with `classifyTurns` and an exported `TURN_RULES` list, enough to pass. (FR1–FR6)
- [ ] **Step 9. Business logic, Refactor.** Tidy while green: one pass to group lines into turns, rule functions tried in order; header and doc comment name US-1502 and its requirements.
- [ ] **Step 10. Tooltip texts.** Add `turnKind.rule.command|audit|shard|carry|free` to `sv.json` and `en.json`, each naming its rule (for example "Decided by the command /aidlc" with an ICU placeholder for the command). Run `tests/main/i18nKeys.test.js`. (FR7)
- [ ] **Step 11. Cost check.** In `turnKind.test.js`, one test builds about 5 MB of journal lines plus audit turns and checks `classifyTurns` finishes under 100 ms. (NFR2)
- [ ] **Step 12. Lint and format.** `npx eslint` and `npx prettier --check` on the changed files. (NFR3)
- [ ] **Step 13. Docs and traceability.** Write `code-summary.md` and `traceability.json`; tick the US-1502 acceptance criteria that are met in the epic file. (US-1502 lifecycle)

## Story traceability

| Requirement | Steps |
|---|---|
| FR1, FR1.1, FR1.2 | 7, 8, 9 |
| FR2, FR2.1, FR2.2 | 7, 8 |
| FR3 | 7, 8 |
| FR4, FR4.1 | 3, 4, 5, 7, 8 |
| FR5 | 7, 8 |
| FR6 | 7, 8 |
| FR7 | 10 |
| NFR1 (no prompt text) | 4 (only a size is added), 7 |
| NFR2 (under 100 ms) | 11 |
| NFR3 (tests first, coverage, lint) | 2, 3, 7, 12 |
