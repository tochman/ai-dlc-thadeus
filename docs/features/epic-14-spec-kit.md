# EPIC-14: Spec Kit — follow and drive Spec Kit projects, as an alternative to AI-DLC

> Epic file — for an overview of all epics see [FEATURES.md](../FEATURES.md).

---

> Asked for 2026-11-19, after a look at [GitHub Spec Kit](https://github.com/github/spec-kit) (v1.4.2, 2026-11-17). Spec Kit is a spec-driven toolkit: the `specify` CLI (Python, `uv tool install specify-cli`) sets a project up, and slash commands in the agent's chat run its flow: `constitution` → `specify` → `clarify` → `plan` → `tasks` → `analyze` → `implement` ⇄ `converge`. Everything it produces is Markdown in fixed places: `.specify/memory/constitution.md`, one folder per feature under `specs/NNN-<name>/` (`spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `contracts/`, `checklists/`), the active feature in `.specify/feature.json`, and extension hooks in `.specify/extensions.yml`. It has no state file, no audit log, no usage ledger and no approval gates, so how far a feature has got is read from which files exist and which tasks in `tasks.md` are ticked.
>
> Decided 2026-11-19: a project follows **one** framework, AI-DLC or Spec Kit, never both. The shared shell (the LCARS frame, the agent terminal, dialogs and hooks, the editor, git and the platform connection, the Features view, project settings and the token log) stays the same. Each framework gets its own set of views. Where the two have the same kind of thing (a list of work, its detail, its rules), it sits in the same place in the left arm but has its own components, so no component has to know both frameworks. The app also runs the `/speckit-*` commands, as it does `/aidlc`. The person chooses the framework when a project is opened, and can switch a project from one to the other later.

**Stories:** US-1401–US-1412

**Status (2026-12-13):** ✅ US-1401, US-1402, US-1403, US-1404, US-1405, US-1406, US-1407, US-1408, US-1409, US-1410 released in v0.3.0. ✅ US-1411 released in v0.3.1. 🚧 US-1412 in progress for v0.4.7.

---

## User Stories

**US-1401: One framework per project, and views that follow it** ✅ Released in v0.3.0
- As a **developer**, in order to **use THADEUS with the framework my project follows**, I would like **the app to show the views of the project's framework, AI-DLC or Spec Kit, and only those**.
- **Epic:** EPIC-14
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for 2026-11-19. Today a project is accepted only when it has `aidlc/spaces/` (`detectProject` in `src/main/projectService.js`). Which framework a project follows is decided in US-1406 and can be changed in US-1407.
- **Acceptance Criteria:**
  - [x] **Given** a project that follows AI-DLC, **then** it opens exactly as today.
  - [x] **Given** a project that follows Spec Kit, **then** the left arm shows the Spec Kit views and no AI-DLC views.
  - [x] The project's framework is kept in the repository (US-1408), and the view set follows it.
  - [x] **Given** no framework is saved yet (until US-1406), **then** the app follows what it finds: only `.specify/` is Spec Kit, and `aidlc/spaces/` (alone or with `.specify/`) is AI-DLC, as today.
  - [x] The shared shell (terminal, dialogs and hooks, editor, git, Features view, project settings) works the same for both. The token log per feature is US-1409; waiting questions and agent progress are US-1410.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Notes:** One value, `framework: 'aidlc' | 'speckit'`, decides the view set. No general plugin system.
- **Dependencies:** none

**US-1402: Spec Kit features: the list and where each one stands** ✅ Released in v0.3.0
- As a **developer**, in order to **see my Spec Kit work at a glance**, I would like **a list of the project's features and, for each one, its progress through the Spec Kit flow and its tasks**.
- **Epic:** EPIC-14
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for 2026-11-19. Fills the place that Intents and the pipeline have in an AI-DLC project.
- **Acceptance Criteria:**
  - [x] **Given** folders under `specs/`, **then** each shows as a feature with its number (or timestamp) and name, and the one named in `.specify/feature.json` is marked active.
  - [x] **Given** a feature, **then** its flow shows spec, clarify, plan, tasks, implement and converge as done or not, worked out from the files that exist and from `tasks.md`. The view says it is worked out from files.
  - [x] **Given** a `tasks.md`, **then** its tasks show by phase, with ID, the `[P]` parallel mark, the `[USn]` story and ticked or not, and a count of done and total. Convergence phases show as rounds.
  - [x] Every file of the feature (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `checklists/`) opens in the artifact reader.
  - [x] The view updates live when the files change. Nothing is written in `.specify/` or `specs/`. Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Notes:** Before this story starts, a test project made with `specify init` checks how `clarify`, `checklist` and `analyze` record their output.
- **Dependencies:** US-1401

**US-1403: Run Spec Kit commands from the app** ✅ Released in v0.3.0
- As a **developer**, in order to **drive Spec Kit without typing every command**, I would like **the app to offer the next `/speckit-*` command for a feature and run it in the agent terminal**.
- **Epic:** EPIC-14
- **Priority:** High
- **Complexity:** Medium
- **Background:** Decided 2026-11-19: the app runs the `/speckit-*` commands, as it does `/aidlc` (Resume and the quick commands, EPIC-05).
- **Acceptance Criteria:**
  - [x] **Given** a feature, **then** the app offers the next command from where it stands (for example `/speckit-plan` when it has a spec but no plan, `/speckit-implement` when tasks are open, `/speckit-converge` after an implement round), and runs it in the agent terminal when I click.
  - [x] Quick commands for the Spec Kit project include `/speckit-specify` with a description I type, `/speckit-clarify`, `/speckit-analyze` and `/speckit-constitution`, and the commands of installed extensions (from `.specify/extensions.yml`).
  - [x] Each command is written in the form the project's harness expects (Spec Kit's invocation style for that integration).
  - [x] Nothing runs without my click. Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1401, US-1402

**US-1404: Constitution and extensions** ✅ Released in v0.3.0
- As a **developer**, in order to **see and change the rules my agents follow in a Spec Kit project**, I would like **a view of the project's constitution and its installed extensions and hooks**.
- **Epic:** EPIC-14
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Asked for 2026-11-19. Fills the place that the memory layers and configuration have in an AI-DLC project.
- **Acceptance Criteria:**
  - [x] **Given** `.specify/memory/constitution.md`, **then** it shows rendered and opens in the editor (EPIC-10).
  - [x] **Given** `.specify/extensions.yml`, **then** each extension and hook shows with its command, before or after which command it runs, and whether it is optional, mandatory or turned off.
  - [x] A file that cannot be read is named, with the reason, never hidden. Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1401

**US-1405: Set up Spec Kit in a project** ✅ Released in v0.3.0
- As a **developer**, in order to **start a project on Spec Kit from the app**, I would like **the app to run `specify init` for the project's harness, after a preview**.
- **Epic:** EPIC-14
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for 2026-11-19. Mirrors the AI-DLC setup (US-0503). It is reached from the choice in US-1406 and from a switch in US-1407.
- **Acceptance Criteria:**
  - [x] **Given** Spec Kit is chosen for a project, **then** the app runs `specify init --integration <claude|opencode>` for the project's harness, after a preview of what it will do.
  - [x] **Given** no `specify` command on the login shell's `PATH`, **then** the app says so and names how to install it (`uv tool install specify-cli`). It does not install it.
  - [x] A failed `specify init` shows its output, and the project stays as it was in the app.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-0503

**US-1406: See what is installed in a new project, and choose its framework** ✅ Released in v0.3.0
- As a **developer**, in order to **start right with a project I open for the first time**, I would like **the app to show which framework the project already has, and let me choose the one it follows**.
- **Epic:** EPIC-14
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for 2026-11-19. The first step when a project without a framework setting is opened.
- **Acceptance Criteria:**
  - [x] **Given** a project opened for the first time, **then** the app shows what it found: AI-DLC (`aidlc/spaces/`), Spec Kit (`.specify/`), both or neither, and whether the `aidlc` and `specify` commands are on the login shell's `PATH`.
  - [x] **Given** exactly one framework, **then** it is proposed, and one click confirms it.
  - [x] **Given** both, **then** I choose which one the app follows. The other is left alone and not shown.
  - [x] **Given** neither, **then** I choose AI-DLC or Spec Kit, and the app goes on to that framework's setup (US-0503 or US-1405).
  - [x] The choice is kept in the repository (US-1408), and the project is not asked again on any clone. Nothing in the project is written before I confirm. Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1401, US-1405

**US-1407: Switch a project from one framework to the other** ✅ Released in v0.3.0
- As a **developer**, in order to **move a project from AI-DLC to Spec Kit, or back**, I would like **to switch its framework from the project settings**.
- **Epic:** EPIC-14
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Asked for 2026-11-19. A project still follows one framework at a time (decided 2026-11-19); switching changes which one.
- **Acceptance Criteria:**
  - [x] **Given** a project that follows one framework, **when** I choose to switch in the project settings, **then** a preview shows what happens: the other framework's setup runs if it is not there yet (US-0503 or US-1405), the app's views change, and the old framework's files stay in the repository untouched.
  - [x] **Given** work in progress in the old framework (an unfinished intent, or a feature with open tasks), **then** the preview names it and says it is not carried over.
  - [x] After the switch, the app follows only the new framework, and the old one's views are gone. Switching back works the same way.
  - [x] Nothing is deleted. Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Notes:** Moving work from one framework's format into the other's is out of scope.
- **Dependencies:** US-1401, US-1405, US-1406

**US-1408: Keep the project's framework in the repository** ✅ Released in v0.3.0
- As a **developer working on a project from more than one clone**, in order to **have every clone follow the same framework**, I would like **the project's framework to be kept in the repository, not only on my machine**.
- **Epic:** EPIC-14
- **Priority:** High
- **Complexity:** Small
- **Background:** Found 2026-11-19 in the EPIC-14 Ideation check: project settings are kept on one machine, keyed by the folder, so another clone would be asked again. Decided: the choice is kept in the repository.
- **Acceptance Criteria:**
  - [x] **Given** a project whose framework was chosen on one clone, **when** another clone opens it, **then** it follows the same framework and is not asked again.
  - [x] The choice is written to one file in the repository only after I confirm it (US-1406), and that file is named in the preview.
  - [x] **Given** the file is missing or unreadable, **then** the app falls back to what it finds (US-1401) and says why.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1401

**US-1409: A token log per Spec Kit feature** ✅ Released in v0.3.0
- As a **developer**, in order to **see what each Spec Kit feature cost in tokens**, I would like **the token log to be kept per feature in a Spec Kit project, as it is per intent in an AI-DLC project**.
- **Epic:** EPIC-14
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Found 2026-11-19 in the EPIC-14 Ideation check: the token log is kept per AI-DLC intent, and Spec Kit has no intents.
- **Acceptance Criteria:**
  - [x] **Given** a Spec Kit project, **then** token use is logged per feature under `specs/`, and the active feature (`.specify/feature.json`) gets the readings.
  - [x] **Given** no active feature, **then** readings go to a project-wide bucket that is named as such, never silently dropped.
  - [x] The log is never written in `.specify/` or `specs/`. Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1401, US-1402

**US-1410: Waiting questions and agent progress in a Spec Kit project** ✅ Released in v0.3.0
- As a **developer**, in order to **see what the agent waits on in a Spec Kit project**, I would like **the waiting-questions popup and the agent progress to work in a Spec Kit project too**.
- **Epic:** EPIC-14
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Found 2026-11-19 in the EPIC-14 Ideation check: both are read from an AI-DLC intent's audit log, which a Spec Kit project does not have.
- **Acceptance Criteria:**
  - [x] **Given** a Spec Kit project, **then** the popup and the progress show what the app can tell from the agent dialog hooks and the feature's files, and say where it comes from.
  - [x] **Given** nothing can be told, **then** they say so rather than show an empty or wrong state.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1401, US-1402

**US-1411: Archive and unarchive a Spec Kit feature in the app** ✅ Released in v0.3.1
- As a **developer with many Spec Kit features**, in order to **see only the features that still matter**, I would like to **archive a feature in the app and bring it back when I need it**.
- **Epic:** EPIC-14
- **Priority:** Low
- **Complexity:** Small
- **Background:** Asked for 2026-11-25 with US-0513. Spec Kit has no archive command and no state file, so a feature folder stays in the list for as long as it exists. Archiving here is therefore only the app's own mark: it hides the feature, and Spec Kit does not know about it.
- **Acceptance Criteria:**
  - [x] **Given** a feature that is not the active one, **then** its detail offers "Archive". The confirmation says that only the app hides it, that its files stay where they are, and, when tasks are open, how many.
  - [x] **Given** the feature named in `.specify/feature.json`, **then** Archive is unavailable and says why. An archived feature that becomes active shows again, and stays in the list when another becomes active.
  - [x] The mark is kept in the app's own file under `.thadeus/`, one per archived feature, in the repository, so it follows to every clone. Nothing is written in `.specify/` or `specs/`.
  - [x] **Given** archived features, **then** the list leaves them out, and an "Archived (N)" filter says how many there are and shows them (reworded 2026-11-25). Shown, they carry an "Archived" mark, offer "Unarchive" and no next command.
  - [x] **Given** an archived feature whose folder is gone, **then** its mark is ignored and nothing fails.
  - [x] An archived feature's files still open. Its token log is left alone, opens in the editor and still takes readings; a view of a feature's tokens and cost is a story of its own (reworded 2026-11-25: the app has no such view).
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look; the buttons carry `data-testid`s and work from the keyboard.
- **Notes:** The community extension `archive` (v1.4.0, `stn1slv/spec-kit-archive`) does something else: it merges finished features into the project memory. If a project has it installed, US-1403 already offers its commands.
- **Dependencies:** US-1402, US-1403, US-1409, US-0513

**US-1412: A Spec Kit overview centred on feature progress** 🚧 In progress for v0.4.7
- As a **developer working in a Spec Kit project**, in order to **understand the project's features and their progress at a glance**, I would like **the Specs overview to present feature progress clearly, in a layout that feels at home beside the AI-DLC overview and FreeFlight**.
- **Epic:** EPIC-14
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Asked for 2026-12-13 after using the Specs view in a Spec Kit project. The screenshots show commands and a full task list competing with the feature overview, making it hard to scan. The requested direction is feature-first, with the established AI-DLC and FreeFlight views as references.
- **Acceptance Criteria:**
  - [ ] **Given** a Spec Kit project with multiple features, **then** the overview makes the feature list, active feature and each feature's progress through the Spec Kit flow easy to scan, using a clear hierarchy consistent with the AI-DLC overview and FreeFlight.
  - [ ] **Given** a selected feature, **then** its phase progress and task completion summary are visible without making the full task list the dominant content of the overview.
  - [ ] **Given** I need task-level or artifact detail, **then** I can open it from the overview without losing the selected feature context; the full task list and existing artifact access remain available.
  - [ ] Spec Kit commands and agent activity remain discoverable in context, but do not overwhelm the feature-progress overview or imply state that Spec Kit does not record.
  - [ ] The layout remains readable at supported window sizes, without clipping or requiring horizontal scrolling to understand feature progress.
  - [ ] Existing feature selection, active-feature indication, live file updates, archive/unarchive behavior and command actions continue to work.
  - [ ] Every user-facing text goes through `t()` in Swedish and English; the view follows the LCARS design system and is usable by keyboard.
- **Dependencies:** US-1402, US-1403, US-1411
