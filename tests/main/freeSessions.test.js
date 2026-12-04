// US-1503: free flight, read back from the session journal. Real temp folders; git is stubbed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listFreeSessions, readJournals, readTitles, writeTitle } from '../../src/main/freeSessions.js';
import { loadCost } from '../../src/main/projectService.js';
import { createSpeckitTokens } from '../../src/main/speckitTokens.js';
import { tokenTotals, writeReadings } from '../../src/main/tokenReadings.js';

let root;
beforeEach(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'free-sessions-')));
});
afterEach(async () => {
  await fs.rm(root, { recursive: true, force: true });
  vi.restoreAllMocks();
});

const journalDir = () => path.join(root, '.thadeus/journal');
async function journal(name, lines) {
  await fs.mkdir(journalDir(), { recursive: true });
  await fs.writeFile(path.join(journalDir(), name), lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
}

describe('reading the journal (US-1503 FR1.3)', () => {
  it('reads each session file into its lines, keyed by harness and session id', async () => {
    await journal('claude-s1.jsonl', [{ name: 'prompt', turn: 1, atMs: 1 }]);
    await journal('opencode-o.2.jsonl', [{ name: 'busy', turn: 1, atMs: 2 }]);
    const all = await readJournals(root);
    expect(all.map((s) => [s.key, s.harness, s.sessionId, s.lines.length])).toEqual([
      ['claude-s1', 'claude', 's1', 1],
      ['opencode-o.2', 'opencode', 'o.2', 1]
    ]);
  });

  it('skips a broken line and an unreadable file, and the rest still show', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await journal('claude-s1.jsonl', [{ name: 'prompt', turn: 1 }, '{not json', '"a string"', { name: 'stop', turn: 1 }]);
    await fs.mkdir(path.join(journalDir(), 'claude-bad.jsonl')); // a folder where a file should be
    await fs.writeFile(path.join(journalDir(), 'notes.txt'), 'not a journal');
    const all = await readJournals(root);
    expect(all.map((s) => s.key)).toEqual(['claude-s1']);
    expect(all[0].lines.map((l) => l.name)).toEqual(['prompt', 'stop']);
    expect(warn).toHaveBeenCalled();
  });

  it('gives [] when there is no journal', async () => {
    expect(await readJournals(root)).toEqual([]);
  });
});

describe('session titles (US-1503 FR5)', () => {
  it('round-trips a title through .thadeus/sessions.json and keeps the others', async () => {
    expect(await readTitles(root)).toEqual({});
    await writeTitle(root, 'claude-s1', 'Fixing the login');
    await writeTitle(root, 'opencode-o2', ' Other ');
    expect(await readTitles(root)).toEqual({ 'claude-s1': 'Fixing the login', 'opencode-o2': 'Other' });
    expect(JSON.parse(await fs.readFile(path.join(root, '.thadeus/sessions.json'), 'utf8'))['claude-s1']).toBe('Fixing the login');
  });

  it('an empty title removes the saved one; a bad key or a non-string is refused', async () => {
    await writeTitle(root, 'claude-s1', 'A');
    await writeTitle(root, 'claude-s1', '   ');
    expect(await readTitles(root)).toEqual({});
    await expect(writeTitle(root, '../x', 'A')).rejects.toThrow();
    await expect(writeTitle(root, 'claude-s1', 42)).rejects.toThrow();
  });

  it('reads a corrupt sessions.json as no titles', async () => {
    await fs.mkdir(path.join(root, '.thadeus'), { recursive: true });
    await fs.writeFile(path.join(root, '.thadeus/sessions.json'), '{oops');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await readTitles(root)).toEqual({});
  });
});

/** Answers git like git.test.js does: fixed argument lists, anything else fails; the PATH probe gets a PATH. */
function fakeExec(responses = {}) {
  const calls = [];
  const exec = async (file, args) => {
    if (file !== 'git') return '__AIDLC_DASH_PATH__/usr/bin';
    const key = args.join(' ');
    calls.push(key);
    if (!(key in responses)) throw Object.assign(new Error(`fatal: ${key}`), { code: 128 });
    return responses[key];
  };
  return { exec, calls };
}

const at = (h, m) => new Date(2026, 11, 4, h, m).getTime();
const git = (head, branch = 'feat/x') => ({ head, branch, dirty: false });
/** One turn as journal lines: a prompt (with an optional command) and a stop, plus extra lines in between. */
const turn = (n, { command, head = 'h1', extra = [] } = {}) => [
  { name: 'prompt', turn: n, atMs: at(9, n), command, git: git(head) },
  ...extra.map((e) => ({ turn: n, atMs: at(9, n), ...e })),
  { name: 'stop', turn: n, atMs: at(9, n), git: git(head) }
];

describe('free sessions (US-1503 FR1, FR2.2, FR3.1, FR4, FR5)', () => {
  it('FR1.1: a mixed session shows with its two free turns, and its /aidlc turns link to the intent', async () => {
    const lines = [1, 2, 3].flatMap((n) => turn(n, { command: '/aidlc go' })).concat(turn(4), turn(5));
    await journal('claude-s1.jsonl', lines);
    const [s, ...rest] = await listFreeSessions(root, { activeIntent: '261204-x', exec: fakeExec().exec });
    expect(rest).toEqual([]);
    expect(s.key).toBe('claude-s1');
    expect(s.turns.filter((x) => x.kind === 'free').map((x) => x.turn)).toEqual([4, 5]);
    expect(s.turns.filter((x) => x.kind === 'aidlc').map((x) => x.ref)).toEqual(['261204-x', '261204-x', '261204-x']);
  });

  it('leaves out a session with no free turns', async () => {
    await journal('claude-s1.jsonl', turn(1, { command: '/aidlc go' }));
    await journal('opencode-o1.jsonl', turn(1, { command: '/speckit-plan' }));
    expect(await listFreeSessions(root, { exec: fakeExec().exec })).toEqual([]);
  });

  it('FR2.2: lists each file once, in the order first touched', async () => {
    const extra = [{ name: 'tool', path: 'src/a.js' }, { name: 'tool', path: 'src/b.js' }, { name: 'tool', path: 'src/a.js' }, { name: 'tool' }];
    await journal('claude-s1.jsonl', turn(1, { extra }));
    const [s] = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(s.files).toEqual(['src/a.js', 'src/b.js']);
  });

  it('FR3.1: a commit made in the session matches its pull request; without pull data it has no link', async () => {
    await journal('claude-s1.jsonl', [...turn(1, { head: 'aaa' }), ...turn(2, { head: 'bbb' })]);
    const { exec } = fakeExec({ 'log --format=%H%x09%s aaa..bbb': 'c1\tfeat(US-1503): view\nc2\tchore: tidy\n' });
    const pulls = [{ number: 7, title: 'US-1503 Free flight', branch: 'feat/US-1503', url: 'https://example/7' }];
    const [s] = await listFreeSessions(root, { pulls, exec });
    expect(s.commits).toEqual([
      { hash: 'c1', subject: 'feat(US-1503): view', pull: pulls[0] },
      { hash: 'c2', subject: 'chore: tidy', pull: null }
    ]);
    const [bare] = await listFreeSessions(root, { exec });
    expect(bare.commits.map((c) => c.pull)).toEqual([null, null]);
  });

  it('FR4.1: the cost counts only the free turns of the session', async () => {
    const tokens = createSpeckitTokens({ userDataDir: path.join(root, 'user'), projectsDir: root, ratesOf: async () => ({}), now: () => 1 });
    const usage = (cost) => ({ tokens: { input: cost * 10, output: 0 }, cost });
    const on = (cost, bucket) => tokens.onTurn({ root, harness: 'opencode', sessionId: 'o1', usage: usage(cost), bucket });
    await on(1, 'free-opencode-o1'); // first sight: what came before is never the session's
    await on(3, 'free-opencode-o1'); // a free turn: +2
    await on(10, null); // an /aidlc turn: not the session's
    await journal('opencode-o1.jsonl', turn(1));
    const [s] = await listFreeSessions(root, { costs: (await tokenTotals(root)).byKey, exec: fakeExec().exec });
    expect(s.cost).toBe(2);
  });

  it('FR4.2: free sessions plus intents plus features add up to the project total', async () => {
    const reading = (usd) => [{ at: 1, input: 1, output: 1, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, usd }];
    await writeReadings(root, 'free-claude-s1', reading(2));
    await writeReadings(root, '261204-x', reading(5));
    await writeReadings(root, 'speckit-001-login', reading(3));
    await journal('claude-s1.jsonl', turn(1));
    const { byKey } = await tokenTotals(root);
    const free = (await listFreeSessions(root, { costs: byKey, exec: fakeExec().exec })).reduce((sum, s) => sum + s.cost, 0);
    expect(free + byKey['261204-x'].usd + byKey['speckit-001-login'].usd).toBe((await loadCost(root)).tokens.total.usd);
    expect((await loadCost(root)).tokens.free.usd).toBe(2);
  });

  it('FR5: the default title is the start date, time and branch; a saved title wins', async () => {
    await journal('claude-s1.jsonl', turn(5));
    await journal('claude-s2.jsonl', [{ name: 'prompt', turn: 1, atMs: at(9, 5) }]);
    const [s1, s2] = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(s1.title).toBe('2026-12-04 09:05 · feat/x');
    expect(s2.title).toBe('2026-12-04 09:05');
    const [named] = await listFreeSessions(root, { titles: { 'claude-s1': 'Login fix' }, exec: fakeExec().exec });
    expect(named.title).toBe('Login fix');
  });

  it('NFR2: 200 sessions with 5 MB in total list in under 500 ms', { retry: 2 }, async () => {
    await fs.mkdir(journalDir(), { recursive: true });
    const pad = 'x'.repeat(100);
    const lines = Array.from({ length: 125 }, (_, i) =>
      JSON.stringify({ name: 'tool', turn: (i >> 3) + 1, atMs: i, path: `src/f${i % 9}.js`, reason: pad, git: git(i < 60 ? 'aaa' : 'bbb') })
    );
    const text = lines.join('\n') + '\n';
    await Promise.all(Array.from({ length: 200 }, (_, i) => fs.writeFile(path.join(journalDir(), `claude-s${i}.jsonl`), text)));
    const { exec } = fakeExec({ 'log --format=%H%x09%s aaa..bbb': 'c1\tfeat: one\n' });
    const t0 = performance.now();
    const all = await listFreeSessions(root, { exec });
    expect(performance.now() - t0).toBeLessThan(500);
    expect(all).toHaveLength(200);
    expect(text.length * 200).toBeGreaterThan(5_000_000);
  });
});
