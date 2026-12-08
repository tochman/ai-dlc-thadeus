# Test Results: US-0081

Machine: MacBookPro15,1, macOS. No other app copies or test runs were active (`pgrep thadeus-probe|vitest` empty).

## Full suite: `npx vitest run tests/ --coverage`

| Run | Code | Result |
|---|---|---|
| 1 | US-0081 | 1 failed / 3871 passed. `freeSessions` timing test (200 sessions under 500 ms): 2701 ms, failed after 2 retries |
| 2 | US-0081 | 2 files failed: the timing test (2537 ms) and an IPC test |
| 3 | US-0081 | 2 failed. Timing test: 537, 639 and 730 ms. IPC test "a Spec Kit turn's end keeps its feature bucket, not the free one": `onTurn` called 0 times, expected 1 |
| 4 | unchanged (`git stash` of the 3 changed files) | 242 / 242 files passed |

ESLint: clean. Prettier: clean.

## Alone

- The timing test runs in 237 and 249 ms with US-0081, against 230 ms without it.
- `tests/main/ipc.test.js` passes 3 out of 3 runs (156 tests each).

## Diagnosis

Both failures are new with US-0081: the unchanged code passes the full suite on the same machine.

- **Timing test.** Under load, the cache's `stat`, `open` and `read` per file takes much longer than one `readFile` did.
- **IPC test.** It waits a fixed 20 ms after the turn end. The turn end now does more file work before calling `onTurn`: the cache lookup, plus saving the index. Under load, it doesn't finish within 20 ms.

## After loop-back 1 (final code)

| Run | By | Result |
|---|---|---|
| Step 17, run 1 | developer | 1 failed / 3877 passed: the timing test, 2393 ms after 2 retries |
| Step 17, run 2 | developer | 3878 passed |
| Build and Test | here | 242 / 242 files, 3878 passed, 1 skipped. Line coverage 95.41% |

ESLint: clean. Prettier: clean. The IPC turn-end test passed in every run after the loop-back.

**NFR2:** 79.4 MB (226.8 − 147.4), against a target under 50 MB and a baseline of 65.1 MB. Not met.

**NFR3:** the timing test is still unreliable under the full suite (1 failure in 3 runs). It was already near its limit on the unchanged code (501–609 ms in an earlier run).

**The person approved Code Generation with both misses known (2026-12-05).**

## NFR2 (from Code Generation, first build)

Free flight memory, main process minus start: 113.1 MB, against a target under 50 MB and a baseline of 65.1 MB. Not met.

## Loop-Back Log

### Loop-back 1

- **Failure:** the timing test (0.5–2.7 s, limit 500 ms) and the IPC turn-end test fail under the full suite. NFR2 memory is 113 MB.
- **Root cause:** the cache does more file work per load and per turn end, and it keeps every compact line in memory until the app quits.
- **Fix:**
  - keep a short summary per session instead of every line;
  - read a file that isn't in the cache with one `readFile`;
  - save the index only when the list loads, never at a turn end.
- **Chosen by:** the person, "Retry with fix" (2026-12-05).
