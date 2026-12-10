// US-0305, US-0310: the Waterfall view.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import Waterfall from '../../src/renderer/Waterfall.jsx';
import { formatDuration } from '../../src/renderer/format.js';
import { t } from '../../src/shared/i18n.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const M = 60000;
// Plot width: 900 - 120 (left) - 24 (right).
const PLOT_W = 756;
const x = (el) => Number(el.getAttribute('x'));
const w = (el) => Number(el.getAttribute('width'));
const labels = () => screen.getAllByTestId('waterfall-bar').map((b) => b.getAttribute('aria-label'));

const spans = [
  { kind: 'intent', name: 'intent', startMs: 0, endMs: 60 * M, open: false },
  { kind: 'stage', name: 'code-generation', stage: 'code-generation', attempt: 1, startMs: 0, endMs: 60 * M, open: false, gateWaitMs: 12 * M, eventKey: 'a#1' },
  { kind: 'gate', name: 'code-generation', stage: 'code-generation', startMs: 40 * M, endMs: 52 * M, open: false, eventKey: 'a#5' },
  { kind: 'unit', name: 'unit-1', startMs: 1 * M, endMs: 30 * M, open: false, eventKey: 'a#2' },
  { kind: 'agent', name: 'developer', agent: 'developer', startMs: 2 * M, endMs: 25 * M, open: false, eventKey: 'a#3' },
  { kind: 'phase', name: 'CONSTRUCTION', startMs: 0, endMs: 60 * M, open: false, eventKey: 'a#0' }
];
// US-0065: the Waterfall gets this intent's cost entry, as IntentDetail computes it.
const COST = { total: { usd: 1.23, currentUsd: 1.23 } };

describe('Waterfall', () => {
  it('draws rows only for phases, stages, units and agents, phases first (FR1)', () => {
    render(<Waterfall spans={spans} cost={COST} finished />);
    const ls = labels();
    expect(ls.length).toBe(4);
    expect(ls[0]).toContain('CONSTRUCTION');
    expect(ls.slice(1).map((l) => l.split(',')[0])).toEqual(['code-generation', 'unit-1', 'developer']);
  });

  it('places the hatch where the gate waited, filled from --waterfall-wait (FR2, FR2.1)', () => {
    const { container } = render(<Waterfall spans={spans} cost={COST} finished />);
    const hatch = screen.getByTestId('waterfall-gate-wait');
    expect(x(hatch)).toBeCloseTo((40 / 60) * PLOT_W, 3);
    expect(w(hatch)).toBeCloseTo((12 / 60) * PLOT_W, 3);
    expect(container.querySelector('pattern line').getAttribute('stroke')).toBe('var(--waterfall-wait)');
  });

  it('reads the wait in the panel and in the stage bar name (FR2, FR7)', () => {
    render(<Waterfall spans={spans} cost={COST} finished />);
    expect(screen.getByTestId('waterfall-waiting').textContent).toContain('12');
    expect(labels()[1]).toContain('Väntar på godkännande 12 min');
  });

  it('header shows working, waiting and parked, park kept out of waiting (FR3)', () => {
    const withPark = [...spans, { kind: 'park', name: 'park', startMs: 45 * M, endMs: 55 * M, open: false }];
    render(<Waterfall spans={withPark} cost={COST} finished />);
    expect(screen.getByTestId('waterfall-total').textContent).toContain('60 min');
    expect(screen.getByTestId('waterfall-working').textContent).toContain('45 min');
    expect(screen.getByTestId('waterfall-waiting-time').textContent).toContain('5 min');
    expect(screen.getByTestId('waterfall-parked').textContent).toContain('10 min');
    expect(screen.getByTestId('waterfall-waiting-share').textContent).toContain('8%');
  });

  describe('pauses (FR4)', () => {
    const gap = [
      { kind: 'intent', name: 'intent', startMs: 0, endMs: 140 * M, open: false },
      { kind: 'stage', name: 'a', attempt: 1, startMs: 0, endMs: 10 * M, open: false, eventKey: 'k#1' },
      { kind: 'stage', name: 'b', attempt: 1, startMs: 130 * M, endMs: 140 * M, open: false, eventKey: 'k#2' }
    ];

    it('folds a 2 h gap on a finished intent to a labelled marker, and the toggle unfolds it', () => {
      render(<Waterfall spans={gap} cost={null} finished />);
      expect(screen.getByTestId('waterfall-fold').textContent).toContain('120 min');
      expect(x(screen.getAllByTestId('waterfall-bar')[1])).toBeLessThan(PLOT_W / 2 + 20);
      fireEvent.click(screen.getByTestId('waterfall-pause-toggle'));
      expect(screen.queryByTestId('waterfall-fold')).toBeNull();
      expect(x(screen.getAllByTestId('waterfall-bar')[1])).toBeCloseTo((130 / 140) * PLOT_W, 3);
    });

    it('never folds an unfinished intent', () => {
      render(<Waterfall spans={gap} cost={null} finished={false} />);
      expect(screen.queryByTestId('waterfall-fold')).toBeNull();
      expect(screen.queryByTestId('waterfall-pause-toggle')).toBeNull();
    });
  });

  it('click or Enter on a bar calls onEventClick with its eventKey (FR5)', () => {
    const cb = vi.fn();
    render(<Waterfall spans={spans} cost={COST} finished onEventClick={cb} />);
    const bars = screen.getAllByTestId('waterfall-bar');
    fireEvent.click(bars[1]);
    expect(cb).toHaveBeenLastCalledWith('a#1');
    fireEvent.keyDown(bars[2], { key: 'Enter' });
    expect(cb).toHaveBeenLastCalledWith('a#2');
  });

  it('an open bar grows each second and stops once the intent is finished (FR6)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(20 * M);
    const live = [
      { kind: 'stage', name: 'a', attempt: 1, startMs: 0, endMs: 10 * M, open: false },
      { kind: 'stage', name: 'b', attempt: 1, startMs: 10 * M, endMs: 12 * M, open: true }
    ];
    const { rerender } = render(<Waterfall spans={live} cost={null} finished={false} />);
    const before = w(screen.getAllByTestId('waterfall-bar')[1]);
    act(() => vi.advanceTimersByTime(1000));
    expect(w(screen.getAllByTestId('waterfall-bar')[1])).toBeGreaterThan(before);
    rerender(<Waterfall spans={live} cost={null} finished />);
    const done = w(screen.getAllByTestId('waterfall-bar')[1]);
    act(() => vi.advanceTimersByTime(5000));
    expect(w(screen.getAllByTestId('waterfall-bar')[1])).toBe(done);
    expect(vi.getTimerCount()).toBe(0);
  });

  describe('US-0083 timers only while something runs and the window shows', () => {
    let visibility = 'visible';
    const setVisibility = (v) => {
      visibility = v;
      act(() => document.dispatchEvent(new Event('visibilitychange')));
    };
    const open = [
      { kind: 'stage', name: 'a', attempt: 1, startMs: 0, endMs: 10 * M, open: false },
      { kind: 'stage', name: 'b', attempt: 1, startMs: 10 * M, endMs: 12 * M, open: true }
    ];
    afterEach(() => {
      visibility = 'visible';
      delete document.visibilityState;
    });

    it('with nothing open runs no timer and draws nothing new over 5 s (FR1.1)', () => {
      vi.useFakeTimers();
      vi.setSystemTime(20 * M);
      render(<Waterfall spans={spans} cost={null} finished={false} />);
      const before = labels();
      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.advanceTimersByTime(5000));
      expect(labels()).toEqual(before);
    });

    it('hidden, the open bar stops; shown again it jumps to the real time and grows again (FR2, NFR3)', () => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
      vi.useFakeTimers();
      vi.setSystemTime(20 * M);
      render(<Waterfall spans={open} cost={null} finished={false} />);
      setVisibility('hidden');
      expect(vi.getTimerCount()).toBe(0);
      const hidden = w(screen.getAllByTestId('waterfall-bar')[1]);
      act(() => vi.advanceTimersByTime(60_000));
      expect(w(screen.getAllByTestId('waterfall-bar')[1])).toBe(hidden);
      setVisibility('visible');
      const shown = w(screen.getAllByTestId('waterfall-bar')[1]);
      expect(shown).toBeGreaterThan(hidden);
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.advanceTimersByTime(1000));
      expect(w(screen.getAllByTestId('waterfall-bar')[1])).toBeGreaterThan(shown);
    });
  });

  it('two attempts give two labelled rows and a jump marker (FR6.1)', () => {
    const redo = [
      { kind: 'stage', name: 'design', attempt: 1, startMs: 0, endMs: 10 * M, open: false },
      { kind: 'stage', name: 'design', attempt: 2, startMs: 20 * M, endMs: 30 * M, open: false }
    ];
    render(<Waterfall spans={redo} cost={null} finished />);
    const ls = labels();
    expect(ls[0]).toContain('design (försök 1)');
    expect(ls[1]).toContain('design (försök 2)');
    expect(screen.getAllByTestId('waterfall-jump').length).toBe(1);
  });

  it('bars are focusable buttons with a name (FR7)', () => {
    render(<Waterfall spans={spans} cost={COST} finished />);
    for (const bar of screen.getAllByTestId('waterfall-bar')) {
      expect(bar.getAttribute('tabindex')).toBe('0');
      expect(bar.getAttribute('role')).toBe('button');
      expect(bar.getAttribute('aria-label')).toBeTruthy();
    }
  });

  it('renders cost track ending at total', () => {
    render(<Waterfall spans={spans} cost={COST} finished />);
    expect(screen.getByTestId('waterfall-cost-track').textContent).toContain('1.23');
  });

  it('hides cost track when no readings', () => {
    render(<Waterfall spans={spans} cost={null} finished />);
    expect(screen.queryByTestId('waterfall-cost-track')).toBeNull();
  });

  it('shows the recorded and current cost when they differ (US-0065)', () => {
    render(<Waterfall spans={spans} cost={{ total: { usd: 2.5, currentUsd: 1.75 } }} finished />);
    const text = screen.getByTestId('waterfall-cost-track').textContent;
    expect(text).toContain('2.50');
    expect(text).toContain('1.75');
  });

  it('hides cost track when the entry has no number (US-0065)', () => {
    render(<Waterfall spans={spans} cost={{ total: {} }} finished />);
    expect(screen.queryByTestId('waterfall-cost-track')).toBeNull();
  });

  it('empty state, also for a lone intent span', () => {
    render(<Waterfall spans={[]} cost={null} />);
    expect(screen.getByTestId('waterfall-empty').textContent).toBe('Ingen tidslinjedata ännu');
    cleanup();
    render(<Waterfall spans={[spans[0]]} cost={null} />);
    expect(screen.getByTestId('waterfall-empty')).toBeTruthy();
  });

  it('reduced motion gives no transition', () => {
    const orig = window.matchMedia;
    window.matchMedia = () => ({ matches: true });
    render(<Waterfall spans={spans} cost={COST} finished />);
    expect(screen.getAllByTestId('waterfall-bar')[0].getAttribute('style') || '').not.toContain('transition');
    window.matchMedia = orig;
  });
});

// US-1505 FR4.1: a free session's journal spans on the same axis.
describe('Waterfall with free session spans (US-1505 FR4.1)', () => {
  const S = 1000;
  const FREE = [
    { kind: 'turn', name: '1', turn: 1, startMs: 0, endMs: 60 * S, open: false },
    { kind: 'tool', name: 'Read', tool: 'Read', toolId: 'r', agentId: null, turn: 1, startMs: 1 * S, endMs: 40 * S, open: false, count: 300, totalMs: 30 * S },
    { kind: 'agent', name: 'Explore', agent: 'Explore', agentId: 'a1', turn: 1, startMs: 2 * S, endMs: 30 * S, open: false },
    { kind: 'tool', name: 'Bash', tool: 'Bash', toolId: 'b', agentId: null, turn: 1, startMs: 41 * S, endMs: 55 * S, open: false, count: 1, totalMs: 14 * S },
    { kind: 'wait-permission', name: 'Bash', tool: 'Bash', toolId: 'b', agentId: null, turn: 1, startMs: 45 * S, endMs: 50 * S, open: false }
  ];

  it('draws turn, agent and tool rows on one axis, in start order', () => {
    render(<Waterfall spans={FREE} finished />);
    expect(labels()).toEqual([
      `${t('freeFlight.timeline.turn', { n: 1 })}, ${formatDuration(60 * S)}`,
      `${t('freeFlight.timeline.merged', { name: 'Read', n: 300 })}, ${formatDuration(30 * S)}`,
      `Explore, ${formatDuration(28 * S)}`,
      `Bash, ${formatDuration(14 * S)}`
    ]);
  });

  it('marks a permission wait on its own tool row', () => {
    render(<Waterfall spans={FREE} finished />);
    const marks = screen.getAllByTestId('waterfall-permission-wait');
    expect(marks).toHaveLength(1);
    expect(Number(marks[0].getAttribute('y'))).toBe(3 * 24);
  });

  it('labels a merged bar with the tool and its count, and its readout gives the total time', () => {
    render(<Waterfall spans={FREE} finished />);
    expect(screen.getByText(t('freeFlight.timeline.merged', { name: 'Read', n: 300 }))).toBeTruthy();
    expect(t('freeFlight.timeline.merged', { name: 'Read', n: 300 })).toContain('×300');
  });

  it('gives agent time (turn time less waits) and waiting time in the header', () => {
    render(<Waterfall spans={FREE} finished />);
    expect(screen.getByTestId('waterfall-agent-time').textContent).toBe(t('freeFlight.timeline.agentTime', { value: formatDuration(55 * S) }));
    expect(screen.getByTestId('waterfall-waiting-time').textContent).toBe(t('freeFlight.timeline.waitingTime', { value: formatDuration(5 * S) }));
  });

  it('keeps the intent header for intent spans', () => {
    render(<Waterfall spans={spans} cost={COST} finished />);
    expect(screen.queryByTestId('waterfall-agent-time')).toBeNull();
    expect(screen.getByTestId('waterfall-parked')).toBeTruthy();
  });
});
