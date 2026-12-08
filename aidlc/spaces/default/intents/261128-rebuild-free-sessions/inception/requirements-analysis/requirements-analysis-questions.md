# Requirements Analysis Questions — US-1504: Rebuild free sessions from agent transcripts

## Q1. [product] When should the app rebuild sessions from transcripts?
The story says the app should rebuild sessions that were run outside the app, but does not specify when the scan starts.
- A. Scan automatically when a project opens, then refresh when transcript files change
- B. Scan only after I choose a rebuild/refresh action
- C. Do both: scan on open and offer a manual refresh
- D. Another trigger
- X. Other (please specify)
[Answer]: A

## Q2. [product] How much transcript history should the first scan include?
This determines whether the first rebuild is complete or limited to recent sessions.
- A. Every transcript that is available for this project
- B. Only transcripts newer than a fixed age
- C. A user-selected date range
- D. Another limit
- X. Other (please specify)
[Answer]: A

## Q3. [product] What should happen if a previously rebuilt transcript is changed or becomes unreadable?
The release story requires updated transcripts to refresh the view, while preserving useful existing journal data on failures.
- A. Replace that rebuilt session only after the new transcript has been read and validated; otherwise keep the last good session and show an error
- B. Remove the old rebuilt session and show the read error
- C. Keep the old session without surfacing the error
- D. Another behavior
- X. Other (please specify)
[Answer]: A

## Q4. [product] Which transcript sources should this story support beyond Claude Code?
The release story requires a spike for opencode and says unsupported history must be explained; other harness transcript formats are not specified.
- A. Claude Code only; report opencode and other sources as unavailable
- B. Claude Code and opencode if the spike finds usable history; report unsupported sources as unavailable
- C. Add another harness source in this story
- D. Defer all non-Claude sources to a later story
- X. Other (please specify)
[Answer]: B
