# Performance test instructions (US-0072)

The frame check still fails above 20 ms median p95 at CPU 1× everywhere, and at CPU 6× on Linux CI and on a local Mac. Only the CI Mac at CPU 6× logs the median instead of failing, because the shared runner's slowdown measures the runner, not the app.
