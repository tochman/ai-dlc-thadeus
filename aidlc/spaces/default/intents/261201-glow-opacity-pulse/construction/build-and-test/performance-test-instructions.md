# Performance test instructions (US-0071)

- After `npx electron-vite build`: `npx playwright test tests/e2e/motion.spec.js`
- US-0050 (b) runs at CPU 1× and 6× (CDP `Emulation.setCPUThrottlingRate`). Each needs more than 60 frames and p95 ≤ 20 ms.
- The 6× run stands in for the slower CI Mac that failed `build-mac` on #209.
