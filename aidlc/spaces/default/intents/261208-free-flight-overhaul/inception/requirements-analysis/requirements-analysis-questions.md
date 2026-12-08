# Requirements Analysis Questions: US-1509 Free flight overhaul

The story and the code scan settle most of it: the view must match the intents list in look and behaviour, scroll inside its frame, keep its cost rule, and use `t()` with no emojis. The questions below cover what neither says.

## Q1: Design pass

The story asks for rendered full-size retina pictures of the real app, approved before the build, with visual changes behind a switch until then. How should the design pass run?

A. Inside Code Generation: build the new view behind a switch, render retina screenshots of the real app off-screen (never on your screen), show them for approval, then turn the switch on and remove the old view
B. Before any code: draw static mockups (an HTML page in the app's CSS) for approval, then build to match
C. Both: mockups first, then screenshots of the built view before the switch goes on
X. Other (please specify)

[Answer]: A

## Q2: Telling rows apart

Two sessions that start in the same minute on the same branch must look different. Today the row's "first file" can be a file that was only read, and rebuilt sessions have no files at all. What should a row show to tell them apart?

A. Saved title if there is one; otherwise the first file it changed (writes only, which needs a read/write mark in the session record) and its turn count; rebuilt sessions show their first prompt instead
B. Saved title if there is one; otherwise its first prompt, shortened, and its turn count
C. Saved title if there is one; otherwise the first file it touched (reads included, as now) and its turn count
X. Other (please specify)

[Answer]: A

## Q3: How far the list matches the intents list

The intents list has a status strip per row, a turn count and dots on the right, sorting, filters, and a count and live strip on the navigation arm. Free flight has none of these. How much should it get?

A. All of it: status strip (live or finished), turn count on the right, newest-first sort, the same filters where they apply, and the arm count and live strip
B. The look and the arm count and live strip, but no filters (newest first only)
C. The look only; no new behaviour
X. Other (please specify)

[Answer]: A

## Q4: The detail panel

The intents detail is a `DiagonalFrame` with readouts, chips and tiles. The Free flight detail is a bare panel, and its turn list shows one identical "Free" chip per turn. What should the new detail show?

A. The same frame: readouts (started, duration, turns, cost, branch), a files tile (changed files, opening in the editor), a commits tile (linked to their pull request), and a turn list where each turn shows its time, prompt (shortened) and cost; the title is renamed in place as now
B. The same frame and readouts, files and commits, but no per-turn list
C. Keep today's content and only restyle it in the frame
X. Other (please specify)

[Answer]: A

## Q5: Reload cost

Each reload asks the platform for merged pull requests and runs one `git` command per session, up to once a second while a session is writing. More data per row makes this worse. What should happen?

A. Cache pull requests and commits per session, and only recompute a session that changed; pull requests are fetched at most once a minute
B. Leave it as it is in this story; handle it in US-0430 (performance)
C. Load commits and pull requests only when a session's detail is opened
X. Other (please specify)

[Answer]: B
