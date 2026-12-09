# Requirements Analysis Questions: US-0610

Facts from the code: the planning record (`<userData>/planning/<hash>.json`) keeps actions as `pending`, `committed` or `conflict`, and deletes an entry once it is pushed. The pull-request outcome lives only in the scheduler's last result. US-0059's previews are kept in memory and lost on restart. The only fetch runs inside the push step, when something is ahead of origin. A `.git/HEAD` move does not reload the views.

## Q1. Pushed and waiting-on-PR states
The story needs four sync states, but a pushed change leaves the record today. How should the app know a change is pushed or waiting on a pull request?

A. Keep the entry after the push, as `pushed` (with the pull request's number when one is open), and drop it only when the base holds the same text
B. Work it out from git each read (compare `dash/planning` and the docs branch with the base), without keeping pushed entries
C. Both: keep the entry, and check it against git on each read
X. Other (please specify)

[Answer]: A

## Q2. Background fetch every five minutes
When should the five-minute fetch run?

A. While the app is open and online, for the open project, whether or not anything is waiting to push
B. Only while a planning view (release list or feature views) is shown
C. For every project in the app's list, not only the open one
X. Other (please specify)

[Answer]: A

## Q3. Where the sync state shows
A. A small LCARS chip on each changed release row and story row (four states), with a short legend in the existing planning sync block
B. Only in the planning sync block, listed per change
C. On the rows only, no legend
X. Other (please specify)

[Answer]: A

## Q4. US-0059 previews
Previews of waiting writes are kept in memory and lost on restart. Should they move into the new read model?

A. Yes: every waiting change comes from the planning record, so it survives a restart, and the in-memory previews are removed
B. Keep the in-memory previews alongside the record
X. Other (please specify)

[Answer]: A

## Q5. Opening a conflict
A. Open the existing conflict panel (both versions, Use mine / Keep theirs) from the flagged row
B. A read-only view of both versions from the row; resolving stays in the planning sync block
X. Other (please specify)

[Answer]: A
