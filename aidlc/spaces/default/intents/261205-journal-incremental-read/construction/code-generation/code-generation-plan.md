# Code Generation Plan: US-0081, Free flight reads only new journal lines

Zero-Unit work. Source: `inception/requirements-analysis/requirements.md`. Methodology: TDD (team Testing Contract).

## Summary

All changes are in `src/main/freeSessions.js`, its tests in `tests/main/freeSessions.test.js`, and two call sites in `src/main/ipc.js`. A module-level cache, keyed by project root, holds per journal file `{ino, mtimeMs, size, lines}`. Here `size` is the byte offset after the last complete line, and `lines` are compact journal lines. `readJournals` and `lastTurnFree` both read through it. The cache is saved per project to `<userData>/free-flight/<sha1 of root>.json`. No new file in `src`, no new dependency, and the journal writer and `classifyTurns` stay unchanged.

**One change from the requirements (FR5):** `lastTurnFree` does not get a separate record from the journal writer. It uses the same cache for that one file, which reads only the bytes the turn just added. After a restart, the saved index gives the offset. This meets FR5's aim, never reading a whole session file at a turn end, with one mechanism instead of two, and it makes FR5.2's 256 KB tail read unnecessary.

## Steps

- [x] **Step 1: Runner ready.** Check that `npx vitest run tests/main/freeSessions.test.js` runs in the `main` project and passes before any change. (NFR3)
- [x] **Step 2: Compact lines, Red.** Tests for `compactLine(line)`. It keeps only the fields that `classifyTurns` (`src/shared/turnKind.js`, its RULES and `groupTurns`) and `listFreeSessions` read, and drops the rest (for example a long `output`). `classifyTurns` over the compact lines gives the same result as over the full lines, both for the existing fixtures and for one with a 1 MB tool output. (FR2.1, FR2.2)
- [x] **Step 3: Compact lines, Green, then Refactor.** The kept fields are one constant list, named in a comment as tied to `turnKind.js`.
- [x] **Step 4: Incremental read, Red.** Tests on a temp folder, with reads counted through `vi.spyOn` on `node:fs` promises (`open` and `readFile`). (FR1.1–FR1.3, FR2.3, NFR1)
  - A second `readJournals` with no change reads no file content.
  - After an append, only the new bytes are read, and the session gets the new lines.
  - A last line with no newline is held back until it is complete.
  - A shorter or replaced file (new inode) is read whole again.
  - A deleted file drops its session.
  - A broken line is skipped with a log line.
  - Two roots keep separate caches.
- [x] **Step 5: Incremental read, Green, then Refactor.** `fs.stat` each `.jsonl`, then `fs.open` and read from `size` to the end. Partial last line: advance `size` only to the last `\n`. Key and path checks stay as today. The cache lives until the app quits. (FR4.1)
- [x] **Step 6: Saved index, Red.** Tests for `readJournals(root, { indexDir })`. (FR3.1–FR3.4)
  - After a load, the index file exists in `indexDir`, not under the root.
  - A fresh module cache (`vi.resetModules`) with the index reads only bytes added since.
  - A broken, missing or wrong-`version` index leads to a whole read and a rewrite, with a log line for a broken one.
  - A load with no change does not write the index.
  - Without `indexDir`, nothing is saved, so existing callers and tests are unchanged.
- [x] **Step 7: Saved index, Green, then Refactor.** One JSON file `{version: 1, files: {[name]: {ino, mtimeMs, size, lines}}}`, written with `writeAtomic` after a load that read something. `indexDir` is created with `mkdir -p`. A write failure is logged and the list still returns.
- [x] **Step 8: Last turn, Red.** Tests for `lastTurnFree`. Its results are the same as today. A second call after an append reads only the new bytes. With an index after a restart, it reads only bytes added since. (FR5)
- [x] **Step 9: Last turn, Green, then Refactor.** `lastTurnFree` takes the session's lines from the cache for that one file.
- [x] **Step 10: Wire it in.** In `src/main/ipc.js`, `freeflight:list` and the turn-end handler pass `indexDir: path.join(userData, 'free-flight')`. Run the existing `freeSessions` and IPC tests, unchanged. Also run the 200-session timing test. (FR3.2, FR2.2, NFR3)
- [x] **Step 11: Measure.** Close every other app copy, then run `npm run perf`. In `code-summary.md`, note `memoryViewFreeflightMain − memoryStartMain` against the baseline's 65 MB. The target is under 50 MB. The baseline file is not rewritten. (NFR2)
- [x] **Step 12: Docs and traceability.** Header and doc comments name `US-0081` with FR IDs. Add a `ponytail:` note on the cache: it never shrinks while the app runs, the ceiling is about one summary per journal file, and dropping a root's entry on project close is the upgrade. Write `code-summary.md` and `traceability.json`. Run ESLint and Prettier on the changed files. (NFR4)

## Loop-back 1: repair after Build and Test

Build and Test found three problems. The timing test failed under the full suite (0.5–2.7 s), the IPC turn-end test failed in 2 of 3 runs, and opening Free flight raised memory by 113 MB. Steps 1–12 stay as built. The steps below change how much the cache keeps and when it does file work. Details are in `construction/build-and-test/test-results.md`.

- [x] **Step 13: Session summary, Red.** Tests showing the cache keeps per session only a summary, not every compact line. (FR2.1, NFR2)
  - Each turn is reduced to the lines some RULE in `turnKind.js` matches on.
  - The rest are counted, not kept.
  - The list fields (`files`, the first and last `git.head`, `branch`, `startMs`) are kept as running values.
  - A 2,000-line session with 3 turns keeps no more than a few lines per turn.
  - `classifyTurns` over the summary gives the same kinds as over the full lines, for every existing fixture.
  - The last turn stays open, so lines appended later join it correctly.
- [x] **Step 14: Session summary, Green, then Refactor.** `readJournals` returns the summary's lines, and `listFreeSessions` uses the running values, with no change to its output. The saved index stores the summary (`version: 2`), so an older index is read whole once.
- [x] **Step 15: Less file work, Red.** Tests for two behaviours. (FR1.1, FR5, NFR3)
  - A file not yet in the cache is read with one `readFile` call, not `open` and `read`.
  - `lastTurnFree` never writes the index.
- [x] **Step 16: Less file work, Green, then Refactor.** The index is saved only from `readJournals` (the list). The turn-end path only reads.
- [ ] **Step 17: Check under load.** Run the full suite (`npx vitest run tests/ --coverage`) twice. Both the 200-session timing test and the IPC turn-end test pass in both runs. Do not loosen either test. (NFR3)
- [x] **Step 18: Measure again.** Close every other app copy, then run `npm run perf`. Note the Free flight memory figure in `code-summary.md` against the target of under 50 MB. (NFR2)
- [x] **Step 19: Docs.** Update the comments, the `ponytail:` note, `code-summary.md` and `traceability.json`. Run ESLint and Prettier.

## Traceability

| Requirement | Steps |
|---|---|
| FR1.1–FR1.3 | 4, 5 |
| FR2.1–FR2.3 | 2, 3, 4, 10 |
| FR3.1–FR3.4 | 6, 7, 10 |
| FR4.1 | 5, 12 |
| FR5.1–FR5.2 | 8, 9 |
| NFR1 | 4 |
| NFR2 | 11 |
| NFR3 | 1, 10 |
| NFR4 | 12 |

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
