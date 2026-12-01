# Build and Test summary (US-0072)

- Unit tests 7/7 (3 new for `frameLimitApplies`, AC1-AC3); ESLint and Prettier clean; the app builds.
- The built-app frame check passes locally: CPU 1× median p95 17.7 ms, CPU 6× 18.4 ms (enforced on a local Mac).
- In CI the CPU 6× limit stays enforced on Linux (verify) and is only reported on the Mac (build-mac).
