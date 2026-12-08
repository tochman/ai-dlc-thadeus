// US-0428: props compared by value (each IPC refresh brings new objects), with cheap "different" checks and a JSON cache.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { memoByValue, sameValue } from '../../src/renderer/memoByValue.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('sameValue (US-0428)', () => {
  it('holds equal values equal: the same reference, or new objects with the same content', () => {
    const fn = () => {};
    expect(sameValue(fn, fn)).toBe(true);
    expect(sameValue(3, 3)).toBe(true);
    expect(sameValue(null, null)).toBe(true);
    expect(sameValue({ a: 1, b: [1, { c: 'x' }] }, { a: 1, b: [1, { c: 'x' }] })).toBe(true);
    expect(sameValue([{ id: 1 }], [{ id: 1 }])).toBe(true);
  });

  it('tells different values apart: content, type, null, functions and a value JSON cannot hold', () => {
    expect(sameValue({ a: 1 }, { a: 2 })).toBe(false);
    expect(sameValue('1', 1)).toBe(false);
    expect(sameValue(null, {})).toBe(false);
    expect(sameValue({}, null)).toBe(false);
    expect(sameValue([1], { 0: 1 })).toBe(false);
    expect(
      sameValue(
        () => {},
        () => {}
      )
    ).toBe(false); // a new function is a change: callers keep theirs stable
    const cyclic = {};
    cyclic.self = cyclic;
    expect(sameValue(cyclic, { self: {} })).toBe(false); // JSON throws on the cycle: counted as changed, never thrown
  });

  it('answers "different" without JSON from the array length, key count or a version key', () => {
    const json = vi.spyOn(JSON, 'stringify');
    expect(sameValue([1, 2], [1, 2, 3])).toBe(false);
    expect(sameValue({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameValue({ updatedAt: 1, x: 1 }, { updatedAt: 2, x: 1 })).toBe(false);
    expect(sameValue({ version: 'a' }, { version: 'b' })).toBe(false);
    expect(json).not.toHaveBeenCalled();
  });

  it('builds each object’s JSON once and reuses it for every later compare', () => {
    const json = vi.spyOn(JSON, 'stringify');
    const a = { list: [1, 2, 3] };
    expect(sameValue(a, { list: [1, 2, 3] })).toBe(true);
    expect(json).toHaveBeenCalledTimes(2);
    expect(sameValue(a, { list: [1, 2, 4] })).toBe(false);
    expect(json).toHaveBeenCalledTimes(3); // only the new object's
    const b = { list: [1, 2, 3] };
    sameValue(a, b);
    sameValue(a, b);
    expect(json).toHaveBeenCalledTimes(4); // b once; a never again
  });
});

describe('memoByValue (US-0428)', () => {
  it('re-renders only when a prop’s value changes, not when a refresh brings an equal new object', () => {
    const seen = vi.fn();
    const Shown = memoByValue(({ data }) => {
      seen();
      return <p>{data.n}</p>;
    });
    const { rerender } = render(<Shown data={{ n: 1 }} />);
    rerender(<Shown data={{ n: 1 }} />);
    expect(seen).toHaveBeenCalledTimes(1);
    rerender(<Shown data={{ n: 2 }} />);
    expect(seen).toHaveBeenCalledTimes(2);
    rerender(<Shown data={{ n: 2 }} extra />);
    expect(seen).toHaveBeenCalledTimes(3); // a prop added
  });
});
