import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActivity, dropText, runSequence, shellQuote, waitFor } from '../../src/renderer/terminalControl.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A fake pty: every write echoes, so the activity turns busy and then idle after the quiet period. */
function fakeTerm() {
  const activity = createActivity();
  const writes = [];
  return {
    activity,
    writes,
    write: (text) => {
      writes.push(text);
      activity.onData();
    }
  };
}

describe('createActivity', () => {
  it('starts exited, is busy on output and idle after 1.5 s of quiet, exited on exit (FR1.2, NFR3)', () => {
    const a = createActivity();
    const seen = [];
    a.subscribe((s) => seen.push(s));
    expect(a.state).toBe('exited');

    a.onData();
    expect(a.state).toBe('busy');
    vi.advanceTimersByTime(1000);
    a.onData(); // more output restarts the quiet period
    vi.advanceTimersByTime(1400);
    expect(a.state).toBe('busy');
    vi.advanceTimersByTime(200);
    expect(a.state).toBe('idle');

    a.onExit(1);
    expect(a.state).toBe('exited');
    expect(a.exitCode).toBe(1);
    expect(seen).toEqual(['busy', 'idle', 'exited']);
  });
});

describe('runSequence', () => {
  it('waits for idle before each step and adds Enter only to submitted steps (FR2.3)', async () => {
    const term = fakeTerm();
    term.activity.onData();
    const done = runSequence(term, [
      { text: '/aidlc intent 261113-x', submit: true },
      { text: '/aidlc', submit: false }
    ]);

    await vi.advanceTimersByTimeAsync(1000);
    expect(term.writes).toEqual([]); // still busy from earlier output
    await vi.advanceTimersByTimeAsync(600);
    expect(term.writes).toEqual(['/aidlc intent 261113-x\r']);

    term.activity.onData(); // the switch command keeps printing
    await vi.advanceTimersByTimeAsync(1000);
    expect(term.writes).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(600);
    await done;
    expect(term.writes).toEqual(['/aidlc intent 261113-x\r', '/aidlc']);
  });

  it('rejects when the tab never becomes idle within the timeout (FR1.3)', async () => {
    const term = fakeTerm();
    const result = waitFor(term.activity, 'idle', 20000).catch((err) => err);
    await vi.advanceTimersByTimeAsync(20000);
    expect((await result).message).toMatch(/inom 20 s/);

    const seq = runSequence(term, [{ text: 'x', submit: false }], { timeoutMs: 500 }).catch((err) => err);
    await vi.advanceTimersByTimeAsync(500);
    expect(await seq).toBeInstanceOf(Error);
    expect(term.writes).toEqual([]);
  });
});

describe('dropText', () => {
  it('escapes shell characters in each path and joins them with spaces, without Enter', () => {
    expect(shellQuote('/Users/me/Bilder/skärm.png')).toBe('/Users/me/Bilder/skärm.png');
    expect(shellQuote("/tmp/it's (1) $x.png")).toBe("/tmp/it\\'s\\ \\(1\\)\\ \\$x.png");
    expect(shellQuote('/tmp/"quoted".png')).toBe('/tmp/\\"quoted\\".png');
    expect(dropText(['/a b.png', '/c.png', '/d e/f.jpg'])).toBe('/a\\ b.png /c.png /d\\ e/f.jpg ');
    expect(dropText([])).toBe('');
  });
});

// US-0213 FR3.2, FR3.3, FR5.3, NFR4 and US-0026 FR3.3: the one path a handoff choice is typed through.
import { sendHandoff } from '../../src/renderer/terminalControl.js';

describe('sendHandoff', () => {
  const bridgeOf = ({ lines = ['/compact keep'], waitReady = false, idle = [true], ready = true } = {}) => {
    const idles = [...idle];
    return {
      commands: vi.fn(async () => (lines ? { lines, waitReady } : null)),
      idle: vi.fn(async () => (idles.length > 1 ? idles.shift() : idles[0])),
      waiting: vi.fn(async () => {}),
      waitReady: vi.fn(async () => ready),
      sent: vi.fn(async () => {})
    };
  };

  it('Compact types the fixed line with Enter once the agent is idle, then reports it sent', async () => {
    const bridge = bridgeOf();
    const write = vi.fn();
    await expect(sendHandoff({ bridge, eventId: 'h1', choice: 'compact', write })).resolves.toEqual({ ok: true });
    expect(write.mock.calls).toEqual([['/compact keep\r']]);
    expect(bridge.sent).toHaveBeenCalledWith('h1', 'compact');
  });

  it('Fresh session types /clear, waits for the new session, then /aidlc --resume', async () => {
    const bridge = bridgeOf({ lines: ['/clear', '/aidlc --resume'], waitReady: true });
    const write = vi.fn();
    await sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write });
    expect(write.mock.calls.flat()).toEqual(['/clear\r', '/aidlc --resume\r']);
    expect(bridge.waitReady.mock.invocationCallOrder[0]).toBeGreaterThan(bridge.commands.mock.invocationCallOrder[0]);
  });

  // US-0085 FR2.1, NFR2.1: the start signal may come the moment /clear (or /new) is typed; the wait is armed before.
  const racingBridge = (lines) => {
    const b = bridgeOf({ lines, waitReady: true });
    let armed = null;
    b.waitReady = vi.fn(() => new Promise((resolve) => (armed = resolve)));
    const signal = () => armed?.(true); // a signal with no waiter is lost, as in main's readyWaits
    return { bridge: b, signal };
  };

  for (const [harness, first] of [
    ['Claude Code', '/clear'],
    ['OpenCode', '/new']
  ])
    it(`${harness}: a start signal that comes as soon as ${first} is typed is not missed (FR2.1)`, async () => {
      const { bridge, signal } = racingBridge([first, '/aidlc --resume']);
      const write = vi.fn((text) => text.startsWith(first) && signal());
      const out = await sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write });
      expect(out).toEqual({ ok: true });
      expect(write.mock.calls.flat()).toEqual([`${first}\r`, '/aidlc --resume\r']);
      expect(bridge.waitReady.mock.invocationCallOrder[0]).toBeLessThan(write.mock.invocationCallOrder[0]);
    });

  it('a start signal that comes later, after a slow start, still resolves the wait (NFR2.1)', async () => {
    const { bridge, signal } = racingBridge(['/clear', '/aidlc --resume']);
    const write = vi.fn();
    const done = sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(write.mock.calls.flat()).toEqual(['/clear\r']);
    signal();
    await expect(done).resolves.toEqual({ ok: true });
    expect(write.mock.calls.flat()).toEqual(['/clear\r', '/aidlc --resume\r']);
  });

  // US-0085 FR2.3: a write that fails gives the real reason, never silence, and nothing more is typed.
  it('a first line that cannot be written gives writeFailed with the cause and reports nothing sent (FR2.3)', async () => {
    const bridge = bridgeOf({ lines: ['/clear', '/aidlc --resume'], waitReady: true });
    const write = vi.fn(() => {
      throw new Error('Agenten körs inte.');
    });
    const out = await sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write });
    expect(out).toEqual({ ok: false, reason: 'writeFailed', detail: 'Agenten körs inte.' });
    expect(write).toHaveBeenCalledTimes(1);
    expect(bridge.sent).not.toHaveBeenCalled();
  });

  it('a failure after the page was told it waits marks it shown again, so every choice can be tried again (FR2.3)', async () => {
    const bridge = bridgeOf({ lines: ['/clear', '/aidlc --resume'], waitReady: true, idle: [false, true], ready: false });
    const done = sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write: vi.fn(), pollMs: 500 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await done).toEqual({ ok: false, reason: 'notReady' });
    expect(bridge.waiting.mock.calls).toEqual([
      ['h1', true],
      ['h1', false]
    ]);
  });

  it('a later line that cannot be written also gives writeFailed (FR2.3)', async () => {
    const bridge = bridgeOf({ lines: ['/clear', '/aidlc --resume'], waitReady: true });
    const write = vi.fn((text) => {
      if (text.startsWith('/aidlc')) throw new Error('gone');
    });
    expect(await sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write })).toEqual({ ok: false, reason: 'writeFailed', detail: 'gone' });
    expect(bridge.sent).not.toHaveBeenCalled();
  });

  it('a single-line choice arms no wait (FR2.1)', async () => {
    const bridge = bridgeOf();
    await sendHandoff({ bridge, eventId: 'h1', choice: 'compact', write: vi.fn() });
    expect(bridge.waitReady).not.toHaveBeenCalled();
  });

  it('a new session that never gets ready types nothing more and says why', async () => {
    const bridge = bridgeOf({ lines: ['/clear', '/aidlc --resume'], waitReady: true, ready: false });
    const write = vi.fn();
    const out = await sendHandoff({ bridge, eventId: 'h1', choice: 'clearResume', write });
    expect(out).toEqual({ ok: false, reason: 'notReady' });
    expect(write.mock.calls.flat()).toEqual(['/clear\r']);
    expect(bridge.sent).not.toHaveBeenCalled();
  });

  it('while the agent is not idle nothing is typed: the page says it waits, then the line goes once it is idle (FR5.3)', async () => {
    const bridge = bridgeOf({ idle: [false, false, true] });
    const write = vi.fn();
    const onWaiting = vi.fn();
    const done = sendHandoff({ bridge, eventId: 'h1', choice: 'compact', write, onWaiting, pollMs: 500 });
    await vi.advanceTimersByTimeAsync(0);
    expect(write).not.toHaveBeenCalled();
    expect(bridge.waiting).toHaveBeenCalledWith('h1', true);
    expect(onWaiting).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(write).toHaveBeenCalledTimes(1);
  });

  // US-0039 FR2.1–FR2.5: park mode asks AI-DLC to stop first; the choice's lines follow on idle.
  const parkBridge = ({ park = { line: 'THADEUS: park', sent: true }, idle = [false, false, true], lines = ['/clear', '/aidlc --resume'] } = {}) => {
    const b = bridgeOf({ lines, waitReady: true, idle });
    b.commands = vi.fn(async () => ({ lines, waitReady: true, mode: 'park' }));
    b.park = vi.fn(async () => park);
    return b;
  };

  it('busy: the park line goes at once, the page is told it was sent, the rest follows on idle (FR2.2)', async () => {
    const bridge = parkBridge();
    const write = vi.fn();
    const onWaiting = vi.fn();
    const done = sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write, onWaiting, pollMs: 500 });
    await vi.advanceTimersByTimeAsync(0);
    expect(write.mock.calls.flat()).toEqual(['THADEUS: park\r']);
    expect(onWaiting).toHaveBeenCalledWith('park');
    expect(bridge.waiting).toHaveBeenCalledWith('h1', true);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(done).resolves.toEqual({ ok: true });
    expect(write.mock.calls.flat()).toEqual(['THADEUS: park\r', '/clear\r', '/aidlc --resume\r']);
  });

  it('at a gate main answers the question itself: nothing extra is typed, the page still says the request was sent (FR2.1)', async () => {
    const bridge = parkBridge({ park: { line: null, sent: true }, idle: [true] });
    const write = vi.fn();
    const onWaiting = vi.fn();
    await sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write, onWaiting });
    expect(onWaiting).toHaveBeenCalledWith('park');
    expect(write.mock.calls.flat()).toEqual(['/clear\r', '/aidlc --resume\r']);
  });

  it('a held request (a permission waits) types nothing first and the page says it waits for idle', async () => {
    const bridge = parkBridge({ park: { line: null, sent: false }, idle: [false, true] });
    const onWaiting = vi.fn();
    const done = sendHandoff({ bridge, eventId: 'h1', choice: 'fresh', write: vi.fn(), onWaiting, pollMs: 500 });
    await vi.advanceTimersByTimeAsync(1000);
    await done;
    expect(onWaiting).toHaveBeenCalledWith('idle');
  });

  it('an agent that never stops within the limit: nothing after the park line, notIdle (FR2.5)', async () => {
    const bridge = parkBridge({ idle: [false] });
    const write = vi.fn();
    const done = sendHandoff({ bridge, eventId: 'h1', choice: 'compact', write, pollMs: 60_000 });
    await vi.advanceTimersByTimeAsync(31 * 60 * 1000);
    await expect(done).resolves.toEqual({ ok: false, reason: 'notIdle' });
    expect(write.mock.calls.flat()).toEqual(['THADEUS: park\r']);
    expect(bridge.sent).not.toHaveBeenCalled();
  });

  it('a harness with no commands, or a choice that was not offered, types nothing (FR3.5)', async () => {
    const bridge = bridgeOf({ lines: null });
    const write = vi.fn();
    expect(await sendHandoff({ bridge, eventId: 'h1', choice: 'compact', write })).toEqual({ ok: false, reason: 'noCommands' });
    expect(write).not.toHaveBeenCalled();
  });
});

// US-0806 FR5.3: Resume for a tab whose harness has no AI-DLC command gives the reason instead of typing.
describe('Resume gating for the four harnesses without AI-DLC commands (US-0806 FR5.2, FR5.3)', () => {
  it('Codex, Kiro, Cursor and Copilot give the "no command" reason; Claude Code and opencode none', async () => {
    const { missingCommandReason } = await import('../../src/renderer/ResumeButton.jsx');
    const { selectableHarness } = await import('../../src/shared/harnesses.js');
    expect(missingCommandReason({ harness: selectableHarness('codex') })).toBe('Codex har inget AI-DLC-kommando i appens tabell, så inget skrivs in.');
    for (const id of ['kiro', 'cursor', 'copilot']) expect(missingCommandReason({ harness: selectableHarness(id) })).toMatch(/inget AI-DLC-kommando/);
    for (const id of ['claude', 'opencode']) expect(missingCommandReason({ harness: selectableHarness(id) })).toBeNull();
  });
});
