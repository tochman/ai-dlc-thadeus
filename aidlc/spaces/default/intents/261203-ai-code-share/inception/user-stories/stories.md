# User Stories: The AI share of delivered code (US-1306)

Cut by user journey. Personas: P1 team lead, P2 developer (see `personas.md`).

## US1.1 Turn the AI share on (Must Have)
As a team lead, I want to turn the AI share on per project, so that no transcripts are read until I choose it.
- **AC1.1.1** Given a project, when I open Configuration, then an "AI share" setting shows, off by default.
- **AC1.1.2** Given the setting is off, when any story, epic, release or Velocity view opens, then no transcript or git read is made for it and a short line says the figure is off, with a link to the setting.
- **AC1.1.3** Given I turn it on, when the work-out runs, then every merged pull request is worked out off the UI thread and the results are cached under `.thadeus/`; nothing is written in `aidlc/` or git.
- **AC1.1.4** Given results are cached, when I open the views again, then only pull requests merged since are worked out.

## US1.2 See one pull request's split (Must Have)
As a developer, I want each of my merged pull requests listed with its agent, hand and mixed lines, so that I can check how it was classed.
- **AC1.2.1** Given a squash commit on `main` whose subject has `(#NN)` and a story ID, when the story view opens, then the pull request is listed under that story with its line split from `git show --numstat`.
- **AC1.2.2** Given an agent wrote a file in the pull request's span and nothing changed it after, then all its changed lines count as agent.
- **AC1.2.3** Given no agent touched a file in the span, then its lines count as hand.
- **AC1.2.4** Given an agent wrote a file and it also changed outside agent calls after the last agent write, then its lines count as mixed.
- **AC1.2.5** Given the split is shown, then the method reads "file level, from session transcripts", and "estimate" when the span had to start at the intent's start or 24 hours before the merge.
- **AC1.2.6** Given a transcript write to a path outside the project, then it is ignored.

## US1.3 Trust "no evidence" (Must Have)
As a developer, I want a pull request without readable transcripts to show "no evidence", so that missing data is never counted as hand work.
- **AC1.3.1** Given a pull request whose span has no readable transcript on this machine, then it shows "no evidence" and adds nothing to the hand lines.
- **AC1.3.2** Given a transcript or git read fails, then that pull request shows "no evidence", the cause is logged, and the other figures still show.
- **AC1.3.3** Given some pull requests have no evidence, then every share is taken only over those with evidence and says how many had none.

## US1.4 See story, epic and release figures (Must Have)
As a team lead, I want the agent, hand and mixed lines and the AI share next to the cost on the story, epic and release views, so that I can weigh what the work cost against how it was made.
- **AC1.4.1** Given a story with merged pull requests, then its view shows the summed split and AI share next to its cost (US-1303).
- **AC1.4.2** Given an epic or a release, then its view sums the split over its stories' pull requests the same way.
- **AC1.4.3** Given every text in these figures, then it goes through `t()` with keys in `sv.json` and `en.json`, in the LCARS look.

## US1.5 See the trend and the per-tool split (Should Have)
As a team lead, I want a Velocity section with the AI share over time and per harness and model, so that I can see how our way of working changes.
- **AC1.5.1** Given merged pull requests over time, then the section shows the AI share of lines and the share of pull requests with agent work, per period.
- **AC1.5.2** Given agent writes from Claude Code and opencode, then the agent lines are broken down by harness and model.
- **AC1.5.3** Given Codex or Kiro, then they show as "not read yet".

## Dependencies and INVEST notes
- US1.1 comes first; US1.2 and US1.3 share the classifier and are built together; US1.4 and US1.5 read the same cached results.
- Each story is testable on its own against fixture git history and fixture transcripts. NFR3 (200 pull requests in under 10 s) is checked in Build and Test.
