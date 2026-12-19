# Anomaly configuration: v0.4.9 fixes

No automated anomaly detection. The one anomaly to watch by hand: `freeFlightMainHeapMb` and `pulseFrameP95Ms` were slightly higher on this branch than on `main` (13.24 against 12.08 MB; 22.7 against 21.2 ms). If the `.dmg` feels slower, measure those two on the next release candidate and open an EPIC-00 story when the branch-only gap holds.
