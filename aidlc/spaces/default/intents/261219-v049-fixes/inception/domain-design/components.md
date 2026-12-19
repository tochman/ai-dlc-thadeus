# Components: v0.4.9 fixes (US-0098, US-0099, US-0100)

All components exist already except `IntentViewShell` (cut out of `IntentList.jsx` / `IntentDetail.jsx`) and `VisualTestSuite`. Decisions are in `decisions.md` (ADR-001 to ADR-005); answers in `domain-design-questions.md` (Q1 to Q4, all A).

```yaml
components:
  - name: TurnRecorder
    summary: Writes one journal line per hook event, now with per-turn facts (src/main/journal.js, src/main/agentAdapters.js).
    behaviour: >
      Each turn line carries the project-relative paths its tools changed, the git head at turn start and end,
      and a writesProject flag set when a shell call matches the known write list (package installs, migrations,
      git commands that write, redirection into a project path). The command text is never stored (NFR3).
      opencode tool starts resolve absolute paths against the project root, so they get a path like Claude Code.
    responsibilities:
      - per-turn changed paths, turn-edge heads and the writesProject flag
      - the known shell write list
      - opencode path resolution against the project root
    depends_on: []
    dependents: []
    external_dependencies:
      - name: git
        kind: other
        purpose: read HEAD at turn edges
    entities:
      - name: TurnLine
        identifier: sessionId + turn
        attributes: [kind, command, paths, headBefore, headAfter, writesProject, tokens]
  - name: TranscriptBackfill
    summary: Rebuilds journals from Claude Code transcripts and opencode sessions (src/main/journalBackfill.js).
    behaviour: >
      Rebuilt lines carry the project-relative paths of Edit/Write (Claude) and edit/write (opencode) tool inputs,
      the writesProject flag from the same write list, and git heads where the transcript has them. Output has the
      same TurnLine shape as live hook lines, so rebuilt sessions qualify the same way.
    responsibilities:
      - paths, flag and heads for rebuilt Claude Code and opencode sessions
    depends_on: []
    dependents: []
    entities: []
  - name: TurnClassifier
    summary: Gives each turn its kind, free or framework (src/shared/turnKind.js).
    behaviour: >
      Rules in order: command, audit, carry. The clone-wide shard rule is removed. A /aidlc or /speckit- command marks
      its own turn and carries forward only while the framework run lasts; it never marks earlier turns and stops at the
      first turn with no framework activity. Only the session's own evidence decides a kind.
    responsibilities:
      - turn kinds from the session's own evidence
    depends_on: []
    dependents:
      - component: FreeSessionIndex
        interaction: classify each session's turns when the index is built
    entities: []
  - name: FreeQualification
    summary: Decides whether a turn is project work and whether a session belongs in Free flight (src/shared/freeQualification.js).
    behaviour: >
      A free turn is project work when it changed a project file (isProjectFilePath), made a commit, or has writesProject.
      A session shows when its free turns did project work and more than half of its changed files and commits came from
      free turns. Framework turns no longer refuse the session; they are marked and linked to their intent or feature.
    responsibilities:
      - the per-turn project-work rule
      - the mostly-free session rule
    depends_on: []
    dependents:
      - component: FreeSessionIndex
        interaction: keep or drop each session
    entities: []
  - name: FreeSessionIndex
    summary: Builds and serves the saved free-session index, version 4 (src/main/freeSessions.js, ipc freeflight:list).
    behaviour: >
      Reads journals once into per-turn facts; an index in an older version is rebuilt once (NFR2). A session's commits
      are the commits between each of its own turns' heads, not the whole first-to-last range. Tokens and cost are
      credited per turn kind. Listing reads only the index, inside the US-0430 perf budget (NFR1).
    responsibilities:
      - index version 4 with per-turn facts
      - per-turn commit attribution
      - free-session list, detail data and touched files
    depends_on:
      - component: TurnClassifier
        interaction: turn kinds
        style: sync
      - component: FreeQualification
        interaction: membership
        style: sync
    dependents:
      - component: PulseFeed
        interaction: touched files of free sessions
      - component: FreeFlightView
        interaction: list and detail over IPC
    external_dependencies:
      - name: git
        kind: other
        purpose: commits between turn heads
      - name: userData index file
        kind: object-store
        purpose: saved index
    entities:
      - name: FreeSessionEntry
        identifier: sessionId
        attributes: [title, harness, branch, turns, changedFiles, commits, cost, frameworkLinks]
        references:
          - entity: TurnLine
            owned_by: TurnRecorder
            relationship: each entry is built from its session's turn lines
  - name: PulseFeed
    summary: What the Astrometrics ring receives from the main process (pulse:list in src/main/pulse.js).
    behaviour: >
      Under "All project activity" it adds the touched files of free sessions, rebuilt ones included, from the same index
      Free flight reads, next to live hook touches.
    responsibilities:
      - merge free-session touches into the ring feed
    depends_on:
      - component: FreeSessionIndex
        interaction: touched files
        style: sync
    dependents:
      - component: AstrometricsView
        interaction: ring data
    entities: []
  - name: IntentViewShell
    summary: The intent list row and the detail shell (frame, header, arm, tab bar), exported for reuse.
    behaviour: >
      IntentRow is exported from IntentList.jsx; a DetailShell is cut out of IntentDetail.jsx and takes the tabs, the
      header data and the token arm as props. IntentDetail keeps its nine tabs through it; look and behaviour do not change.
    responsibilities:
      - one row component and one detail shell for intents and free sessions
    depends_on: []
    dependents:
      - component: FreeFlightView
        interaction: row and detail shell
    entities: []
  - name: FreeFlightView
    summary: Free flight list and free session detail (src/renderer/FreeFlightView.jsx).
    behaviour: >
      Rows are IntentRow with title, tool, branch, files, commits and cost. Detail is DetailShell with tabs Waterfall,
      Replay, Cost, Timeline, Turns, Files, Commits and the token arm; no pipeline, units, velocity, resume, park or
      archive. FreeRow and FreePanel's look-alike markup are deleted. All text through t(), LCARS look.
    responsibilities:
      - free session list and detail
    depends_on:
      - component: FreeSessionIndex
        interaction: list and detail
        style: sync
      - component: IntentViewShell
        interaction: row and shell
        style: sync
    dependents:
      - component: VisualTestSuite
        interaction: screenshot target
    entities: []
  - name: AstrometricsView
    summary: Astrometrics view and ring scene (src/renderer/PulseView.jsx, src/renderer/pulse/).
    behaviour: >
      The stage takes the free space of the view in full screen and in the window, so the ring is never cut off.
      Labels are readable at 100% zoom without emojis or markdown. Busiest shows agent name and tool on one line, no id
      fragment. Each READ / WRITE / DELETE legend box is filled with its chart colour.
    responsibilities:
      - ring size and fit, labels, Busiest tile, legend
    depends_on:
      - component: PulseFeed
        interaction: ring data
        style: sync
    dependents:
      - component: VisualTestSuite
        interaction: screenshot target
    entities: []
  - name: VisualTestSuite
    summary: Playwright screenshot tests with committed baselines (tests/e2e/), run locally by one npm script.
    behaviour: >
      Covers the Free flight list, a free session detail next to an intent detail on one fixture, and Astrometrics in full
      screen and in the window with live agents. Fails on layout change, a cut-off ring or a shrunken ring. Not in CI.
    responsibilities:
      - visual baselines and the npm script
    depends_on:
      - component: FreeFlightView
        interaction: screenshots
        style: sync
      - component: AstrometricsView
        interaction: screenshots
        style: sync
    dependents: []
    entities: []
```

## Component Diagram

```mermaid
graph LR
  FreeSessionIndex -->|turn kinds| TurnClassifier
  FreeSessionIndex -->|membership| FreeQualification
  PulseFeed -->|touched files| FreeSessionIndex
  FreeFlightView -->|list and detail| FreeSessionIndex
  FreeFlightView -->|row and shell| IntentViewShell
  AstrometricsView -->|ring data| PulseFeed
  VisualTestSuite -->|screenshots| FreeFlightView
  VisualTestSuite -->|screenshots| AstrometricsView
```

Text fallback: TurnRecorder and TranscriptBackfill write turn lines to the journals; FreeSessionIndex reads them, classifies with TurnClassifier, filters with FreeQualification and serves FreeFlightView and PulseFeed; AstrometricsView draws PulseFeed's data; VisualTestSuite screenshots both views.

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| TurnRecorder | per-turn facts in live journal lines | – | – | TurnLine |
| TranscriptBackfill | same facts for rebuilt sessions | – | – | – |
| TurnClassifier | turn kind from own evidence | – | FreeSessionIndex | – |
| FreeQualification | project-work and mostly-free rules | – | FreeSessionIndex | – |
| FreeSessionIndex | index v4, commits per turn | TurnClassifier, FreeQualification | PulseFeed, FreeFlightView | FreeSessionEntry |
| PulseFeed | free touches into the ring | FreeSessionIndex | AstrometricsView | – |
| IntentViewShell | shared row and detail shell | – | FreeFlightView | – |
| FreeFlightView | list and detail | FreeSessionIndex, IntentViewShell | VisualTestSuite | – |
| AstrometricsView | ring fit, labels, tiles, legend | PulseFeed | VisualTestSuite | – |
| VisualTestSuite | screenshot baselines | FreeFlightView, AstrometricsView | – | – |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| TurnLine | TurnRecorder | sessionId + turn | kind, command, paths, headBefore, headAfter, writesProject, tokens | – |
| FreeSessionEntry | FreeSessionIndex | sessionId | title, harness, branch, turns, changedFiles, commits, cost, frameworkLinks | TurnLine (TurnRecorder) |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| TurnRecorder | git | other | HEAD at turn edges |
| FreeSessionIndex | git | other | commits between turn heads |
| FreeSessionIndex | userData index file | object-store | saved index v4 |

## Rationale

| Component | Why separate |
|---|---|
| TurnRecorder / TranscriptBackfill | two sources (live hooks, rebuilt transcripts) that must produce the same line shape |
| TurnClassifier / FreeQualification | shared pure rules, tested alone; kinds and membership change for different reasons |
| FreeSessionIndex | owns the saved data and its version |
| PulseFeed | ring data has its own consumer and cadence |
| IntentViewShell | one look for two views (FR2.1, FR2.2) instead of copies |
| VisualTestSuite | committed baselines with their own run, outside CI |

Only one decomposition was viable for the UI: FR2.1 requires the intent row itself, so copying was rejected (ADR-004).
