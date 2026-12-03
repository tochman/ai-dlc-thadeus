# Requirements: The AI share of delivered code (US-1306)

## Intent analysis

A team lead wants to know how much of what the team ships came from agent work and how much was written by hand. The figures cover each merged pull request, story, epic and release, broken down per harness and model. Where the evidence is unclear the figure says "mixed" and never guesses. The AI-DLC audit does not record writes to code files, so the evidence comes from the harness session transcripts the app already reads. Reading them is opt-in and off by default.

## Functional requirements

**FR1. Opt-in setting**
- FR1.1 A project setting in Configuration turns the AI share on or off. It is off by default.
- FR1.2 While it is off, no transcript is read for this purpose. The views show a short line that the figure is off, with a link to the setting.

**FR2. Merged pull requests from local git**
- FR2.1 A merged pull request is a squash commit on `main` whose subject carries `(#NN)`. Its changed files and line counts come from `git show --numstat`. No network call is made.
- FR2.2 A pull request is tied to its story by the story ID in its subject (for example `US-1306`), and through the story to its epic and release.

**FR3. Evidence from transcripts**
- FR3.1 For each pull request, the app collects the Edit and Write calls (or opencode's file-writing tools) that agents made in Claude Code transcripts and opencode's database. It looks inside the pull request's time span (from the first commit on its branch, or the intent's start, to the merge) and keeps the calls whose file is in the pull request.
- FR3.2 Each collected write keeps its harness, its model, and the time it was made.

**FR4. Classes per file**
- FR4.1 Agent: an agent wrote the file in the span, and the file did not change outside agent calls after the last agent write.
- FR4.2 Hand: no agent touched the file in the span.
- FR4.3 Mixed: an agent wrote the file, and it also changed outside agent calls. One example is a later commit on the branch with no agent write to that file after it.
- FR4.4 All changed lines of a file take that file's class (file level). The method is shown with the figures: "file level, from session transcripts".

**FR5. No evidence is never hand**
- FR5.1 A pull request whose span has no readable transcripts on this machine shows "no evidence". It never counts as hand-written. This covers sessions run on another machine, cleaned-up transcripts, and spans before the transcripts begin.
- FR5.2 The share of AI-written lines is taken only over pull requests that have evidence. The figure says how many pull requests had none.

**FR6. Where the figures show**
- FR6.1 The story, epic and release views show the agent, hand and mixed lines and the AI share, next to the cost (US-1303). The story view lists its pull requests, each with its split.
- FR6.2 The Velocity view gets a section with the AI share of lines over time, and the share of pull requests with agent work in them.
- FR6.3 The same section breaks the agent lines down by harness and model. Codex and Kiro show as "not read yet".

**FR7. Existing pull requests**
- FR7.1 Every merged pull request is worked out when the setting is turned on, as far as the evidence reaches (FR5.1). New merges are added as they appear.

## Non-functional requirements

- **NFR1** Nothing is written in `aidlc/` or to git. Results may be cached in the app's own `.thadeus/` area.
- **NFR2** With the setting off, the feature costs nothing: no transcript reads and no git calls for it.
- **NFR3** Working out 200 merged pull requests takes under 10 seconds on a current laptop, off the UI thread. Later opens use the cache and only work out new merges.
- **NFR4** Every text goes through `t()` with keys in `sv.json` and `en.json`, in the LCARS look.
- **NFR5** A transcript or git read that fails leaves that pull request as "no evidence" and logs the cause. The rest of the figures still show.
- **NFR6** Tests are written first, and line coverage stays at 80% or above.

## Constraints

- Local git only. The platform connection (US-1201) is not needed for this story.
- Reuse the transcript readers for Claude Code (US-0058) and opencode (US-0061). No new dependency.
- The team squash-merges every story, so one pull request is one commit on `main`.

## Assumptions

- The branch's own commits may be gone after the squash. When they are, the span starts at the intent's start from its audit, else 24 hours before the merge, and the figure is labelled as an estimate. [assumption]
- A file write in a transcript whose path is outside the project is ignored. [assumption]

## Out of scope

- Line-level matching of text. Codex and Kiro transcripts (a later story).
- Co-Authored-By trailers as evidence. Per person and per machine figures (US-1307).
- Changing AI-DLC to log code writes in the audit.

## Open questions

None.
