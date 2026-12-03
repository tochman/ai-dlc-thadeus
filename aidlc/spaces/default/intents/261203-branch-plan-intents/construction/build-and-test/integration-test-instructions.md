# Integration Test Instructions: US-0059 and US-0060

## Boundaries tested

| Boundary | Test | Runs in |
|---|---|---|
| planningSync → git (real temp repositories, a story branch and `main`) | `tests/main/planningSync.test.js`: a pick, a take-out, and creating or removing a plan show at once on the story branch, and the branch's working tree is left untouched | Node, real `git` |
| planningSync previews → features release list | `tests/main/features.test.js`: the release list reads the waiting preview | Node |
| intents parser → disk folders and `intents.json` | `tests/main/intents.test.js`: a folder with no state file is left out, and a folder with one keeps the "missing" tag | Node, temp folders |
| projectService → planningSync result files | `tests/main/projectService.test.js` | Node |

## Run

```bash
npx vitest run --project scripts tests/main/planningSync.test.js
npx vitest run --project main tests/main/features.test.js tests/main/intents.test.js tests/main/projectService.test.js
```

## Test data

Every test creates its own temp git repository or folder and removes it afterwards. No shared fixtures are changed, and no network is used.

## Coverage

The project floor is 80% line coverage over `src/**`, checked by `npx vitest run tests/ --coverage`.
