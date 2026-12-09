// US-0306: the live unit graph: node states, clock, edge pulse, rework, side panel, navigation and keyboard focus.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import BoltDag from '../../src/renderer/BoltDag.jsx';

const dag = {
  units: [
    { name: 'u1-a', kind: 'service', dependsOn: [] },
    { name: 'u2-b', kind: 'ui', dependsOn: ['u1-a'] },
    { name: 'u3-c', kind: 'library', dependsOn: ['u1-a'] },
    { name: 'u4-d', kind: 'spec', dependsOn: ['u2-b'] }
  ],
  batches: [['u1-a'], ['u2-b', 'u3-c'], ['u4-d']]
};
const statuses = { 'u1-a': 'done', 'u2-b': 'running', 'u3-c': 'running', 'u4-d': 'pending' };
const START = Date.UTC(2026, 11, 3, 8, 0, 0);
const info = {
  'u1-a': {
    stage: 'code-generation',
    agent: null,
    startMs: START - 60000,
    gateOpen: false,
    rework: [],
    stages: ['functional-design', 'code-generation'],
    artifacts: [{ name: 'design.md', rel: 'construction/u1-a/functional-design/design.md' }],
    reviews: [{ name: 'review-1.md', rel: 'construction/u1-a/functional-design/reviews/review-1.md' }],
    cost: { tokens: 12000, usd: 1.5, estimate: true }
  },
  'u2-b': {
    stage: 'code-generation',
    agent: 'aidlc-developer-agent',
    startMs: START,
    gateOpen: false,
    rework: [
      { from: 'code-generation', to: 'functional-design', atMs: START + 1000 },
      { from: 'nfr-design', to: 'functional-design', atMs: START + 2000 }
    ],
    stages: [],
    artifacts: [],
    reviews: [],
    cost: null
  },
  'u3-c': { stage: 'nfr-design', agent: null, startMs: START, gateOpen: true, rework: [], stages: [], artifacts: [], reviews: [], cost: null }
};

const node = (name) => screen.getByTestId(`dag-node-${name}`);
const viewBox = () => screen.getByTestId('dag-svg').getAttribute('viewBox');

let width = 2000;
const saved = {};
beforeAll(() => {
  for (const prop of ['clientWidth', 'clientHeight']) {
    saved[prop] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get() {
        return width;
      }
    });
  }
});
afterAll(() => {
  for (const [prop, d] of Object.entries(saved))
    if (d) Object.defineProperty(HTMLElement.prototype, prop, d);
    else delete HTMLElement.prototype[prop];
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  width = 2000;
});

describe('BoltDag node states (US-0306 FR1)', () => {
  it('gives each state its class and a text label, with the gate taking precedence (FR1.1, FR1.3, FR1.4)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    expect(node('u1-a').getAttribute('class')).toContain('unit-done');
    expect(node('u2-b').getAttribute('class')).toContain('unit-running');
    expect(node('u3-c').getAttribute('class')).toContain('unit-gate');
    expect(node('u4-d').getAttribute('class')).toContain('unit-pending');
    expect(within(node('u1-a')).getByTestId('dag-state').textContent).toBe('Klar');
    expect(within(node('u2-b')).getByTestId('dag-state').textContent).toBe('Pågår');
    expect(within(node('u3-c')).getByTestId('dag-state').textContent).toBe('Vid grind');
    expect(within(node('u4-d')).getByTestId('dag-state').textContent).toBe('Väntar');
  });

  it('gives only a running unit the glow rect that breathes by opacity (US-0430 FR2.1)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    expect(node('u2-b').querySelectorAll('rect.dag-glow')).toHaveLength(1);
    expect(node('u1-a').querySelector('rect.dag-glow')).toBeNull();
  });

  it('names the stage and agent of a running unit (FR1.1)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    expect(within(node('u2-b')).getByTestId('dag-work').textContent).toBe('Code Generation · developer');
  });

  it('advances the clock once a second while the intent is live (FR1.2, NFR2)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(START + 5000);
    render(<BoltDag dag={dag} statuses={statuses} info={info} live />);
    const clock = within(node('u2-b')).getByTestId('dag-clock');
    expect(clock.textContent).toBe('5 s');
    act(() => vi.advanceTimersByTime(1000));
    expect(clock.textContent).toBe('6 s');
  });

  it('does not tick when the intent is not live (NFR2)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(START + 5000);
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    const clock = within(node('u2-b')).getByTestId('dag-clock');
    act(() => vi.advanceTimersByTime(3000));
    expect(clock.textContent).toBe('5 s');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('runs no timer while live with no unit running (US-0083 FR1.1)', () => {
    vi.useFakeTimers();
    render(<BoltDag dag={dag} statuses={{ 'u1-a': 'done', 'u2-b': 'pending', 'u3-c': 'pending', 'u4-d': 'pending' }} info={info} live />);
    expect(vi.getTimerCount()).toBe(0);
    act(() => vi.advanceTimersByTime(5000));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops the clock while the window is hidden and shows the real time once shown (US-0083 FR2, NFR3)', () => {
    let visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    const setVisibility = (v) => {
      visibility = v;
      act(() => document.dispatchEvent(new Event('visibilitychange')));
    };
    try {
      vi.useFakeTimers();
      vi.setSystemTime(START + 5000);
      render(<BoltDag dag={dag} statuses={statuses} info={info} live />);
      const clock = within(node('u2-b')).getByTestId('dag-clock');
      setVisibility('hidden');
      expect(vi.getTimerCount()).toBe(0);
      act(() => vi.advanceTimersByTime(4000));
      expect(clock.textContent).toBe('5 s');
      setVisibility('visible');
      expect(clock.textContent).toBe('9 s');
      act(() => vi.advanceTimersByTime(1000));
      expect(clock.textContent).toBe('10 s');
    } finally {
      delete document.visibilityState;
    }
  });
});

describe('BoltDag edges and rework (US-0306 FR2, FR3)', () => {
  it('pulses the edge from a done unit to a running one, and no other (FR2.1)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    expect(screen.getByTestId('dag-edge-u1-a-u2-b').getAttribute('class')).toContain('dag-edge-pulse');
    expect(screen.getByTestId('dag-edge-u2-b-u4-d').getAttribute('class')).not.toContain('dag-edge-pulse');
  });

  it('lights the pulsing edge without moving it under reduced motion (FR2.2)', () => {
    // jsdom applies no stylesheet, so the rule itself is checked: Dämpad and Av drop the moving dashes.
    const css = readFileSync(path.resolve(__dirname, '../../src/renderer/theme.css'), 'utf8');
    expect(css).toMatch(/:root:is\(\[data-motion='reduced'\], \[data-motion='off'\]\) \.dag-edge-pulse \{ stroke-dasharray: none; \}/);
    expect(css).toMatch(/\.dag-edge-pulse \{[^}]*animation: dag-edge-pulse[^}]* 1;/);
  });

  it('shows a back arrow with the rework count, its title naming each jump (FR3.1, FR3.2)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    const arrow = screen.getByTestId('dag-rework-u2-b');
    expect(within(arrow).getByText('2')).toBeTruthy();
    const title = arrow.querySelector('title').textContent;
    expect(title).toContain('Code Generation → Functional Design');
    expect(title).toContain('Nfr Design → Functional Design');
    expect(screen.queryByTestId('dag-rework-u1-a')).toBeNull();
  });
});

describe('BoltDag side panel (US-0306 FR4)', () => {
  it('opens on click with stages, artifacts, reviews and cost; an artifact opens in the reader (FR4.1, FR4.2)', () => {
    const onOpenFile = vi.fn();
    render(<BoltDag dag={dag} statuses={statuses} info={info} onOpenFile={onOpenFile} />);
    fireEvent.click(node('u1-a'));
    const panel = screen.getByTestId('dag-panel');
    expect(within(panel).getByText('Functional Design')).toBeTruthy();
    expect(within(panel).getByText('review-1.md')).toBeTruthy();
    expect(within(panel).getByTestId('dag-panel-cost').textContent).toContain('$1.50');
    expect(within(panel).getByTestId('dag-panel-cost').textContent).toContain('12,0 k');
    fireEvent.click(within(panel).getByText('design.md'));
    expect(onOpenFile).toHaveBeenCalledWith('construction/u1-a/functional-design/design.md');
  });

  it('opens on Enter, shows empty lists, and closes with the button and with Escape (FR4.1, FR4.3)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    fireEvent.keyDown(node('u4-d'), { key: 'Enter' });
    expect(within(screen.getByTestId('dag-panel')).getAllByText('Inga ännu').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId('dag-panel-close'));
    expect(screen.queryByTestId('dag-panel')).toBeNull();
    fireEvent.keyDown(node('u4-d'), { key: 'Enter' });
    fireEvent.keyDown(screen.getByTestId('dag-panel'), { key: 'Escape' });
    expect(screen.queryByTestId('dag-panel')).toBeNull();
  });
});

describe('BoltDag navigation (US-0306 FR5)', () => {
  it('zooms with the buttons and the wheel, pans by drag, and Fit restores the whole graph (FR5.1)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    const full = viewBox();
    fireEvent.click(screen.getByTestId('dag-zoom-in'));
    expect(viewBox()).not.toBe(full);
    fireEvent.click(screen.getByTestId('dag-fit'));
    expect(viewBox()).toBe(full);
    fireEvent.wheel(screen.getByTestId('dag-svg'), { deltaY: -100 });
    const zoomed = viewBox();
    expect(zoomed).not.toBe(full);
    const svg = screen.getByTestId('dag-svg');
    fireEvent.pointerDown(svg, { clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(svg, { clientX: 50, clientY: 100 });
    fireEvent.pointerUp(svg);
    expect(viewBox()).not.toBe(zoomed);
    fireEvent.click(screen.getByTestId('dag-zoom-out'));
    fireEvent.click(screen.getByTestId('dag-fit'));
    expect(viewBox()).toBe(full);
  });

  it('shows the minimap only when the graph is larger than the view (FR5.2)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    expect(screen.queryByTestId('dag-minimap')).toBeNull();
    cleanup();
    width = 100;
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    expect(screen.getByTestId('dag-minimap')).toBeTruthy();
  });

  it('makes nodes focusable with an aria-label naming unit, state, stage and agent (FR5.3)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    expect(node('u2-b').getAttribute('tabindex')).toBe('0');
    const label = node('u2-b').getAttribute('aria-label');
    for (const part of ['u2-b', 'Pågår', 'Code Generation', 'developer']) expect(label).toContain(part);
  });

  it('moves focus along edges with the arrow keys (FR5.4)', () => {
    render(<BoltDag dag={dag} statuses={statuses} info={info} />);
    node('u1-a').focus();
    fireEvent.keyDown(node('u1-a'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(node('u2-b'));
    fireEvent.keyDown(node('u2-b'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(node('u3-c'));
    fireEvent.keyDown(node('u3-c'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(node('u2-b'));
    fireEvent.keyDown(node('u2-b'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(node('u4-d'));
    fireEvent.keyDown(node('u4-d'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(node('u2-b'));
  });
});

describe('BoltDag without details', () => {
  it('still renders the empty state and a graph without info', () => {
    render(<BoltDag dag={null} />);
    expect(screen.getByTestId('bolt-dag-empty')).toBeTruthy();
    cleanup();
    render(<BoltDag dag={dag} statuses={statuses} />);
    expect(within(node('u2-b')).getByTestId('dag-state').textContent).toBe('Pågår');
    expect(screen.queryByTestId('dag-rework-u2-b')).toBeNull();
  });
});
