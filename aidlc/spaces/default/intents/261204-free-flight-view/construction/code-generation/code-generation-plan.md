# Code Generation Plan: US-1503 Free flight view

## Summary

- Builds: a Free flight view on the arm that lists the sessions with free turns, with their turns, files, commits and cost; file paths in the journal; a per-session token log for free turns; session titles; the "Neither, just free flight" choice
- Touches: `src/main/journal.js`, `src/main/agentAdapters.js`, `src/main/freeSessions.js` (new), `src/main/git.js`, `src/main/speckitTokens.js`, `src/main/projectService.js`, `src/main/ipc.js`, `src/preload` bridge, `src/main/projectFile.js`, `src/shared/frameworkViews.js`, `src/renderer/FreeFlightView.jsx` (new), `src/renderer/App.jsx`, `src/renderer/ProjectView.jsx`, `src/renderer/FrameworkChoice.jsx`, `src/shared/locales/{sv,en}.json`, the US-1503 feature docs
- Tests: about 35 tests, written first: `tests/main/freeSessions.test.js` (new), `journal.test.js`, `agentAdapters.test.js`, `git.test.js`, `speckitTokens.test.js`, `projectFile.test.js`, `tests/renderer/FreeFlightView.test.jsx` (new), `FrameworkChoice.test.jsx`, one Playwright test

Brownfield: the journal (US-1501) writes one file per session, and `classifyTurns` (US-1502) works out each turn's kind, but nothing reads the journal back yet. The Spec Kit token log (US-1409) already reads a turn's tokens at turn end.

## Design in short

- **Path field (FR2).** `path` joins the journal's allowed fields. The adapter turns a tool's `file_path` (Claude Code) or `filePath` (opencode) into a path relative to the project root, and drops it when it leads outside the root (FR2.1, NFR1).
- **Reader (FR1, FR3).** `listFreeSessions(root, {auditTurns, activeIntent, activeFeature, pulls, titles, costs, exec})` in `freeSessions.js` reads `.thadeus/journal/*.jsonl`, skips bad files and lines (FR1.3), runs `classifyTurns`, and keeps the sessions that have a free turn. Each session gets `{key, harness, sessionId, title, startMs, branch, turns, files, commits, cost}`. Files are the distinct paths (FR2.2). Commits come from `commitsBetween(root, firstHead, lastHead)` in `git.js` (`git log --format=%H%x09%s first..last`), with no call when the HEAD did not change (FR3.2). Each commit is matched to a merged pull request with the existing `matchPull` (FR3.1).
- **Cost (FR4).** In `ipc.js`, the turn-end hook that calls `speckitTokens.onTurn` for Spec Kit turns also handles free turns. It writes to `.thadeus/tokens/free-<harness>-<sessionId>.json` through the same writer (FR4.1). `loadCost` adds the `free-*` files to the project total, so free sessions + intents + Spec Kit features = the total (FR4.2).
- **Titles (FR5).** `.thadeus/sessions.json` maps `<harness>-<sessionId>` to a title. Read and written through two small functions in `freeSessions.js`. The default title is the start date and time plus the branch.
- **IPC (FR6).** `freeflight:list` and `freeflight:rename`. The view reloads its list when an `agent:activity` push arrives (throttled to one reload a second).
- **None (FR7).** `none` joins `FRAMEWORKS` in `projectFile.js`. `frameworkViews` shows no AI-DLC or Spec Kit views for it. FrameworkChoice gets a third button. Free flight is in every project's arm (FR7.1), and the journal setting saves with `none` (FR7.2).
- **View (FR8).** `FreeFlightView.jsx`: an LCARS list of sessions (title, start, branch, free turns, cost). Clicking a session opens its detail with the turns (kind, plus the rule's tooltip from `turnKind.rule.*`), the files (a click opens them in the editor with `useEditor().open`), and the commits (short hash, subject, a PR link when there is one). Rename is done in place. Every text goes through `t()`.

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

Layers that apply:
- Data: the `path` journal field and `framework: "none"`. There is no database.
- Repository: reading the journal, `commitsBetween`, titles and the free token log.
- Business logic: free sessions, files, commits matched to pull requests, and cost.
- IPC: these handlers are the app's endpoint layer.
- Frontend: the view and the choice.

## Steps

- [x] **Step 1. Story to 🚧.** US-1503 is set to 🚧 In progress for v0.4.0 in the epic file and `docs/FEATURES.md`. This was done at Requirements Analysis. (lifecycle)
- [x] **Step 2. Runner.** Check that the commands in `unit-test-instructions.md` run green as they stand. (NFR3)
- [x] **Step 3. Data, Red.** `journal.test.js`: an event with `path` keeps it, and an old line without one still reads. `agentAdapters.test.js`: a Claude Code `file_path` and an opencode `filePath` inside the root become a relative `path`, one outside the root (or with `..`) gives none, and no other tool input is kept. `projectFile.test.js`: `framework: "none"` validates and saves, and the journal setting saves with `none`. Record the failing output. (FR2, FR2.1, FR7, FR7.2, NFR1)
- [x] **Step 4. Data, Green.** Add `path` to FIELDS. Add the relative-path mapping in the adapters, given the root. Add `none` to FRAMEWORKS. (FR2, FR7)
- [x] **Step 5. Data, Refactor.** Tidy while green. Header comments name US-1503.
- [x] **Step 6. Repository, Red.** `git.test.js`: `commitsBetween` gives `[{hash, subject}]` for `a..b`, gives `[]` when they are equal or null, and gives `[]` when git fails. `freeSessions.test.js`: the journal files are read, and an unreadable file or a broken line is skipped while the rest still show. `readTitles`/`writeTitle` round-trip `.thadeus/sessions.json`. `speckitTokens.test.js`: a free turn writes `.thadeus/tokens/free-<harness>-<sessionId>.json`. (FR1.3, FR3, FR3.2, FR4, FR5)
- [x] **Step 7. Repository, Green.** Write `commitsBetween`, the journal reader, the titles functions and the free token file path. (FR1.3, FR3, FR4, FR5)
- [x] **Step 8. Repository, Refactor.** Tidy while green.
- [x] **Step 9. Business logic, Red.** `freeSessions.test.js`:
  - (a) FR1.1: three `/aidlc` turns and two free turns give one session with two free turns, and the `/aidlc` turns link to their intent.
  - (b) A session with no free turns is left out.
  - (c) FR2.2: distinct files are listed once.
  - (d) FR3.1: a commit matches its pull request, and with no pull-request data there is no link.
  - (e) FR4.1: cost counts only free turns.
  - (f) FR4.2: with recorded readings, the sum of free sessions, intents and features equals `loadCost`'s total.
  - (g) FR5: the default title is the date, time and branch, and a saved title wins.
  - (h) NFR2: 200 sessions with 5 MB in total are listed in under 500 ms, with git stubbed.
- [x] **Step 10. Business logic, Green.** Write `listFreeSessions`, and add the `free-*` token files to `loadCost`. (FR1, FR2.2, FR3.1, FR4, FR5)
- [x] **Step 11. Business logic, Refactor.** Tidy while green.
- [x] **Step 12. IPC, Red.** In the existing ipc tests, check that `freeflight:list` returns the sessions for the project, that `freeflight:rename` saves the title, that a free turn's end writes the free token log, and that a Spec Kit turn's end does not. (FR4.1, FR5, FR6)
- [x] **Step 13. IPC, Green.** Add the handlers, the turn-end hook for free turns and the preload bridge. (FR4, FR5, FR6)
- [x] **Step 14. IPC, Refactor.** Tidy while green.
- [x] **Step 15. Frontend, Red.** These are Swedish renderer tests. `FreeFlightView.test.jsx`:
  - The list shows the title, start, branch, free turns and cost.
  - The detail shows each turn's kind with its tooltip, the files and the commits.
  - Clicking a file calls the editor's `open`.
  - A commit with a pull request links to it, and one without shows no link.
  - Rename saves.
  - An activity push reloads the list.
  - An empty list shows its empty text.

  `FrameworkChoice.test.jsx`: the third option saves `none`. Also test that Free flight is on the arm for AI-DLC, Spec Kit and `none`. (FR1.1, FR1.2, FR2.2, FR3.1, FR5, FR6, FR7, FR7.1, FR8)
- [x] **Step 16. Frontend, Green.** Write `FreeFlightView.jsx` in the LCARS look. Add the arm block in `App.jsx`/`ProjectView.jsx`, the Neither option, and the `frameworkViews` entry for `none`. Add the `freeFlight.*` and `frameworkChoice.none` keys to `sv.json` and `en.json`, then run `i18nKeys.test.js`. (FR7, FR8)
- [x] **Step 17. Frontend, Refactor.** Tidy while green.
- [x] **Step 18. End-to-end.** A Playwright test opens `tests/fixtures/plain-folder`, picks Neither and sees the Free flight view. (NFR3)
- [x] **Step 19. Lint and format.** Run `npx eslint` and `npx prettier --check` on the changed files. (NFR3)
- [x] **Step 20. Docs and traceability.** Write `code-summary.md` and `traceability.json`, and tick the US-1503 acceptance criteria that are met. (lifecycle)

## Story traceability

| Requirement | Steps |
|---|---|
| FR1, FR1.1, FR1.2, FR1.3 | 6, 7, 9, 10, 15 |
| FR2, FR2.1, FR2.2 | 3, 4, 9, 10, 15 |
| FR3, FR3.1, FR3.2 | 6, 7, 9, 10, 15 |
| FR4, FR4.1, FR4.2 | 6, 7, 9, 10, 12, 13 |
| FR5 | 6, 7, 9, 12, 15 |
| FR6 | 12, 13, 15 |
| FR7, FR7.1, FR7.2 | 3, 4, 15, 16, 18 |
| FR8 | 15, 16 |
| NFR1 (privacy) | 3, 4 |
| NFR2 (under 500 ms) | 9 |
| NFR3 (tests first, coverage, lint) | 2, 3, 6, 9, 12, 15, 18, 19 |
