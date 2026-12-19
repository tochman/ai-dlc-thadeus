# Build and Test Summary — 261219-v049-fixes

**Status: FAILED (run 1).** Build passes; suite, Astrometrics requirements and the screenshot check do not. Test strategy Minimal: no extra test instruction files.

Test types: unit and component tests (Vitest; `renderer` in jsdom), screenshot tests on the built app (Playwright + Electron, a real Chromium engine), the perf budget check (Playwright + Electron).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| T-SUITE | team.md Testing Posture | full suite green | 3 failed (1 fixed, 1 load flake, 1 open) | test-results.md | build-and-test | Not Met |
| T-COV | team.md, NFR5 | ≥ 80% lines, full suite | no report (suite failed) | test-results.md | build-and-test | Unverified |
| T-LINT | team.md Code Style | ESLint clean | clean | `npx eslint .` exit 0 | build-and-test | Met |
| T-FMT | team.md Code Style | Prettier clean | clean | `npx prettier --check .` exit 0 | build-and-test | Met |
| T-CI | Testing Contract | tests in CI before merge | — | the plan runs no CI Pipeline | — | N/A |
| FR1.1–FR1.7 | requirements.md | free-session rule | unit tests pass | full-suite run (Node) | build-and-test | Met |
| FR2.1–FR2.3 | requirements.md | intent-style list and detail | tests and screenshots pass | full suite (jsdom) + test:visual (Chromium) | build-and-test | Met |
| FR3.1 | requirements.md | ring takes the free space, never cut off | cut off at the bottom; small in baselines | person's screenshot, baselines | code-generation (U3) | Not Met |
| FR3.2 | requirements.md | labels readable at 100% | labels overlap and cut | person's screenshot | code-generation (U3) | Not Met |
| FR3.3 | requirements.md | Busiest on one line | wraps to two lines | person's screenshot | code-generation (U3) | Not Met |
| FR3.4 | requirements.md | legend boxes in chart colours | empty outlines | person's screenshot | code-generation (U3) | Not Met |
| FR3.5 | requirements.md | free sessions in the ring | ring shows free-session files | person's screenshot, unit tests | build-and-test | Met |
| FR4.1 | requirements.md | screenshots fail when ring cut off or shrinks | small ring passes; left-arm layout not covered | astrometrics.visual.spec.js | code-generation (U3) | Not Met |
| FR4.2 | requirements.md | own config, not in CI | `playwright.visual.config.mjs` | test:visual | build-and-test | Met |
| NFR1 | requirements.md | within `docs/perf/budgets.json` | check running; its Free flight selectors look stale | `npm run perf:check` | build-and-test | Unverified |
| NFR2 | requirements.md | index v4, old index rebuilt once | tests pass | `freeSessions.test.js` (Node) | build-and-test | Met |
| NFR3 | requirements.md | no prompt text stored | tests pass | `journalPrivacy.test.js` (Node) | build-and-test | Met |
| NFR4 | requirements.md | `t()` in sv/en, no new dependency | i18nKeys passes; only a script added to package.json | full suite | build-and-test | Met |
| NFR5 | requirements.md | test first; ≥ 80% lines | Red runs in each code summary; coverage open | code summaries, T-COV | build-and-test | Unverified |

## Readiness

Build-ready: yes. Test-ready: no. Deployment-ready: no.

## Outstanding

U3 (Astrometrics) does not meet FR3.1–FR3.4 or FR4.1 in the layout the person runs; `PulseView.jsx` breaks the no-native-title rule; `scripts/perf.mjs` still uses Free flight test ids U2 removed (`free-flight-session`, `free-flight-open`).
