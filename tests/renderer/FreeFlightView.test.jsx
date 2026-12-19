// US-1503 FR6, US-1504 and US-1509 FR1–FR8: the Free flight view, with the bridge stubbed in the shape freeflight:list
// returns ({sessions, sources}).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { t } from '../../src/shared/i18n.js';
import FreeFlightView from '../../src/renderer/FreeFlightView.jsx';
import { HOVER_DELAY_MS } from '../../src/renderer/Tooltip.jsx';
import { harnessLabel } from '../../src/renderer/AgentHooksPreview.jsx';
import { formatTokens } from '../../src/renderer/format.js';
import { EditorCtx } from '../../src/renderer/editor/EditorContext.jsx';

// US-1506: the agent tab the promote action types into; null (no agent tab) unless a test sets one.
const term = vi.hoisted(() => ({ current: null }));
vi.mock('../../src/renderer/TerminalContext.jsx', () => ({ useTerminal: () => term.current }));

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
// US-1505: what freeflight:timeline answers for a recorded session by default.
const TIMELINE = {
  status: 'ok',
  spans: [
    { kind: 'turn', name: '1', turn: 1, startMs: 0, endMs: 60000, open: false },
    { kind: 'agent', name: 'Explore', agent: 'Explore', agentId: 'a1', turn: 1, startMs: 1000, endMs: 30000, open: false }
  ],
  commits: [{ hash: 'c1', subject: 'feat: one', time: 20000 }],
  rebuilt: false
};

function setup({ sessions = [SESSION], sources = [], open = vi.fn(), activity = [], list, timeline, frameworks, share, props = {} } = {}) {
  push = null;
  changed = null;
  window.bridge = {
    freeFlight: {
      list: list ?? vi.fn(async () => ({ sessions, sources })),
      timeline: timeline ?? vi.fn(async () => TIMELINE),
      rename: vi.fn(async () => {}),
      frameworks: frameworks ?? vi.fn(async () => []), // US-1506
      share: share ?? vi.fn(async () => []), // US-1506
      promote: vi.fn(async () => ({ ok: true })), // US-1506
      onChanged: vi.fn((cb) => ((changed = cb), () => (changed = null)))
    },
    agentActivity: { list: vi.fn(async () => activity), onChanged: vi.fn((cb) => ((push = cb), () => (push = null))) }
  };
  const view = (p) => (
    <EditorCtx.Provider value={{ open }}>
      <FreeFlightView projectId="p1" {...p} />
    </EditorCtx.Provider>
  );
  const r = render(view(props));
  return { open, rerender: (p) => r.rerender(view(p)) };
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

const rows = () => screen.getAllByTestId('intent-list-row');
const titleOf = (row) => row.querySelector('.intent-slug').textContent;

afterEach(() => {
  cleanup();
  delete window.bridge;
  term.current = null;
  vi.useRealTimers();
});

// US-1506 FR1.1, FR1.6, FR2, FR3.2, FR4, FR6.1: promote a session, the "Promoted to" link and the weekly free share.
describe('promote a free session (US-1506)', () => {
  const idle = () => ({
    harness: { id: 'claude', name: 'Claude Code', commands: { aidlc: '/aidlc' } },
    state: () => 'idle',
    anyBusy: () => false,
    asking: () => false,
    running: () => false,
    type: vi.fn(async () => true)
  });
  const both = () => vi.fn(async () => ['speckit', 'aidlc']);

  it('offers a promote action on each row and in the detail when a framework is installed', async () => {
    term.current = idle();
    setup({ sessions: [SESSION, LATER], frameworks: both() });
    await waitFor(() => expect(screen.getAllByTestId('free-row-promote')).toHaveLength(2));
    expect(screen.getByTestId('free-detail-promote')).toBeTruthy();
  });

  it('US-0094: hidden, it asks for neither the frameworks nor the share; shown, it asks for the frameworks once', async () => {
    const { rerender } = setup({ props: { hidden: true } });
    await waitFor(() => expect(window.bridge.freeFlight.list).toHaveBeenCalled());
    expect(window.bridge.freeFlight.frameworks).not.toHaveBeenCalled();
    expect(window.bridge.freeFlight.share).not.toHaveBeenCalled();
    rerender({ hidden: false });
    await waitFor(() => expect(window.bridge.freeFlight.frameworks).toHaveBeenCalledTimes(1));
    rerender({ hidden: false });
    expect(window.bridge.freeFlight.frameworks).toHaveBeenCalledTimes(1);
  });

  it('shows no promote action when neither framework is installed (FR2.1)', async () => {
    term.current = idle();
    setup();
    await screen.findByTestId('free-flight-detail');
    expect(screen.queryByTestId('free-row-promote')).toBeNull();
    expect(screen.queryByTestId('free-detail-promote')).toBeNull();
  });

  it('offers both frameworks, the first one first, and places the edited request unsent, then marks it pending', async () => {
    term.current = idle();
    setup({ frameworks: both() });
    fireEvent.click(await screen.findByTestId('free-detail-promote'));
    const choices = screen.getAllByTestId('free-promote-choice');
    expect(choices.map((c) => c.textContent)).toEqual([t('freeFlight.promote.to.speckit'), t('freeFlight.promote.to.aidlc')]);
    fireEvent.click(choices[1]);
    const title = screen.getByTestId('free-promote-title');
    fireEvent.change(title, { target: { value: 'Login "fix"' } });
    fireEvent.click(screen.getByTestId('free-promote-place'));
    await waitFor(() => expect(window.bridge.freeFlight.promote).toHaveBeenCalledWith('p1', 'claude-s1', 'aidlc'));
    const [tab, text, opts] = term.current.type.mock.calls[0];
    expect(tab).toBe('agent');
    expect(opts).toEqual({ submit: false });
    expect(text).toMatch(/^\/aidlc /);
    expect(text).toContain('"Login \\"fix\\""');
    expect(text).toContain('"src/login.js"');
    expect(text).toContain('"abcdef1 feat(US-0101): login"');
    expect(screen.queryByTestId('free-promote-title')).toBeNull();
  });

  it('is disabled with the reason in its tooltip while the agent works, and places nothing', async () => {
    term.current = { ...idle(), anyBusy: () => true };
    setup({ frameworks: both() });
    const button = await screen.findByTestId('free-detail-promote');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(hoverTip(button)).not.toBe('');
    fireEvent.click(button);
    expect(screen.queryByTestId('free-promote-choice')).toBeNull();
  });

  it('is disabled with its reason when there is no agent tab', async () => {
    setup({ frameworks: both() });
    const button = await screen.findByTestId('free-detail-promote');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(hoverTip(button)).toBe(t('freeFlight.promote.noAgent'));
  });

  it('shows "Promoted to" as a link that opens the intent, or the feature\'s spec (FR3.2)', async () => {
    const onOpenIntent = vi.fn();
    const promoted = { ...SESSION, promotedTo: { framework: 'aidlc', name: '261210-login' } };
    const kit = { ...LATER, promotedTo: { framework: 'speckit', name: '002-login' } };
    const { open } = setup({ sessions: [promoted, kit], props: { onOpenIntent } });
    // newest first: the Spec Kit session (LATER) is chosen first, and each row carries its mark
    expect(await screen.findAllByTestId('free-flight-promoted-badge')).toHaveLength(2);
    const kitLink = await screen.findByTestId('free-promoted-link');
    expect(kitLink.textContent).toBe(t('freeFlight.promote.promotedTo', { name: '002-login' }));
    fireEvent.click(kitLink);
    expect(open).toHaveBeenCalledWith('specs/002-login/spec.md');
    fireEvent.click(rows()[1]);
    await waitFor(() => expect(screen.getByTestId('free-promoted-link').textContent).toBe(t('freeFlight.promote.promotedTo', { name: '261210-login' })));
    fireEvent.click(screen.getByTestId('free-promoted-link'));
    expect(onOpenIntent).toHaveBeenCalledWith('261210-login');
  });
});

describe('weekly free share (US-1506 FR4)', () => {
  const week = (w, timeShare, costShare) => ({ week: w, freeMs: 1, allMs: 2, freeCost: 1, allCost: 2, timeShare, costShare });

  it('shows one row per week with the time and cost shares, in neutral colours', async () => {
    setup({ share: vi.fn(async () => [week('2026-W50', 0.25, 0.5), week('2026-W49', 0.5, null)]) });
    const section = await screen.findByTestId('free-share');
    await waitFor(() => expect(within(section).getAllByTestId('free-share-week')).toHaveLength(2));
    expect(section.textContent).toContain('2026-W50');
    expect(section.textContent).toContain('25');
    expect(section.querySelector('.banner-warn, .banner-error, .tag-warn')).toBeNull();
  });

  it('says how many days it has with less than a week of data', async () => {
    setup({ share: vi.fn(async () => ({ partial: true, days: 3, weeks: [week('2026-W50', 0.5, 0.5)] })) });
    expect((await screen.findByTestId('free-share-partial')).textContent).toBe(t('freeFlight.share.partial', { days: 3 }));
    expect(screen.getAllByTestId('free-share-week')).toHaveLength(1);
  });

  it('says there is nothing to show yet with no journal data', async () => {
    setup();
    expect((await screen.findByTestId('free-share-empty')).textContent).toBe(t('freeFlight.share.empty'));
  });
});

// US-1503 and US-1504 behaviour the overhauled view keeps (its old-view tests went with the old view, US-1509 FR2.3).
describe('FreeFlightView reloads and errors (US-1503)', () => {
  it("reloads on this project's activity push, not on another project's (FR6)", async () => {
    setup();
    await screen.findAllByTestId('intent-list-row');
    vi.useFakeTimers();
    act(() => push({ projectId: 'p2', rows: [] }));
    act(() => push({ projectId: 'p1', rows: [] }));
    await act(async () => vi.advanceTimersByTime(1000));
    expect(window.bridge.freeFlight.list).toHaveBeenCalledTimes(2);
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
    await screen.findAllByTestId('intent-list-row');
    fireEvent.click(rows()[1]); // SESSION is the older one, second in the list
    const badges = screen.getAllByTestId('free-flight-rebuilt-badge');
    expect(badges).toHaveLength(2);
    expect(badges.every((b) => b.textContent === t('freeFlight.rebuilt'))).toBe(true);
    expect(within(rows()[0]).queryByTestId('free-flight-rebuilt-badge')).toBeNull();
    expect(hoverTip(badges[1])).toContain(t('freeFlight.rebuiltTitle')); // the detail's chip explains it; the row keeps the row tooltip
  });

  it('US-0089 AC3, AC5: a stories session shows its kind mark and stays out of the total; a plain one has no mark', async () => {
    setup({
      sessions: [
        { ...SESSION, sub: 'stories' },
        { ...LATER, cost: 0.25 }
      ]
    });
    await screen.findAllByTestId('intent-list-row');
    expect(within(rows()[1]).getByTestId('free-flight-kind').textContent).toBe(t('freeFlight.kind.stories'));
    expect(within(rows()[0]).queryByTestId('free-flight-kind')).toBeNull();
    expect(screen.getByTestId('free-flight-total').textContent).toContain('$0.25');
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

// US-1509: the overhauled view, the only Free flight view since the screenshots were approved (FR2.3).
describe('Free flight overhaul (US-1509)', () => {
  const START = new Date(2026, 11, 4, 10, 15, 7).getTime();
  /** A session in the shape freeflight:list returns since US-1509 (changedFiles, turnList, firstPrompt). */
  const make = (key, over = {}) => {
    const n = over.n ?? 2;
    const startMs = over.startMs ?? START;
    return {
      key,
      harness: key.split('-')[0],
      sessionId: key.slice(key.indexOf('-') + 1),
      title: null,
      startMs,
      branch: 'feat/login',
      turns: Array.from({ length: n }, (_, i) => ({ turn: i + 1, kind: 'free', ref: null, rule: 'free' })),
      files: ['src/read-only.js', 'src/login.js'],
      changedFiles: ['src/login.js'],
      turnList: Array.from({ length: n }, (_, i) => ({ at: startMs + i * 60_000, prompt: `Prompt ${i + 1}`, ...(i === 0 ? { costUsd: 0.4 } : {}) })),
      firstPrompt: 'Prompt 1',
      commits: [
        { hash: 'abcdef1234567', subject: 'feat(US-0101): login', pull: { number: 42, url: 'https://github.com/o/r/pull/42' } },
        { hash: '1234567abcdef', subject: 'chore: tidy', pull: null }
      ],
      cost: 1.5,
      rebuilt: false,
      error: null,
      ...over
    };
  };
  const A = make('claude-a1');
  const B = make('opencode-b2', { startMs: START + 40_000, n: 1, changedFiles: ['src/other.js'], cost: 0.25 }); // same minute, same branch
  const R = make('claude-r3', {
    startMs: START - 3_600_000,
    rebuilt: true,
    branch: null,
    files: [],
    changedFiles: [],
    commits: [],
    firstPrompt: 'Refactor the login form',
    cost: null
  });
  const v2 = setup;
  const slugs = () => rows().map(titleOf);
  const tab = (id) => screen.getByTestId(`free-flight-tab-${id}`);

  it('US-0099 FR2.1: each row is the intent row, with title, tool, branch, files, commits and cost', async () => {
    v2({ sessions: [A] });
    const [row] = await screen.findAllByTestId('intent-list-row');
    expect(row.matches('button.intent-row[role="option"]')).toBe(true);
    expect(row.closest('li').matches('.lcars-e-rise')).toBe(true);
    expect(titleOf(row)).toBe('src/login.js');
    const meta = row.querySelector('.intent-row-meta').textContent;
    for (const part of ['Claude Code', 'feat/login', t('freeFlight.rowFiles', { n: 1 }), t('freeFlight.rowCommits', { n: 2 })]) expect(meta).toContain(part);
    expect(row.querySelector('.intent-row-top .intent-cost').textContent).toBe('$1.50');
    expect(screen.queryByTestId('free-flight-open')).toBeNull();
  });

  it('FR2.3: there is no switch: the overhauled view is the one that renders', async () => {
    setup({ sessions: [A] });
    await screen.findAllByTestId('intent-list-row');
    expect(screen.getByTestId('free-flight-view').matches('div.project-mode')).toBe(true);
  });

  it('FR1.1, FR3.1: mounted like the intents view, .project-mode > .project-body with the drawer column and the content', async () => {
    v2({ sessions: [A], props: { hidden: true } });
    await waitFor(() => expect(window.bridge.freeFlight.list).toHaveBeenCalled());
    const view = screen.getByTestId('free-flight-view');
    expect(view.hidden).toBe(true);
    const body = view.querySelector(':scope > .project-body');
    expect(body.querySelector(':scope > aside.intents-col [data-testid="list-drawer"]')).toBeTruthy();
    expect(body.querySelector(':scope > section.content [data-testid="free-flight-detail"]')).toBeTruthy();
  });

  it('FR1.2, FR1.4, FR4.1, FR5.1, FR5.2: intent rows newest first, a live or done strip, the turn count with dots on the right, Rebuilt as a row badge', async () => {
    v2({ sessions: [R, A, B], activity: [{ harness: 'opencode', sessionId: 'b2', state: 'working' }] });
    await screen.findAllByTestId('intent-list-row');
    await waitFor(() => expect(rows()[0].classList.contains('status-live')).toBe(true));
    expect(rows().map((r) => r.classList.contains('status-done'))).toEqual([false, true, true]);
    const steps = rows().map((r) => r.querySelector('.intent-row-meta .intent-steps'));
    expect(steps.map((s) => s.textContent)).toEqual([
      t('freeFlight.turnCount', { n: 1 }),
      t('freeFlight.turnCount', { n: 2 }),
      t('freeFlight.turnCount', { n: 2 })
    ]);
    expect(steps.every((s) => s.querySelector('.lcars-dots'))).toBe(true);
    const badge = within(rows()[2]).getByTestId('free-flight-rebuilt-badge');
    expect(badge.matches('.intent-badge')).toBe(true);
    expect(within(rows()[0]).queryByTestId('free-flight-rebuilt-badge')).toBeNull();
    const view = screen.getByTestId('free-flight-view');
    expect(view.querySelectorAll('.setup-actions, .refresh-list, .btn, .btn-link')).toHaveLength(0);
    expect(view.querySelectorAll('aside .lcars-chip')).toHaveLength(0); // the list has no chips; the detail head has the intents chips row
  });

  it('FR4.2, FR4.4, FR4.5: the row names the saved title, else the first changed file, else the first prompt; same-minute sessions differ', async () => {
    const none = make('claude-n4', { startMs: START - 7_200_000, changedFiles: [], firstPrompt: null, title: null });
    v2({ sessions: [A, B, R, { ...make('claude-t5', { startMs: START - 60_000 }), title: 'Login fix' }, none] });
    await screen.findAllByTestId('intent-list-row');
    expect(slugs()).toEqual(['src/other.js', 'src/login.js', 'Login fix', 'Refactor the login form', '08:15:07']);
    expect(rows()[0].textContent).not.toBe(rows()[1].textContent);
  });

  it('FR5.3: live/finished and rebuilt/recorded filters and a search narrow the list', async () => {
    v2({ sessions: [R, A, B], activity: [{ harness: 'claude', sessionId: 'a1', state: 'tool' }] });
    await screen.findAllByTestId('intent-list-row');
    await waitFor(() => expect(rows()[1].classList.contains('status-live')).toBe(true));
    fireEvent.change(screen.getByTestId('free-flight-status-filter'), { target: { value: 'live' } });
    expect(slugs()).toEqual(['src/login.js']);
    fireEvent.change(screen.getByTestId('free-flight-status-filter'), { target: { value: 'done' } });
    expect(slugs()).toEqual(['src/other.js', 'Refactor the login form']);
    fireEvent.change(screen.getByTestId('free-flight-status-filter'), { target: { value: '' } });
    fireEvent.change(screen.getByTestId('free-flight-source-filter'), { target: { value: 'rebuilt' } });
    expect(slugs()).toEqual(['Refactor the login form']);
    fireEvent.change(screen.getByTestId('free-flight-source-filter'), { target: { value: 'recorded' } });
    expect(slugs()).toEqual(['src/other.js', 'src/login.js']);
    fireEvent.change(screen.getByTestId('free-flight-source-filter'), { target: { value: '' } });
    fireEvent.change(screen.getByTestId('free-flight-search'), { target: { value: 'other' } });
    expect(slugs()).toEqual(['src/other.js']);
    fireEvent.change(screen.getByTestId('free-flight-search'), { target: { value: 'zzz' } });
    expect(screen.getByTestId('free-flight-list-empty').textContent).toBe(t('intents.noMatch'));
  });

  it('FR1.3, FR6.1: the elbow holds the turns figure and one readout (cost); started, duration and branch sit in the body row', async () => {
    v2({ sessions: [A] });
    const detail = await screen.findByTestId('free-flight-detail');
    expect(within(detail).getByTestId('lcars-diagonal-frame')).toBeTruthy();
    const readouts = within(detail).getAllByTestId('lcars-diagonal-readout');
    expect(readouts.map((r) => r.querySelector('.lcars-dblk-k').textContent)).toEqual([t('freeFlight.readout.cost')]);
    expect(readouts[0].textContent).toContain('$1.50');
    const row = within(detail).getByTestId('free-flight-readouts');
    expect(row.classList.contains('intent-progress')).toBe(true);
    for (const k of ['started', 'duration', 'branch']) expect(row.textContent).toContain(t(`freeFlight.readout.${k}`));
    expect(row.textContent).toContain('feat/login');
    // the order of the intents detail: head, the readout row, then the tabs
    const head = detail.querySelector('.intent-head');
    const tabs = detail.querySelector('.detail-tabs');
    expect(head.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(row.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('FR6.1: the head is a chips row (tool, branch, Rebuilt) with the actions row (Rename) beneath it, as in the intents detail', async () => {
    v2({ sessions: [{ ...R, branch: 'feat/x' }] });
    const detail = await screen.findByTestId('free-flight-detail');
    const main = detail.querySelector('.intent-head > .intent-head-main');
    const chips = main.querySelector(':scope > .lcars-chips');
    expect([...chips.querySelectorAll('.lcars-chip')].map((c) => c.textContent)).toEqual(['Claude Code', 'feat/x', t('freeFlight.rebuilt')]);
    // US-0099 FR2.2: the actions sit where the intents detail has them, beside the chips' column in the head
    const actions = detail.querySelector('.intent-head > .intent-head-actions');
    expect(within(actions).getByTestId('intent-rename')).toBeTruthy();
    expect(chips.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('FR4.2: the detail title is the saved title, else the changed file name in normal case with the full path as the sub line', async () => {
    v2({ sessions: [{ ...A, changedFiles: ['src/renderer/login.js'] }] });
    const detail = await screen.findByTestId('free-flight-detail');
    const frame = within(detail).getByTestId('lcars-diagonal-frame');
    expect(frame.classList.contains('lcars-df--plain-title')).toBe(true);
    expect(frame.querySelector('.lcars-title').textContent).toBe('login.js');
    expect(frame.querySelector('.lcars-seg-lab').textContent).toBe('src/renderer/login.js');
    cleanup();
    v2({ sessions: [{ ...A, title: 'Login fix' }] });
    const titled = await screen.findByTestId('free-flight-detail');
    expect(titled.querySelector('.lcars-title').textContent).toBe('Login fix');
  });

  it('FR6.4: when no turn has prompt text (a hook-recorded session) the Prompt column is left out', async () => {
    v2({ sessions: [{ ...A, turnList: A.turnList.map((x) => ({ ...x, prompt: null })) }] });
    const detail = await screen.findByTestId('free-flight-detail');
    const heads = [...detail.querySelectorAll('th')].map((h) => h.textContent);
    expect(heads).not.toContain(t('freeFlight.col.prompt'));
    expect(screen.getAllByTestId('free-flight-turn')[0].querySelectorAll('td')).toHaveLength(2);
  });

  it('FR6.4: a row without a cost reading says so in Free flight words, not the intents ledger text', async () => {
    v2({ sessions: [R] });
    await screen.findAllByTestId('intent-list-row');
    const cost = rows()[0].querySelector('.intent-cost');
    expect(hoverTip(cost)).toBe(t('freeFlight.costNone'));
    expect(t('freeFlight.costNone')).not.toBe(t('cost.noEntry'));
  });

  it('FR7.2: the total sits in the bar under the filters where the intents list has Select, not on a line of its own', async () => {
    v2({ sessions: [A] });
    await screen.findAllByTestId('intent-list-row');
    const total = screen.getByTestId('free-flight-total');
    expect(total.parentElement.classList.contains('intent-select')).toBe(true);
    expect(total.parentElement.previousElementSibling.classList.contains('filters')).toBe(true);
  });

  it('FR6.4: the turn list shows each turn with its time, prompt and cost, no identical chips', async () => {
    v2({ sessions: [A] });
    await screen.findByTestId('free-flight-detail');
    const turns = screen.getAllByTestId('free-flight-turn');
    expect(turns).toHaveLength(2);
    expect(turns[0].textContent).toContain('10:15:07');
    expect(turns[0].textContent).toContain('Prompt 1');
    expect(turns[0].textContent).toContain('$0.40');
    expect(turns[1].textContent).toContain('–'); // no reading: no cost
  });

  it('FR6.2, FR6.3: the files tile opens a file in the editor; the commits tile links its pull request as a pill', async () => {
    const { open } = v2({ sessions: [A] });
    await screen.findByTestId('free-flight-detail');
    fireEvent.click(tab('files'));
    const files = screen.getAllByTestId('free-flight-file');
    expect(files.map((f) => f.textContent)).toEqual(['src/login.js']); // changed files only
    fireEvent.click(files[0]);
    expect(open).toHaveBeenCalledWith('src/login.js');
    fireEvent.click(tab('commits'));
    const [linked, plain] = screen.getAllByTestId('free-flight-commit');
    const link = within(linked).getByRole('link');
    expect(link.getAttribute('href')).toBe('https://github.com/o/r/pull/42');
    expect(link.matches('a.lcars-pill')).toBe(true);
    expect(within(plain).queryByRole('link')).toBeNull();
  });

  it('FR6.5: renames through the intents rename control and reloads', async () => {
    v2({ sessions: [A] });
    await screen.findByTestId('free-flight-detail');
    fireEvent.click(screen.getByTestId('intent-rename'));
    fireEvent.change(screen.getByTestId('intent-rename-input'), { target: { value: 'Login fix' } });
    fireEvent.click(screen.getByTestId('intent-rename-save'));
    await waitFor(() => expect(window.bridge.freeFlight.rename).toHaveBeenCalledWith('p1', 'claude-a1', 'Login fix'));
    await waitFor(() => expect(window.bridge.freeFlight.list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('intent-rename-form')).toBeNull());
  });

  it('FR6.6: a rebuilt session says files, branch and commits were not recorded instead of empty tiles', async () => {
    v2({ sessions: [R] });
    await screen.findByTestId('free-flight-detail');
    expect(screen.getByTestId('free-flight-not-recorded').textContent).toBe(t('freeFlight.notRecorded'));
    expect(screen.queryByTestId('free-flight-tab-files')).toBeNull();
    expect(screen.queryByTestId('free-flight-tab-commits')).toBeNull();
  });

  it('FR1.2, FR1.3: loading and empty states use the loading text and the intents empty frame', async () => {
    let resolve;
    v2({ list: vi.fn(() => new Promise((r) => (resolve = r))) });
    expect(screen.getByTestId('free-flight-loading').textContent).toBe(t('freeFlight.loading'));
    await act(async () => resolve({ sessions: [], sources: [] }));
    expect(screen.getByTestId('free-flight-list-empty').textContent).toBe(t('freeFlight.empty'));
    const frame = screen.getByTestId('free-flight-detail-empty');
    expect(frame.closest('.lcars-frame')).toBeTruthy();
    expect(screen.queryByTestId('free-flight-detail')).toBeNull();
  });

  it('FR7.2: the total shown equals the sum of the listed sessions', async () => {
    v2({ sessions: [A, B, R] });
    await screen.findAllByTestId('intent-list-row');
    expect(screen.getByTestId('free-flight-total').textContent).toContain('$1.75');
    fireEvent.change(screen.getByTestId('free-flight-source-filter'), { target: { value: 'rebuilt' } });
    expect(screen.getByTestId('free-flight-total').textContent).toContain('$0.00');
  });

  it('FR5.4: reports the session count and whether one is live, for the arm', async () => {
    const onMeta = vi.fn();
    v2({ sessions: [A, B], activity: [{ harness: 'claude', sessionId: 'a1', state: 'working' }], props: { onMeta } });
    await waitFor(() => expect(onMeta).toHaveBeenLastCalledWith('p1', { freeCount: 2, freeLive: true }));
    act(() => push({ projectId: 'p1', rows: [] }));
    await waitFor(() => expect(onMeta).toHaveBeenLastCalledWith('p1', { freeCount: 2, freeLive: false }));
  });

  it('FR8: no emoji or Markdown in titles and prompts; every new text is in sv and en', async () => {
    v2({ sessions: [{ ...A, title: '🚀 **Login** fix', turnList: [{ at: START, prompt: '`Fix` ✅ it' }] }] });
    await screen.findByTestId('free-flight-detail');
    expect(titleOf(rows()[0])).toBe('Login fix');
    expect(screen.getByTestId('free-flight-turn').textContent).toContain('Fix it');
    expect(screen.getByTestId('free-flight-view').textContent).not.toMatch(/\p{Extended_Pictographic}|\*\*|`/u);
    const sv = (await import('../../src/shared/locales/sv.json')).default.freeFlight;
    const en = (await import('../../src/shared/locales/en.json')).default.freeFlight;
    for (const k of ['loading', 'turnCount', 'notRecorded', 'searchLabel', 'statusLabel', 'sourceLabel', 'readout', 'tabs', 'col'])
      expect([k, k in sv, k in en]).toEqual([k, true, true]);
  });
});

// US-1505 FR4: the Timeline tab with the waterfall, the subagent graph and Replay.
describe('FreeFlightView Timeline tab (US-1505 FR4)', () => {
  const openTimeline = async () => {
    fireEvent.click(await screen.findByTestId('free-flight-tab-timeline'));
  };

  it('FR4, US-0099 FR2.2: the waterfall, Replay and the subagent graph (Timeline) each have their own tab, read for this session', async () => {
    setup();
    fireEvent.click(await screen.findByTestId('free-flight-tab-waterfall'));
    expect(within(await screen.findByTestId('free-timeline')).getAllByTestId('waterfall').length).toBeGreaterThan(0);
    expect(window.bridge.freeFlight.timeline).toHaveBeenCalledWith('p1', 'claude-s1');
    fireEvent.click(screen.getByTestId('free-flight-tab-replay'));
    await waitFor(() => expect(document.querySelector('.replay-marker--commit')).toBeTruthy());
    await openTimeline();
    await waitFor(() => expect(within(screen.getByTestId('free-timeline')).getAllByTestId('agent-tree').length).toBeGreaterThan(0));
    expect(within(screen.getByTestId('free-timeline')).queryAllByTestId('waterfall')).toHaveLength(0);
    expect(screen.getByTestId('free-flight-tab-timeline').textContent).toBe(t('freeFlight.tabs.timeline'));
  });

  it('FR4.4: a rebuilt session has the tab too, with the note on what a rebuilt session does not know', async () => {
    const rebuilt = { ...SESSION, rebuilt: true, commits: [] };
    setup({ sessions: [rebuilt], timeline: vi.fn(async () => ({ ...TIMELINE, commits: [], rebuilt: true })) });
    await openTimeline();
    expect((await screen.findByTestId('free-timeline-rebuilt-note')).textContent).toBe(t('freeFlight.timeline.rebuiltNote'));
  });

  it('FR4.5: an empty journal says no activity was recorded', async () => {
    setup({ timeline: vi.fn(async () => ({ status: 'empty', spans: [], commits: [], rebuilt: false })) });
    fireEvent.click(await screen.findByTestId('free-flight-tab-waterfall'));
    expect((await screen.findByTestId('free-timeline-empty')).textContent).toBe(t('freeFlight.timeline.empty'));
    expect(screen.queryByTestId('waterfall')).toBeNull();
  });

  it('FR4.5: a failed read says the journal could not be read, also when the call fails', async () => {
    setup({ timeline: vi.fn(async () => ({ status: 'error', spans: [], commits: [], rebuilt: false })) });
    await openTimeline();
    expect((await screen.findByRole('alert')).textContent).toBe(t('freeFlight.timeline.readFailed'));
    cleanup();
    setup({ timeline: vi.fn(async () => Promise.reject(new Error('boom'))) });
    await openTimeline();
    expect((await screen.findByRole('alert')).textContent).toBe(t('freeFlight.timeline.readFailed'));
  });

  it("reloads the timeline on the session's activity, at most once a second, as the list does", async () => {
    setup();
    await openTimeline();
    await screen.findByTestId('free-timeline');
    expect(window.bridge.freeFlight.timeline).toHaveBeenCalledTimes(1);
    vi.useFakeTimers();
    act(() => push({ projectId: 'p1', rows: [] }));
    act(() => push({ projectId: 'p1', rows: [] }));
    await act(async () => vi.advanceTimersByTime(1000));
    vi.useRealTimers();
    await waitFor(() => expect(window.bridge.freeFlight.timeline).toHaveBeenCalledTimes(2));
  });
});

// US-0099 FR2.3: the token arm and the token detail read a free session as they read an intent.
describe('free session tokens (US-0099 FR2.3)', () => {
  const TOKENS = { input: 1200, output: 800, cacheWrite: 300, cacheRead: 40000 };
  const TOK = { ...SESSION, tokens: TOKENS, cost: 1.5 };
  const tokenBridge = () => {
    window.bridge.getTokenReadings = vi.fn(async () => ({ source: 'recorded', readings: [], wallMs: null, gap: null }));
    window.bridge.getAgentProgress = vi.fn(async () => []);
  };

  it('a live session shows its meters in the arm; they open the token detail with its tokens and cost, and Back returns', async () => {
    setup({ sessions: [TOK], activity: [{ harness: 'claude', sessionId: 's1', state: 'working' }] });
    tokenBridge();
    const meters = await screen.findByTestId('token-view');
    expect(meters.closest('.lcars-df-arm')).toBeTruthy();
    expect(within(meters).getByTestId('token-value-input').textContent).toBe(formatTokens(1200));
    expect(within(meters).getByTestId('token-value-cacheRead').textContent).toBe(formatTokens(40000));
    fireEvent.click(meters);
    const detail = await screen.findByTestId('token-detail');
    expect(within(detail).getByTestId('token-detail-tokens').textContent).toBe(formatTokens(42300));
    expect(within(detail).getByTestId('token-detail-cost').textContent).toBe('$1.50');
    await waitFor(() => expect(window.bridge.getTokenReadings).toHaveBeenCalledWith('p1', 'free-claude-s1', 'default'));
    fireEvent.click(within(detail).getByTestId('token-detail-back'));
    expect(await screen.findByTestId('free-flight-tab-turns')).toBeTruthy();
  });

  it('a finished session opens the token detail from the arm and from the head, as an intent does', async () => {
    setup({ sessions: [TOK] });
    tokenBridge();
    fireEvent.click(await screen.findByTestId('token-view-open'));
    expect(within(await screen.findByTestId('token-detail')).getByTestId('token-detail-cost').textContent).toBe('$1.50');
    fireEvent.click(screen.getByTestId('token-detail-back'));
    fireEvent.click(await screen.findByTestId('intent-detail-tokens'));
    expect(await screen.findByTestId('token-detail')).toBeTruthy();
  });

  it('the Cost tab shows the total and the tokens; a session without a reading says so', async () => {
    setup({ sessions: [TOK] });
    fireEvent.click(await screen.findByTestId('free-flight-tab-cost'));
    expect(screen.getByTestId('cost-tab-total').textContent).toBe('$1.50');
    expect(screen.getByTestId('cost-tab').textContent).toContain(formatTokens(40000));
    cleanup();
    setup({ sessions: [{ ...SESSION, cost: null }] });
    fireEvent.click(await screen.findByTestId('free-flight-tab-cost'));
    expect(screen.getByTestId('free-cost-none').textContent).toBe(t('freeFlight.costNone'));
    expect(screen.queryByTestId('token-view-open')).toBeNull();
  });
});

// US-0099 FR2.2: a free session's detail is the intent detail's shell (header, arm, tab bar) with the free tabs only.
describe('free session detail on the intent detail shell (US-0099 FR2.2)', () => {
  const at = SESSION.startMs;
  /** One free turn, then an AI-DLC turn and a Spec Kit turn, each linked to its intent or feature (U1's entry). */
  const MIXED = {
    ...SESSION,
    changedFiles: ['src/login.js'],
    turns: [
      { turn: 1, kind: 'free', ref: null, rule: 'free' },
      { turn: 2, kind: 'aidlc', ref: '261219-v049-fixes', rule: 'command' },
      { turn: 3, kind: 'speckit', ref: '002-login', rule: 'command' }
    ],
    turnList: [
      { at, prompt: 'Fix the login' },
      { at: at + 60_000, prompt: '/aidlc go on' },
      { at: at + 120_000, prompt: '/speckit-plan' }
    ],
    frameworkLinks: [
      { kind: 'aidlc', ref: '261219-v049-fixes', turns: [2] },
      { kind: 'speckit', ref: '002-login', turns: [3] }
    ]
  };

  it('has the intent header, arm and tab bar with exactly Waterfall, Replay, Cost, Timeline, Turns, Files and Commits', async () => {
    setup({ sessions: [MIXED] });
    const detail = await screen.findByTestId('free-flight-detail');
    expect(detail.matches('article.intent-detail')).toBe(true);
    const frame = within(detail).getByTestId('lcars-diagonal-frame');
    expect(frame.matches('.intent-df')).toBe(true);
    expect(frame.querySelector('.lcars-df-arm')).toBeTruthy();
    const head = detail.querySelector('.intent-head');
    expect(head.querySelector(':scope > .intent-head-main > .lcars-chips')).toBeTruthy();
    expect(head.querySelector(':scope > .intent-head-actions')).toBeTruthy();
    expect(within(head).getByTestId('intent-detail-tokens').textContent).toBe(t('tokenDetail.activity'));
    const tabs = within(detail.querySelector('.detail-tabs')).getAllByRole('tab');
    const ids = ['waterfall', 'replay', 'cost', 'timeline', 'turns', 'files', 'commits'];
    expect(tabs.map((x) => x.dataset.testid)).toEqual(ids.map((id) => `free-flight-tab-${id}`));
    expect(tabs.map((x) => x.textContent)).toEqual([
      t('intents.tabs.waterfall'),
      t('intents.tabs.replay'),
      t('intents.tabs.cost'),
      t('freeFlight.tabs.timeline'),
      t('freeFlight.tabs.turns'),
      t('freeFlight.tabs.files'),
      t('freeFlight.tabs.commits')
    ]);
    expect(tabs.every((x) => x.matches('.lcars-tile'))).toBe(true);
  });

  it('has no pipeline, units or velocity tab and no resume, park or archive action', async () => {
    setup({ sessions: [MIXED] });
    const detail = await screen.findByTestId('free-flight-detail');
    for (const id of ['pipeline', 'units', 'velocity']) {
      expect(within(detail).queryByTestId(`free-flight-tab-${id}`)).toBeNull();
      expect(within(detail).queryByTestId(`intent-detail-tab-${id}`)).toBeNull();
    }
    for (const id of ['intent-resume', 'intent-park', 'intent-archive', 'intent-unarchive']) expect(within(detail).queryByTestId(id)).toBeNull();
  });

  it('shows the intent or feature link of each framework turn in the turn list', async () => {
    const onOpenIntent = vi.fn();
    const { open } = setup({ sessions: [MIXED], props: { onOpenIntent } });
    const links = await screen.findAllByTestId('free-flight-framework-link');
    expect(links.map((l) => l.textContent)).toEqual([
      t('freeFlight.frameworkLink.aidlc', { name: '261219-v049-fixes' }),
      t('freeFlight.frameworkLink.speckit', { name: '002-login' })
    ]);
    expect(within(screen.getAllByTestId('free-flight-turn')[0]).queryByTestId('free-flight-framework-link')).toBeNull();
    fireEvent.click(links[0]);
    expect(onOpenIntent).toHaveBeenCalledWith('261219-v049-fixes');
    fireEvent.click(links[1]);
    expect(open).toHaveBeenCalledWith('specs/002-login/spec.md');
  });
});
