# EPIC-16: Worktrees — run agents in parallel without collisions, in every framework and harness

> Epic file — for an overview of all epics see [FEATURES.md](../FEATURES.md).

---

> Asked for 2026-12-04, after parallel Bolts kept running into the same four problems: conflicts that show only at merge time, runtime collisions between worktrees, slow or broken setup in each new worktree, and leftover worktrees nobody dares to remove. The design is [docs/plans/2026-12-04-worktree-layer-design.md](../plans/2026-12-04-worktree-layer-design.md). Thadeus adds its own layer around AI-DLC's Bolt lifecycle and never edits `.aidlc/`. The layer serves AI-DLC, Spec Kit and free flight alike, and every harness (Claude Code and opencode today, others later), because its core sits at the Git level: a `post-checkout` hook, a plain script and an env file.
>
> The stories follow the design's four phases, each shippable on its own: See (US-1601, US-1602), Prevent (US-1603, US-1604), Prepare (US-1605 to US-1607), and Assist (US-1610, US-1611). US-1608 and US-1609 bring worktrees to free flight and Spec Kit. Open questions from the design that touch a story are named in that story's notes.

**Stories:** US-1601–US-1611

**Status (2026-12-09):** 📋 US-1601–US-1604 planned, for v0.5.0 ([release plan](../releases/0.5.0.md)). 📋 US-1605–US-1607 planned, for v0.5.1 ([release plan](../releases/0.5.1.md)). 📋 US-1608–US-1611 planned, for v0.5.2 ([release plan](../releases/0.5.2.md)).

---

**Done for every story here:** "in the LCARS look" means the view uses the existing LCARS components and palette variables, with no new colours or one-off styles. "Through `t()` in Swedish and English" means every user-facing text has a key in both `sv.json` and `en.json`, checked by `tests/main/i18nKeys.test.js`.

## User Stories

**US-1601: A worktree inventory that says what is safe to remove** 📋 Planned, for v0.5.0
- As a **developer**, in order to **know which worktrees in a project are live, finished or forgotten**, I would like **THADEUS to list every worktree with its state and what removing it would lose**.
- **Epic:** EPIC-16
- **Priority:** High
- **Complexity:** Medium
- **Source:** Design, sections Stale worktrees and Phase 1
- **Acceptance Criteria:**
  - [ ] **Given** a project, **then** the inventory joins `git worktree list --porcelain` with the AI-DLC audit events and shows each AI-DLC Bolt in one state: Active (`BOLT_STARTED` with no merge or discard), Failed, preserved (`BOLT_FAILED` and the folder present), Merged, folder left (`WORKTREE_MERGED` but folder or branch remains), Parked (`WORKTREE_DISCARDED` with a parked ref), Orphan (see below) or Prunable (Git reports the path missing).
  - [ ] **Given** worktrees under `.claude/worktrees/` or `.worktrees/`, and THADEUS's own temporary planning worktrees, **then** they are listed in their own groups, not as Bolts.
  - [ ] Each row shows branch, age (since the worktree was created), disk size and the number of commits not merged into its target. A Bolt's target comes from its audit record; any other worktree is compared with `main`. Disk size is worked out in the background and shows "…" until ready.
  - [ ] **Given** a folder under `.aidlc/worktrees/` with no matching audit record, **then** it shows as Orphan and no action removes it automatically.
  - [ ] The inventory only reads: no git command it runs changes a ref, an index or a working tree (tested with a fake `exec` that refuses writing commands).
  - [ ] Tests in `tests/main/worktreeInventory.test.js` with audit and porcelain fixtures. Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-0507

**US-1602: Drift and conflict prediction for each worktree** 📋 Planned, for v0.5.0
- As a **developer**, in order to **see a merge conflict while it is still cheap to fix**, I would like **each open worktree to show how far behind its target it is and whether a merge would conflict**.
- **Epic:** EPIC-16
- **Priority:** High
- **Complexity:** Medium
- **Source:** Design, section Merge conflicts (Live drift)
- **Acceptance Criteria:**
  - [ ] **Given** an open worktree, **then** it shows the commits it is behind its target and turns amber when behind and red when a conflict is predicted, with the conflicting paths listed.
  - [ ] The prediction uses `git merge-tree --write-tree <target> <branch>` and touches no worktree or index. **Given** Git older than 2.38, **then** only the behind count shows, with the reason.
  - [ ] **Given** a new commit on the target or in the worktree, **then** the prediction updates within five seconds.
  - [ ] The prediction covers committed work only, and the view says so when the worktree has uncommitted changes. **Given** `git merge-tree` fails, **then** the row shows the behind count and the error, never a green state.
  - [ ] Tests with a temporary repository that build a clean merge, a behind but clean branch and a real conflict. Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1601

**US-1603: Overlap check at Units Generation** 📋 Planned, for v0.5.0
- As a **developer**, in order to **keep units that touch the same files out of the same parallel batch**, I would like **THADEUS to flag likely overlap between units at Units Generation and offer a dependency edge between them**.
- **Epic:** EPIC-16
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** Design, section Merge conflicts (Overlap preflight) and Findings from the code
- **Background:** AI-DLC builds batches from `depends_on` in `inception/units-generation/unit-of-work-dependency.md`, cached as `bolt_dag`, and never from an approval answer. The dependency file is the lever.
- **Acceptance Criteria:**
  - [ ] **Given** an intent at Units Generation, **then** THADEUS extracts the files (backticked paths) and components (the component headings in `components.md`) each unit names in `unit-of-work.md` and `components.md` and shows pairs of units that share any of them and have no edge between them, on the unit graph.
  - [ ] **When** I choose to separate two units, **then** the agent tab holds a request to add the `depends_on` edge, not submitted. THADEUS never edits the dependency file itself.
  - [ ] The check is marked as a heuristic in the UI, with the shared names as its evidence.
  - [ ] Tests with the unit documents of two recorded intents in this repository as fixtures, each stating the expected pairs. Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-0507

**US-1604: Overlap warning at worktree Plan Approval** 📋 Planned, for v0.5.0
- As a **developer**, in order to **redirect a unit before its code is written**, I would like **THADEUS to compare the code generation plans of running Bolts and warn me when two plan to change the same files**.
- **Epic:** EPIC-16
- **Priority:** High
- **Complexity:** Medium
- **Source:** Design, section Merge conflicts (Overlap preflight)
- **Acceptance Criteria:**
  - [ ] **Given** two running Bolts (Active in US-1601) whose code generation plans (`construction/<unit>/code-generation/` in each Bolt's worktree) list the same file, **when** either waits for Plan Approval, **then** the approval dialog names the other Bolt and the shared files.
  - [ ] **Given** a shared file on the merge magnet list (lockfiles, i18n catalogues, `FEATURES.md` and the project's own additions), **then** the warning says so and points to the worktree rule block (US-1607).
  - [ ] The warning informs and never blocks the approval.
  - [ ] Tests in `tests/main/planOverlap.test.js` with plan fixtures. Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1601, US-0507

**US-1605: Set up every new worktree from a recipe, through Git's own hook** 📋 Planned, for v0.5.1
- As a **developer**, in order to **have a new worktree ready to build and test within a minute, whoever created it**, I would like **THADEUS to install a `post-checkout` hook that sets up each new worktree from a recipe the project commits**.
- **Epic:** EPIC-16
- **Priority:** High
- **Complexity:** Large
- **Source:** Design, sections Setup and Findings from the code
- **Acceptance Criteria:**
  - [ ] **Given** `.thadeus/worktree.json` with `copy`, `install` and `after`, **when** any tool runs `git worktree add`, **then** the hook allocates a slot (the lowest free number, recorded in the main checkout's `.git/thadeus-slots.json`), writes `.cache/thadeus/worktree.env` with the slot number, copies the listed files into `.cache/thadeus/env/`, and starts the install and after steps detached, logging to `.cache/thadeus/setup.log`.
  - [ ] **Given** an ordinary branch switch (a previous HEAD that is not all zeros), **then** the hook does nothing.
  - [ ] **Given** one of THADEUS's own temporary planning worktrees, **then** the hook does nothing.
  - [ ] `.thadeus/hooks/worktree-setup.sh --wait` returns when setup is done, at once when it already is, and with the log's tail and a non-zero exit when it failed. Two runs never overlap.
  - [ ] Nothing is written outside `.cache/thadeus/` in the worktree, so AI-DLC's source fingerprint and approvals are untouched (a test runs the hook in a Bolt fixture and compares the fingerprint inputs before and after).
  - [ ] **Given** an existing `post-checkout` hook or a `core.hooksPath` set by a tool such as Husky, **then** THADEUS chains to it, calls the existing hook first, and shows the change as a preview before installing.
  - [ ] **Given** a worktree created by AI-DLC, by Claude Code and by a plain `git worktree add` in a shell, **then** all three are set up the same way (tested with a temporary repository).
  - [ ] Every text through `t()` in Swedish and English, in the LCARS look.
- **Notes:** The user story's "within a minute" is a goal, not a criterion: install time depends on the project. Decide before this story starts: whether the hook should also skip other app-owned worktrees. US-1607 adds ports and databases on top of the slot this story allocates.
- **Dependencies:** US-1601

**US-1606: Keep build output out of AI-DLC's source fingerprint** 📋 Planned, for v0.5.1
- As a **developer**, in order to **build and test inside a Bolt without invalidating its approvals**, I would like **this repository's build output to be excluded from AI-DLC's source fingerprint**.
- **Epic:** EPIC-16
- **Priority:** Medium
- **Complexity:** Small
- **Source:** Design, Findings from the code
- **Background:** The fingerprint walk does not read `.gitignore`. It skips fixed names and the excludes in `.aidlc-source-paths.json`, and electron-vite's `out/` is neither.
- **Acceptance Criteria:**
  - [ ] **Given** `.aidlc-source-paths.json` with `out` in its excludes, **when** a build runs inside a Bolt after its review, **then** the review receipt stays current.
  - [ ] **Given** a project opened in THADEUS with a build output folder (`out/`, `dist/` or `build/` present and listed in `.gitignore`) that is not excluded, **then** the worktree view offers to add it, with a preview of the file change.
- **Dependencies:** none

**US-1607: Runtime slots, a port map and the worktree rules for agents** 📋 Planned, for v0.5.1
- As a **developer**, in order to **run dev servers, databases and tests in several worktrees at once**, I would like **each worktree to get its own ports and resources, and every agent to be told how to use them**.
- **Epic:** EPIC-16
- **Priority:** High
- **Complexity:** Medium
- **Source:** Design, sections Runtime collisions and Merge conflicts (Merge magnets)
- **Acceptance Criteria:**
  - [ ] **Given** `ports` and `databases` in `.thadeus/worktree.json`, **then** slot N (from US-1605) gets each base port plus 10 × N and each database name suffixed `_sN`, written to `.cache/thadeus/worktree.env`. Slots are reused when a worktree is removed. There are at most 20 slots; **given** all are taken, **then** the setup log says so and no env file is written.
  - [ ] **Given** live worktrees, **then** a port map beside the inventory shows each worktree's ports and marks a port still listening (checked with `lsof`) that belongs to a worktree that is merged or gone, or to a process outside any worktree.
  - [ ] **When** I turn the worktree rules on, **then** THADEUS writes a marked block, after a preview, into each space's `project.md` for AI-DLC, into the constitution for Spec Kit, and into the harness rules file for free flight. The block tells agents to run the setup script with `--wait`, load the env file, and leave merge magnets for one integration step.
  - [ ] The marked block follows the cost rule pack's rules: writes only between its markers, atomically, and only when the file still reads as previewed.
  - [ ] Tests in `tests/main/worktreeSlots.test.js` and `tests/main/worktreeRules.test.js`. Every text through `t()` in Swedish and English, in the LCARS look.
- **Notes:** Decide before this story starts: which base ports and databases each active project needs.
- **Dependencies:** US-1605, US-0212

**US-1608: Open an agent tab in any worktree, for free flight** 📋 Planned, for v0.5.2
- As a **developer**, in order to **give an agent a free task while another agent works in the main checkout**, I would like **to open an agent tab in a new or existing worktree, with the journal recording where each turn ran**.
- **Epic:** EPIC-16
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** Design, section Spec Kit, free flight and harnesses
- **Acceptance Criteria:**
  - [ ] **When** I open an agent tab, **then** I can choose the main checkout, an existing worktree or a new one, and the harness (Claude Code or opencode) starts in that folder.
  - [ ] **Given** a free task started while another tab has a turn running in the main checkout, **then** THADEUS offers a new worktree for it once; declining starts the task in the main checkout with no further prompt.
  - [ ] **Given** a turn in a worktree, **then** its journal lines carry the worktree path beside `HEAD`, branch and dirty state, and free flight lists the worktree with the session.
  - [ ] **Given** opencode, **then** the worktree path reaches its session as `cwd`, so AI-DLC's opencode adapter sees the right project folder.
  - [ ] A new harness needs only to start in the chosen folder: no harness specific code in the worktree layer (checked by a test that runs the flow with a fake harness).
  - [ ] Every text through `t()` in Swedish and English, in the LCARS look.
- **Notes:** Out of scope: merging such a worktree back. The person merges it as any branch; a later story may add help.
- **Dependencies:** US-1501, US-1502, US-1605

**US-1609: Spec Kit features across worktrees** 📋 Planned, for v0.5.2
- As a **developer**, in order to **work on two Spec Kit features at once**, I would like **THADEUS to show features in every worktree and to start a feature in a new worktree**.
- **Epic:** EPIC-16
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** Design, section Spec Kit, free flight and harnesses
- **Acceptance Criteria:**
  - [ ] **Given** a feature whose `specs/<feature>/` and `.specify/feature.json` live in a worktree, **then** the Specs view lists it with the worktree it lives in, and its tasks update live.
  - [ ] **When** I start a feature in a new worktree, **then** THADEUS creates the worktree, opens an agent tab there and types `/speckit-specify` into it, not submitted.
  - [ ] **Given** the same feature in the main checkout and in a worktree, **then** it is listed once, marked with both places.
  - [ ] Tests extend the Spec Kit feature tests with a worktree fixture. Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1401, US-1605, US-1608

**US-1610: Merge order and a rebase prompt after each merge** 📋 Planned, for v0.5.2
- As a **developer**, in order to **merge a batch of Bolts with as few conflicts as possible**, I would like **THADEUS to suggest which Bolt to merge next and to help an agent rebase a Bolt that now conflicts**.
- **Epic:** EPIC-16
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** Design, section Merge conflicts (Merge order)
- **Acceptance Criteria:**
  - [ ] **Given** a `WORKTREE_MERGED` event, **then** THADEUS recomputes drift for the remaining Bolts and, in the inventory, marks one as the suggested next merge: no predicted conflict first, then fewest commits behind, then the oldest. **Given** every remaining Bolt conflicts, **then** none is suggested and the view says so.
  - [ ] **Given** a Bolt that now conflicts, **then** THADEUS offers a request for the agent to rebase it onto the target inside its own worktree, typed into the agent tab and not submitted.
  - [ ] THADEUS never merges or rebases by itself; merges still run through AI-DLC.
  - [ ] Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1602

**US-1611: Clean up worktrees through AI-DLC from the inventory** 📋 Planned, for v0.5.2
- As a **developer**, in order to **remove finished worktrees without fear**, I would like **to discard, purge or prune them from the inventory, through the framework's own commands**.
- **Epic:** EPIC-16
- **Priority:** Medium
- **Complexity:** Small
- **Source:** Design, sections Stale worktrees and Phase 4
- **Acceptance Criteria:**
  - [ ] **Given** a Bolt that is merged with its folder left, or parked past an age I set per project in Configuration (default 14 days), **then** the inventory offers Purge, which runs `aidlc engine worktree purge` after a preview naming the folder, branch and unmerged commits.
  - [ ] **Given** a Prunable entry, **then** the inventory offers `git worktree prune`.
  - [ ] **Given** an Orphan, **then** no removal is offered, only the folder in the editor and an explanation.
  - [ ] No action uses `rm` or `git worktree remove` on a Bolt (tested with a fake `exec`).
  - [ ] Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1601
