# Code Generation Plan Approval

AI-DLC built this plan without asking because plan approval is off for this
piece of work. This file is the record and asks nothing; to look at a plan
before it is built, ask in chat.

## Plan Approval

Built without asking: plan approval is off for this piece of work (from scope quick-fix).

- Builds: on the CI Mac runner, the CPU 6× frame check logs its median p95 and does not fail the build. CPU 1× keeps the hard 20 ms limit everywhere; CPU 6× still fails above 20 ms on Linux CI and lo...
- Touches: `tests/e2e/frameStats.js` (one new helper), `tests/main/frameStats.test.js`, `tests/e2e/motion.spec.js`.
- Tests: unit tests for the helper (Red first); the end-to-end check runs in CI (verify and build-mac).

Full plan: aidlc/spaces/default/intents/261201-mac-frame-report/construction/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261201-mac-frame-report/construction/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:711f4292fb65e712d70febd7f27859b0bce4dde07dca6a458b7b402819b1a16c
[Planned Source]: 50072b6d7863f2b5caf8792c3a6f1595d6e3315fa9f119df5dcc06405867a961


[Answer]: Plan approval off
