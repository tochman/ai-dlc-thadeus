# Unit story map: v0.4.9 fixes

| Requirement | Unit ID | Directory |
|---|---|---|
| FR1.1 | U1 | u1-free-membership |
| FR1.2 | U1 | u1-free-membership |
| FR1.3 | U1 | u1-free-membership |
| FR1.4 | U1 | u1-free-membership |
| FR1.5 | U1 | u1-free-membership |
| FR1.6 | U1 | u1-free-membership |
| FR1.7 | U1 | u1-free-membership |
| FR2.1 | U2 | u2-free-flight-view |
| FR2.2 | U2 | u2-free-flight-view |
| FR2.3 | U2 | u2-free-flight-view |
| FR3.1 | U3 | u3-astrometrics |
| FR3.2 | U3 | u3-astrometrics |
| FR3.3 | U3 | u3-astrometrics |
| FR3.4 | U3 | u3-astrometrics |
| FR3.5 | U3 | u3-astrometrics |
| FR4.1 | U2; U3 | u2-free-flight-view; u3-astrometrics |
| FR4.2 | U2 | u2-free-flight-view |

Cross-cutting: FR4.1 spans U2 (Free flight screenshots) and U3 (Astrometrics screenshots). NFR1 (perf budget) and NFR2/NFR3 (index version, privacy) sit in U1; NFR4 (`t()`, LCARS) in U2 and U3; NFR5 (TDD, 80% coverage) in every unit.

## Order within each unit

- U1: turn kinds, then per-turn facts in live and rebuilt lines, then the rules, then index v4 and commits per turn.
- U2: export `IntentRow` and cut out `DetailShell`, then the Free flight row and detail, then the screenshot setup and screenshots.
- U3: stage fit and ring size, labels, Busiest and legend, then free touches in `pulse:list`, then screenshots.

Coverage: every requirement has a unit; every unit has rows.
