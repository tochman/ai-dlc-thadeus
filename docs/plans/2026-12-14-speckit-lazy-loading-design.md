# Spec Kit View Lazy-Loading Design

## Context

The Linux CI steady-memory check exceeded its 381 MB limit twice (383.79 MB and 383.18 MB). `ProjectView` statically imports Spec Kit views even when the open project uses AI-DLC, which can load unused view modules into the initial renderer.

## Decision

Use `React.lazy` for the Spec Kit-specific entry points in `ProjectView`: `SpeckitShell`, `FrameworkChoice`, `SpeckitRules`, and `FrameworkSection`. Add localized, accessible Suspense fallbacks at the points where those views render. Keep their props and behavior unchanged. Spec Kit setup code stays behind these lazy entry points and loads only when the corresponding setup or framework-switch flow is opened.

This changes module loading only; it does not change framework selection, project data, or user actions.

## Alternatives

- Lazy-load only `SpeckitShell`: smaller change, but leaves the chooser, rules and framework settings eagerly loaded.
- Lazy-load every nested Spec Kit component individually: more boundaries and fallback states without evidence that finer splitting is needed.
- Raise the CI memory budget: rejected because the verified 381 MB limit must not be weakened to pass this PR.

## Failure Handling and Accessibility

Suspense fallbacks use existing localized loading text where available; otherwise add matching English and Swedish strings. Mark the fallback as a status and busy region. Existing application error handling remains responsible for rejected module loads.

## Verification

- Add tests that prove Spec Kit entry points load on demand and remain usable when selected.
- Run focused renderer tests, the full Vitest suite with coverage, lint, formatting and the production build.
- Require the GitHub Linux steady-memory check to pass under the existing 381 MB budget; do not change the budget to accommodate a failure.
