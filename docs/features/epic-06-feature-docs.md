# EPIC-06: Feature Docs

> Epic file — for an overview of all epics see [FEATURES.md](../FEATURES.md).

---

> Many projects describe their product in a feature document: an overview (`docs/FEATURES.md`) listing epics, and one file per epic (`docs/features/epic-XX-*.md`) with user stories, acceptance criteria and status. The format is not part of AI-DLC, but it works well together with it: the feature docs say *what* and *why*, and AI-DLC's records say *how* and *when*. The console should offer this format when a project is set up, and let people read and follow it next to the AI-DLC work.

**Stories:** US-0601, US-0602, US-0603, US-0604, US-0605, US-0606, US-0607, US-0608, US-0609, US-0610, US-0611

**Status (2026-12-15):** ✅ US-0601–US-0603 released (v0.2.0–v0.2.5). ✅ US-0604 and US-0605 released in v0.2.7. ✅ US-0606 and US-0607 released in v0.2.9. ✅ US-0608 released in v0.2.10. ✅ US-0609 released in v0.2.13. ✅ US-0610 released in v0.4.5. 📋 US-0611 planned. Each story names its release.

**Decisions:**
- **Q1 (where the view lives):** a switch "Intents | Features" at the top of the project view. Features replaces the sidebar and content area; the terminal stays.
- **Q2 (where the setting lives):** a gear button on the project tab opens a "Projektinställningar" dialog with Automatiskt / Visa / Dölj and the path to the overview.
- **Q3 (projects without AI-DLC):** yes. When `docs/FEATURES.md` exists, the switch reads "Uppsättning | Features" on the setup screen.

---

## The format

- `docs/FEATURES.md`: a short introduction and a table with one row per epic (link, topic, status).
- `docs/features/epic-XX-<slug>.md`: an epic description, a `**Stories:**` line, a `**Status (date):**` line, and stories as `**US-XXYY: Title** <status>` followed by As a / in order to / I would like to, Epic, Priority, Complexity, Acceptance Criteria (checkboxes, preferably Given/When/Then), Notes and Dependencies.
- Status markers: 📋 Planned, 🚧 In progress, ✅ Done (merged; "Released in vX.Y.Z" is added when a release includes it).
- Epics are organised by topic, not by release.

---

**Done for every story here:** "in the LCARS look" means the view uses the existing LCARS components and palette variables, with no new colours or one-off styles. "Through `t()` in Swedish and English" means every user-facing text has a key in both `sv.json` and `en.json`, checked by `tests/main/i18nKeys.test.js`.

## User Stories

**US-0601: Offer feature docs when setting up AI-DLC** ✅ Released in v0.2.0
- As a **developer starting AI-DLC in a project**, in order to **keep a readable product description with epics and user stories alongside the AI-DLC records**, I would like to **be asked during setup whether the project should use separate feature descriptions, and get them created if I say yes**.
- **Epic:** EPIC-06
- **Priority:** Medium
- **Complexity:** Medium
- **Acceptance Criteria:**
  - [x] **Given** I set up AI-DLC in a folder (US-0503), **when** the setup dialog is shown, **then** it has a choice "Använd separata feature-beskrivningar (FEATURES.md + en fil per epic)". It is off by default and has a short explanation and an example.
  - [x] **Given** I turn it on and the project has no `docs/FEATURES.md`, **when** setup has finished, **then** a request is typed into the visible claude terminal asking Claude to create `docs/FEATURES.md` and `docs/features/` in the format above, based on what the project already contains (README, code). I confirm it with Enter. (The request is typed when I press "Skapa feature-beskrivningar" in the "AI-DLC är uppsatt" banner.)
  - [x] **Given** I turn it on, **then** the same request asks Claude to add a project rule in `aidlc/spaces/default/memory/project.md` (through AI-DLC's own way of recording rules, not by editing the file behind its back): new work is described as stories in the matching epic file, and statuses and acceptance criteria are updated when work is built and released.
  - [x] **Given** the project already has `docs/FEATURES.md`, **then** nothing is created. The dialog says "Feature-beskrivningar finns redan" and the choice only adds the project rule.
  - [x] **Given** a project that already uses AI-DLC but has no feature docs, **then** the feature-docs view (US-0602) offers the same "Sätt upp feature-beskrivningar" action. (Also in the "Projektinställningar" dialog.)
  - [x] The app writes no files itself. Everything is created by Claude in the visible terminal, after I have confirmed it.
- **Notes:** Where the docs live (`docs/`) could be a setting, but `docs/FEATURES.md` is the default and enough for now.
- **Dependencies:** US-0503, US-0102

**US-0602: View epics and user stories in the console** ✅ Released in v0.2.0
- As a **developer or product owner following the work**, in order to **see what is planned, being built and done without opening Markdown files in an editor**, I would like to **a "Features" view that shows the epics and their stories with status and acceptance criteria**.
- **Epic:** EPIC-06
- **Priority:** Medium
- **Complexity:** Medium
- **Acceptance Criteria:**
  - [x] **Given** a project that already has `docs/FEATURES.md`, whether or not it was set up through the console, **when** I open the project, **then** the app detects it and shows a "Features" view next to the intents. It lists every epic from the overview table with topic and status.
  - [x] **Setting "Feature-beskrivningar" per project**, in the app's settings and saved in the app's own `settings.json`. It is never written to the project:
    - **Automatiskt** (default): the view is shown when `docs/FEATURES.md` exists.
    - **Visa**: the view is always shown. Without docs it explains the format and offers setup (US-0601).
    - **Dölj**: the view is never shown, even if the docs exist.
  - [x] The same setting lets me point to another location than `docs/FEATURES.md` (for example `FEATURES.md` in the root), for projects that keep the docs elsewhere.
  - [x] **Given** I open an epic, **then** I see its description and its stories, each with ID, title, status, priority and complexity, and progress on the acceptance criteria (for example "5/8 kriterier").
  - [x] **Given** I open a story, **then** I see the full text with acceptance criteria as read-only checkboxes, notes and dependencies, rendered like the artifact reader (US-0107).
  - [x] I can filter stories by status (Planned, In progress, Done) and by priority.
  - [x] **Given** a story ID such as `US-0201` is mentioned in an intent's records (for example its requirements or project description), **then** the story shows a link to that intent, and the intent shows a link back to the story.
  - [x] **Given** the files change (for example Claude ticks a criterion), **then** the view updates live, like the rest of the console (US-0109).
  - [x] **Given** a file does not follow the format exactly, **then** the view still shows what it can read and falls back to rendering the file as Markdown. It never crashes and never shows a blank view.
  - [x] **Given** a project without feature docs and the setting **Visa**, **then** the view explains the format and offers setup (US-0601). With **Automatiskt**, a project without docs shows no view, only a discreet "Sätt upp feature-beskrivningar" in the project menu. (The project menu is the "Projektinställningar" dialog behind the gear on the tab.)
  - [x] Read-only: the view never changes the files. Links "Öppna i editor" and "Visa i Finder" as in the artifact reader.
- **Dependencies:** US-0107, US-0109, US-0601

**US-0603: Releases or continuous deployment, and stories marked for a release** ✅ Released in v0.2.5 (intent `261115-release-handling`, ultra-express)
- As a **developer planning what ships when**, in order to **see and shape each release**, I would like to **choose per project whether it ships in releases or continuously, and mark stories for a release in the app**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for 2026-11-15: "in some project (like this one) we work with releases. In others we do continuous deployment. I would like to add release handling to this app and to be able to mark user stories to a release. that would help in planning."
- **Acceptance Criteria:**
  - [x] Each project has a setting: **Releases** or **Continuous deployment**.
  - [x] With Releases, a story can be marked for a release (`for vX.Y.Z`) or have it removed, from the story in the app. The app writes the same marker the epic file and `FEATURES.md` already use, and nothing else in the files changes.
  - [x] A release list shows each release with its stories and their status: planned releases from the story markers, released ones from the project's git tags (`vX.Y.Z`), with the date.
  - [x] With Continuous deployment, release fields and the release list are hidden, and a story has its own last status, **🚀 Deployed**, set when its change is deployed (after ✅ Done).
  - [x] The story lifecycle rule follows the project's choice and keeps every story's status current at all times: 📋 Planned → 🚧 In progress when work starts → ✅ Done when built and approved → "for vX.Y.Z" and "Released in vX.Y.Z" at the tag (Releases), or 🚀 Deployed at deploy (Continuous deployment).
  - [x] The rule applies to every project opened in the app, not only at feature-docs setup: when a project's AI-DLC memory lacks the rule, or holds an older one, the app offers to add or update it through AI-DLC's own rule mechanism (as US-0003), and changing the project's setting updates the rule.
  - [x] The epic and story views and the docs status check understand 🚀 Deployed (counts, colours, filter).
  - [x] A story whose release is tagged but still says "for vX.Y.Z" is flagged, as `featureDocsStatus.test.js` would flag it.
  - [x] Every text goes through `t()` in Swedish and English.
- **Notes:** The release markers are already the docs' own format (project rule: "for vX.Y.Z", then "Released in vX.Y.Z"), so no new data store is needed.
- **Dependencies:** US-0602, US-0003

**US-0604: Filter epics and user stories** ✅ Released in v0.2.7
- As a **developer looking for the next thing to work on**, in order to **find stories quickly in a long backlog**, I would like to **filter epics and stories by status and other data**.
- **Epic:** EPIC-06
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Asked for 2026-11-15 together with US-0603: "I would also like to add some filtering to epics and user stories based on status and other data."
- **Acceptance Criteria:**
  - [x] Filters for status (Planned, In progress, Done, Released, Deployed), release, epic, priority, complexity, and free text over the title and the story text.
  - [x] Filters combine; the count of matching stories shows, and one action clears them all.
  - [x] The filters start empty each time; nothing is remembered (decided 2026-11-16, replacing "remembered per project").
  - [x] Every text goes through `t()` in Swedish and English.
- **Notes:** Filters sit both above the epic list (one list of matching stories from every epic) and on each epic's page (intent `261115-story-filters`).
- **Dependencies:** US-0602 (release filter: US-0603)

**US-0605: Create a release by hand in the release list** ✅ Released in v0.2.7
- As a **developer planning what ships when**, in order to **plan a release before any story is marked for it**, I would like to **create a release myself in the release list and add stories to it there**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for 2026-11-15: "we need to manually create Releases in that view. Right now there is no mechanism for that." Today a release exists only when a story carries "for vX.Y.Z" or a git tag `vX.Y.Z` exists. A story's release picker offers just the planned versions and the next patch and minor after the latest tag.
- **Acceptance Criteria:**
  - [x] **Given** the Releases delivery setting, **when** I choose "New release" in the release list, **then** I can enter a version `vX.Y.Z`. The next patch, minor and major after the latest tag are suggested, and a version that is not `vX.Y.Z` or already exists is refused with a message.
  - [x] **Given** I created a release, **then** it shows in the release list as planned with 0 stories, and it is offered in every story's release picker, also after the app restarts.
  - [x] **Given** a planned release, **when** I add stories to it from the release list, **then** each gets its "for vX.Y.Z" marker the same way as from the story (US-0603 FR2.2), and I can remove a story from it there too.
  - [x] **Given** a planned release with no stories and no tag, **then** I can delete it. A release with stories or a tag cannot be deleted.
  - [x] With Continuous deployment the action is hidden, as the rest of the release list is.
  - [x] Every text goes through `t()` in Swedish and English.
- **Notes:**
  - **Decided: where an empty release is kept.** One plan file per release in `docs/releases/X.Y.Z.md` (the folder the hand-written release plans already use); every plan file there counts as a release. "New release" creates a heading-only file, and only a heading-only file with no stories and no tag can be deleted. Stories are added one at a time (intent `261115-manual-releases`).
  - **Where.** `releaseOptions()` and `buildReleases()` in `src/main/parsers/releases.js`; the release list and picker in `src/renderer/FeaturesView.jsx`.
- **Dependencies:** US-0603

**US-0606: Release planning changes are committed on their own branch** ✅ Released in v0.2.9
- As a **developer planning releases in the app**, in order to **never find release planning left uncommitted on whatever branch is checked out**, I would like **the app to commit the change to a branch of its own whenever I add stories to a release, remove them, or create a release**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for 2026-11-16, after the v0.2.8 release. US-0412, US-0508 and US-0804 had been added to v0.2.9 from the release list. That wrote "for v0.2.9" into the epic files and `FEATURES.md` but committed nothing, and `docs/releases/0.2.9.md` did not list them. The changes sat uncommitted on `main` until they were noticed and committed by hand (`40d03b5`). The team's rule lets docs go straight to `main`, but changes nobody committed are easy to lose, or to sweep into an unrelated commit.
- **Acceptance Criteria:**
  - [x] **Given** I add a story to a release, remove a story from one, or create or delete a release in the release list, **then** the app commits every file it changed (the story markers, the epic `**Status (…)**` lines, the `FEATURES.md` rows and `docs/releases/X.Y.Z.md`) in one commit, subject `docs: plan US-XXXX[, …] for vX.Y.Z`. Several actions in a row go out in one push.
  - [x] **Given** the checkout is on a story branch (any branch other than `main` or the docs branch), **then** the commit is made in a temporary worktree on the app's own branch from the remote target, so the checked-out branch, its index and its working tree are never touched or switched. **Given** the checkout is on `main` or the docs branch, **then** the files are written there and only the feature-doc files are committed there.
  - [x] **Given** stories are added to a release, **then** `docs/releases/X.Y.Z.md` lists them in its slice table, with epic, title, priority, complexity and dependencies taken from the story, in the same commit. Removing a story changes only its markers; the plan file stays as it is.
  - [x] **Given** `main` is not protected, **then** the commits go straight to `origin/main`. **Given** it is protected, **then** they go to the project's docs branch (a project setting, `docs/planning` by default), and the app opens the pull request and squash-merges it itself with `gh`, with no shell tab. Without `gh`, the release list offers the pull request by hand.
  - [x] **Given** the checkout is on `main` or the docs branch, **then** uncommitted changes an agent wrote to `docs/FEATURES.md`, `docs/features/` or `docs/releases/` are committed and pushed the same way. On a story branch they stay with the story.
  - [x] **Given** the commit fails (a hook refusing), **then** the app names the reason and the files, and keeps the change in the working tree or the record instead of losing it.
  - [x] A test proves that the current checkout's branch, index and working tree are unchanged after a release change made on a story branch.
  - [x] Every text goes through `t()` in Swedish and English, and the view follows the LCARS look.
- **Notes:** The release markers are written in `src/main/releases.js` and `src/main/parsers/releases.js`, the commit and push in `src/main/planningSync.js`, and the release list is in `src/renderer/FeaturesView.jsx` (US-0603, US-0605). Decided 2026-11-17 (Q1, Q8, Q10): straight to `origin/main` when `main` is not protected, otherwise through the docs branch and a pull request the app merges itself; this replaces the `docs/release-vX.Y.Z` branch and "the app pushes nothing". The app's own branch is `dash/planning`.
- **Dependencies:** US-0603, US-0605

**US-0607: Release planning is kept locally and pushed to GitHub when there is time** ✅ Released in v0.2.9
- As a **developer planning releases in the app**, in order to **never lose a planning change I made**, I would like **the app to keep each release planning action in a local record of its own, and to push the committed changes to GitHub at intervals or when nothing else is running**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for on 2026-11-17. The person took US-0702, US-0412, US-0508 and US-0804 out of v0.2.9 from the release list. The change sat uncommitted in the working tree, was taken for a stray edit, and was discarded (`git checkout`), so it had to be redone by hand. US-0606 commits such changes on a branch of their own but pushes nothing. This story adds a record that survives a discarded working tree, and the push.
- **Acceptance Criteria:**
  - [x] **Given** I add a story to a release, remove one, or create a release, **then** the app first writes the action (what, which stories, which release, when) to a local record outside the working tree, in the app's own data folder per project, before it changes any file.
  - [x] **Given** an action in the record whose change is in neither the remote target nor the working tree (for example after a discarded working tree), **then** the app applies it again and says so, instead of losing it: at app start, when the release list opens, and at each push interval.
  - [x] Committed planning changes (US-0606) are pushed at an interval set once in the app settings (default 10 minutes), or sooner when the app is idle: no agent running, nothing waiting for an answer, and online.
  - [x] With `main` not protected, the commit is pushed straight to `origin/main`; when `main` has moved, the app rebases its own commit in its temporary worktree first. With `main` protected, it goes to the docs branch and a pull request (US-0606). On a conflict the app pushes nothing, keeps the record, and names the files.
  - [x] An action leaves the record only once its change is on `origin/main`, or on `origin/<docs branch>` when `main` is protected.
  - [x] The release list shows actions not yet pushed ("2 planning changes waiting to be pushed"), with a button to push now.
  - [x] Without an `origin`, the app commits locally, keeps the record, and the release list says there is no remote.
  - [x] Offline, or when `git push` is refused, the app keeps the record and tries again at the next interval, without a new dialog each time.
  - [x] A test proves that a planning action survives `git checkout -- <files>` of the working tree and is applied again.
  - [x] Every text goes through `t()` in Swedish and English, and the view follows the LCARS look.
- **Notes:** This changes US-0606's "the app pushes nothing by itself". Decided 2026-11-17 (Q1, Q8, Q10): straight to `origin/main` when `main` is not protected, otherwise through the project's docs branch and a pull request the app squash-merges itself. The record is `<userData>/planning/<sha1 of the project root>.json`. "No agent running" is read from AI-DLC writes in the last five minutes, as the console's workflow check does without a terminal.
- **Dependencies:** US-0606

**US-0608: Every planning change is kept by the app until it is on `main` or the docs branch** ✅ Released in v0.2.10
- As a **developer planning and describing work in the app**, in order to **never lose a planning change or find it inside an unrelated pull request**, I would like **the app to hold every change to the feature docs until it is on `origin/main`, or on the docs branch when `main` is protected, whatever branch is checked out and whoever made the change**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** High
- **Background:** Asked for on 2026-11-18. US-0606 and US-0607 keep only three release-list actions in the app's record (`KINDS` in `src/main/planningRecord.js`: `setRelease`, `createRelease`, `deleteRelease`). Every other change to the feature docs is held by nothing: a new story, a story edited in the app's editor (US-1001), a status marker, a ticked criterion, or a story an agent writes. On a story branch such changes "stay with the story" (US-0606), so US-0030, written while `feat/US-0215` was checked out, reached `main` only inside #76. Had #76 been dropped, the story would have been lost. Planning four stories for v0.3.0 also made four separate `docs: plan …` commits. The person also reports (2026-11-18) that the waiting changes US-0607 promises ("2 planning changes waiting to be pushed") never show in the UI, and that assigning a story to a release sometimes fails with an error, not always easy to reproduce. The app has no end-to-end tests: every test of this flow mocks git or the bridge, so none of it has been run as a person runs it.
- **Acceptance Criteria:**
  - [x] **Given** I assign a story to a release, move it to another or take it out, many times in a row, also quickly one after another and while a push is running, **then** every assignment succeeds. The intermittent error is reproduced in a test first, its cause found and fixed; an error that still can happen (a file changed outside the app) names the reason and the file and keeps the change.
  - [x] **Given** changes are waiting in the record, **then** the release list shows them where I can see them without looking for it, and it is gone once they are on the target.
  - [x] **Given** the app or an agent changes `docs/FEATURES.md`, a file under `docs/features/` or a file under `docs/releases/`, by a release-list action, the app's editor or a terminal session in the app, **then** the app keeps the change in its record outside the working tree before or as soon as it is written, and holds it until the change is on `origin/main`, or on `origin/<docs branch>` when `main` is protected.
  - [x] **Given** the checkout is on a story branch, **then** a planning change that does not belong to that story (a new story, another story's markers, another release) is committed on the app's own branch from the remote target, never left in the story's working tree or swept into its commit. A change to the story's own markers and criteria stays with the story.
  - [x] **Given** the working tree is discarded (`git checkout -- <files>`, `git stash`, a branch switch) or the app is restarted, **then** every change in the record not yet on the target is applied again and the release list says so.
  - [x] **Given** a story file changed in a way the record cannot replay as an action (free text edited in the editor), **then** the record keeps the file's new content with the hash it was based on, and on a conflict names the file and keeps both versions rather than overwriting either.
  - [x] Actions made within a short window go out as one commit (`docs: plan US-XXXX, US-YYYY for vX.Y.Z`, or `docs: update US-XXXX` for edits).
  - [x] The release list shows each change still waiting, with its stories and where it is going, and a button to push now.
  - [x] Tests prove each case: a change made on a story branch, a discarded working tree, a restart, a conflicting edit, and grouped commits.
  - [x] End-to-end tests drive the built app (Electron) against a real git repository with a local bare `origin`, through the release list as a person uses it: create a release, assign stories, move one, take one out, see the waiting changes, push, and find the commit on `origin/main`; and the same with a story branch checked out, proving its branch, index and working tree are unchanged. They run in CI in the `verify` job and fail if the flow breaks.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Notes:** An `express` workflow. Builds on `src/main/planningRecord.js` and `src/main/planningSync.js` (US-0606, US-0607), the editor's writes in `src/main/fileWrite.js` (US-1001), and the release list in `src/renderer/FeaturesView.jsx`. The end-to-end tests are new for this project: Playwright's Electron support (`_electron.launch`) is the likely tool, decided in the design. To find out in the design: how agent writes in a terminal are noticed (a watcher on the three paths), and how a change is told apart as the story's own or not.
- **Dependencies:** US-0606, US-0607, US-1001

**US-0609: The app's own files and harness settings are kept in sync with `main` at all times** ✅ Released in v0.2.13
- As a **developer using THADEUS on any project**, in order to **never lose the app's own data, have the app and the coding tool disagree, or find either uncommitted in a story's branch**, I would like **every file the app writes under `.thadeus/`, and the entries it writes into the coding tool's settings (`.claude/settings.json` and the other harnesses' hook settings), to be committed and pushed to `main` (or the docs branch when `main` is protected) by the app itself, continuously, whatever branch is checked out**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** Medium
- **Background:** Asked for on 2026-11-18. The app writes `.thadeus/tokens/<intent>.json` (token readings, US-0208) while it watches a running intent, and `.thadeus/hooks/dialog.sh` (US-0213/US-0214). Nothing commits them: after US-0030 merged, its token log was still uncommitted on `main` and had to be committed by hand (`a16ce31`), and earlier token logs rode along in story commits. The person wants this as an app-wide rule, not only this repo's: all `.thadeus` files synced at all times. The same holds for the hook entries the app installs into `.claude/settings.json` (US-0213/US-0214): they sat uncommitted on `main` until committed by hand on 2026-11-18, so a clone or another machine ran the coding tool without the hooks the app reads, and the two did not work together.
- **Acceptance Criteria:**
  - [x] **Given** the app installs or updates its hook entries in a harness's settings (`.claude/settings.json`, and the other harnesses' hook files the installer writes), **then** that change is committed and pushed the same way as `.thadeus/`, and only the app's own entries are staged: a person's or AI-DLC's other edits in the same file are left for them and named.
  - [x] **Given** a clone or another machine whose committed harness settings lack the app's current hook entries, **then** the app says so and offers Install or Update (US-0214), and the result is committed.
  - [x] **Given** the app writes or changes a file under `.thadeus/`, **then** it is committed and pushed to `origin/main`, or to `origin/<docs branch>` when `main` is protected, within the push interval (US-0607) or sooner when the app is idle, using the same record and commit path as US-0608.
  - [x] **Given** a story branch is checked out, **then** the `.thadeus/` commit is made on the app's own branch in a temporary worktree, and the story's branch, index and working tree are left untouched; `.thadeus/` changes never end up in a story's commit.
  - [x] **Given** a token log that keeps growing while an intent runs, **then** its readings are committed in batches (one commit per push, `chore: sync .thadeus`), not one commit per reading.
  - [x] **Given** two machines write the same project's `.thadeus/` files, **then** a push that meets a newer `main` rebases its own commit and merges token readings without losing any (readings are append-only, US-0209); a real conflict keeps the record, names the file and pushes nothing.
  - [x] **Given** the app is set up on a project (US-0410 / the rule prompt), **then** the project gets the rule that `.thadeus/` is committed and never ignored, and a `.gitignore` entry that would hide it is reported.
  - [x] The release list (or the project's status strip) shows `.thadeus` changes waiting to be pushed, together with US-0608's planning changes.
  - [x] Tests prove: a write on a story branch, a discarded working tree, a restart, two machines' readings merged, and batching; the end-to-end tests of US-0608 include a `.thadeus` write.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look.
- **Notes:** Builds on US-0608's record and commit path (`src/main/planningRecord.js`, `src/main/planningSync.js`); the writers are `src/main/tokenReadings.js`, `src/main/usageSnapshot.js` and `src/main/agentHooks.js`. Until it ships, the project rule in `aidlc/spaces/default/memory/project.md` (Way of Working, 2026-11-18) asks for the intent's `.thadeus` files to be committed by hand when an intent finishes.
- **Dependencies:** US-0608, US-0607, US-0208, US-0213


**US-0610: The planning views show every change at once, whatever branch is checked out and whether or not it is synced yet** ✅ Released in v0.4.5
- As a **developer planning releases while a story branch is checked out**, in order to **trust what the release list and feature views show at any moment**, I would like **every planning change I make to show at once, with its sync state, and other people's pushed changes to show up live, without the app touching my branch**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** Large
- **Background:** Raised 2026-11-28 after several rounds of assigning stories and other edits that seemed to have no effect (US-0059 is the first reported symptom). The write side already keeps every change in the local record (US-0607, US-0608) and commits it on `dash/planning` without touching the checkout (US-0606). The read side (US-0036) shows `origin/main` with the branch's own story blocks on top. So a change that is still pending in the record, committed but not pushed, or waiting on a pull request to a protected `main` is not shown until it lands on `origin/main`. US-0059 fixes the reported case first; this story covers every planning change. Agreed approach: one read model in layers, built in memory and never written into the checkout.
- **Acceptance Criteria:**
  - [x] Base layer: the views read `origin/main` (or the docs branch when `main` is protected, found the same way US-0606 finds it today), as today.
  - [x] **Given** a planning change in the local record that is not on the base yet (pending, committed on `dash/planning`, pushed or waiting on a pull request), **when** a planning view reads, **then** the change is applied on top in memory and shows within one second of being saved; it leaves this layer once the base holds the same text.
  - [x] The checked-out branch's own story blocks stay on top as today; nothing is written into the checkout beyond them.
  - [x] Live updates: the views read again when the record changes, when a git ref moves (local `main`, `dash/planning`, `origin/*`), and after a background fetch every five minutes while the app is open, so a teammate's pushed change shows within five minutes without a restart or a branch switch. **Given** the remote cannot be reached, **then** the views keep the last read and say when it was fetched.
  - [x] Each changed story and release plan row shows one of four sync states: saved here, committed, pushed or waiting on a pull request, or on main.
  - [x] **Given** a change that conflicts with the base, **then** the row is flagged, and opening it shows both versions, as the record keeps them.
  - [x] **Given** a story branch is checked out, **when** a story is added to a release from the release list, **then** it shows in that release at once, as US-0059 already gives, now through this read model.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look; no new dependency.
- **Notes:** Out of scope: a teammate's changes that are not pushed yet; git carries only what is pushed, and showing them would need a shared store outside git.
- **Dependencies:** US-0036, US-0059, US-0606, US-0607, US-0608

**US-0611: The app's own files never block a branch switch, pull or merge** 📋 Planned
- As a **developer using THADEUS on a project with git**, in order to **switch branch, pull and merge whenever I want, without stashing files I never touched**, I would like **the app's own data under `.thadeus/` to never show as uncommitted changes in my checkout, while it is still committed and pushed to `main` as today**.
- **Epic:** EPIC-06
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-12-15. After merging a pull request, `git switch main` failed time after time with "Your local changes to the following files would be overwritten by checkout", naming `.thadeus/usage/<host>-<clone-id>.json` and `.thadeus/tokens/<key>.json`. The cause is in how US-0609 works: the app writes these files in the checkout, but commits them in a temporary worktree straight onto `origin/main`. The checkout's own copy therefore stays modified (or untracked) while `main` gets another version of the same file, and git refuses to overwrite it. Stashing does not solve it: both times it was tried, the app wrote the usage file again before `git stash pop`, the pop failed, and the two versions had to be compared by hand to lose no readings. US-0097 gives agents a rule for this, but a rule only handles the symptom, and it does not help a person who uses git by hand.
- **Acceptance Criteria:**
  - [ ] **Given** the app is open on a project and has recorded token readings or cost since the last sync, **when** `git status` runs in the checkout, **then** it lists no file under `.thadeus/` that the app wrote as its own data (token logs, usage snapshots, session titles, intent names, promotions, story links, dismissed hints and the AI share cache).
  - [ ] **Given** a story branch is checked out and `origin/main` holds newer `.thadeus/` files, **when** the person or an agent runs `git switch main`, `git pull --ff-only` or `git merge origin/main`, **then** no file under `.thadeus/` stops it, and no stash is needed.
  - [ ] **Given** the app writes a reading while git is switching branch, **then** the switch succeeds and the reading is kept.
  - [ ] **Given** a switch to any branch, also one with older `.thadeus/` files or none, **then** the cost and token views show the same numbers before and after it.
  - [ ] **Given** data that is not pushed yet, **when** the app restarts, is offline, or the working tree is discarded, **then** nothing is lost, and it reaches `main` (or the docs branch when `main` is protected) as US-0609 gives today, still in batches and with two machines' readings merged.
  - [ ] **Given** a project whose checkout already has modified or untracked `.thadeus/` files from an earlier version, **when** this version opens it for the first time, **then** their readings are taken over first and the checkout is clean afterwards. A file that cannot be read or taken over in full is left as it is and named.
  - [ ] **Given** a file under `.thadeus/` that the person chose to write (`.thadeus/project.json`, the hook files), **then** it is still written in the checkout, because the coding tool and other clones need it there, and it is synced as US-0609 gives.
  - [ ] **Given** a project without git or without a remote, **then** the app's data is kept and shown as today.
  - [ ] The THADEUS rule pack's line from US-0097 no longer asks for a stash; a project that has the old line is offered the new one through the existing preview and save.
  - [ ] Tests run real git in a temporary repository and prove: switch, pull and merge with unpushed readings, a write during a switch, the first start after an upgrade, a restart, and two machines' readings merged. At least one fails without the change.
  - [ ] Every text goes through `t()` in Swedish and English, in the LCARS look; no new dependency.
- **Notes:** Suggested direction, to be settled in design: keep the app's live data outside the checkout, in the app's user data next to the planning record (US-0608), and let the sync build its commit from there. The views then read the live data together with the committed files, as US-0610 does for planning. Alternatives that fall short: pausing the writes during a switch (the file is already modified by then), `git update-index --skip-worktree` (git still refuses to overwrite a changed file), and ignoring `.thadeus/` (other clones lose the data, against US-0609). Likely touches `src/main/tokenReadings.js`, `src/main/usageSnapshot.js`, `src/main/thadeusSync.js`, `src/main/planningRecord.js` and the other writers under `.thadeus/`. The hook journal (`.thadeus/journal/`) is not synced today and is out of scope.
- **Dependencies:** US-0097, US-0208, US-0209, US-0608, US-0609
