# Thadeus worktree layer: design proposal

4 December 2026 · Thomas Ochman

## Summary

Thadeus should add its own worktree layer around AI-DLC's Bolt lifecycle and leave the vendored framework untouched. Today four problems recur when Bolts run in parallel: conflicts that surface only at merge time, runtime collisions between worktrees, slow or broken setup in each new worktree, and leftover worktrees that nobody dares to remove.

The layer has four parts, one per problem: an overlap preflight with live drift checks, a runtime isolation contract, a bootstrap recipe, and a worktree inventory with safe cleanup. It uses two channels Thadeus already relies on. The first is a marked rule block in each space's `project.md`, the pattern the cost rule pack established. The second is Thadeus's own main process, which already watches `.aidlc/worktrees/` and reads the audit log.

The layer must serve every way Thadeus works, not only AI-DLC: Spec Kit projects, free flight sessions, and every harness, today Claude Code and opencode and later others. That pushes the core of the design down to Git itself, which all of them share.

The proposal starts read only and earns the right to act: inventory and drift first, preflight second, runtime and setup third, merge assistance last.

## Current state

Three kinds of worktree touch a Thadeus project, and Thadeus controls only one of them.

| Kind | Created by | Location | Thadeus today |
| --- | --- | --- | --- |
| Bolt worktrees | AI-DLC swarm (`aidlc-worktree.ts`, `aidlc-swarm.ts`) | `.aidlc/worktrees/bolt-<id8>_<slug>` | Watches the folder for unit plans and progress (`watcher.js`, `agentProgress.js`); no say in setup, isolation or merge |
| Planning worktrees | Thadeus (`planningSync.js`, `thadeusSync.js`) | The app's data folder, temporary | Owns the full lifecycle; removed after each commit, `git worktree prune` before each add |
| Claude Code worktrees | Claude Code | `.claude/worktrees/<name>` or `.worktrees/<name>` | Strips the prefix when sharing AI code (`aiShare.js`) |

The Bolt worktrees are where the pain lives. AI-DLC already does a lot there: each Bolt gets its own branch, merges run through `aidlc engine worktree merge` with a squash, merge or rebase strategy, and a failed Bolt preserves its worktree for retry, skip or abort. Every step is written audit first (`WORKTREE_CREATED`, `BOLT_STARTED`, `WORKTREE_MERGED`, `WORKTREE_DISCARDED`), and a landing is refused when it writes outside the unit's claimed paths.

What the framework does not do is look across Bolts. It does not predict that two units will collide, it does not prepare a worktree to run, it does not separate ports or databases, and its `list` and `purge` commands are only reachable from the terminal. Anything we change in `.aidlc/` is overwritten by the next AI-DLC update.

## Design principles

1. **Never edit `.aidlc/`.** Thadeus changes behaviour through its own code, its own Git hook and marked blocks in memory files. When it needs a framework action such as discard or purge, it calls `aidlc engine worktree`, never `rm` or a raw `git worktree remove`.
2. **The audit log is the source of truth for Bolts.** Every state Thadeus shows for a Bolt is derived from audit events joined with `git worktree list --porcelain`, not from folder names alone.
3. **Hands on, not hands off.** Thadeus predicts, warns and prepares; the person decides. Every write is shown as a preview first, the way the cost rule pack and hook installation already work.
4. **Framework and harness neutral.** AI-DLC, Spec Kit and free flight must all benefit, and so must Claude Code, opencode and harnesses added later. The setup and isolation contract therefore lives at the Git level, in a `post-checkout` hook and a plain script, with framework memory and harness rules files only as the channel that tells agents about it.
5. **Read only first.** Each phase ships something useful before the next one gains the right to change anything.

## Merge conflicts

Conflicts should be visible before the swarm forks and while Bolts run, not first at merge time. Worktrees parallelize branches, not agents, so the real fix is better batch decomposition; Thadeus can make that visible.

**Overlap preflight.** AI-DLC forms batches from the `depends_on` lists in each intent's `inception/units-generation/unit-of-work-dependency.md`, cached as `bolt_dag` in `runtime-graph.json`. The engine follows that DAG and never takes batch order from an approval answer, so the lever is the dependency file. Thadeus checks overlap twice. At Units Generation it extracts the files and components each unit names in `unit-of-work.md` and `components.md`, flags likely overlap between units with no edge between them, and offers to add a `depends_on` edge before Construction starts. That check is heuristic, since unit documents name files loosely. The precise check comes at each Bolt's worktree Plan Approval, when every unit's code generation plan lists its files: Thadeus compares the plans across running Bolts and warns before any code is generated, while redirecting is still cheap.

**Merge magnets.** Some files collide in almost every parallel run: `package-lock.json`, i18n catalogues, route tables, barrel `index.js` files, `FEATURES.md`. A worktree rule block in `project.md` tells agents to list dependency and catalogue changes in their unit summary instead of editing those files directly, and to leave them for one integration step after the batch merges.

**Live drift.** For each open Bolt, Thadeus shows how many commits it is behind its target and whether a merge would conflict. The prediction uses `git merge-tree --write-tree <target> <bolt-branch>` (Git 2.38 or later), which computes the merge result without touching any worktree or index. A Bolt turns amber when it falls behind and red when a real conflict is predicted, with the conflicting paths listed.

**Merge order.** After each `WORKTREE_MERGED`, Thadeus recomputes drift for the remaining Bolts and suggests merging the cleanest one next. Where a Bolt now conflicts, it offers a prompt for the agent to rebase that Bolt onto the target inside its own worktree before the merge runs, so the conflict is resolved by the agent with full context rather than by the merge tool.

## Runtime collisions

Worktrees isolate files, not processes, so every Bolt needs its own slot for anything that runs. Thadeus assigns each live Bolt a slot number from 1 upwards, recorded in its own data folder and keyed by Bolt name, and derives everything else from it.

| Resource | Rule per slot N | Example, slot 2 |
| --- | --- | --- |
| Dev server and API ports | base port + 10 × N | 5173 becomes 5193 |
| Database or schema | name suffixed with the slot | `app_dev_s2` |
| Temp and cache folders | under the worktree, ignored by Git | `.tmp/` inside the Bolt |
| Electron user data | `--user-data-dir` per slot | separate profile per Bolt |

The slot values are written to `.cache/thadeus/worktree.env` inside the worktree, and agents are told to load it before starting servers or tests. The folder is deliberate: AI-DLC's source fingerprint skips `.cache/` by name, so these files never disturb a Bolt's approvals or reviews (see Findings from the code). Each project declares its base ports and resources once in `.thadeus/worktree.json`, so the rule stays generic. Thadeus shows a port map beside the worktrees, which also makes a stray dev server from a finished one easy to spot.

## Setup

A new worktree should be ready to build and test within a minute, whoever created it. The trigger is Git's own `post-checkout` hook, which Git runs after every `git worktree add` with an all zero previous HEAD. AI-DLC's `aidlc-worktree create` calls plain `git worktree add` without disabling hooks, and so do Claude Code and anything a person or a free flight agent runs. One hook therefore covers AI-DLC Bolts, Spec Kit features run in parallel, free flight work and every harness, present or future. An ordinary branch switch, such as Spec Kit's `git checkout -b`, passes a real previous HEAD and is ignored.

The project describes its setup once in `.thadeus/worktree.json`, committed and shared by the team:

```json
{
  "copy": [".env", ".env.local"],
  "install": "npm ci --prefer-offline --no-audit --no-fund",
  "after": ["npm run build:native"],
  "ports": { "vite": 5173, "api": 3000 },
  "databases": ["app_dev"]
}
```

The hook does the fast part inline: it allocates the slot, writes `.cache/thadeus/worktree.env` and copies the listed env files into `.cache/thadeus/env/`. It then starts the install and the after steps detached, logging to `.cache/thadeus/setup.log` and leaving a done marker, so neither `git worktree add` nor AI-DLC's create is held up. Agents are told, through AI-DLC memory, Spec Kit's constitution or the harness rules file, to run `.thadeus/hooks/worktree-setup.sh --wait` before building. The script is idempotent and locked, so a second run returns at once.

Git hooks live in the shared `.git/hooks` folder, or wherever `core.hooksPath` points when a tool such as Husky has taken it over. Thadeus therefore installs a small chaining entry with a preview, the way it installs its coding tool hooks today, and calls any existing `post-checkout` first. For this repository the install step matters most, since native modules such as `node-pty` make a cold `npm ci` slow; a shared npm cache and `--prefer-offline` keep it short.

## Stale worktrees

A worktree inventory view answers one question for every folder: is it safe to remove, and if not, why. Thadeus joins `git worktree list --porcelain` with the audit events and classifies each entry.

| State | How it is recognised | Offered action |
| --- | --- | --- |
| Active | `BOLT_STARTED` without a merge or discard | None; shows slot, drift and age |
| Failed, preserved | `BOLT_FAILED` and the folder still present | Retry, skip or discard through AI-DLC |
| Merged, folder left | `WORKTREE_MERGED` but the folder or branch remains | Purge through `aidlc engine worktree purge` |
| Parked | `WORKTREE_DISCARDED` with a parked ref | Restore or purge after a set age |
| Orphan | Folder under `.aidlc/worktrees/` with no matching audit record | Manual review; never removed automatically |
| Prunable | Git reports the path missing | `git worktree prune` |

Each row also shows disk size, age and unmerged commits, so the person can see what would be lost. The view covers Claude Code worktrees and Thadeus's own temporary planning folders too, listed separately. Removal always goes through the framework's own command with a preview, never through a plain delete.

## Spec Kit, free flight and harnesses

Today only AI-DLC creates worktrees; Spec Kit and free flight run in the main checkout. The layer should make parallel work safe for them without inventing a workflow they do not have.

**Spec Kit.** Spec Kit runs one feature per branch, created with `git checkout -b`, and finds the active feature from the branch name or `.specify/feature.json`. That model fits a worktree naturally, since a feature started in its own worktree keeps its own branch and its own `.specify/feature.json`. Thadeus, however, reads features only from the main checkout (`speckitFeatures.js` watches `specs/**` and `.specify/feature.json` at the root), so a feature built in a worktree is invisible. Thadeus should list features across all worktrees, show which worktree each one lives in, and offer to start a feature in a new worktree next to the Spec Kit commands.

**Free flight.** The journal already records `HEAD`, branch and dirty state at each turn edge (`journal.js`), but every agent tab starts in the project root (`pty.js`, `cwd: root`). The change is to let an agent tab open in any worktree, record the worktree path per turn, and offer a new worktree for a free task when another agent is already busy in the main checkout.

**Harnesses.** The contract is Git, a shell script and an env file, so Claude Code, opencode and any later harness get the same setup without harness specific code. Two adapters still matter. The worktree path must reach each harness's session, which for opencode means the plugin's `cwd` (`aidlc-opencode-adapter.ts` passes it on as `AIDLC_PROJECT_DIR`). And Claude Code's own worktrees under `.claude/worktrees/` must count in the inventory beside AI-DLC's. A new harness only needs to start in the chosen folder and read its rules file.

## Findings from the code

Three of the earlier open questions were answered from the AI-DLC engine vendored in this repository, read on 4 December 2026.

| Question | Answer | Consequence |
| --- | --- | --- |
| Do ignored files in a Bolt break AI-DLC's checks? | Partly. The unit footprint stages with `git add -A` into a temporary index, so ignored files never count as writes outside the unit (`aidlc-swarm.ts`). The review and Plan Approval source fingerprint is a filesystem walk that does not read `.gitignore`. It skips only fixed names such as `node_modules`, `.cache` and `.venv`, the folders `build`, `coverage`, `dist`, `logs`, `target` and `tmp`, and excludes listed in `.aidlc-source-paths.json` (`aidlc-lib.ts`). | Generated files go under `.cache/thadeus/`, never at the worktree root; a copied `.env` at the root would enter the fingerprint and can invalidate an approval. electron-vite's `out/` is not excluded, so a build inside a Bolt already drifts the fingerprint; add `out` to the excludes in `.aidlc-source-paths.json`. |
| Can batch composition change through the approval answer? | No. Batches come from `depends_on` in `unit-of-work-dependency.md`, cached as `bolt_dag`, and the protocol tells the orchestrator never to derive batches from an answer. | Overlap fixes are offered as dependency edges at Units Generation, and as warnings at worktree Plan Approval. |
| Is there an extension point at worktree creation? | Not in AI-DLC: `create` has no setup hook or setting. It does call plain `git worktree add` with hooks enabled, so Git's `post-checkout` fires. | Setup hangs on `post-checkout`, which also covers Spec Kit, free flight and every harness. An upstream proposal to awslabs becomes optional rather than blocking. |

## Rollout and open questions

The work splits into four phases, each shippable on its own and each riskier than the last.

| Phase | Delivers | Writes to the project |
| --- | --- | --- |
| 1. See | Worktree inventory, drift and conflict prediction per Bolt | Nothing |
| 2. Prevent | Overlap preflight on the unit graph and in the batch approval dialog | Nothing; only the answer the person sends |
| 3. Prepare | `.thadeus/worktree.json`, setup script, slots and port map, worktree rule block in `project.md` | Previewed files and a marked block |
| 4. Assist | Merge order suggestion and rebase prompt after each merge; purge through AI-DLC | Framework commands the person confirms |

Remaining open questions:

- [ ] Which base ports and databases does each active Thadeus project need in its recipe?
- [ ] Should the hook skip Thadeus's own temporary planning worktrees, which never need setup? Likely yes, matched by their path under the app's data folder.
- [ ] How should a worktree started for a Spec Kit feature or a free flight task be merged back: by the person alone, or with the same drift and merge order help as Bolts?
- [ ] What does the Voidleap Code 2.0 preview on Tuesday 8 December show about their revised worktree approach?
