# Unit test instructions: US-9902

TDD: each test fails on today's code before the fix. During the loop run only the test being worked on (`npx vitest run <file>`); run the full suite once at the end.

- Crash: a renderer test (`tests/renderer/`) feeding Astrometrics the input found in Step 1; it must render without throwing.
- Empty ring: with no files, the scene builds a whole ring at the live radius and all five tiles render.
- Screenshots: `npm run test:visual` gains idle/empty in the window and full screen; it checks the tile column lies inside the frame between the elbows, the frame reaches the window bottom, and the quiet note clears the elbow.
- Finish: `npx vitest run tests/ --coverage` (line coverage at least 80%), `npx eslint .`, `npx prettier --check .`, `npm run test:visual`.
