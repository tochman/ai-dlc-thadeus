# Code summary: US-9901 (closed, not reproducible)

No code changed. Step 1 measured the frame test US-0050 (b) on this Mac, 3 runs each, median p95:

| Build | CPU 1× (limit 20 ms) | CPU 6× |
|---|---|---|
| `fix/US-9901` (main after #281) | 17.4 / 17.6 / 17.7 ms | 18.4 / 17.8 / 17.8 ms |
| v0.4.8 | 17.7 / 17.6 / 17.6 ms | 18.0 / 33.2 / 32.8 ms |

The two builds are the same at CPU 1×; at 6× v0.4.8 was the noisy one. The CI Mac's 21.4 and 25.2 ms on release PR #282 were noise on that runner: a third run of `build-mac` passed, and the `v0.4.9` tag's release workflow passed and published.

The person chose to rerun the Mac build and close this story as not reproducible (2026-12-20). Steps 2–5 were not run; the intent is archived.
