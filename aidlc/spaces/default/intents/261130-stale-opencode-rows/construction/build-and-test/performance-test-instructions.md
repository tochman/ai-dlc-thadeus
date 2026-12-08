**Collaborator:** aidlc-quality-agent

# Performance Test Instructions: US-0064

None needed. `activityOf` adds one pass over rows it already builds, so the cost grows linearly with the row count. The old sessions still sit in `activityState` (out of scope, marked `ponytail:`); prune them there if memory ever matters.
