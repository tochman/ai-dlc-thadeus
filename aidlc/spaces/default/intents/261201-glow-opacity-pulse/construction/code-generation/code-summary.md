# Code summary (US-0071)

## What changed
- `src/renderer/theme.css`: every endless glow now fades a fixed peak shadow on `::after` with one opacity keyframe, `lcars-pulse`. Opacity runs on the compositor; the old `box-shadow` keyframes repainted every frame (AC1).
  - Covered: `.is-breathing`, `.is-attn`, `.lcars-dot--current`, `.lcars-live-dot`, `.update-dialog-run` (Full motion only) and the overdue question popup head.
  - The element keeps the resting shadow; durations stay the same (2.4 s, 1.6 s, 1.4 s, 1.2 s with its delay).
  - Removed keyframes: `lcars-breathe`, `lcars-attn`, `lcars-dot`, `lcars-alert`.
  - Deviation: `lcars-alert` (the overdue popup head) was not in the plan; the Red test found it, so it got the same treatment.
  - Reduced and Off: the global `animation: none` also stops `::after`, which then stays at opacity 0, so the still look is unchanged (AC2).
- `tests/e2e/motion.spec.js`: US-0050 (b) now runs twice, at CPU 1× and 6× (CDP `Emulation.setCPUThrottlingRate`), both p95 ≤ 20 ms (AC3). The scratch `zzthrottle.spec.js` is deleted.

## Skipped
- `lcars-glow` and `lcars-glow-steel` animate `filter: drop-shadow` endlessly. Not a `box-shadow`, not in this story; a new EPIC-00 story if the frame check shows them.

## Tests
- Red: `theme.test.js` failed 1, passed 37; it named `lcars-dot`, `lcars-breathe`, `lcars-attn`, `lcars-alert` (AC1, AC4).
- Green: `theme.test.js` 38 of 38 (busy-glow test reads the element and its `::after`).
- E2E: CPU 1× p95 17.6 ms; CPU 6× p95 19.6 ms (was 33 ms with the old glows). ESLint and Prettier clean.
