// US-0512 FR7, FR7.1, FR8, FR11: the pure helpers behind Fix this: which review file a finding names, and the error made one line.
import { oneLine, quoted } from './quoted.js';

const roundOf = (rel) => Number(/review-(\d+)\.md$/.exec(rel)?.[1] ?? NaN);

/**
 * US-0512 FR7, FR7.1: the round's `<stage>/reviews/review-NN.md` (NN two digits, under the unit's folder when one is
 * named), else the folder's newest review file, else null.
 */
export function reviewPath(groups, stage, round, unit) {
  const folder = unit ? `/${unit}/${stage}/reviews/` : `/${stage}/reviews/`;
  const reviews = (groups ?? [])
    .flatMap((g) => g.files ?? [])
    .map((f) => f.rel)
    .filter((rel) => rel.includes(folder) && Number.isFinite(roundOf(rel)));
  const exact = reviews.find((rel) => rel.endsWith(`${folder}review-${String(round ?? 1).padStart(2, '0')}.md`));
  return exact ?? reviews.sort((a, b) => roundOf(b) - roundOf(a))[0] ?? null;
}

/** US-0512 FR8: a logged error as one line, cut to 300 characters. */
export const errorLine = (text) => oneLine(text).slice(0, 300);

/** US-0512 FR7: the line that asks the agent to fix a review's findings; without a file it names the stage. */
export function fixReviewLine(command, path, stage) {
  return `${command} ${quoted(path ? `Fix the NOT-READY findings in ${path}` : `Fix the NOT-READY findings of the ${stage} review`)}`;
}

/** US-0512 FR8: the line that hands a logged error to the agent. */
export function fixErrorLine(command, text) {
  return `${command} ${quoted(`Fix this error: ${errorLine(text)}`)}`;
}
