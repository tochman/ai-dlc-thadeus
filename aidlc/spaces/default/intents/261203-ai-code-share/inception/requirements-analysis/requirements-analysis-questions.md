# Requirements Analysis Questions: The AI share of delivered code (US-1306)

Context found before asking: the story names the audit's `ARTIFACT_CREATED` / `ARTIFACT_UPDATED` rows as the evidence of agent writes. In this project's 108 intent audits those rows only ever name files inside the intent record. Not one names a file under `src/` or `tests/`, so the audit alone cannot attribute code. The session transcripts each harness keeps (which the app already reads for tokens and agent activity) do hold every Edit and Write call with its file path. About half of the commits on `main` since 2026-11-20 carry a `Co-Authored-By` trailer (294 of 550).

## Q1. [Product] Where the evidence of AI-written code comes from
The audit does not record code-file writes (see above), so the story's first evidence source is empty. What should count as proof that an agent wrote a changed line?

A. The harness session transcripts: every Edit or Write call an agent made during the intent's time span, matched to the files in the pull request
B. Only the `Co-Authored-By` trailers: a commit with one counts as AI work, a commit without one as hand work
C. Transcripts first; trailers only for a pull request whose transcripts are gone, and the method shown says which was used
D. Audit rows only, as the story says, and pull requests show "no evidence" until AI-DLC logs code writes
X. Other (please specify)

[Answer]: X. Other: A (transcripts), but opt-in: a project setting that is off by default. Where transcripts are missing (another machine, cleaned up) the pull request shows "no evidence". (Least process would be B, trailers; the person chose A for its precision.)

## Q2. [Product] What "edited by hand" and "mixed" mean
We cannot see the person's editor, only what agents did. How should a changed line in a merged pull request be classed?

A. Agent-written when an agent wrote that file and nothing else changed it after; hand-written when no agent touched the file; mixed when an agent wrote it and it also changed outside agent calls (for example, a later commit without agent work)
B. Agent-written when the line's text appears in an agent's write; hand-written otherwise; mixed never used
C. File level only: a file an agent touched counts as AI, any other file as hand; mixed when both a trailer-less commit and an agent touched it
X. Other (please specify)

[Answer]: A

## Q3. [Product] Where the figures show
Cost per story, epic and release (US-1303) already shows on the story and release views, and the delivery figures (US-1304) on the Velocity view.

A. Next to the cost on the story, epic and release views, plus a pull request list with the split
B. A new section in the Velocity view, with the share over time and per harness and model
C. Both: the split next to the cost, and the over-time and per-tool figures in the Velocity view
X. Other (please specify)

[Answer]: C

## Q4. [Product] Pull requests merged before this ships
Transcripts are kept by each tool and may be cleaned up; older pull requests may have no evidence left.

A. Work out every merged pull request where the evidence still exists; the rest show "no evidence", never "hand-written"
B. Only pull requests merged after the release
C. Every pull request, and those without transcripts fall back to trailers (only if Q1 is C)
X. Other (please specify)

[Answer]: A

## Q5. [Developer] How fine the line split is
A pull request diff gives added and removed lines per file. An agent's Edit call gives the old and new text.

A. Line level: match each added line in the diff to the new text of an agent write on that file; unmatched lines are hand, files with both are mixed
B. File level: all changed lines of a file take the file's class (agent, hand or mixed)
C. Line level where the transcript has the text, file level where it only has the path
X. Other (please specify)

[Answer]: B

## Q6. [Developer] Where pull requests and their diffs come from
The team squash-merges every story, so each pull request is one commit on `main` with its number in the subject.

A. Local git only: the squash commits on `main`, their number from the subject, the diff from `git show`
B. The platform connection (US-1201) for the pull request list and branch, the diff from local git
C. The platform API for both the list and the diff
X. Other (please specify)

[Answer]: A

## Q7. [Developer] Which harnesses this release covers
The app already reads Claude Code transcripts and opencode's database (US-0058, US-0061). Codex and Kiro are not read yet.

A. Claude Code and opencode now; Codex and Kiro shown as "not read yet"
B. All four in this story
C. Claude Code only; the others in a later story
X. Other (please specify)

[Answer]: A
