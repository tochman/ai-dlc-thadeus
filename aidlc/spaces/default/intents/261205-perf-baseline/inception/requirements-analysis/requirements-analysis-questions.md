# Requirements Analysis Questions: US-0080

US-0080 already sets most of what `npm run perf` does. These questions only cover what the story leaves open.

## Q1. [Developer] Where does `npm run perf` get the built app from?

A. It builds first every time (`electron-vite build`, as `npm run screenshots` does), then measures `out/main/index.js` the same way the end-to-end tests do
B. It measures the existing `out/` and stops with a clear message when there is no build
C. It builds only when `out/` is missing or older than `src/`
X. Other (please specify)

[Answer]: A

## Q2. [Developer] How many runs make up one result?

A. One run
B. Three runs; each figure is the median
C. Five runs; each figure is the median
X. Other (please specify)

[Answer]: B

## Q3. [Developer] Which runs does the 25% regression check compare against the baseline?

A. Any run on the same platform (macOS or Linux), even on another machine
B. Only runs on the same platform and the same machine model; on any other machine it reports the figures and skips the check
X. Other (please specify)

[Answer]: A

## Q4. [Operations] Does CI run `npm run perf`?

A. No. It runs locally only, because CI runners differ from run to run and the baseline belongs to one machine
B. Yes, report only: CI prints the figures and never fails on them
C. Yes, and CI fails on a regression
X. Other (please specify)

[Answer]: A
