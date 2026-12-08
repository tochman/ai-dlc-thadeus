// US-0428: the cost refresh is coalesced: one run at a time per project and space, callers meanwhile share one trailing
// run, started no sooner than the gap after the last start.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coalesced } from '../../src/main/coalesced.js';

const GAP = 3000;
let runs;
let release;
const run = vi.fn((projectId, space) => {
  runs.push(`${projectId}/${space}`);
  return new Promise((resolve, reject) => release.push({ resolve: () => resolve(runs.length), reject }));
});

beforeEach(() => {
  vi.useFakeTimers();
  runs = [];
  release = [];
  run.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('coalesced (US-0428)', () => {
  it('runs the first call at once, and shares one trailing run among every caller during a run', async () => {
    const c = coalesced(run, GAP);
    const first = c.call('p', 's');
    expect(run).toHaveBeenCalledTimes(1);
    const [a, b] = [c.call('p', 's'), c.call('p', 's')];
    expect(a).toBe(b); // one trailing run for both
    release[0].resolve();
    expect(await first).toBe(1);
    await vi.advanceTimersByTimeAsync(GAP - 1);
    expect(run).toHaveBeenCalledTimes(1); // not before the gap since the last start
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    release[1].resolve();
    expect(await a).toBe(2);
  });

  it('keeps projects and spaces apart, and runs again at once after a quiet gap', async () => {
    const c = coalesced(run, GAP);
    c.call('p', 's');
    c.call('p', 'other');
    c.call('q', 's');
    expect(runs).toEqual(['p/s', 'p/other', 'q/s']);
    release.forEach((r) => r.resolve());
    await vi.advanceTimersByTimeAsync(GAP);
    c.call('p', 's');
    expect(run).toHaveBeenCalledTimes(4); // no trailing wait after a quiet period
  });

  it('starts the trailing run even when the run before it failed, and forgets a dropped project', async () => {
    const c = coalesced(run, GAP);
    const first = c.call('p', 's');
    const next = c.call('p', 's');
    release[0].reject(new Error('boom'));
    await expect(first).rejects.toThrow('boom');
    await vi.advanceTimersByTimeAsync(GAP);
    expect(run).toHaveBeenCalledTimes(2);
    release[1].resolve();
    await next;
    c.drop('p');
    c.call('p', 's'); // a fresh slot: no gap held over from before the drop
    expect(run).toHaveBeenCalledTimes(3);
  });
});
