// US-0512 FR7, FR7.1, FR8, FR11: the review path rule and the error cleaning behind Fix this.
import { describe, expect, it } from 'vitest';
import { errorLine, fixErrorLine, fixReviewLine, reviewPath } from '../../src/shared/fixRequest.js';

const R = 'aidlc/spaces/default/intents/261130-a/construction/code-generation/reviews';
const groups = (...names) => [{ dir: 'construction/code-generation/reviews', files: names.map((n) => ({ name: n, rel: `${R}/${n}` })) }];

describe('reviewPath', () => {
  it('names the round with two digits', () => {
    expect(reviewPath(groups('review-01.md', 'review-02.md'), 'code-generation', 1)).toBe(`${R}/review-01.md`);
  });

  it('names round 10 as review-10.md', () => {
    expect(reviewPath(groups('review-01.md', 'review-10.md'), 'code-generation', 10)).toBe(`${R}/review-10.md`);
  });

  it("falls back to the stage's newest review file when the round's is missing", () => {
    expect(reviewPath(groups('review-02.md', 'review-10.md', 'review-09.md'), 'code-generation', 11)).toBe(`${R}/review-10.md`);
  });

  it("looks in the finding's unit folder when it names a unit", () => {
    const g = [{ dir: 'x', files: ['alpha', 'beta'].map((u) => ({ name: 'review-01.md', rel: `c/${u}/nfr-design/reviews/review-01.md` })) }];
    expect(reviewPath(g, 'nfr-design', 1, 'beta')).toBe('c/beta/nfr-design/reviews/review-01.md');
  });

  it('is null when the stage has no review file', () => {
    expect(reviewPath(groups('review-01.md'), 'functional-design', 1)).toBeNull();
    expect(reviewPath([], 'code-generation', 1)).toBeNull();
    expect(reviewPath(undefined, 'code-generation', 1)).toBeNull();
  });
});

describe('errorLine', () => {
  it('makes the error one line', () => {
    expect(errorLine('boom\n  at x.js:1\r\n  at y.js:2')).toBe('boom at x.js:1 at y.js:2');
  });

  it('cuts it to 300 characters', () => {
    expect(errorLine('a'.repeat(400))).toHaveLength(300);
  });

  it('makes a 2,000-character multi-line error one line of 300 characters (US-0512)', () => {
    const line = errorLine(Array.from({ length: 40 }, (_, i) => `line ${i} ${'x'.repeat(42)}`).join('\n'));
    expect(line).toHaveLength(300);
    expect(line).not.toMatch(/[\r\n]/);
  });

  it('removes control characters', () => {
    expect(errorLine(`bad${String.fromCharCode(7)}\u2028thing`)).toBe('bad thing');
  });
});

describe('fix lines', () => {
  it('asks to fix the findings in the review file, as one quoted argument', () => {
    expect(fixReviewLine('/aidlc', `${R}/review-02.md`, 'code-generation')).toBe(`/aidlc "Fix the NOT-READY findings in ${R}/review-02.md"`);
  });

  it('names the stage instead when there is no review file', () => {
    expect(fixReviewLine('/aidlc', null, 'code-generation')).toBe('/aidlc "Fix the NOT-READY findings of the code-generation review"');
  });

  it('hands the cleaned error over with quotes made safe', () => {
    expect(fixErrorLine('/aidlc', 'said "no"\nthen died')).toBe('/aidlc "Fix this error: said \\"no\\" then died"');
  });
});
