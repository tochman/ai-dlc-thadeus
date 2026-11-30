// US-0511 FR0.1: the agent-line text helpers, moved out of planChange.js so Go back here and Fix this share them.

/** US-0509 NFR1: one line for the agent tab: every control character, line and paragraph separator becomes a space. */
export const oneLine = (text) =>
  String(text ?? '')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ')
    .trim();

/** US-0509 NFR1, US-0511 FR5: the person's text as one quoted argument on the agent line, `\` and `"` escaped. */
export function quoted(text) {
  return `"${oneLine(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
