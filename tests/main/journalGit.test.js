// US-1501 FR3, FR3.1, FR3.2: git state at each turn's start and end, with an injected exec.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createJournal, gitTurnState, JOURNAL_DIR } from '../../src/main/journal.js';

/** Canned git answers by joined arguments; a missing key fails as git does (as in git.test.js). */
function fakeExec(responses) {
  const calls = [];
  const exec = async (file, args, opts) => {
    calls.push({ file, args, opts });
    if (file !== 'git') return '__AIDLC_DASH_PATH__/usr/bin'; // the login-shell PATH probe
    const key = args.join(' ');
    const answer = typeof responses === 'function' ? responses(key) : responses[key];
    if (answer === undefined) throw Object.assign(new Error(`fatal: ${key}`), { code: 128 });
    return answer;
  };
  return { exec, calls };
}

const HEAD = 'rev-parse HEAD';
const BRANCH = 'symbolic-ref --quiet --short HEAD';
const STATUS = 'status --porcelain';

let root;
let journal;
beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'journal-'));
});
afterEach(async () => {
  journal?.close();
  await fs.rm(root, { recursive: true, force: true });
});

const lines = async () =>
  (await fs.readFile(path.join(root, JOURNAL_DIR, 'claude-s1.jsonl'), 'utf8'))
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
const ev = (name) => ({ sessionId: 's1', harness: 'claude', atMs: 1, name });

describe('gitTurnState (FR3)', () => {
  it('gives head, branch and a clean tree', async () => {
    const { exec, calls } = fakeExec({ [HEAD]: 'abc123\n', [BRANCH]: 'feat/US-1501\n', [STATUS]: '' });
    expect(await gitTurnState(root, { exec })).toEqual({ head: 'abc123', branch: 'feat/US-1501', dirty: false });
    expect(calls.filter((c) => c.file === 'git').every((c) => c.opts.cwd === root)).toBe(true);
  });

  it('marks a dirty tree and a detached head as branch null', async () => {
    const { exec } = fakeExec({ [HEAD]: 'abc123\n', [STATUS]: ' M src/a.js\n' });
    expect(await gitTurnState(root, { exec })).toEqual({ head: 'abc123', branch: null, dirty: true });
  });

  it('gives null outside a repository (FR3.2)', async () => {
    const { exec } = fakeExec({});
    expect(await gitTurnState(root, { exec })).toBeNull();
  });

  it('gives null when status fails after head was read (FR3.2)', async () => {
    const { exec } = fakeExec({ [HEAD]: 'abc123\n', [BRANCH]: 'main\n' });
    expect(await gitTurnState(root, { exec })).toBeNull();
  });
});

describe('turn edges in the journal (FR3.1)', () => {
  it('carries a different head at start and end when a commit is made during the turn', async () => {
    let head = 'aaa111';
    const { exec } = fakeExec((key) => ({ [HEAD]: head + '\n', [BRANCH]: 'main\n', [STATUS]: '' })[key]);
    journal = createJournal({ root, exec, log: { warn: vi.fn() } });
    journal.record(ev('prompt'));
    journal.record(ev('toolStart'));
    await journal.flushAll();
    head = 'bbb222'; // the agent committed
    journal.record(ev('stop'));
    await journal.flushAll();
    const [start, mid, end] = await lines();
    expect(start.git).toEqual({ head: 'aaa111', branch: 'main', dirty: false });
    expect('git' in mid).toBe(false);
    expect(end.git).toEqual({ head: 'bbb222', branch: 'main', dirty: false });
  });

  it('keeps journaling with git null when git fails (FR3.2)', async () => {
    const { exec } = fakeExec({});
    journal = createJournal({ root, exec, log: { warn: vi.fn() } });
    journal.record(ev('prompt'));
    journal.record(ev('stop'));
    await journal.flushAll();
    expect((await lines()).map((l) => l.git)).toEqual([null, null]);
  });
});
