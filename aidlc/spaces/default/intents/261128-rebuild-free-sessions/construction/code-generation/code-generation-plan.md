# Code Generation Plan — US-1504: Rebuild free sessions from agent transcripts

## Summary

- Builds: a transcript backfill that rebuilds missing free sessions into the journal, kept current by a watcher, with a "rebuilt" mark in Free flight
- Touches: new `src/main/journalBackfill.js`; `src/main/ipc.js`, `src/main/freeSessions.js`, `src/renderer/FreeFlightView.jsx`, `src/renderer/i18n/{sv,en}.json`, the US-1504 story text
- Tests: about 22 new tests: 14 unit tests in `tests/main/journalBackfill.test.js` with transcript fixtures, 2 in the free-session list tests, 3 renderer tests, 3 for opencode (or for the "not available" path)

Methodology: TDD (Red → Green → Refactor per behaviour). Brownfield; no new dependencies.

## Steps

- [x] **Step 1 — Runner check.** Run `npx vitest run tests/main/journal.test.js` and confirm it passes. This is the command shape for every test step below. (NFR4)
- [x] **Step 2 — opencode spike.** Use `src/main/opencodeDb.js` to read this machine's `opencode.db` read-only. Check whether sessions outside the app give the turns, tool calls and subagents FR1.1 needs. Write the result under US-1504 in `docs/features/epic-15-free-flight.md` as "Spike result (date)". It decides which branch Step 11 takes. (FR7.1)
- [x] **Step 3 — Fixtures.** Add these under `tests/fixtures/transcripts/claude/`: `plain.jsonl` (2 turns, tool calls, 1 subagent, prompt and message text), `slash.jsonl` (a leading `/speckit-plan` command), `grown.jsonl` plus a longer copy, `broken.jsonl` (cut off in the middle of a line, plus a bad JSON line), and a decoy transcript in another project's folder. (FR1, FR4, FR5, NFR1)
- [x] **Step 4 — Red/Green: transcript folder and boundary.** `transcriptDirOf(root, projectsDir)` gives the project's Claude folder: the root path with every non-alphanumeric character turned into `-`. `listTranscripts(dir)` lists `*.jsonl` files and refuses links and anything that `insideDir` (in `contextSize.js`) rejects. Tests: the right folder, the decoy is never opened, a symlink is refused. (NFR1)
- [x] **Step 5 — Red/Green: transcript to journal lines.** `linesOfTranscript(text, {sessionId})` maps user prompts, assistant tool_use/tool_result pairs and Task subagents to the event names `createJournal` already writes. It adds turn numbers, the leading slash command only, and `rebuilt: true` on every line. Tests: the turn, tool and subagent counts match `plain.jsonl`; no prompt, tool input or message text appears anywhere in the output (the same assertion as `journalPrivacy.test.js`); the slash command is kept with its text dropped; a turn with no command has no `command` field. (FR1.1, FR1.2, FR1.3)
- [x] **Step 6 — Red/Green: skip and refresh.** `planBackfill({transcripts, journalFiles, index})` returns the sessions to rebuild. It skips a session that has a hook journal (`claude-<id>.jsonl` with no `rebuilt` mark). It skips an unchanged transcript, judged by size and mtime alone, without reading it. It rebuilds a grown transcript. Tests: one test per case, plus a test that a stat-only rescan of 500 fake entries reads no contents and finishes in under 1 s. (FR4.1, FR4.2, NFR3)
- [x] **Step 7 — Red/Green: safe replace.** `rebuildSession(...)` parses the whole transcript first, writes `claude-<id>.jsonl.tmp`, then renames it over the old file. On a read or parse failure it keeps the last good file and records `{key, error}` for the view. The 5 MB cap applies and writes a `capped` line, as `journal.js` does. Tests: a broken transcript keeps the old journal and returns an error; a successful rebuild replaces it; the cap is honoured. (FR5.1, FR5.2, FR3.1)
- [x] **Step 8 — Red/Green: scan on open and on change.** `createBackfill({root, projectsDir, watch, onUpdate})`: `start()` runs one full pass over all history (no age limit) after the project opens, on a deferred tick, in async chunks that yield to the event loop. It then watches the transcript folder with `watchFiles` (in `watcher.js`) and rebuilds only the changed session. `onUpdate` tells the renderer to refresh its list. Tests use a fake watcher and a fake clock: the first pass covers every fixture, and a grown file triggers exactly one rebuild and one `onUpdate`. (FR2.1, FR2.2, FR3.1, NFR2)
- [x] **Step 9 — Red/Green: list and classification.** In `src/main/freeSessions.js`, a journal whose lines carry `rebuilt` gives its session `rebuilt: true` and any backfill `error`. Rebuilt turns go through `classifyTurns` unchanged, so framework turns are still not free. Tests: 2, in the existing free-session tests. (FR6.1, FR5.2)
- [x] **Step 10 — Wire up.** In `ipc.js`, start one backfill per project on open (next to `journalOf`), with `projectsDir: CLAUDE_PROJECTS`. Close it on project close and on quit. Send `freeflight:changed` on `onUpdate`. (FR2, NFR2)
- [x] **Step 11 — opencode.** Spike usable: Red/Green `linesOfOpencodeSession` from `opencodeDb.js` rows, with the same privacy and skip tests as Steps 5–6. Spike not usable: Red/Green a `sources` entry `{harness: 'opencode', available: false, reason}`. Either way, any other harness gets `{available: false, reason}`. Tests: 3. (FR7.2, FR7.3)
- [x] **Step 12 — Red/Green: the view.** In `FreeFlightView.jsx`: a "rebuilt" LCARS badge in the list row and the detail, an error line for a session whose rebuild failed, and a line naming any source that is not available, with its reason. All of it uses existing LCARS components and palette variables, has `data-testid` values (`free-flight-rebuilt-badge`, `free-flight-rebuild-error`, `free-flight-source-unavailable`), and listens for `freeflight:changed`. Renderer tests in Swedish: 3. (FR6.2, FR5.2, FR7.2, FR2.2)
- [x] **Step 13 — Texts.** Add the keys `freeFlight.rebuilt`, `freeFlight.rebuiltTitle`, `freeFlight.rebuildError` and `freeFlight.sourceUnavailable` (ICU placeholders) to both `sv.json` and `en.json`. `tests/main/i18nKeys.test.js` stays green. (NFR4)
- [x] **Step 14 — Refactor.** Remove duplicated code: reuse `pick`/field rules from `journal.js` where possible (export them), and add header comments with story and requirement IDs. Every story test passes, and ESLint and Prettier are clean on the changed files. (NFR4)

## Traceability

| Requirement | Steps |
|---|---|
| FR1.1–FR1.3 | 3, 5 |
| FR2.1–FR2.2 | 8, 10, 12 |
| FR3.1 | 7, 8 |
| FR4.1–FR4.2 | 3, 6 |
| FR5.1–FR5.2 | 3, 7, 9, 12 |
| FR6.1–FR6.2 | 9, 12 |
| FR7.1–FR7.3 | 2, 11, 12 |
| NFR1 | 3, 4 |
| NFR2 | 8, 10 |
| NFR3 | 6 |
| NFR4 | 1, 13, 14 |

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
