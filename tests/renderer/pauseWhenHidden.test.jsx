// US-0429 FR2.1 (Step 11b): the endless LCARS animations pause while the window is hidden or minimised.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { pauseWhenHidden } from '../../src/renderer/pauseWhenHidden.js';

const setHidden = (hidden) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('pauseWhenHidden (US-0429 FR2.1)', () => {
  let stop;
  afterEach(() => {
    stop?.();
    setHidden(false);
    delete document.documentElement.dataset.hidden;
  });

  it('marks the root while the document is hidden and clears it when shown again', () => {
    stop = pauseWhenHidden(document);
    expect(document.documentElement.dataset.hidden).toBeUndefined();
    setHidden(true);
    expect(document.documentElement.dataset.hidden).toBe('');
    setHidden(false);
    expect(document.documentElement.dataset.hidden).toBeUndefined();
  });

  it('marks the root at once when the document starts hidden', () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    stop = pauseWhenHidden(document);
    expect(document.documentElement.dataset.hidden).toBe('');
  });

  it('stops listening when stopped', () => {
    pauseWhenHidden(document)();
    setHidden(true);
    expect(document.documentElement.dataset.hidden).toBeUndefined();
  });

  it('pauses every animation under the mark in theme.css, without removing it', () => {
    const css = readFileSync(path.resolve(__dirname, '../../src/renderer/theme.css'), 'utf8');
    expect(css).toMatch(
      /:root\[data-hidden\] \*, :root\[data-hidden\] \*::before, :root\[data-hidden\] \*::after \{ animation-play-state: paused !important; \}/
    );
  });
});
