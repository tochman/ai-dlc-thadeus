# Performance Test Instructions

## Sources
- `inception/requirements-analysis/requirements.md` (NFR3, NFR4)

- Flash caps are tested: at most 8 new flashes per second and 2 per place per second; the list is bounded by the 2 s look-back.
- By eye: under a busy agent the ring keeps a smooth frame rate.
