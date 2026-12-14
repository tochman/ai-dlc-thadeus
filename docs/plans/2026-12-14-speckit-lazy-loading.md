# Spec Kit View Lazy-Loading Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Keep Spec Kit-only renderer modules out of the initial load for non-Spec-Kit projects and bring the Linux steady-memory check below its existing limit.

**Architecture:** Replace the direct imports of Spec Kit-specific view roots in `ProjectView` with `React.lazy` imports, including the framework chooser, rules view, and framework settings section. Wrap each conditional view with an accessible localized Suspense fallback; preserve component props and behavior. `SetupSpeckit` stays behind its lazy parents.

**Tech Stack:** React `lazy`/`Suspense`, Vitest 5 renderer project, Electron/Vite, Playwright.

---

### Task 1: Add lazy-loading behavior coverage

**Files:**
- Modify: `tests/renderer/ProjectView.test.jsx`
- Test: `tests/renderer/ProjectView.test.jsx`

**Step 1: Add a deferred-import test for a Spec Kit view**

Add a test using a deferred mocked Spec Kit view module. Render the owning `ProjectView` condition, assert the localized loading status is shown while the module is unresolved, resolve it, and assert the existing view content renders with the expected props.

**Step 2: Run the focused renderer test and confirm the new case fails**

Run: `npx vitest run --project renderer tests/renderer/ProjectView.test.jsx`

Expected: the new lazy-loading case fails because the view currently renders synchronously and has no Suspense fallback.

---

### Task 2: Lazy-load Spec Kit view roots

**Files:**
- Modify: `src/renderer/ProjectView.jsx`
- Modify: `src/shared/locales/en.json`
- Modify: `src/shared/locales/sv.json`

**Step 1: Replace eager imports with `React.lazy`**

Lazy-load `SpeckitShell`, `FrameworkChoice`, `SpeckitRules`, and `FrameworkSection`. Keep their existing render conditions, props, and surrounding layout unchanged.

**Step 2: Add localized accessible loading fallbacks**

Wrap each lazy view in `Suspense` with a localized status fallback marked busy. Reuse an existing loading translation if one is appropriate; otherwise add the same semantic key and Swedish/English translations.

**Step 3: Run the focused renderer tests**

Run: `npx vitest run --project renderer tests/renderer/ProjectView.test.jsx tests/renderer/SpeckitFeatures.test.jsx tests/renderer/SpeckitShell.test.jsx`

Expected: all existing framework-selection, rules, settings, Spec Kit overview, and new fallback tests pass.

---

### Task 3: Verify build and memory target

**Files:**
- No planned source changes; investigate any failure before editing further.

**Step 1: Build the production app**

Run: `npx electron-vite build`

Expected: main, preload, and renderer bundles build successfully.

**Step 2: Run the Linux steady-memory check in CI**

Run: `npm run perf:check -- --steady` in the CI Linux environment.

Expected: Linux `memoryMb` and `memoryHourMb` are each at or below 381 MB. Do not modify `docs/perf/budgets.json` to accommodate a failing result.

**Step 3: Run the required project verification**

Run: `npx vitest run tests/ --coverage`, `npm run lint`, and `npm run format:check`.

Expected: all tests pass, line coverage remains at least 80%, and lint/format checks pass.
