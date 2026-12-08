# Requirements Analysis Questions: US-0082

The story sets most of the behaviour. These two questions cover what it leaves open.

## Q1. [Developer] Which views load on demand?

A. Only the views the story names: Astrometrics, Velocity, Replay, the waterfall, the token view, the plan views and the markdown reader.
B. Every view behind an arm block except the first one a project opens (also Free flight, Cost, Machines, Features, Configuration and Settings), as long as the 2 MB target needs it.
X. Other (please specify)

[Answer]: A

## Q2. [Operations] Where is the "under 2 MB" check run?

A. As a step in CI's `verify` job right after the end-to-end build, so it uses the build that is already there (a small script, `scripts/check-bundle.mjs`, with its own unit test).
B. As a vitest test that reads `out/renderer/assets/` and is skipped when there is no build. This is simpler, but it only checks when someone has built first.
C. Inside `npm run perf` only, so it is local and never in CI.
X. Other (please specify)

[Answer]: B
