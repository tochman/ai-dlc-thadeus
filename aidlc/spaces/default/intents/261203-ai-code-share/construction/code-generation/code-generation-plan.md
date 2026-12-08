# Code Generation Plan: US-1306 The AI share of delivered code

## Summary

- **Builds:** an opt-in "AI share" setting, a read-only reader that splits each merged PR's lines into agent, hand and mixed from Claude Code transcripts and opencode, and the split shown in the story, epic, release and Velocity views.
- **Touches:** `src/main/aiShare.js` (new), `src/main/git.js`, `src/main/settings.js`, `src/main/ipc.js`, `src/preload/index.js`, `StoryCost.jsx`, `CostPanel.jsx`, `VelocityView.jsx`, `ProjectSettingsView.jsx`, `sv.json`/`en.json`, feature docs.
- **Tests:** `tests/main/aiShare.test.js` (new), `tests/main/settings.test.js`, `tests/main/git.test.js`, renderer tests for the cost panels, Velocity and project settings; TDD, 80% line coverage.

## Design in brief

- **PRs (FR2):** one `git log main --first-parent --numstat --format=%H%x09%cI%x09%s` call. A PR is a subject with `(#NN)`; its story ID comes from the subject. No network.
- **Writes (FR3):** Claude Code transcripts under `~/.claude/projects/<encoded project root>*` (the prefix covers worktrees); `tool_use` blocks `Edit`, `Write`, `MultiEdit`, `NotebookEdit` give the file, time and model. Paths outside the project are ignored. opencode writes come from `opencodeActivityEvents` `toolEnd` events with `write` paths, the model from its messages. Codex and Kiro: "not read yet".
- **Span (FR3, assumption):** intent start (audit `WORKFLOW_STARTED`) to the merge; with no intent, 24 h before the merge, labelled "estimate". `ponytail:` branch commits are not looked up, since merged branches are deleted.
- **Class (FR4):** compare each file's last agent write with the squash commit's blob (one `git cat-file --batch` process). Write content equal to the blob, or the last Edit's `new_string` found in it → agent; agent wrote it but the blob differs → mixed; no agent write → hand. All lines of a file take its class; method "file level, from session transcripts".
- **No evidence (FR5, NFR5):** no transcript or DB in the span → "no evidence", left out of the share and counted. A read failure gives the same, plus a Swedish console log of the cause.
- **Cache (FR7, NFR1):** `.thadeus/ai-share.json` keyed by merge sha; only new merges are worked out. Nothing written to `aidlc/` or git.
- **Off (FR1, NFR2):** project setting `aiShare` (default `false`). While off, `project:aiShare` returns `{ off: true }` and reads nothing; the views show a line linking to the setting.

## Steps

1. [x] Project structure: create `src/main/aiShare.js` with the module header (`US-1306`) and empty exports; no new dependencies.
2. [x] Verify the runner: `npx vitest run tests/main/aiShare.test.js` (main project) and the renderer files by path; record the commands in `unit-test-instructions.md`.
3. [x] Data model, Red (US1.1): tests in `tests/main/settings.test.js` that `aiShare` defaults to `false`, keeps `true`, and drops non-booleans; tests in `tests/main/aiShare.test.js` for the cache shape (read empty, keyed by sha, a bad file reads as empty).
4. [x] Data model, Green: `aiShare` in `PROJECT_DEFAULTS` and `sanitizeProject`; `readCache`/`writeCache` in `aiShare.js` under `.thadeus/`.
5. [x] Data model, Refactor with the tests green.
6. [x] Repository, Red (US1.2, US1.5): tests for `parseMergedPrs` (PR number, story ID, files and lines from numstat, binary `-` lines as 0, non-PR commits skipped), `blobsAt` through injected exec, `claudeWrites` from fixture transcript lines (tools, model, time, cwd-relative paths, outside paths ignored, broken lines skipped) and `opencodeWrites` from activity events.
7. [x] Repository, Green: the readers in `aiShare.js`; `mergedPrLog` and `catFileBatch` in `git.js` with the header's allowed-command list extended.
8. [x] Repository, Refactor with the tests green.
9. [x] Business logic, Red (US1.2, US1.3, US1.4): tests for `classifyFile` (AC1.2.1–6: agent, hand, mixed, last Edit's `new_string` in the blob), the span (intent start, 24 h estimate), "no evidence" kept out of the share and counted (AC1.3.x), `rollUp` per PR, story, epic, release, ISO week and harness/model with Codex and Kiro as "not read yet" (AC1.4.x), and incremental update from the cache (FR7).
10. [x] Business logic, Green: `classifyFile`, `spanOf`, `prShare`, `rollUp`, `loadAiShare({ root, settings, exec, fs, now })`.
11. [x] Business logic, Refactor; NFR3 check in a test: 200 fixture PRs finish under 10 s.
12. [x] API, Red (US1.1): a test that the `project:aiShare` handler returns `{ off: true }` and calls no reader while the setting is off, and the rolled-up shape while on.
13. [x] API, Green: `project:aiShare` in `ipc.js` (copying the `project:savings` pattern), the preload bridge `aiShare(root)`.
14. [x] API, Refactor with the tests green.
15. [x] Frontend, Red (US1.1, US1.4, US1.5): renderer tests that the project settings toggle saves `aiShare`; that off shows the line linking to the setting; that the story view shows the split, AI share beside cost and its PR list; epic and release views show the split; the Velocity "AI share" section shows share by week, the share of PRs with agent work, the harness/model split and "not read yet" rows, and the "no evidence" count.
16. [x] Frontend, Green: toggle in `ProjectSettingsView.jsx`; split in `StoryCost.jsx`/`CostPanel.jsx`; section in `VelocityView.jsx`; every text through `t()` with keys in `sv.json` and `en.json`; LCARS styles; `data-testid` shaped `ai-share-<role>`.
17. [x] Frontend, Refactor with the tests green.
18. [x] Build configuration: none new; ESLint and Prettier pass on the touched files.
19. [x] Documentation and traceability: US-1306 to 🚧 in `docs/features/epic-13-insights.md` and `docs/FEATURES.md`; `code-summary.md` maps each file to FR1–FR7 and US1.1–US1.5.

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
