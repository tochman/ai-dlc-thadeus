import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CATEGORIES, quitAfterTrace, startTraceIfAsked, stopTrace } from '../../src/main/profileTrace.js';

// US-0428 FR1.1 to FR1.4: the dev-only live tracing switch. contentTracing, env and the logger are fakes,
// so no Electron is loaded.

const dirs = [];
afterEach(async () => {
  await stopTrace(); // never leave a recording open between tests
  for (const d of dirs) await fs.rm(d, { recursive: true, force: true });
  dirs.length = 0;
});

async function tmpDir() {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), 'profile-trace-'));
  dirs.push(d);
  return path.join(d, '.traces'); // not created yet: stopTrace makes it
}

const fakeTracing = (over = {}) => ({
  startRecording: vi.fn(async () => {}),
  stopRecording: vi.fn(async (file) => file),
  ...over
});
const fakeLog = () => ({ log: vi.fn(), error: vi.fn() });

describe('startTraceIfAsked (FR1.1, FR1.2)', () => {
  it('does nothing when THADEUS_TRACE is unset: contentTracing is never read', async () => {
    const getTracing = vi.fn(() => fakeTracing());
    expect(startTraceIfAsked({}, getTracing, fakeLog(), await tmpDir())).toBe(false);
    expect(getTracing).not.toHaveBeenCalled();
    expect(await stopTrace()).toBeNull();
  });

  it('starts recording with GPU, renderer and main categories when THADEUS_TRACE is set (FR1.3)', async () => {
    const tracing = fakeTracing();
    expect(startTraceIfAsked({ THADEUS_TRACE: '1' }, () => tracing, fakeLog(), await tmpDir())).toBe(true);
    expect(tracing.startRecording).toHaveBeenCalledTimes(1);
    const cats = tracing.startRecording.mock.calls[0][0].included_categories;
    for (const c of ['toplevel', 'gpu', 'cc', 'viz', 'blink', 'v8', 'disabled-by-default-devtools.timeline']) expect(cats).toContain(c);
    expect(cats).toEqual(CATEGORIES);
  });

  it('logs a failed startRecording and does not throw', async () => {
    const log = fakeLog();
    const tracing = fakeTracing({ startRecording: vi.fn(async () => Promise.reject(new Error('no gpu'))) });
    expect(() => startTraceIfAsked({ THADEUS_TRACE: '1' }, () => tracing, log, '/x')).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
    expect(log.error).toHaveBeenCalled();
    expect(await stopTrace()).toBeNull(); // a failed start leaves nothing to stop
  });
});

describe('stopTrace (FR1.2, FR1.4)', () => {
  it('writes the trace to <dir>/astrometrics-<timestamp>.json and creates the folder', async () => {
    const dir = await tmpDir();
    const tracing = fakeTracing();
    startTraceIfAsked({ THADEUS_TRACE: '1' }, () => tracing, fakeLog(), dir);
    const file = await stopTrace();
    expect(path.dirname(file)).toBe(dir);
    expect(path.basename(file)).toMatch(/^astrometrics-\d{8}-\d{6}\.json$/);
    expect(existsSync(dir)).toBe(true);
    expect(tracing.stopRecording).toHaveBeenCalledWith(file);
    expect(await stopTrace()).toBeNull(); // a second stop is a no-op
  });

  it('logs a failed stopRecording and resolves null', async () => {
    const log = fakeLog();
    const tracing = fakeTracing({ stopRecording: vi.fn(async () => Promise.reject(new Error('disk full'))) });
    startTraceIfAsked({ THADEUS_TRACE: '1' }, () => tracing, log, await tmpDir());
    await expect(stopTrace()).resolves.toBeNull();
    expect(log.error).toHaveBeenCalled();
  });
});

describe('quitAfterTrace (FR1.2, FR1.4)', () => {
  it('holds the first quit until the trace is written, then quits; touches no window', async () => {
    const handlers = {};
    const app = { on: vi.fn((e, f) => (handlers[e] = f)), quit: vi.fn() };
    const tracing = fakeTracing();
    startTraceIfAsked({ THADEUS_TRACE: '1' }, () => tracing, fakeLog(), await tmpDir());
    quitAfterTrace(app);
    const event = { preventDefault: vi.fn() };
    await handlers['before-quit'](event);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(tracing.stopRecording).toHaveBeenCalledTimes(1);
    expect(app.quit).toHaveBeenCalledTimes(1);
    expect(Object.keys(app)).toEqual(['on', 'quit']); // only on and quit: no BrowserWindow is reached

    const again = { preventDefault: vi.fn() };
    await handlers['before-quit'](again); // the follow-up quit passes through
    expect(again.preventDefault).not.toHaveBeenCalled();
    expect(app.quit).toHaveBeenCalledTimes(1);
  });
});
