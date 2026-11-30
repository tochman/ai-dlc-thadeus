import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Waterfall from '../../src/renderer/Waterfall.jsx';

afterEach(cleanup);

const spans = [
  { kind: 'stage', name: 'code-generation', startMs: 0, endMs: 60000, open: false, gateWaitMs: 12 * 60000 },
  { kind: 'unit', name: 'unit-1', startMs: 1000, endMs: 30000, open: false },
  { kind: 'agent', name: 'developer', startMs: 2000, endMs: 25000, open: false, agent: 'developer' }
];

describe('Waterfall', () => {
  it('renders a bar per span', () => {
    render(<Waterfall spans={spans} cost={{ available: true, perIntent: { dir: { total: 1.23 } } }} />);
    expect(screen.getAllByTestId('waterfall-bar').length).toBe(3);
  });

  it('renders gate-wait hatched segment', () => {
    render(<Waterfall spans={spans} cost={{ available: true, perIntent: { dir: { total: 1.23 } } }} />);
    expect(screen.getByTestId('waterfall-gate-wait')).toBeTruthy();
  });

  it('shows waiting for approval panel', () => {
    render(<Waterfall spans={spans} cost={{ available: true, perIntent: { dir: { total: 1.23 } } }} />);
    expect(screen.getByTestId('waterfall-waiting').textContent).toContain('12');
  });

  it('shows header readout', () => {
    render(<Waterfall spans={spans} cost={{ available: true, perIntent: { dir: { total: 1.23 } } }} />);
    expect(screen.getByTestId('waterfall-total')).toBeTruthy();
  });

  it('renders cost track ending at total', () => {
    render(<Waterfall spans={spans} cost={{ available: true, perIntent: { dir: { total: 1.23 } } }} />);
    const el = screen.getByTestId('waterfall-cost-track');
    expect(el.textContent).toContain('1.23');
  });

  it('hides cost track when no readings', () => {
    render(<Waterfall spans={spans} cost={{ available: false }} />);
    expect(screen.queryByTestId('waterfall-cost-track')).toBeNull();
  });

  it('empty state', () => {
    render(<Waterfall spans={[]} cost={{ available: false }} />);
    expect(screen.getByTestId('waterfall-empty').textContent).toBe('Ingen tidslinjedata ännu');
  });

  it('event click calls onEventClick', () => {
    const cb = vi.fn();
    render(<Waterfall spans={spans} cost={{ available: true, perIntent: { dir: { total: 1.23 } } }} onEventClick={cb} />);
    fireEvent.click(screen.getAllByTestId('waterfall-bar')[0]);
    expect(cb).toHaveBeenCalled();
  });

  it('reduced motion no transition', () => {
    const orig = window.matchMedia;
    window.matchMedia = () => ({ matches: true });
    render(<Waterfall spans={spans} cost={{ available: true, perIntent: { dir: { total: 1.23 } } }} />);
    const bar = screen.getAllByTestId('waterfall-bar')[0];
    expect(bar.getAttribute('style') || '').not.toContain('transition');
    window.matchMedia = orig;
  });
});
