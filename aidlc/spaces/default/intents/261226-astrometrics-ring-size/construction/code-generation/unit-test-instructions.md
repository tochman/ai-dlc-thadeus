# Unit test instructions: US-9903

TDD: each test fails on today's code before the fix. Record the failing output. During the loop run only the test being worked on.

- **Setup:** vitest is already configured (`renderer` project, jsdom). Nothing to install.
- **Run:** `npx vitest run tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx tests/renderer/pulseSprites.test.jsx`
- **Screenshots (local only):** `npm run test:visual`

| Criterion | Test |
|---|---|
| AC1, AC2 | The ring follows the room down to 75% of full size, then keeps it (just above, at and far below the floor) |
| AC3 | Lowest zoom is 75% at full space and 100% at the floor; a zoomed-out view is lifted when the terminal opens; a bad value gives 100% |
| AC4 | Ring text is at least 10 px and lines at least 1 px at the lowest zoom; cached pictures match the shown size |
| AC6 | The ring's cells hold the open project's folders and no made-up text, with files touched and with none; ignored folders are left out; a project without git, or with no folders, still draws a whole ring |
| AC5 | Screenshots, terminal closed and open: same layout, the terminal covers the ring's lower part |

- **Existing tests that change on purpose:** those that expect a 50% lowest zoom, and the screenshot check that the stage ends above the open terminal. No other expectation is loosened.
- **Mocks and data:** use the canvas and layout stand-ins and the fixtures already in these test files.
- **Coverage:** the project's 80% line floor is checked by Build and Test on the full suite.
