# Code Summary: US-0063 Astrometrics keeps one ring size and fits the window

## What changed

- `src/renderer/PulseView.jsx`, `fit()`: the stage height now subtracts everything below it (harness legend and foot strip, with margins, FR1) and the frame's bottom padding that holds the LCARS bottom bar (FR3). The foot strip is always laid out, hidden while idle (`pulse-foot--idle`, `aria-hidden`), so the first touch does not shrink the ring (FR2).
- `src/renderer/theme.css`: legend margin `10px 0 0`; `.pulse-foot--idle { visibility: hidden; }`. No emojis added to the ring.
- `tests/renderer/PulseView.test.jsx`: helper `fittedHeight(snapshot, framePad)` with stubbed layout; three new tests (FR1, FR2, FR3).

## Red, then green

- FR1 red: the stage height ignored the legend and foot (stage ran past the foot bar). Green: expects 586px.
- FR2 red: the stage height differed before and after the first touch (the foot strip appeared). Green: same height both ways.
- FR3 red: `expected '586px' to be '516px'` (the 70px frame padding was not subtracted). Green: 516px.

## Results

- `npx vitest run --project renderer tests/renderer/PulseView.test.jsx`: 26 of 26 pass; related renderer tests (85) pass.
- ESLint and Prettier clean on the touched files.
