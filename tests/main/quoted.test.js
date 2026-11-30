// US-0511 FR0.1, FR5, NFR3: the person's text as one quoted argument on the agent line.
import { describe, expect, it } from 'vitest';
import { quoted } from '../../src/shared/quoted.js';
import { quoted as fromPlanChange } from '../../src/shared/planChange.js';

describe('quoted', () => {
  it('wraps plain text in double quotes', () => {
    expect(quoted('redo the design')).toBe('"redo the design"');
  });

  it('escapes double quotes', () => {
    expect(quoted('say "hi"')).toBe('"say \\"hi\\""');
  });

  it('escapes backslashes', () => {
    expect(quoted('a\\b')).toBe('"a\\\\b"');
  });

  it('turns line breaks into spaces, so the line is never submitted early', () => {
    expect(quoted('one\ntwo\r\nthree')).not.toMatch(/[\r\n]/);
    expect(quoted('one\ntwo')).toBe('"one two"');
  });

  it('removes control characters and trims', () => {
    expect(quoted('  a\u0007b\u2028c  ')).not.toMatch(new RegExp(`[${String.fromCharCode(7)}\u2028]`));
    expect(quoted('  plain  ')).toBe('"plain"');
  });

  it('is the same function planChange re-exports (FR0.1)', () => {
    expect(fromPlanChange).toBe(quoted);
  });
});
