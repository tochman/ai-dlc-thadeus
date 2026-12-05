// US-0085 FR2.3: the terminal context gives the real reason when a handoff cannot be typed, never silence.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { TerminalProvider, useTerminal } from '../../src/renderer/TerminalContext.jsx';
import { createActivity } from '../../src/renderer/terminalControl.js';

let terminal;
function Grab() {
  terminal = useTerminal();
  return null;
}
const ev = { eventId: 'h1', tabId: 'agent:claude', projectId: 'p1' };
const session = (write) => ({ activity: createActivity(), write, spawn: vi.fn(), restart: vi.fn(), focus: vi.fn() });

beforeEach(() => {
  window.bridge = {
    handoff: {
      commands: vi.fn(async () => ({ lines: ['/clear', '/aidlc --resume'], waitReady: true, mode: 'now' })),
      idle: vi.fn(async () => true),
      waiting: vi.fn(async () => {}),
      waitReady: vi.fn(async () => true),
      sent: vi.fn(async () => {})
    }
  };
  render(
    <TerminalProvider>
      <Grab />
    </TerminalProvider>
  );
});
afterEach(() => cleanup());

describe('TerminalContext sendHandoff (US-0085 FR2.3)', () => {
  it('types both lines into the event’s own tab when all goes well', async () => {
    const write = vi.fn();
    act(() => void terminal.register('agent:claude', session(write)));
    expect(await terminal.sendHandoff(ev, 'fresh')).toEqual({ ok: true });
    expect(write.mock.calls.flat()).toEqual(['/clear\r', '/aidlc --resume\r']);
  });

  it('a missing tab gives noTab, not noCommands, and asks main for nothing', async () => {
    expect(await terminal.sendHandoff(ev, 'fresh')).toEqual({ ok: false, reason: 'noTab' });
    expect(window.bridge.handoff.commands).not.toHaveBeenCalled();
  });

  it('a tab that goes away after the first line gives writeFailed instead of a silently dropped write', async () => {
    let off;
    const write = vi.fn(() => off());
    act(() => void (off = terminal.register('agent:claude', session(write))));
    const out = await terminal.sendHandoff(ev, 'fresh');
    expect(out.ok).toBe(false);
    expect(out.reason).toBe('writeFailed');
    expect(out.detail).toBeTruthy();
    expect(window.bridge.handoff.sent).not.toHaveBeenCalled();
  });
});
