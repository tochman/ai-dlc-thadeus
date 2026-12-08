// US-1503 FR1.1, FR1.2, FR2.2, FR3.1, FR5, FR6, FR8 and US-1507 FR1–FR6, FR8: the Free flight view, with the bridge
// stubbed in the shape freeflight:list returns ({sessions}).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { t } from '../../src/shared/i18n.js';
import FreeFlightView from '../../src/renderer/FreeFlightView.jsx';
import { HOVER_DELAY_MS } from '../../src/renderer/Tooltip.jsx';
import { harnessLabel } from '../../src/renderer/AgentHooksPreview.jsx';
import { EditorCtx } from '../../src/renderer/editor/EditorContext.jsx';

const SESSION = {
  key: 'claude-s1',
  harness: 'claude',
  sessionId: 's1',
  title: null,
  startMs: new Date(2026, 11, 4, 10, 15, 7).getTime(),
  branch: 'feat/login',
  turns: [
    { turn: 1, kind: 'free', ref: null, rule: 'free' },
    { turn: 2, kind: 'free', ref: null, rule: 'free' }
  ],
  files: ['src/login.js', 'tests/login.test.js'],
  commits: [
    { hash: 'abcdef1234567', subject: 'feat(US-0101): login', pull: { number: 42, url: 'https://github.com/o/r/pull/42' } },
    { hash: '1234567abcdef', subject: 'chore: tidy', pull: null }
  ],
  cost: 1.5
};
/** Same minute and branch as SESSION, 40 seconds later, no files, no cost, named by opencode. */
const LATER = {
  ...SESSION,
  key: 'opencode-o2',
  harness: 'opencode',
  sessionId: 'o2',
  startMs: SESSION.startMs + 40_000,
  turns: [{ turn: 1, kind: 'free', ref: null, rule: 'free' }],
  files: [],
  commits: [],
  cost: null
};

let push, changed;
function setup({ sessions = [SESSION], sources = [], open = vi.fn() } = {}) {
  push = null;
  changed = null;
  window.bridge = {
    freeFlight: {
      list: vi.fn(async () => ({ sessions, sources })),
      rename: vi.fn(async () => {}),
      onChanged: vi.fn((cb) => ((changed = cb), () => (changed = null)))
    },
    agentActivity: { onChanged: vi.fn((cb) => ((push = cb), () => (push = null))) }
  };
  render(
    <EditorCtx.Provider value={{ open }}>
      <FreeFlightView projectId="p1" />
    </EditorCtx.Provider>
  );
  return { open };
}

function hoverTip(el) {
  vi.useFakeTimers();
  try {
    fireEvent.mouseOver(el);
    act(() => vi.advanceTimersByTime(HOVER_DELAY_MS));
    const text = screen.queryAllByRole('tooltip').map((n) => n.textContent);
    fireEvent.mouseLeave(el);
    return text.join('|');
  } finally {
    vi.useRealTimers();
  }
}

const rows = () => screen.getAllByTestId('free-flight-open');
const titleOf = (row) => row.querySelector('.intent-slug').textContent;
const metaOf = (row) => row.querySelector('.intent-row-meta').textContent;

afterEach(() => {
  cleanup();
  delete window.bridge;
  vi.useRealTimers();
});

describe('FreeFlightView as an LCARS list (US-1507)', () => {
  it('FR1: the sessions are intent rows inside the list drawer, risen in a stagger, the first one selected', async () => {
    setup({ sessions: [SESSION, LATER] });
    const [first] = await screen.findAllByTestId('free-flight-session');
    const drawer = screen.getByTestId('list-drawer');
    const list = within(drawer).getByRole('listbox');
    expect(list.matches('ul.intent-rows')).toBe(true);
    const items = within(list).getAllByTestId('free-flight-session');
    expect(items).toHaveLength(2);
    expect(first.matches('li.lcars-e-rise')).toBe(true);
    expect(items.map((li) => li.style.getPropertyValue('--i'))).toEqual(['0', '1']);
    const buttons = rows();
    expect(buttons.every((b) => b.matches('button.intent-row') && b.querySelector('.intent-row-top .intent-slug') && b.querySelector('.intent-row-meta'))).toBe(
      true
    );
    expect(buttons[0].classList.contains('is-selected')).toBe(true);
    expect(buttons[0].getAttribute('aria-selected')).toBe('true');
    expect(buttons[1].getAttribute('aria-selected')).toBe('false');
  });

  it("FR1: choosing a row shows that session's details beside the drawer", async () => {
    setup({ sessions: [SESSION, LATER] });
    await screen.findAllByTestId('free-flight-session');
    // newest first: LATER is the first row and selected, with no files or commits
    expect(screen.queryAllByTestId('free-flight-file')).toHaveLength(0);
    expect(screen.getByTestId('free-flight-detail').closest('[data-testid="list-drawer"]')).toBeNull();
    fireEvent.click(rows()[1]);
    expect(rows()[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByTestId('free-flight-file').map((f) => f.textContent)).toEqual(SESSION.files);
  });

  it('FR3, FR4: without a saved title the title is the start time to the second; same-minute sessions differ; newest first', async () => {
    setup({ sessions: [SESSION, LATER] });
    await screen.findAllByTestId('free-flight-session');
    expect(rows().map(titleOf)).toEqual(['10:15:47', '10:15:07']);
    for (const row of rows()) {
      expect(titleOf(row)).not.toContain('feat/login');
      expect(row.textContent.split('feat/login')).toHaveLength(2); // the branch shows once
    }
  });

  it('FR4: a saved title wins, and a session without a start time falls back to its key', async () => {
    setup({
      sessions: [
        { ...SESSION, title: 'Login fix' },
        { ...LATER, startMs: null }
      ]
    });
    await screen.findAllByTestId('free-flight-session');
    expect(rows().map(titleOf)).toEqual(['Login fix', 'opencode-o2']);
  });

  it('FR4: the meta line shows date, coding tool, branch, turn count and first file; no file leaves that part out', async () => {
    setup({ sessions: [SESSION, LATER] });
    await screen.findAllByTestId('free-flight-session');
    const date = new Date(SESSION.startMs).toLocaleDateString('sv', { dateStyle: 'short' });
    expect(metaOf(rows()[1])).toBe([date, harnessLabel('claude'), 'feat/login', t('freeFlight.freeTurns', { n: 2 }), 'src/login.js'].join(' · '));
    expect(metaOf(rows()[0])).toBe([date, harnessLabel('opencode'), 'feat/login', t('freeFlight.freeTurns', { n: 1 })].join(' · '));
  });

  it('FR6: no cost shows "–" with the intents list tooltip; a cost shows in dollars', async () => {
    setup({ sessions: [SESSION, LATER] });
    await screen.findAllByTestId('free-flight-session');
    const [none, some] = rows().map((r) => r.querySelector('.intent-cost'));
    expect(none.textContent).toBe('–');
    expect(hoverTip(none)).toBe(t('cost.noEntry'));
    expect(some.textContent).toBe('$1.50');
    expect(hoverTip(some)).toBe(t('cost.label'));
  });

  it('FR8: the total sums only the listed sessions', async () => {
    setup({ sessions: [SESSION, LATER, { ...SESSION, key: 'claude-s3', cost: 2 }] });
    expect((await screen.findByTestId('free-flight-total')).textContent).toContain('$3.50');
  });

  it('FR2: the view is the free-flight-view section the scroll rule hangs on, holding the drawer', async () => {
    setup();
    await screen.findAllByTestId('free-flight-session');
    const view = screen.getByTestId('free-flight-view');
    expect(view.matches('section.free-flight-view')).toBe(true);
    expect(within(view).getByTestId('list-drawer')).toBeTruthy();
  });
});

describe('FreeFlightView details (US-1503)', () => {
  const MIXED = { ...SESSION, turns: [{ turn: 1, kind: 'aidlc', ref: '261204-login', rule: 'command' }, ...SESSION.turns] };

  it("shows each turn's kind with the rule tooltip, the files and the commits in the detail (FR1.2, FR2.2, FR3.1)", async () => {
    setup({ sessions: [MIXED] });
    await screen.findAllByTestId('free-flight-session');
    const turns = screen.getAllByTestId('free-flight-turn');
    expect(turns).toHaveLength(3);
    expect(turns[0].textContent).toContain(t('freeFlight.kind.aidlc'));
    expect(turns[0].textContent).toContain('261204-login');
    expect(turns[1].textContent).toContain(t('freeFlight.kind.free'));
    act(() => turns[1].focus());
    expect(screen.getByRole('tooltip').textContent).toBe(t('turnKind.rule.free'));
    expect(screen.getAllByTestId('free-flight-file').map((f) => f.textContent)).toEqual(SESSION.files);
    expect(screen.getAllByTestId('free-flight-commit').map((c) => c.textContent)).toEqual(['abcdef1 feat(US-0101): login#42', '1234567 chore: tidy']);
  });

  it("opens a file in the app's editor on click (FR2.2)", async () => {
    const { open } = setup();
    await screen.findAllByTestId('free-flight-session');
    fireEvent.click(screen.getAllByTestId('free-flight-file')[1]);
    expect(open).toHaveBeenCalledWith('tests/login.test.js');
  });

  it('links a commit to its pull request, and shows no link without one (FR3.1)', async () => {
    setup();
    await screen.findAllByTestId('free-flight-session');
    const [linked, plain] = screen.getAllByTestId('free-flight-commit');
    expect(within(linked).getByRole('link').getAttribute('href')).toBe('https://github.com/o/r/pull/42');
    expect(within(plain).queryByRole('link')).toBeNull();
  });

  it('saves a new title and reloads the list (FR5)', async () => {
    setup();
    await screen.findAllByTestId('free-flight-session');
    expect(screen.getByTestId('free-flight-title-input').value).toBe('');
    fireEvent.change(screen.getByTestId('free-flight-title-input'), { target: { value: 'Login fix' } });
    fireEvent.click(screen.getByTestId('free-flight-rename'));
    await waitFor(() => expect(window.bridge.freeFlight.rename).toHaveBeenCalledWith('p1', 'claude-s1', 'Login fix'));
    await waitFor(() => expect(window.bridge.freeFlight.list).toHaveBeenCalledTimes(2));
  });

  it("reloads on this project's activity push, not on another project's (FR6)", async () => {
    setup();
    await screen.findAllByTestId('free-flight-session');
    vi.useFakeTimers();
    act(() => push({ projectId: 'p2', rows: [] }));
    act(() => push({ projectId: 'p1', rows: [] }));
    await act(async () => vi.advanceTimersByTime(1000));
    expect(window.bridge.freeFlight.list).toHaveBeenCalledTimes(2);
  });

  it('shows the empty text and no detail when there is no session', async () => {
    setup({ sessions: [] });
    expect(await screen.findByText(t('freeFlight.empty'))).toBeTruthy();
    expect(screen.queryByTestId('free-flight-session')).toBeNull();
    expect(screen.queryByTestId('free-flight-detail')).toBeNull();
    expect(screen.getByTestId('free-flight-total').textContent).toContain('$0.00');
  });

  it('shows an error when the list cannot be read', async () => {
    setup();
    window.bridge.freeFlight.list.mockRejectedValueOnce(new Error('boom'));
    cleanup();
    render(<FreeFlightView projectId="p1" />);
    expect((await screen.findByRole('alert')).textContent).toBe(t('freeFlight.loadFailed', { reason: 'boom' }));
  });
});

describe('rebuilt sessions (US-1504 FR6.2, FR5.2, FR7.2, FR2.2)', () => {
  it('marks a rebuilt session in its row and in the detail, and only that one', async () => {
    setup({
      sessions: [
        { ...SESSION, rebuilt: true },
        { ...LATER, rebuilt: false }
      ]
    });
    await screen.findAllByTestId('free-flight-open');
    fireEvent.click(rows()[1]); // SESSION is the older one, second in the list
    const badges = screen.getAllByTestId('free-flight-rebuilt-badge');
    expect(badges).toHaveLength(2);
    expect(badges.every((b) => b.textContent === t('freeFlight.rebuilt'))).toBe(true);
    expect(within(rows()[0]).queryByTestId('free-flight-rebuilt-badge')).toBeNull();
    expect(hoverTip(badges[0])).toContain(t('freeFlight.rebuiltTitle'));
  });

  it('shows the error of a session whose rebuild failed', async () => {
    setup({ sessions: [{ ...SESSION, rebuilt: true, error: 'line 2 is not JSON' }] });
    expect((await screen.findByTestId('free-flight-rebuild-error')).textContent).toBe(t('freeFlight.rebuildError', { reason: 'line 2 is not JSON' }));
  });

  it('names a coding tool whose sessions cannot be rebuilt, and reloads when a session was rebuilt', async () => {
    setup({ sources: [{ harness: 'codex', available: false, reason: 'noReader' }] });
    const line = await screen.findByTestId('free-flight-source-unavailable');
    expect(line.textContent).toBe(t('freeFlight.sourceUnavailable', { harness: harnessLabel('codex'), reason: 'noReader' }));
    expect(window.bridge.freeFlight.list).toHaveBeenCalledTimes(1);
    act(() => changed({ projectId: 'other' }));
    act(() => changed({ projectId: 'p1' }));
    await waitFor(() => expect(window.bridge.freeFlight.list).toHaveBeenCalledTimes(2));
  });
});
