# Performance test instructions (US-0428)

- **Hidden window:** `npm run perf -- --only astrometrics-heavy --scale=2` (median of 3; `PERF_RUNS` changes the count). It reports frame time, screen and GPU CPU, but it cannot show GPU fill.
- **Visible window, the real check:** start `THADEUS_TRACE=1 npm run dev` and open Astrometrics. Run three agents that write, read, edit and delete small files under `.traces/activity-test/` for about 2 minutes, while `bash .traces/sample-load.sh 170` samples CPU and memory per process. Quit with Cmd+Q, then read the trace with Perfetto trace_processor: canvas frames/s, gaps over 200 ms, GPU main-thread busy share, and `Deserializing` ms per frame.
- **Baseline and latest figures:** see `construction/code-generation/cost-ranking.md`.
