# Security Test Instructions — US-0427

No new input boundary, secret or permission. The hidden perf window is set only by `THADEUS_PERF_HIDDEN=1` from `scripts/perf.mjs` and changes window visibility only. The gitleaks scan runs in CI `verify` on the PR.
