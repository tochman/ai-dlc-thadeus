// US-1506 FR3.1, FR3.3, FR3.4, NFR4: the promotion record in `.thadeus/promotions.json`, with a temporary folder and a fixed clock.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PROMOTIONS_FILE, WINDOW_MS, markPending, readPromotions, resolvePromotions } from '../../src/main/promotions.js';

const T0 = new Date(2026, 11, 10, 9, 0, 0).getTime();
let root;
beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), 'promotions-'));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
});
const onDisk = async () => JSON.parse(await fs.readFile(path.join(root, PROMOTIONS_FILE), 'utf8'));

describe('markPending (US-1506 FR3.1, NFR4)', () => {
  it('writes the pending entry with its framework, time and the names already there to .thadeus/promotions.json', async () => {
    expect(await markPending(root, 'claude-s1', 'aidlc', T0, ['261201-old'])).toEqual({ ok: true });
    expect(await onDisk()).toEqual({ pending: { 'claude-s1': { framework: 'aidlc', at: T0, known: ['261201-old'] } }, promoted: {} });
  });

  it('refuses a key that is not a session key, or an unknown framework', async () => {
    await expect(markPending(root, '../x', 'aidlc', T0)).rejects.toThrow(/bad session key/);
    await expect(markPending(root, 'claude-s1', 'other', T0)).rejects.toThrow(/framework/);
  });

  it('logs and returns a write error, never throws', async () => {
    await fs.writeFile(path.join(root, '.thadeus'), 'not a folder');
    const res = await markPending(root, 'claude-s1', 'aidlc', T0);
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
    expect(console.warn).toHaveBeenCalled();
  });
});

describe('readPromotions (US-1506 FR3.3)', () => {
  it('reads a missing or broken file as empty', async () => {
    expect(await readPromotions(root)).toEqual({ pending: {}, promoted: {} });
    await fs.mkdir(path.join(root, '.thadeus'));
    await fs.writeFile(path.join(root, PROMOTIONS_FILE), '{broken');
    expect(await readPromotions(root)).toEqual({ pending: {}, promoted: {} });
    await fs.writeFile(path.join(root, PROMOTIONS_FILE), JSON.stringify({ pending: [], promoted: 'x' }));
    expect(await readPromotions(root)).toEqual({ pending: {}, promoted: {} });
  });
});

describe('resolvePromotions (US-1506 FR3.1, FR3.4)', () => {
  it('links the first intent created after the mark and within 2 hours, then clears the pending entry', async () => {
    await markPending(root, 'claude-s1', 'aidlc', T0, ['261201-old']);
    const res = await resolvePromotions(root, { intents: ['261201-old', '261210-b', '261210-a'], features: [] }, T0 + 60_000);
    expect(res.changed).toBe(true);
    expect(await onDisk()).toEqual({ pending: {}, promoted: { 'claude-s1': { framework: 'aidlc', name: '261210-a', at: T0 + 60_000 } } });
    expect((await readPromotions(root)).promoted['claude-s1'].name).toBe('261210-a'); // FR3.3: it lasts
  });

  it('links a new Spec Kit feature for a Spec Kit promotion, not an intent', async () => {
    await markPending(root, 'claude-s2', 'speckit', T0, ['001-a']);
    await resolvePromotions(root, { intents: ['261210-x'], features: ['001-a', '002-login'] }, T0 + 1000);
    expect((await readPromotions(root)).promoted['claude-s2']).toEqual({ framework: 'speckit', name: '002-login', at: T0 + 1000 });
  });

  it('does not link an intent that existed before the mark, and keeps waiting', async () => {
    await markPending(root, 'claude-s1', 'aidlc', T0, ['261201-old']);
    const res = await resolvePromotions(root, { intents: ['261201-old'], features: [] }, T0 + 1000);
    expect(res.changed).toBe(false);
    expect((await readPromotions(root)).pending['claude-s1']).toBeTruthy();
  });

  it('never links one past 2 hours, and drops the pending entry', async () => {
    await markPending(root, 'claude-s1', 'aidlc', T0, []);
    const res = await resolvePromotions(root, { intents: ['261210-late'], features: [] }, T0 + WINDOW_MS + 1);
    expect(res.changed).toBe(true);
    expect(await onDisk()).toEqual({ pending: {}, promoted: {} });
  });

  it('writes nothing when nothing is pending', async () => {
    const res = await resolvePromotions(root, { intents: ['a'], features: [] }, T0);
    expect(res).toEqual({ changed: false });
    await expect(fs.stat(path.join(root, PROMOTIONS_FILE))).rejects.toThrow();
  });

  it('logs and returns a write error, never throws', async () => {
    await markPending(root, 'claude-s1', 'aidlc', T0, []);
    await fs.chmod(path.join(root, '.thadeus'), 0o555); // readable, not writable
    try {
      const res = await resolvePromotions(root, { intents: ['n'], features: [] }, T0);
      expect(res.changed).toBe(true);
      expect(res.error).toBeTruthy();
      expect(console.warn).toHaveBeenCalled();
    } finally {
      await fs.chmod(path.join(root, '.thadeus'), 0o755);
    }
  });
});
