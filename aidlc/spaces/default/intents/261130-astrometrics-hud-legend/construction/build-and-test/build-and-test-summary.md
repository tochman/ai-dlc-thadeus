# Build and Test summary (US-0423)

The Astrometrics legend now sits in two HUD panels in the stage's bottom corners (tools left, activity right), with brackets and thin lines, tags only. The foot bar and the legend row under the stage are gone, and the ring is inset so the panels never cover it.

## Sources
- `inception/requirements-analysis/requirements.md` (FR1–FR7, NFR1–NFR4)
- `construction/code-generation/code-summary.md`, `traceability.json`
- `test-results.md`, `cross-unit-traceability.md`, `build-instructions.md`

## Change after Code Generation
FR7 and `code-summary.md` name a native `title` tooltip. CI showed that breaks US-0414 FR2.1 (`noNativeTitle.test.jsx`). The names now show in the shared `Tooltip` (d64809fd). The intent of FR7 holds.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| FR1 | requirements.md | Tools legend in a HUD panel, harness legend row gone | As expected | `PulseView.test.jsx` | code-generation | Met |
| FR2 | requirements.md | Activity HUD with title, bars and key; none when idle | As expected | `PulseView.test.jsx` | code-generation | Met |
| FR3 | requirements.md | Brackets and thin lines, LCARS tokens | As expected | `theme.test.js` | code-generation | Met |
| FR4 | requirements.md | Stage fit subtracts no row under the stage | As expected | `PulseView.test.jsx` (fittedHeight) | code-generation | Met |
| FR5 | requirements.md | Both panels inside `.pulse-stage` | As expected | `PulseView.test.jsx` | code-generation | Met |
| FR6 | requirements.md | Ring inset so panels do not cover it | As expected | `pulseScene.test.jsx` | code-generation | Met |
| FR7 | requirements.md | Compact under 640 px, names in tooltip and accessible text | Shared `Tooltip`, not `title` | `PulseView.test.jsx`, `noNativeTitle.test.jsx` | code-generation | Met |
| NFR1 | requirements.md | Labelled list, key hidden from screen readers | As expected | `PulseView.test.jsx` | code-generation | Met |
| NFR2 | requirements.md | Text through `t()`, same keys in sv and en | As expected | `i18nKeys.test.js` | code-generation | Met |
| NFR3 | requirements.md | No new files or dependencies | As expected | Diff review | code-generation | Met |
| NFR4 | requirements.md | No motion in the HUD | As expected | `theme.test.js` | code-generation | Met |
| COV | team.md | 80% line coverage, full suite green in CI | Green: full suite with coverage, ESLint, Prettier, gitleaks, e2e (run 46532054926, 7m30s) | PR #208 `verify` | build-and-test | Met |

## Owed by eye
- In the built app: the US-0421, US-0422 and US-0423 Astrometrics changes look right at a wide and a narrow window. This is the hand check before the v0.3.37 tag.
