import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HARNESSES } from '../../src/shared/harnesses.js';

// US-0512: Fix this types into the agent tab; a stand-in terminal.
const terminal = { state: vi.fn(() => 'idle'), type: vi.fn(), sequence: vi.fn(), harness: HARNESSES.find((h) => h.id === 'claude') };
vi.mock('../../src/renderer/TerminalContext.jsx', () => ({ useTerminal: () => terminal }));
const { default: Timeline } = await import('../../src/renderer/Timeline.jsx');
import { categoryOf, mergeAudits } from '../../src/main/parsers/audit.js';

// jsdom has no layout: give the scroll container ~600px and every row 34px so the virtualiser can compute a window.
const VIEWPORT = 600;
const ROW = 34;
const heightOf = (el) => (el.dataset?.testid === 'timeline-scroll' ? VIEWPORT : ROW);
const saved = {};
beforeAll(() => {
  for (const prop of ['offsetHeight', 'clientHeight']) {
    saved[prop] = Object.getOwnPropertyDescriptor(HTMLElement.prototype, prop);
    Object.defineProperty(HTMLElement.prototype, prop, {
      configurable: true,
      get() {
        return heightOf(this);
      }
    });
  }
  saved.rect = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function () {
    const h = heightOf(this);
    return { x: 0, y: 0, top: 0, left: 0, right: 800, bottom: h, width: 800, height: h, toJSON() {} };
  };
});
afterAll(() => {
  for (const prop of ['offsetHeight', 'clientHeight']) {
    if (saved[prop]) Object.defineProperty(HTMLElement.prototype, prop, saved[prop]);
    else delete HTMLElement.prototype[prop]; // inherited from Element
  }
  HTMLElement.prototype.getBoundingClientRect = saved.rect;
});
afterEach(cleanup);

// Events in the shape projectService returns: mergeAudits over shard texts, plus category.
const block = (event, minute) =>
  `## ${event}\n**Timestamp**: ${new Date(Date.UTC(2026, 10, 13, 0, minute)).toISOString()}\n**Event**: ${event}\n**Stage**: code-generation\n`;
const shard = (source, minutes) => ({ source, text: minutes.map((m) => block(`STAGE_STARTED`, m)).join('---\n') });
const toEvents = (files) => mergeAudits(files).map((e) => ({ ...e, category: categoryOf(e.event) }));
const range = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i);

describe('Timeline', () => {
  it('shows every event with no cap but renders only a window (FR1.1, FR1.2)', () => {
    render(<Timeline events={toEvents([shard('a.md', range(3000))])} newKeys={null} />);
    expect(screen.getByText('3000 av 3000 händelser')).toBeTruthy();
    const rendered = screen.getAllByTestId('timeline-event');
    expect(rendered.length).toBeGreaterThan(0);
    expect(rendered.length).toBeLessThan(100);
    expect(screen.getByRole('list').querySelector('[aria-posinset="1"]').getAttribute('aria-setsize')).toBe('3000');
  });

  it('marks exactly the new event, even when its timestamp is older (FR2.3)', () => {
    const a = shard('a.md', [10, 20, 30, 40]);
    const { rerender } = render(<Timeline events={toEvents([a])} newKeys={null} />);
    const b = shard('b.md', [25]); // another machine's file, older than the newest rows
    rerender(<Timeline events={toEvents([a, b])} newKeys={new Set(['b.md#0'])} />);

    const marked = document.querySelectorAll('.event.is-new');
    expect(marked).toHaveLength(1);
    expect(marked[0].getAttribute('aria-posinset')).toBe('3'); // 40, 30, 25 (new), 20, 10
    expect(marked[0].querySelector('.event-row').getAttribute('aria-label')).toContain('ny');
    expect(screen.queryByTestId('timeline-new-counter')).toBeNull(); // it is in view
  });

  it('shows a counter for new events outside the window and jumps to them (FR2.4)', () => {
    const a = shard('a.md', range(3000, 100));
    const { rerender } = render(<Timeline events={toEvents([a])} newKeys={null} />);
    const late = shard('b.md', [1, 2]); // oldest, so they land at the far end of a newest-first list
    rerender(<Timeline events={toEvents([a, late])} newKeys={new Set(['b.md#0', 'b.md#1'])} />);

    const counter = screen.getByTestId('timeline-new-counter');
    expect(counter.textContent).toBe('2 nya händelser');
    fireEvent.click(counter); // scrolls; jsdom cannot move, but the click must not throw
    rerender(<Timeline events={toEvents([a, late])} newKeys={null} />); // highlight expired
    expect(screen.queryByTestId('timeline-new-counter')).toBeNull();
  });

  // US-0050 item 7: an event's fields open with the shared fold.
  it('opens an event’s fields with the shared fold', () => {
    render(<Timeline events={toEvents([shard('a.md', [10, 20])])} newKeys={null} />);
    fireEvent.click(screen.getAllByTestId('timeline-event')[1]);
    expect(document.querySelector('.event-fields').classList.contains('lcars-reveal')).toBe(true);
  });

  it('keeps an expanded row expanded when events update (FR1.3)', () => {
    const a = shard('a.md', [10, 20]);
    const { rerender } = render(<Timeline events={toEvents([a])} newKeys={null} />);
    fireEvent.click(screen.getAllByTestId('timeline-event')[1]);
    expect(document.querySelectorAll('.event-fields')).toHaveLength(1);

    rerender(<Timeline events={toEvents([a, shard('b.md', [30])])} newKeys={new Set(['b.md#0'])} />);
    const rows = screen.getAllByTestId('timeline-event');
    expect(rows[2].getAttribute('aria-expanded')).toBe('true'); // same event, now third
    expect(rows[0].getAttribute('aria-expanded')).toBe('false');
  });

  // US-0310 FR5, A3: a bar click in the Waterfall opens its event here.
  describe('focusKey (US-0310 FR5)', () => {
    const staged = (source, rows) => ({
      source,
      text: rows.map(([stage, m]) => block('STAGE_STARTED', m).replace('**Stage**: code-generation', `**Stage**: ${stage}`)).join('---\n')
    });
    const evs = () =>
      toEvents([
        staged('a.md', [
          ['design', 10],
          ['code-generation', 20],
          ['code-generation', 30]
        ])
      ]);
    const expanded = () => screen.getAllByTestId('timeline-event').filter((r) => r.getAttribute('aria-expanded') === 'true');

    it('opens the focused event and scrolls it into view', () => {
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      const { rerender } = render(<Timeline events={evs()} newKeys={null} />);
      expect(expanded()).toHaveLength(0);
      rerender(<Timeline events={evs()} newKeys={null} focusKey="a.md#0" />);
      expect(expanded()).toHaveLength(1);
      expect(expanded()[0].textContent).toContain('design');
      expect(scroll).toHaveBeenCalled();
      delete Element.prototype.scrollIntoView;
    });

    it('clears a stage filter that hides the focused event', () => {
      Element.prototype.scrollIntoView = vi.fn();
      const { rerender } = render(<Timeline events={evs()} newKeys={null} />);
      fireEvent.change(screen.getByTestId('timeline-stage-filter'), { target: { value: 'code-generation' } });
      expect(screen.getAllByTestId('timeline-event')).toHaveLength(2);
      rerender(<Timeline events={evs()} newKeys={null} focusKey="a.md#0" />);
      expect(screen.getByTestId('timeline-stage-filter').value).not.toBe('code-generation');
      expect(screen.getAllByTestId('timeline-event')).toHaveLength(3);
      expect(expanded()).toHaveLength(1);
      delete Element.prototype.scrollIntoView;
    });
  });
});

describe('Fix this on a logged error (US-0512 FR8, FR10)', () => {
  const INTENT = { dirName: '261113-a', slug: 'a', status: 'in-flight' };
  const error = {
    source: 'a.md',
    text: `## ERROR_LOGGED\n**Timestamp**: 2026-11-13T00:05:00.000Z\n**Event**: ERROR_LOGGED\n**Stage**: build-and-test\n**Error**: said "no"\n`
  };
  const events = () => toEvents([shard('b.md', [1]), error]);
  afterEach(() => {
    terminal.type.mockClear();
    delete terminal.anyBusy;
  });

  it('is offered on error rows only, and types the cleaned error without Enter', () => {
    render(<Timeline events={events()} newKeys={null} agentIntent={INTENT} />);
    const fixes = screen.getAllByTestId('timeline-fix');
    expect(fixes).toHaveLength(1);
    fireEvent.click(fixes[0]);
    expect(terminal.type).toHaveBeenCalledWith('agent', '/aidlc "Fix this error: said \\"no\\""', { submit: false });
  });

  it("opens the reason's tooltip right below its Fix this button (US-0512)", () => {
    terminal.anyBusy = () => true;
    render(<Timeline events={events()} newKeys={null} agentIntent={INTENT} />);
    const fix = screen.getByTestId('timeline-fix');
    fireEvent.focus(fix);
    const tip = screen.getByRole('tooltip');
    expect(fix.getAttribute('aria-describedby')).toBe(tip.id);
    // the stand-in layout gives the button a 34px box at the top left: the tip opens 4px below it, 4px in from the edge.
    expect(tip.style.top).toBe('38px');
    expect(tip.style.left).toBe('4px');
  });

  it('cannot be used while the agent works, and is not offered for an intent that is not the active one', () => {
    terminal.anyBusy = () => true;
    render(<Timeline events={events()} newKeys={null} agentIntent={INTENT} />);
    const fix = screen.getByTestId('timeline-fix');
    expect(fix.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(fix);
    expect(terminal.type).not.toHaveBeenCalled();
    cleanup();
    render(<Timeline events={events()} newKeys={null} agentIntent={null} />);
    expect(screen.queryByTestId('timeline-fix')).toBeNull();
  });
});
