# Code Generation Plan: US-0216 See which large files the agents read again and again

## Summary

- Builds: a lazy, paged "Large reads" section in the token view, fed by a new main-process reader of the main session's full `Read` calls
- Touches: new `src/main/largeReads.js`, `src/main/tokenHistory.js` (shared helper), `src/main/ipc.js`, `src/preload/index.js`, `src/renderer/TokenDetail.jsx`, `sv.json`/`en.json`, US-0216 in `docs/features/epic-02-cost-and-models.md`
- Tests: about 19 vitest tests: 8 unit (reader), 3 integration (IPC handler), 8 jsdom (section)

Source: `inception/requirements-analysis/requirements.md` (FR1–FR5, NFR1–NFR4). One story, US-0216; every step traces to it.

## Decisions

- A read's line count is the file's line count from the read's own record in the transcript (`toolUseResult.file.totalLines`, else `numLines`); its bytes are those of the text the agent got back (`toolUseResult.file.content`). Fallback when that record is missing: the `tool_result` text (string or text blocks) with its `N\t` line prefixes stripped. A truncated full read is still listed by the file's line count and costed by the bytes actually returned (FR1.3).
- Rows with `isSidechain` are skipped, so only the main session counts (FR2.3).
- For a live intent the last stage window stays open to now, so new reads show up (FR3.2).
- Main caches a finished intent's list in memory; a live one is read on every open. The renderer keeps no cache of its own (FR2.5, FR3.2).

## Steps

- [ ] Step 1 (NFR4): Verify the runner. `npx vitest run tests/main/tokenHistory.test.js tests/renderer/TokenDetail.test.jsx` is green before any change; record the targeted commands in `unit-test-instructions.md`.
- [ ] Step 2 (Reader, Red; FR1.1–FR1.5, FR2.1, FR2.2, FR3.2, FR4.1, NFR1, NFR2): new `tests/main/largeReads.test.js` with fixture JSONL transcripts in a temp `projectsDir`: a full read is counted; a read with `offset` or `limit` is not; 350 lines is left out, 351 listed; a read with no result is left out; reads of one file are grouped, tokens = round(bytes ÷ 4) × reads, sorted largest first; path shown relative inside the project root and absolute outside; a transcript outside `projectsDir` or missing gives `noTranscripts`; a finished intent is read once (cache), a live one again. Run and record the failure.
- [ ] Step 3 (Reader, Green): `src/main/largeReads.js` exports `loadLargeReads({ root, dirName, uuid, ledger, events, projectsDir, live })` → `{ state: 'noTranscripts' | 'none' | 'ok', rows: [{ path, shown, reads, tokens }] }`. `LARGE_LINES = 350`. Reuses `stageWindows` and `insideDir`; reads line by line and handles ENOENT/read errors like `readTranscriptCalls` (warn, skip).
- [ ] Step 4 (Reader, Refactor): move the session-file listing out of `loadTokenHistory` into an exported `transcriptFiles(ledger, uuid)` in `tokenHistory.js`, used by both modules; `tests/main/tokenHistory.test.js` stays green. `US-0216 FR…` header comment.
- [ ] Step 5 (IPC, Red; FR3.1, NFR1, NFR3): in `tests/main/ipc.test.js`, `tokens:largeReads`: an unknown intent gives `{ state: 'none', rows: [] }`; a known intent passes root, uuid, ledger, events and `live` to the reader; a thrown error is caught and logged. Record the failure.
- [ ] Step 6 (IPC, Green and Refactor): `tokens:largeReads (projectId, dirName, space)` beside `tokens:readings` in `src/main/ipc.js`, resolving the intent the same way (never a typed path); preload `getLargeReads`.
- [ ] Step 7 (Section, Red; FR2.3–FR2.5, FR4.1, FR4.2, FR5.2, NFR3): in `tests/renderer/TokenDetail.test.jsx`: nothing is fetched until the section is opened; a loading note while waiting; rows plus the estimate and main-session sentences; the no-transcripts sentence; the no-large-reads sentence; 45 rows make 3 pages and previous/next move between them (disabled at the ends) with "page X of Y"; reopening fetches again; a rejected call is logged and does not crash. Record the failure.
- [ ] Step 8 (Section, Green and Refactor): `LargeReads` in `TokenDetail.jsx`, a `token-detail-section` with `SectionHeading` and a `Pill` toggle (`aria-expanded`), rows in `token-detail-table lcars-rt`, notes through `token-detail-note`, 20 rows per page with `Pill` previous/next. LCARS classes already in `theme.css`; add one only if missing.
- [ ] Step 9 (FR5.1): keys `tokenDetail.largeReads.*` (title, show, hide, loading, estimate, mainOnly, noTranscripts, none, col.file, col.reads, col.tokens, prev, next, page `{page} of {pages}`) in `sv.json` and `en.json`; `tests/main/i18nKeys.test.js` green.
- [ ] Step 10 (NFR4): ESLint and Prettier on the changed files; targeted tests green. In `docs/features/epic-02-cost-and-models.md`, tick US-0216's met criteria and note the 350-line constant for US-0217.
- [x] Step 11 (Loop-back 1; FR5.2, NFR4): Red: `npx vitest run tests/renderer/noNativeTitle.test.jsx` fails on `TokenDetail.jsx` (native `title=` on the Large reads file cell). Green: show the full path through the app's `Tooltip.jsx` instead, with a test in `tests/renderer/TokenDetail.test.jsx` that the full path is still shown on hover or focus; no other change.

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
