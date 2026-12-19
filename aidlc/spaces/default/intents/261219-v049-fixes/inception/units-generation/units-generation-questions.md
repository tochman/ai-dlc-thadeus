# Units Generation questions: v0.4.9 fixes

Already decided (Requirements Analysis plan, saved scope `multi-userstory-express`): one unit per story, all in the one desktop app, shipped together as v0.4.9.

## Q1. [Developer] Decomposition plan and where the visual-test setup lives

Proposed units:
- U1 `u1-free-membership` (library, M): US-0098, FR1.1 to FR1.7, components TurnRecorder, TranscriptBackfill, TurnClassifier, FreeQualification, FreeSessionIndex. No dependency.
- U2 `u2-free-flight-view` (ui, M): US-0099, FR2.1 to FR2.3 plus the Free flight screenshots of FR4, components IntentViewShell, FreeFlightView.
- U3 `u3-astrometrics` (ui, M): US-0100, FR3.1 to FR3.5 plus the Astrometrics screenshots of FR4, components PulseFeed, AstrometricsView. Depends on U1 (FR3.5 reads free-session touched files from the new index).

The Playwright screenshot setup (baseline folder, compare settings, the one npm script of FR4.2) is shared by U2 and U3.

A. Approve the plan; the screenshot setup and npm script are built in U2, and U3 depends on U2 for them (recommended: no extra unit; stories run one at a time anyway)
B. A fourth unit `u4-visual-tests` holds the setup and all screenshots, depending on U2 and U3
C. Each of U2 and U3 adds its own part of the setup; no dependency between them (risk of a merge clash on the npm script)
X. Other (please specify)

[Answer]: A
