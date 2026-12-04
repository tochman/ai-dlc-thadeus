// US-1503 FR1.1, FR1.2, FR2.2, FR3.1, FR5, FR6, FR8: the Free flight view, with the bridge stubbed in the shape
// freeflight:list returns ({sessions, total}).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { t } from '../../src/shared/i18n.js';
import FreeFlightView from '../../src/renderer/FreeFlightView.jsx';
import { EditorCtx } from '../../src/renderer/editor/EditorContext.jsx';

const SESSION = {
  key: 'claude-s1',
  harness: 'claude',
  sessionId: 's1',
  title: '2026-12-04 10:15 · feat/login',
  startMs: Date.parse('2026-12-04T10:15:00'),
  branch: 'feat/login',
  turns: [
    { turn: 1, kind: 'aidlc', ref: '261204-login', rule: 'command' },
    { turn: 2, kind: 'free', ref: null, rule: 'free' },
    { turn: 3, kind: 'free', ref: null, rule: 'free' }
  ],
  files: ['src/login.js', 'tests/login.test.js'],
  commits: [
    { hash: 'abcdef1234567', subject: 'feat(US-0101): login', pull: { number: 42, url: 'https://github.com/o/r/pull/42' } },
    { hash: '1234567abcdef', subject: 'chore: tidy', pull: null }
  ],
  cost: 1.5
};

let push;
function setup({ sessions = [SESSION], open = vi.fn() } = {}) {
  push = null;
  window.bridge = {
    freeFlight: { list: vi.fn(async () => ({ sessions, total: { usd: 3 } })), rename: vi.fn(async () => {}) },
    agentActivity: { onChanged: vi.fn((cb) => ((push = cb), () => (push = null))) }
  };
  render(
    <EditorCtx.Provider value={{ open }}>
      <FreeFlightView projectId="p1" />
    </EditorCtx.Provider>
  );
  return { open };
}

afterEach(() => {
  cleanup();
  delete window.bridge;
  vi.useRealTimers();
});

describe('FreeFlightView (US-1503)', () => {
  it('lists each session with its title, start, branch, free turns and cost, and the project total (FR1.1, FR4.2)', async () => {
    setup();
    const [row] = await screen.findAllByTestId('free-flight-session');
    expect(window.bridge.freeFlight.list).toHaveBeenCalledWith('p1');
    expect(within(row).getByText(SESSION.title)).toBeTruthy();
    expect(within(row).getByText('feat/login')).toBeTruthy();
    expect(within(row).getByText(t('freeFlight.freeTurns', { n: 2 }))).toBeTruthy();
    expect(within(row).getByText('$1.50')).toBeTruthy();
    expect(within(row).getByText(/2026-12-04 10:15/)).toBeTruthy();
    expect(screen.getByTestId('free-flight-total').textContent).toContain('$3.00');
    expect(row.closest('.lcars-card')).toBeTruthy();
  });

  it("shows each turn's kind with the rule tooltip, the files and the commits in the detail (FR1.2, FR2.2, FR3.1)", async () => {
    setup();
    fireEvent.click(await screen.findByTestId('free-flight-open'));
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
    fireEvent.click(await screen.findByTestId('free-flight-open'));
    fireEvent.click(screen.getAllByTestId('free-flight-file')[1]);
    expect(open).toHaveBeenCalledWith('tests/login.test.js');
  });

  it('links a commit to its pull request, and shows no link without one (FR3.1)', async () => {
    setup();
    fireEvent.click(await screen.findByTestId('free-flight-open'));
    const [linked, plain] = screen.getAllByTestId('free-flight-commit');
    expect(within(linked).getByRole('link').getAttribute('href')).toBe('https://github.com/o/r/pull/42');
    expect(within(plain).queryByRole('link')).toBeNull();
  });

  it('saves a new title and reloads the list (FR5)', async () => {
    setup();
    fireEvent.click(await screen.findByTestId('free-flight-open'));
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

  it('shows the empty text when no session has a free turn', async () => {
    setup({ sessions: [] });
    expect(await screen.findByText(t('freeFlight.empty'))).toBeTruthy();
    expect(screen.queryByTestId('free-flight-session')).toBeNull();
  });

  it('shows an error when the list cannot be read', async () => {
    setup();
    window.bridge.freeFlight.list.mockRejectedValueOnce(new Error('boom'));
    cleanup();
    render(<FreeFlightView projectId="p1" />);
    expect((await screen.findByRole('alert')).textContent).toBe(t('freeFlight.loadFailed', { reason: 'boom' }));
  });
});
