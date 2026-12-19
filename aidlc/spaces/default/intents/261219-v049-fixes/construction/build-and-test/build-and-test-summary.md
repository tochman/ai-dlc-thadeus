# Build and Test Summary — 261219-v049-fixes

**Status: PASSED (run 3, after the LCARS frame changes; run 2 before it), with the perf check accepted as noise by the person.** Test strategy Minimal: no extra test instruction files.

Test types: unit and component tests (Vitest; `renderer` in jsdom), screenshot tests on the built app (Playwright + Electron, a real Chromium engine), the perf budget check (Playwright + Electron).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-SUITE | team.md Testing Posture | full suite green | 4522 passed, 1 skipped | test-results.md run 3 | build-and-test | Met |
| T-COV | team.md, NFR5 | ≥ 80% lines, full suite | 95.83% lines | full suite with coverage | build-and-test | Met |
| T-LINT | team.md Code Style | ESLint clean | clean | `npx eslint .` exit 0 | build-and-test | Met |
| T-FMT | team.md Code Style | Prettier clean | clean | `npx prettier --check .` exit 0 | build-and-test | Met |
| T-CI | Testing Contract | tests in CI before merge | — | the plan runs no CI Pipeline; `verify` runs on the pull request | — | N/A |
| FR1.1–FR1.7 | requirements.md | free-session rule | unit tests pass | full suite (Node) | build-and-test | Met |
| FR2.1–FR2.3 | requirements.md | intent-style list and detail | tests and screenshots pass | full suite (jsdom) + test:visual (Chromium) | build-and-test | Met |
| FR3.1 | requirements.md | ring takes the free space, never cut off | whole ring in every state; one layout | test:visual (Chromium), real-app shots | build-and-test | Met |
| FR3.2 | requirements.md | labels readable at 100% | whole names only, none overlapping or on a sphere | test:visual, real-app shots | build-and-test | Met |
| FR3.3 | requirements.md | Busiest on one line | one line | test:visual, real-app shots | build-and-test | Met |
| FR3.4 | requirements.md | legend boxes in chart colours | filled | test:visual, real-app shots | build-and-test | Met |
| FR3.5 | requirements.md | free sessions in the ring | ring shows free-session files | unit tests, real-app shots | build-and-test | Met |
| FR4.1 | requirements.md | screenshots fail when ring cut off or shrinks | arm layout in 6 states; ring size and overlap checked | astrometrics.visual.spec.js | build-and-test | Met |
| FR4.2 | requirements.md | own config, not in CI | `playwright.visual.config.mjs` | test:visual | build-and-test | Met |
| NFR1 | requirements.md | within `docs/perf/budgets.json` | breaches vary per run; main breaches too | `npm run perf:check` ×2 + main ×1 | build-and-test | Not Met (accepted as noise by the person) |
| NFR2 | requirements.md | index v4, old index rebuilt once | tests pass | `freeSessions.test.js` (Node) | build-and-test | Met |
| NFR3 | requirements.md | no prompt text stored | tests pass | `journalPrivacy.test.js` (Node) | build-and-test | Met |
| NFR4 | requirements.md | `t()` in sv/en, no new dependency | i18nKeys passes; only a script added to package.json | full suite | build-and-test | Met |
| NFR5 | requirements.md | test first; ≥ 80% lines | Red runs in each code summary; 95.83% | code summaries, T-COV | build-and-test | Met |

## Readiness

Build-ready: yes. Test-ready: yes. Deployment-ready: yes, once the person approves; the manual `.dmg` check stays owed before the release tag.

## Outstanding

`freeFlightMainHeapMb` and `pulseFrameP95Ms` were above main's single run; not proven to be noise. `dialogScriptReply` case 6 is a known load flake (passed in run 2).
