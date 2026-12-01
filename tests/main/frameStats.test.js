// US-0057 FR1: the frame check compares the median of three runs' p95 with the limit.
import { describe, it, expect } from 'vitest';
import { p95, median } from '../e2e/frameStats.js';

describe('frameStats (US-0057)', () => {
  it('p95 takes the value at floor(n x 0.95) of the sorted frames', () => {
    const frames = Array.from({ length: 100 }, (_, i) => 100 - i); // 1..100, unsorted
    expect(p95(frames)).toBe(96);
  });

  it('p95 does not reorder the caller array', () => {
    const frames = [3, 1, 2];
    p95(frames);
    expect(frames).toEqual([3, 1, 2]);
  });

  it('one slow run beside two good ones passes: median of 17, 30, 18 is 18', () => {
    expect(median([17, 30, 18])).toBe(18);
  });

  it('two slow runs still fail: median of 21, 22, 17 is 21 (AC3)', () => {
    expect(median([21, 22, 17])).toBe(21);
  });
});
