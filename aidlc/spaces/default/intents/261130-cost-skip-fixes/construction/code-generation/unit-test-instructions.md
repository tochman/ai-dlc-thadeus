# Unit Test Instructions

Run the scoped tests from the project root:

```
npx vitest run tests/renderer/Waterfall.test.jsx tests/renderer/PlanDesigner.test.jsx tests/main/fixRequest.test.js
```

Add the tooltip test file chosen in step 8 to the same command. Then:

```
npx eslint src/renderer/Waterfall.jsx src/renderer/IntentDetail.jsx src/renderer/PlanDesigner.jsx
npx prettier --check src/renderer/Waterfall.jsx src/renderer/IntentDetail.jsx src/renderer/PlanDesigner.jsx
```

The 80% line-coverage floor is checked in Build and Test and in CI.
