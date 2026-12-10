// US-0308 FR1-FR7: the Bridge replay tab.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import Replay from '../../src/renderer/Replay.jsx';
import { stateAt } from '../../src/main/parsers/spans.js';

const M = 60000;
const spans = [
  { kind: 'intent', name: 'intent', startMs: 0, endMs: 60 * M, open: false },
  { kind: 'stage', name: 'requirements-analysis', startMs: 0, endMs: 20 * M, open: false },
  { kind: 'gate', name: 'requirements-analysis', stage: 'requirements-analysis', startMs: 15 * M, endMs: 20 * M, open: false },
  { kind: 'stage', name: 'code-generation', startMs: 30 * M, endMs: 60 * M, open: false },
  { kind: 'question', name: 'q1', stage: 'code-generation', startMs: 35 * M, endMs: 40 * M, open: false, eventKey: 'k#2' }
];
const events = [
  { event: 'QUESTION_ASKED', key: 'k#2', timeMs: 35 * M, fields: { 'Question Id': 'q1', Question: 'Ship it?', Options: '["A. Yes","B. No"]' } },
  { event: 'QUESTION_REPLIED', key: 'k#3', timeMs: 40 * M, fields: { 'Question Id': 'q1', Reply: 'A. Yes' } }
];
const pipeline = {
  phases: [
    {
      name: 'construction',
      stages: [{ slug: 'requirements-analysis' }, { slug: 'code-generation' }]
    }
  ]
};

let frames = [];
const frame = (ts) => act(() => frames.splice(0).forEach((cb) => cb(ts)));
const scrubber = () => screen.getByTestId('replay-scrubber');
const seek = (t) => fireEvent.change(scrubber(), { target: { value: String(t) } });
const show = (props = {}) => render(<Replay events={events} spans={spans} pipeline={pipeline} live={false} {...props} />);

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (cb) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Replay', () => {
  it('the scrubber is a labelled slider that arrow keys step and Home and End jump (FR7)', () => {
    show();
    const s = scrubber();
    expect(s.getAttribute('type')).toBe('range');
    expect(s.getAttribute('aria-label')).toBeTruthy();
    fireEvent.keyDown(s, { key: 'Home' });
    expect(s.value).toBe('0');
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    expect(s.value).toBe(String(0.6 * M));
    fireEvent.keyDown(s, { key: 'End' });
    expect(s.value).toBe(String(60 * M));
    fireEvent.keyDown(s, { key: 'ArrowLeft' });
    expect(s.value).toBe(String(59.4 * M));
  });

  it('stage cards show stateAt at the playhead, and the waterfall only what had started (FR1.1, FR1.2)', () => {
    show();
    seek(10 * M);
    const want = stateAt(spans, 10 * M);
    for (const li of screen.getAllByTestId('replay-stage')) expect(li.getAttribute('data-status')).toBe(want[li.dataset.stage] ?? 'not-started');
    expect(screen.getAllByTestId('replay-stage').map((li) => li.dataset.status)).toEqual(['in-progress', 'not-started']);
    expect(screen.getAllByTestId('waterfall-bar')).toHaveLength(1);
    seek(60 * M);
    expect(screen.getAllByTestId('waterfall-bar')).toHaveLength(2);
  });

  it('readouts show the elapsed time and the stage in progress (FR1.3)', () => {
    show();
    seek(36 * M);
    expect(screen.getByTestId('replay-elapsed').textContent).toContain('36 min');
    expect(screen.getByTestId('replay-current').textContent).toContain('Code Generation');
    expect(screen.getByTestId('replay-clock').textContent).not.toBe('');
  });

  it('Space and the Play pill play at the chosen speed and stop at the end (FR2)', () => {
    show();
    seek(0);
    expect(screen.getByTestId('replay-speed-60').getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(scrubber(), { key: ' ' });
    expect(screen.getByTestId('replay-play').getAttribute('aria-pressed')).toBe('true');
    frame(0);
    frame(1000);
    expect(scrubber().value).toBe(String(M));
    fireEvent.click(screen.getByTestId('replay-speed-600'));
    frame(2000);
    frame(3000);
    expect(scrubber().value).toBe(String(11 * M));
    fireEvent.click(screen.getByTestId('replay-play'));
    expect(screen.getByTestId('replay-play').getAttribute('aria-pressed')).toBe('false');
    seek(59.5 * M);
    fireEvent.click(screen.getByTestId('replay-play'));
    frame(0);
    frame(1000);
    expect(scrubber().value).toBe(String(60 * M));
    expect(screen.getByTestId('replay-play').getAttribute('aria-pressed')).toBe('false');
  });

  it('skip idle jumps an idle gap and shows "+N min"; off, it does not (FR3)', () => {
    show();
    seek(19 * M);
    fireEvent.click(screen.getByTestId('replay-play'));
    frame(0);
    frame(2000);
    expect(scrubber().value).toBe(String(30 * M));
    expect(screen.getByTestId('replay-skipped').textContent).toContain('+10 min');
    fireEvent.click(screen.getByTestId('replay-play'));
    fireEvent.click(screen.getByTestId('replay-skip'));
    expect(screen.getByTestId('replay-skip').getAttribute('aria-pressed')).toBe('false');
    seek(19 * M);
    fireEvent.click(screen.getByTestId('replay-play'));
    frame(0);
    frame(2000);
    expect(scrubber().value).toBe(String(21 * M));
  });

  it('draws the markers, and ] and [ move between them (FR4)', () => {
    show();
    expect(screen.getAllByTestId('replay-marker')).toHaveLength(4);
    seek(0);
    fireEvent.keyDown(scrubber(), { key: ']' });
    expect(scrubber().value).toBe(String(15 * M));
    fireEvent.keyDown(scrubber(), { key: ']' });
    expect(scrubber().value).toBe(String(30 * M));
    fireEvent.keyDown(scrubber(), { key: '[' });
    expect(scrubber().value).toBe(String(15 * M));
  });

  it('the ghost shows the question, its options and the reply, or "no reply yet" (FR5)', () => {
    const { rerender } = show();
    seek(10 * M);
    expect(screen.queryByTestId('replay-ghost')).toBeNull();
    seek(36 * M);
    const ghost = screen.getByTestId('replay-ghost');
    expect(ghost.textContent).toContain('Ship it?');
    expect(ghost.textContent).toContain('B. No');
    expect(screen.getByTestId('replay-ghost-reply').textContent).toContain('A. Yes');
    rerender(<Replay events={[events[0]]} spans={spans} pipeline={pipeline} live={false} />);
    expect(screen.getByTestId('replay-ghost-reply').textContent).toBe('Inget svar ännu');
  });

  it('live, the playhead follows now; moving it stops the follow and "Return to live" restores it (FR6)', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(70 * M);
    show({ live: true });
    expect(scrubber().value).toBe(String(70 * M));
    expect(screen.queryByTestId('replay-live')).toBeNull();
    act(() => vi.advanceTimersByTime(1000));
    expect(scrubber().value).toBe(String(70 * M + 1000));
    seek(10 * M);
    act(() => vi.advanceTimersByTime(1000));
    expect(scrubber().value).toBe(String(10 * M));
    fireEvent.click(screen.getByTestId('replay-live'));
    expect(scrubber().value).toBe(String(70 * M + 2000));
    expect(screen.queryByTestId('replay-live')).toBeNull();
  });

  describe('US-0083 timer only while playing or following live', () => {
    let visibility = 'visible';
    afterEach(() => {
      visibility = 'visible';
      delete document.visibilityState;
    });

    it('paused and not live, no interval is pending and nothing redraws over 5 s (FR1.2)', () => {
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      show();
      const before = scrubber().value;
      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.advanceTimersByTime(5000));
      expect(scrubber().value).toBe(before);
    });

    it('live but moved off the live edge and paused, no interval is pending (FR1.2)', () => {
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      vi.setSystemTime(70 * M);
      show({ live: true });
      expect(vi.getTimerCount()).toBe(1);
      seek(10 * M);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('live and playing, the end of the range moves each second (FR1.2)', () => {
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      vi.setSystemTime(70 * M);
      show({ live: true });
      seek(10 * M);
      fireEvent.click(screen.getByTestId('replay-play'));
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.advanceTimersByTime(1000));
      expect(scrubber().getAttribute('max')).toBe(String(70 * M + 1000));
    });

    it('hidden, the live follow stops; shown again it shows the real time (FR2, NFR3)', () => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
      vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
      vi.setSystemTime(70 * M);
      show({ live: true });
      visibility = 'hidden';
      act(() => document.dispatchEvent(new Event('visibilitychange')));
      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.advanceTimersByTime(5000));
      expect(scrubber().value).toBe(String(70 * M));
      visibility = 'visible';
      act(() => document.dispatchEvent(new Event('visibilitychange')));
      expect(scrubber().value).toBe(String(70 * M + 5000));
    });
  });

  it('shows an empty state without spans', () => {
    render(<Replay events={[]} spans={undefined} pipeline={pipeline} live={false} />);
    expect(screen.getByTestId('replay-empty')).toBeTruthy();
  });
});

// US-1505 FR4.3: Replay plays a free session's journal spans, with its commits on the scrubber.
describe('Replay of a free session (US-1505 FR4.3)', () => {
  const S = 1000;
  const FREE = [
    { kind: 'turn', name: '1', turn: 1, startMs: 0, endMs: 100 * S, open: false },
    { kind: 'tool', name: 'Read', tool: 'Read', toolId: 'r', agentId: null, turn: 1, startMs: 10 * S, endMs: 20 * S, open: false, count: 3, totalMs: 900 }
  ];
  const commits = [{ hash: 'c1', subject: 'feat: one', time: 25 * S }];

  it('plays the turn and tool rows and puts a commit marker at its commit time', () => {
    render(<Replay spans={FREE} commits={commits} live={false} />);
    expect(screen.queryByTestId('replay-empty')).toBeNull();
    const marker = document.querySelector('.replay-marker--commit');
    expect(marker).toBeTruthy();
    expect(marker.style.left).toBe('25%');
    seek(15 * S);
    expect(screen.getAllByTestId('waterfall-bar')).toHaveLength(2);
    seek(5 * S);
    expect(screen.getAllByTestId('waterfall-bar')).toHaveLength(1);
  });

  it('steps to the commit marker with ]', () => {
    render(<Replay spans={FREE} commits={commits} live={false} />);
    seek(0);
    fireEvent.keyDown(scrubber(), { key: ']' });
    expect(Number(scrubber().value)).toBe(25 * S);
  });
});
