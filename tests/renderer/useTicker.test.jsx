// US-0083 FR1.3, FR2, NFR3: a one-second clock that runs only while active and the window is visible.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useTicker } from '../../src/renderer/useTicker.js';

let visibility = 'visible';
const setVisibility = (v) => {
  visibility = v;
  act(() => document.dispatchEvent(new Event('visibilitychange')));
};

beforeEach(() => {
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete document.visibilityState;
});

describe('useTicker', () => {
  it('returns the current time and moves it every second while active', () => {
    const { result } = renderHook(() => useTicker(true));
    expect(result.current).toBe(1_000_000);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(1_001_000);
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toBe(1_003_000);
  });

  it('starts no interval while inactive, and nothing redraws over 5 s', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useTicker(false);
    });
    const first = renders;
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(5000));
    expect(renders).toBe(first);
    expect(result.current).toBe(1_000_000);
  });

  it('clears the interval when it goes from active to inactive, and shows the real time when it starts again', () => {
    const { result, rerender } = renderHook(({ on }) => useTicker(on), { initialProps: { on: true } });
    expect(vi.getTimerCount()).toBe(1);
    rerender({ on: false });
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(7000));
    rerender({ on: true });
    expect(result.current).toBe(1_007_000);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('stops while hidden; shown again it returns the real time at once and ticks again', () => {
    const { result } = renderHook(() => useTicker(true));
    setVisibility('hidden');
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(10_000));
    expect(result.current).toBe(1_000_000);
    setVisibility('visible');
    expect(result.current).toBe(1_010_000);
    expect(vi.getTimerCount()).toBe(1);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(1_011_000);
  });

  it('starts no interval when mounted in a hidden window, and stays off when shown while inactive', () => {
    visibility = 'hidden';
    const { rerender } = renderHook(({ on }) => useTicker(on), { initialProps: { on: true } });
    expect(vi.getTimerCount()).toBe(0);
    rerender({ on: false });
    setVisibility('visible');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('takes its period from the second argument', () => {
    const { result } = renderHook(() => useTicker(true, 250));
    act(() => vi.advanceTimersByTime(250));
    expect(result.current).toBe(1_000_250);
  });
});
