# Requirements Analysis Questions: US-0430

The story's criteria are clear; these settle the choices it leaves open.

## Question 1
Bridge costs about 6% CPU while shown and idle, mostly from an animated drop-shadow filter on the token segments (`lcars-glow-steel`). In US-0429 you kept the look while shown. How should Bridge's idle CPU drop?

A) Same look, cheaper means: replace the animated filter with a pre-drawn glow animated only by opacity/transform (compositor-only), and shown screenshots before and after for your approval
B) Change the look: slow down or stop some of the endless animations (shown to you first)
C) Keep the look and its cost; record the figure only
X) Other (please specify)

[Answer]: A

## Question 2
US-1509 left Free flight's reload cost here: each reload asks the platform for merged pull requests and runs one `git` call per session, up to once a second while a session writes. What should the fix be?

A) Cache commits and pull requests per session, recompute only a changed session, and fetch pull requests at most once a minute
B) Load commits and pull requests only when a session's detail is opened
C) Profile first, then fix only what the profile shows on top
X) Other (please specify)

[Answer]: A

## Question 3
The story is Large, with five independent fixes. How should it ship?

A) One story, one pull request, all five fixes
B) Split: Free flight (profile, budget, reload cost) stays in US-0430; the four older costs move to a new story US-0431 for v0.4.5
X) Other (please specify)

[Answer]: A
