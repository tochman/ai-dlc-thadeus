// US-1503: free flight, read back from the session journal. Real temp folders; git is stubbed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  compactLine,
  lastTurnBucket,
  lastTurnFree,
  listFreeSessions,
  readJournals,
  readSessionLines,
  readTitles,
  writeTitle
} from '../../src/main/freeSessions.js';
import { classifyTurns } from '../../src/shared/turnKind.js';
import { cachedTurns } from '../../src/main/freeShareCache.js';
import { markPending } from '../../src/main/promotions.js';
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
/**
 * One turn as journal lines: a prompt (with an optional command) and a stop, plus extra lines in between. US-0098:
 * `endHead` is the head at the turn's end (a commit inside the turn), `end` more fields on the stop line.
 */
const turn = (n, { command, head = 'h1', endHead = head, extra = [], end = {} } = {}) => [
  { name: 'prompt', turn: n, atMs: at(9, n), command, git: git(head) },
  ...extra.map((e) => ({ turn: n, atMs: at(9, n), ...e })),
  { name: 'stop', turn: n, atMs: at(9, n), git: git(endHead), ...end }
];
/** US-1510 FR2.1: one project-file edit, so a session qualifies for the list. */
const edit = { extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/a.js' }] };

describe('free sessions (US-1503 FR1, FR2.2, FR3.1, FR4, FR5)', () => {
  it('US-1507 FR8: a mixed session (AI-DLC turns plus free ones) is left out', async () => {
    const lines = [1, 2, 3].flatMap((n) => turn(n, { command: '/aidlc go' })).concat(turn(4), turn(5));
    await journal('claude-s1.jsonl', lines);
    expect(await listFreeSessions(root, { activeIntent: '261204-x', exec: fakeExec().exec })).toEqual([]);
  });

  it('US-1507 FR8: one AI-DLC or one Spec Kit turn among free ones leaves the session out; only free turns list it', async () => {
    await journal('claude-s1.jsonl', [...turn(1, { command: '/aidlc go' }), ...turn(2), ...turn(3)]);
    await journal('claude-s2.jsonl', [...turn(1), ...turn(2, { command: '/speckit-plan' }), ...turn(3)]);
    await journal('claude-s3.jsonl', [...turn(1, { extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/a.js' }] }), ...turn(2)]);
    const sessions = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(sessions.map((s) => s.key)).toEqual(['claude-s3']);
    expect(sessions[0].turns.every((x) => x.kind === 'free')).toBe(true);
  });

  it('US-1508 FR1.3: a session whose only framework sign is an audit turn is left out', async () => {
    await journal('claude-s1.jsonl', [...turn(1), ...turn(2)]);
    await journal('claude-s2.jsonl', [...turn(1), ...turn(2, { extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/a.js' }] })]);
    const auditTurns = [{ session: 's1', atMs: at(9, 2), intent: '261206-x' }];
    expect((await listFreeSessions(root, { auditTurns, exec: fakeExec().exec })).map((s) => s.key)).toEqual(['claude-s2']);
  });

  it('leaves out a session with no free turns', async () => {
    await journal('claude-s1.jsonl', turn(1, { command: '/aidlc go' }));
    await journal('opencode-o1.jsonl', turn(1, { command: '/speckit-plan' }));
    expect(await listFreeSessions(root, { exec: fakeExec().exec })).toEqual([]);
  });

  it('US-1510 FR2.1, FR3.1: an all-free session that changed a project file stays in the list', async () => {
    await journal('claude-s1.jsonl', turn(1, { extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/a.js' }] }));
    const sessions = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(sessions.map((s) => s.key)).toEqual(['claude-s1']);
    expect(sessions[0].changedFiles).toEqual(['src/a.js']);
  });

  it('US-1510 FR2.2, FR2.4, FR3.1, FR3.3: an all-free session that changed no project file and made no commit is left out, with no row', async () => {
    await journal('claude-s1.jsonl', turn(1, { extra: [{ name: 'toolStart', tool: 'Edit', path: 'aidlc/spaces/default/memory/org.md' }] }));
    await journal('claude-s2.jsonl', [...turn(1), { name: 'toolStart', tool: 'Edit', path: '.thadeus/tokens/x.json' }]);
    expect(await listFreeSessions(root, { exec: fakeExec().exec })).toEqual([]);
  });

  it('US-1510 FR1.3: a session with promotedTo set is left out even when its turns are free', async () => {
    await journal('claude-s1.jsonl', turn(1, { extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/a.js' }] }));
    await journal('claude-s2.jsonl', turn(1, { extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/b.js' }] }));
    const promoted = { 'claude-s1': { framework: 'aidlc', name: '261210-login', at: 5 } };
    const sessions = await listFreeSessions(root, { promoted, exec: fakeExec().exec });
    expect(sessions.map((s) => [s.key, s.promotedTo])).toEqual([['claude-s2', null]]);
  });

  it('FR2.2: lists each file once, in the order first touched', async () => {
    const extra = [{ name: 'tool', path: 'src/a.js' }, { name: 'tool', path: 'src/b.js' }, { name: 'tool', path: 'src/a.js' }, { name: 'tool' }];
    await journal('claude-s1.jsonl', turn(1, { extra }));
    const [s] = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(s.files).toEqual(['src/a.js', 'src/b.js']);
  });

  it('US-0089 AC2, AC4: a session that wrote an epic file is stories; one without is listed as before with no sub', async () => {
    await journal('claude-s1.jsonl', turn(1, { extra: [{ name: 'tool', tool: 'Edit', path: 'docs/features/epic-00-fixes.md' }] }));
    await journal('claude-s2.jsonl', turn(1, { extra: [{ name: 'tool', tool: 'Read', path: 'docs/features/epic-00-fixes.md' }, ...edit.extra] }));
    const sessions = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(Object.fromEntries(sessions.map((s) => [s.key, s.sub]))).toEqual({ 'claude-s1': 'stories', 'claude-s2': null });
  });

  it('FR3.1: a commit made in the session matches its pull request; without pull data it has no link', async () => {
    await journal('claude-s1.jsonl', [...turn(1, { head: 'aaa' }), ...turn(2, { head: 'aaa', endHead: 'bbb' })]);
    const { exec } = fakeExec({ 'log --format=%H%x09%ct%x09%s aaa..bbb': 'c1\t1700000000\tfeat(US-1503): view\nc2\t1700000060\tchore: tidy\n' });
    const pulls = [{ number: 7, title: 'US-1503 Free flight', branch: 'feat/US-1503', url: 'https://example/7' }];
    const [s] = await listFreeSessions(root, { pulls, exec });
    expect(s.commits).toEqual([
      { hash: 'c1', subject: 'feat(US-1503): view', time: 1700000000000, pull: pulls[0] },
      { hash: 'c2', subject: 'chore: tidy', time: 1700000060000, pull: null }
    ]);
    const [bare] = await listFreeSessions(root, { exec });
    expect(bare.commits.map((c) => c.pull)).toEqual([null, null]);
  });

  it('US-0093 AC1: lists the files the session commits changed, also without any written path', async () => {
    await journal('claude-s1.jsonl', [...turn(1, { head: 'aaa' }), ...turn(2, { head: 'aaa', endHead: 'bbb' })]);
    const { exec } = fakeExec({ 'log --format=%H%x09%ct%x09%s aaa..bbb': 'c1\t1\tdocs: readme\n', 'diff --name-only aaa...bbb': 'README.md\n' });
    const [s] = await listFreeSessions(root, { exec });
    expect(s.changedFiles).toEqual(['README.md']);
    expect(s.files).toEqual(['README.md']);
  });

  it('US-0093 AC1: a file both edited and committed is listed once', async () => {
    await journal('claude-s1.jsonl', [
      ...turn(1, { head: 'aaa', extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/a.js' }] }),
      ...turn(2, { head: 'aaa', endHead: 'bbb' })
    ]);
    const { exec } = fakeExec({ 'log --format=%H%x09%ct%x09%s aaa..bbb': 'c1\t1\tfeat: a\n', 'diff --name-only aaa...bbb': 'src/a.js\nREADME.md\n' });
    const [s] = await listFreeSessions(root, { exec });
    expect(s.changedFiles).toEqual(['src/a.js', 'README.md']);
    expect(s.files).toEqual(['src/a.js', 'README.md']);
  });

  it('US-0093 AC2: without commits, or when git diff fails, the written files stay as they are', async () => {
    await journal('claude-s1.jsonl', turn(1, { head: 'aaa', extra: [{ name: 'toolStart', tool: 'Write', path: 'src/w.js' }] }));
    await journal('claude-s2.jsonl', [
      ...turn(1, { head: 'aaa', extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/e.js' }] }),
      ...turn(2, { head: 'aaa', endHead: 'bbb' })
    ]);
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const { exec, calls } = fakeExec({ 'log --format=%H%x09%ct%x09%s aaa..bbb': 'c1\t1\tfeat: e\n' }); // no diff answer: git fails
    const [s1, s2] = await listFreeSessions(root, { exec });
    expect(s1.changedFiles).toEqual(['src/w.js']);
    expect(s2.changedFiles).toEqual(['src/e.js']);
    expect(s2.files).toEqual(['src/e.js']);
    expect(calls.filter((c) => c.startsWith('diff'))).toEqual(['diff --name-only aaa...bbb']);
  });

  it('US-0430 FR5.2: runs git log for a commit range once; a reload asks git only for a session whose range changed', async () => {
    await journal('claude-s1.jsonl', turn(1, { head: 'a1b2c3d', endHead: 'e4f5a6b' }));
    await journal('claude-s2.jsonl', turn(1, { head: 'e4f5a6b', endHead: 'c7d8e9f' }));
    const { exec, calls } = fakeExec({
      'log --format=%H%x09%ct%x09%s a1b2c3d..e4f5a6b': 'c1\t1\tfeat: one\n',
      'log --format=%H%x09%ct%x09%s e4f5a6b..c7d8e9f': 'c2\t2\tfeat: two\n',
      'log --format=%H%x09%ct%x09%s e4f5a6b..f0f1f2f': 'c3\t3\tfeat: three\n',
      'diff --name-only a1b2c3d...e4f5a6b': 'a.js\n',
      'diff --name-only e4f5a6b...c7d8e9f': 'b.js\n',
      'diff --name-only e4f5a6b...f0f1f2f': 'c.js\n'
    });
    const first = await listFreeSessions(root, { exec });
    expect(calls).toHaveLength(4); // US-0093: a log and a diff per range
    const again = await listFreeSessions(root, { exec });
    expect(calls).toHaveLength(4); // nothing changed: no git
    expect(again.map((s) => s.commits)).toEqual(first.map((s) => s.commits));
    expect(again.map((s) => s.changedFiles)).toEqual([['a.js'], ['b.js']]);
    await journal('claude-s2.jsonl', turn(1, { head: 'e4f5a6b', endHead: 'f0f1f2f' })); // s2 went on
    const later = await listFreeSessions(root, { exec });
    expect(calls).toHaveLength(6);
    expect(later.find((s) => s.key === 'claude-s2').commits.map((c) => c.hash)).toEqual(['c3']);
  });

  it('US-0430 FR5.3: asks git for several sessions at once on a first load, at most eight at a time, in session order', async () => {
    const hex = (i) => `abc${String(i).padStart(4, '0')}`;
    for (let i = 0; i < 20; i++) await journal(`claude-p${String(i).padStart(2, '0')}.jsonl`, turn(1, { head: hex(i), endHead: hex(i + 100) }));
    let running = 0;
    let most = 0;
    const exec = async (file, args) => {
      if (file !== 'git') return '__AIDLC_DASH_PATH__/usr/bin';
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return `${args.at(-1)}\tfeat: x\n`;
    };
    const sessions = await listFreeSessions(root, { exec });
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(8);
    expect(sessions.map((s) => s.commits[0].hash)).toEqual(Array.from({ length: 20 }, (_, i) => `${hex(i)}..${hex(i + 100)}`));
  });

  it('FR4.1: the cost counts only the free turns of the session', async () => {
    const tokens = createSpeckitTokens({ userDataDir: path.join(root, 'user'), projectsDir: root, ratesOf: async () => ({}), now: () => 1 });
    const usage = (cost) => ({ tokens: { input: cost * 10, output: 0 }, cost });
    const on = (cost, bucket) => tokens.onTurn({ root, harness: 'opencode', sessionId: 'o1', usage: usage(cost), bucket });
    await on(1, 'free-opencode-o1'); // first sight: what came before is never the session's
    await on(3, 'free-opencode-o1'); // a free turn: +2
    await on(10, null); // an /aidlc turn: not the session's
    await journal('opencode-o1.jsonl', turn(1, edit));
    const [s] = await listFreeSessions(root, { costs: (await tokenTotals(root)).byKey, exec: fakeExec().exec });
    expect(s.cost).toBe(2);
  });

  it('FR4.2: free sessions plus intents plus features add up to the project total', async () => {
    const reading = (usd) => [{ at: 1, input: 1, output: 1, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, usd }];
    await writeReadings(root, 'free-claude-s1', reading(2));
    await writeReadings(root, '261204-x', reading(5));
    await writeReadings(root, 'speckit-001-login', reading(3));
    await journal('claude-s1.jsonl', turn(1, edit));
    const { byKey } = await tokenTotals(root);
    const free = (await listFreeSessions(root, { costs: byKey, exec: fakeExec().exec })).reduce((sum, s) => sum + s.cost, 0);
    expect(free + byKey['261204-x'].usd + byKey['speckit-001-login'].usd).toBe((await loadCost(root)).tokens.total.usd);
    expect((await loadCost(root)).tokens.free.usd).toBe(2);
  });

  it('US-0089 AC3: a stories session credits its own stories- bucket, which counts apart from the free sum', async () => {
    const tokens = createSpeckitTokens({ userDataDir: path.join(root, 'user'), projectsDir: root, ratesOf: async () => ({}), now: () => 1 });
    const usage = (cost) => ({ tokens: { input: cost * 10, output: 0 }, cost });
    const on = (cost, bucket) => tokens.onTurn({ root, harness: 'opencode', sessionId: 'o1', usage: usage(cost), bucket });
    await on(1, 'stories-opencode-o1');
    await on(4, 'stories-opencode-o1'); // +3
    await journal('opencode-o1.jsonl', turn(1, { extra: [{ name: 'tool', tool: 'Write', path: 'docs/features/epic-09-x.md' }] }));
    const totals = await tokenTotals(root);
    expect(totals.free.usd).toBe(0);
    expect(totals.stories.usd).toBe(3);
    expect(totals.total.usd).toBe(3);
    const [s] = await listFreeSessions(root, { costs: totals.byKey, exec: fakeExec().exec });
    expect(s).toMatchObject({ sub: 'stories', cost: 3 });
  });

  it('US-0099 FR2.3: a session carries the tokens of its free and stories buckets beside its cost; none without a reading', async () => {
    const reading = (n, usd) => [{ at: 1, input: n, output: 2 * n, cacheWrite5m: 3, cacheWrite1h: 4, cacheRead: 10 * n, usd }];
    await writeReadings(root, 'free-claude-s1', reading(100, 1));
    await writeReadings(root, 'stories-claude-s1', reading(10, 0.5));
    await journal('claude-s1.jsonl', turn(1, edit));
    await journal('claude-s2.jsonl', turn(1, edit));
    const byKey = Object.fromEntries((await listFreeSessions(root, { costs: (await tokenTotals(root)).byKey, exec: fakeExec().exec })).map((s) => [s.key, s]));
    expect(byKey['claude-s1'].tokens).toEqual({ input: 110, output: 220, cacheWrite: 14, cacheRead: 1100 });
    expect(byKey['claude-s1'].cost).toBe(1.5);
    expect(byKey['claude-s2'].tokens).toBeNull();
  });

  it('US-1507 NFR2: without a saved title the title is null (the view builds its own); a saved title wins', async () => {
    await journal('claude-s1.jsonl', turn(5, edit));
    await journal('claude-s2.jsonl', [
      { name: 'prompt', turn: 1 },
      { name: 'toolStart', turn: 1, tool: 'Edit', path: 'src/a.js' }
    ]);
    const [s1, s2] = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(s1.title).toBeNull();
    expect(s1.startMs).toBe(at(9, 5));
    expect(s2.title).toBeNull();
    expect(s2.startMs).toBeNull();
    const [named] = await listFreeSessions(root, { titles: { 'claude-s1': 'Login fix' }, exec: fakeExec().exec });
    expect(named.title).toBe('Login fix');
  });

  it('US-1504 FR6.1, FR6.2: a rebuilt journal lists as rebuilt, and its framework turns still keep it out', async () => {
    const rebuilt = (lines) => lines.map((l) => ({ ...l, rebuilt: true }));
    await journal('claude-s1.jsonl', rebuilt([...turn(1, edit), ...turn(2)]));
    await journal('claude-s2.jsonl', rebuilt([...turn(1), ...turn(2, { command: '/aidlc go' })]));
    await journal('claude-s3.jsonl', turn(1, edit));
    const sessions = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(sessions.map((s) => [s.key, s.rebuilt])).toEqual([
      ['claude-s1', true],
      ['claude-s3', false]
    ]);
  });

  it('US-1504 FR5.2: a session whose last rebuild failed carries the error; the others carry null', async () => {
    await journal(
      'claude-s1.jsonl',
      turn(1, edit).map((l) => ({ ...l, rebuilt: true }))
    );
    await journal('claude-s2.jsonl', turn(1, edit));
    const [s1, s2] = await listFreeSessions(root, { errors: { 'claude-s1': 'line 2 is not JSON' }, exec: fakeExec().exec });
    expect(s1.error).toBe('line 2 is not JSON');
    expect(s2.error).toBeNull();
  });

  it('NFR2: 200 sessions with 5 MB in total list in under 500 ms', { retry: 2 }, async () => {
    await fs.mkdir(journalDir(), { recursive: true });
    const pad = 'x'.repeat(100);
    const lines = Array.from({ length: 125 }, (_, i) =>
      JSON.stringify({ name: 'tool', turn: (i >> 3) + 1, atMs: i, path: `src/f${i % 9}.js`, reason: pad, git: git(i < 60 ? 'aaa' : 'bbb') })
    );
    const text = lines.join('\n') + '\n';
    await Promise.all(Array.from({ length: 200 }, (_, i) => fs.writeFile(path.join(journalDir(), `claude-s${i}.jsonl`), text)));
    const { exec } = fakeExec({ 'log --format=%H%x09%ct%x09%s aaa..bbb': 'c1\t1\tfeat: one\n' });
    await listFreeSessions(root, { exec }); // US-0086 FR3.1: warm-up run, so a cold disk cache under load does not count
    const t0 = performance.now();
    const all = await listFreeSessions(root, { exec });
    expect(performance.now() - t0).toBeLessThan(500);
    expect(all).toHaveLength(200);
    expect(text.length * 200).toBeGreaterThan(5_000_000);
  });
});

describe('membership, commits and cost per turn (US-0098 FR1.2, FR1.5, FR1.7)', () => {
  const aidlcWork = { end: { paths: ['aidlc/spaces/default/intents/i/aidlc-state.md'] } };

  it("FR1.7: a session's commits are those inside its own turns, not every commit between its first and last head", async () => {
    // between turn 1 and turn 2 the head moved from aaa to bbb (someone else's commit); turn 2 made its own, bbb..ccc
    await journal('claude-s1.jsonl', [...turn(1, { head: 'aaa' }), ...turn(2, { head: 'bbb', endHead: 'ccc' })]);
    const { exec, calls } = fakeExec({
      'log --format=%H%x09%ct%x09%s bbb..ccc': 'c2\t2\tfeat: mine\n',
      'log --format=%H%x09%ct%x09%s aaa..ccc': 'c1\t1\tfeat: theirs\nc2\t2\tfeat: mine\n',
      'diff --name-only bbb...ccc': 'src/m.js\n'
    });
    const [s] = await listFreeSessions(root, { exec });
    expect(s.commits.map((c) => c.hash)).toEqual(['c2']);
    expect(calls.filter((c) => c.startsWith('log'))).toEqual(['log --format=%H%x09%ct%x09%s bbb..ccc']);
  });

  it('FR1.2: a mixed session that is mostly free work shows whole, its framework turns marked and linked to their intent', async () => {
    await journal('claude-s1.jsonl', [
      ...turn(1, {
        extra: [
          { name: 'toolStart', tool: 'Edit', path: 'src/a.js' },
          { name: 'toolStart', tool: 'Edit', path: 'src/b.js' }
        ]
      }),
      ...turn(2, { command: '/aidlc go', extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/c.js' }] }),
      ...turn(3, aidlcWork)
    ]);
    await journal('claude-s2.jsonl', [
      ...turn(1, edit),
      ...turn(2, {
        command: '/aidlc go',
        extra: [
          { name: 'toolStart', tool: 'Edit', path: 'src/c.js' },
          { name: 'toolStart', tool: 'Edit', path: 'src/d.js' }
        ]
      })
    ]);
    const sessions = await listFreeSessions(root, { activeIntent: '261219-x', exec: fakeExec().exec });
    expect(sessions.map((s) => s.key)).toEqual(['claude-s1']);
    expect(sessions[0].turns.map((t) => [t.turn, t.kind, t.ref])).toEqual([
      [1, 'free', null],
      [2, 'aidlc', '261219-x'],
      [3, 'aidlc', '261219-x']
    ]);
    expect(sessions[0].frameworkLinks).toEqual([{ kind: 'aidlc', ref: '261219-x', turns: [2, 3] }]);
  });

  it('FR1.1: a free turn whose shell call wrote to the project (writesProject) makes the session project work', async () => {
    await journal('claude-s1.jsonl', turn(1, { end: { paths: [], writesProject: true } }));
    await journal('claude-s2.jsonl', turn(1, { end: { paths: [], writesProject: false } }));
    expect((await listFreeSessions(root, { exec: fakeExec().exec })).map((s) => s.key)).toEqual(['claude-s1']);
  });

  it('FR1.5: a session rebuilt from a transcript qualifies by the paths on its turn ends', async () => {
    const rebuilt = (lines) => lines.map((l) => ({ ...l, rebuilt: true }));
    await journal('claude-r1.jsonl', rebuilt(turn(1, { end: { paths: ['src/a.js'], writesProject: false } })));
    const [s] = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(s).toMatchObject({ key: 'claude-r1', rebuilt: true, changedFiles: ['src/a.js'] });
  });

  it('FR1.2: the cost is the free bucket only; the framework turns of a shown session are not in it', async () => {
    await journal('claude-s1.jsonl', [...turn(1, edit), ...turn(2, { command: '/aidlc go' })]);
    const costs = { 'free-claude-s1': { usd: 1.5 }, '261219-x': { usd: 7 } };
    const [s] = await listFreeSessions(root, { costs, exec: fakeExec().exec });
    expect(s.cost).toBe(1.5);
  });
});

describe('saved index version 4 (US-0098 NFR2, ADR-001)', () => {
  let base;
  let indexDir;
  beforeEach(async () => {
    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'free-index4-')));
    indexDir = path.join(base, 'free-flight');
  });
  afterEach(async () => {
    await fs.rm(base, { recursive: true, force: true });
  });

  it('keeps per turn the changed paths, the heads at its edges and writesProject; a version 3 index is rebuilt once', async () => {
    await journal(
      'claude-s1.jsonl',
      turn(1, { head: 'aaa', endHead: 'bbb', extra: [{ name: 'toolStart', tool: 'Edit', path: 'src/a.js' }], end: { writesProject: true } })
    );
    await readJournals(root, { indexDir });
    const [name] = await fs.readdir(indexDir);
    const file = path.join(indexDir, name);
    const saved = JSON.parse(await fs.readFile(file, 'utf8'));
    expect(saved.version).toBe(4);
    expect(saved.files['claude-s1.jsonl'].parts[0].summary.facts).toEqual({
      1: { paths: ['src/a.js'], headBefore: 'aaa', headAfter: 'bbb', writesProject: true }
    });
    const older = { ...saved.files['claude-s1.jsonl'].parts[0].summary };
    delete older.facts;
    await fs.writeFile(
      file,
      JSON.stringify({ version: 3, files: { 'claude-s1.jsonl': { ...saved.files['claude-s1.jsonl'], parts: [{ hsid: null, summary: older }] } } })
    );
    vi.resetModules();
    const m = await import('../../src/main/freeSessions.js');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const [s] = await m.readJournals(root, { indexDir });
    expect(s.facts[1]).toMatchObject({ headBefore: 'aaa', headAfter: 'bbb' });
    expect(warn).not.toHaveBeenCalled();
    expect(JSON.parse(await fs.readFile(file, 'utf8')).version).toBe(4);
  });
});

/** US-0081 NFR1: counts reads of journal content, through fs.open (bytes via its handle's read) and fs.readFile (bytes it returns). */
function countReads() {
  const n = { opens: 0, bytes: 0, readFiles: 0 };
  const isJournal = (p) => String(p).includes(`${path.sep}.thadeus${path.sep}journal${path.sep}`);
  const open = fs.open.bind(fs);
  vi.spyOn(fs, 'open').mockImplementation(async (...args) => {
    const fh = await open(...args);
    if (isJournal(args[0])) {
      n.opens++;
      const read = fh.read.bind(fh);
      fh.read = async (...r) => {
        const res = await read(...r);
        n.bytes += res.bytesRead;
        return res;
      };
    }
    return fh;
  });
  const readFile = fs.readFile.bind(fs);
  vi.spyOn(fs, 'readFile').mockImplementation(async (...args) => {
    const res = await readFile(...args);
    if (isJournal(args[0])) {
      n.readFiles++;
      n.bytes += Buffer.byteLength(res);
    }
    return res;
  });
  return n;
}

const jsonLine = (o) => JSON.stringify(o) + '\n';
const journalFile = (name) => path.join(journalDir(), name);

describe('incremental read (US-0081 FR1.1–FR1.3, FR2.3, NFR1)', () => {
  it('FR1.1: a second load with no change reads no file content', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root);
    const n = countReads();
    const [s] = await readJournals(root);
    expect(s.lines).toHaveLength(2);
    expect(n).toEqual({ opens: 0, bytes: 0, readFiles: 0 });
  });

  it('FR1.2: after an append only the new bytes are read, and the session gets the new lines', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root);
    const added = turn(2).map(jsonLine).join('');
    await fs.appendFile(journalFile('claude-s1.jsonl'), added);
    const n = countReads();
    const [s] = await readJournals(root);
    expect(s.lines.map((l) => l.turn)).toEqual([1, 1, 2, 2]);
    expect(n).toEqual({ opens: 1, bytes: Buffer.byteLength(added), readFiles: 0 });
  });

  it('FR1.2: holds back a last line with no newline until it is complete', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await journal('claude-s1.jsonl', turn(1));
    const stop = jsonLine({ name: 'stop', turn: 2, atMs: 9 });
    await fs.appendFile(journalFile('claude-s1.jsonl'), stop.slice(0, 10));
    expect((await readJournals(root))[0].lines).toHaveLength(2);
    await fs.appendFile(journalFile('claude-s1.jsonl'), stop.slice(10));
    expect((await readJournals(root))[0].lines.map((l) => l.name)).toEqual(['prompt', 'stop', 'stop']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('FR1.3: reads a shorter file, and a file replaced by a new one, whole again', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root);
    await fs.writeFile(journalFile('claude-s1.jsonl'), jsonLine({ name: 'prompt', turn: 7 }));
    expect((await readJournals(root))[0].lines.map((l) => l.turn)).toEqual([7]);
    const replacement = [...turn(8), ...turn(9)].map(jsonLine).join('');
    await fs.writeFile(path.join(root, 'new.jsonl'), replacement);
    await fs.rename(path.join(root, 'new.jsonl'), journalFile('claude-s1.jsonl'));
    const n = countReads();
    expect((await readJournals(root))[0].lines.map((l) => l.turn)).toEqual([8, 8, 9, 9]);
    expect(n.bytes).toBe(Buffer.byteLength(replacement));
  });

  it('FR1.3: a deleted file drops its session', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await journal('claude-s2.jsonl', turn(1));
    await readJournals(root);
    await fs.rm(journalFile('claude-s1.jsonl'));
    expect((await readJournals(root)).map((s) => s.key)).toEqual(['claude-s2']);
  });

  it('FR2.3: an appended broken line is skipped with a log line', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root);
    await fs.appendFile(journalFile('claude-s1.jsonl'), '{broken\n' + jsonLine({ name: 'prompt', turn: 2 }));
    expect((await readJournals(root))[0].lines.map((l) => l.turn)).toEqual([1, 1, 2]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('broken line in claude-s1.jsonl'));
  });

  it('two roots keep separate caches', async () => {
    const other = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'free-sessions-')));
    try {
      await journal('claude-s1.jsonl', turn(1));
      await fs.mkdir(path.join(other, '.thadeus/journal'), { recursive: true });
      await fs.writeFile(path.join(other, '.thadeus/journal/claude-s1.jsonl'), jsonLine({ name: 'prompt', turn: 5 }));
      expect((await readJournals(root))[0].lines.map((l) => l.turn)).toEqual([1, 1]);
      expect((await readJournals(other))[0].lines.map((l) => l.turn)).toEqual([5]);
      expect((await readJournals(root))[0].lines.map((l) => l.turn)).toEqual([1, 1]);
    } finally {
      await fs.rm(other, { recursive: true, force: true });
    }
  });
});

describe('saved index (US-0081 FR3.1–FR3.4)', () => {
  let base;
  let indexDir;
  beforeEach(async () => {
    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'free-index-')));
    indexDir = path.join(base, 'free-flight');
  });
  afterEach(async () => {
    await fs.rm(base, { recursive: true, force: true });
  });
  const indexFiles = () => fs.readdir(indexDir).catch(() => []);
  const indexPath = async () => path.join(indexDir, (await indexFiles())[0]);
  /** A restart: an empty module cache, the same index on disk. */
  const restarted = async () => {
    vi.resetModules();
    return import('../../src/main/freeSessions.js');
  };

  it('FR3.1: after a load the index is one file in indexDir, nothing under the root', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root, { indexDir });
    expect(await indexFiles()).toEqual([expect.stringMatching(/^[0-9a-f]{40}\.json$/)]);
    expect(await fs.readdir(path.join(root, '.thadeus'))).toEqual(['journal']);
  });

  it('FR3.2: after a restart only the bytes added since are read', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root, { indexDir });
    const added = turn(2).map(jsonLine).join('');
    await fs.appendFile(journalFile('claude-s1.jsonl'), added);
    const m = await restarted();
    const n = countReads();
    expect((await m.readJournals(root, { indexDir }))[0].lines.map((l) => l.turn)).toEqual([1, 1, 2, 2]);
    expect(n).toEqual({ opens: 1, bytes: Buffer.byteLength(added), readFiles: 0 });
  });

  it('FR3.3: a broken, missing or wrong-version index leads to a whole read and a rewrite', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await journal('claude-s1.jsonl', turn(1));
    const whole = (await fs.stat(journalFile('claude-s1.jsonl'))).size;
    await readJournals(root, { indexDir });
    const file = await indexPath();
    for (const spoil of [() => fs.writeFile(file, '{oops'), () => fs.rm(file), () => fs.writeFile(file, JSON.stringify({ version: 1, files: {} }))]) {
      await spoil();
      const m = await restarted();
      const n = countReads();
      expect((await m.readJournals(root, { indexDir }))[0].lines).toHaveLength(2);
      expect(n.bytes).toBe(whole);
      expect(JSON.parse(await fs.readFile(file, 'utf8'))).toMatchObject({ version: 4, files: { 'claude-s1.jsonl': { size: whole } } });
      vi.mocked(fs.open).mockRestore();
      vi.mocked(fs.readFile).mockRestore();
    }
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('index'));
  });

  it('FR3.4: a load with no change does not write the index', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root, { indexDir });
    await fs.rm(await indexPath());
    await readJournals(root, { indexDir });
    expect(await indexFiles()).toEqual([]);
  });

  it('without indexDir nothing is saved', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root);
    expect(await fs.readdir(base)).toEqual([]);
  });

  it('FR5: lastTurnFree after a restart reads only the bytes added since', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await readJournals(root, { indexDir }); // the list saves the index; a turn end only reads it (loop-back 1)
    expect(await lastTurnFree(root, 'claude', 's1', { indexDir })).toBe(true);
    const added = turn(2, { command: '/aidlc go' }).map(jsonLine).join('');
    await fs.appendFile(journalFile('claude-s1.jsonl'), added);
    const m = await restarted();
    const n = countReads();
    expect(await m.lastTurnFree(root, 'claude', 's1', { indexDir })).toBe(false);
    expect(n).toEqual({ opens: 1, bytes: Buffer.byteLength(added), readFiles: 0 });
  });

  it('a failed index write is logged and the list still returns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await fs.writeFile(path.join(base, 'blocker'), 'a file where a folder should be');
    await journal('claude-s1.jsonl', turn(1));
    expect(await readJournals(root, { indexDir: path.join(base, 'blocker', 'free-flight') })).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('index not saved'));
  });
});

describe('last turn (US-1503 FR4.1, US-0081 FR5)', () => {
  it('is true for a free last turn and false for an /aidlc one, as before', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await journal('claude-s2.jsonl', [...turn(1), ...turn(2, { command: '/aidlc go' })]);
    expect(await lastTurnFree(root, 'claude', 's1')).toBe(true);
    expect(await lastTurnFree(root, 'claude', 's2')).toBe(false);
    expect(await lastTurnFree(root, 'claude', 's2', { activeIntent: 'i' })).toBe(false);
  });

  it('US-0089 AC3: the turn end bucket is stories- for a session that wrote an epic file, free- for another, null when not free', async () => {
    await journal('claude-s1.jsonl', turn(1, { extra: [{ name: 'tool', tool: 'Edit', path: 'docs/features/epic-00-fixes.md' }] }));
    await journal('claude-s2.jsonl', turn(1));
    await journal('claude-s3.jsonl', turn(1, { command: '/aidlc go' }));
    expect(await lastTurnBucket(root, 'claude', 's1')).toBe('stories-claude-s1');
    expect(await lastTurnBucket(root, 'claude', 's2')).toBe('free-claude-s2');
    expect(await lastTurnBucket(root, 'claude', 's3')).toBeNull();
  });

  it('is false with no journal for the session, and for a bad key, without reading', async () => {
    await journal('claude-s1.jsonl', turn(1));
    const n = countReads();
    expect(await lastTurnFree(root, 'claude', 'nope')).toBe(false);
    expect(await lastTurnFree(root, '..', 's1')).toBe(false);
    expect(n.opens + n.readFiles).toBe(0);
  });

  it('a second call after an append reads only the new bytes', async () => {
    await journal('claude-s1.jsonl', turn(1));
    expect(await lastTurnFree(root, 'claude', 's1')).toBe(true);
    const added = turn(2, { command: '/aidlc go' }).map(jsonLine).join('');
    await fs.appendFile(journalFile('claude-s1.jsonl'), added);
    const n = countReads();
    expect(await lastTurnFree(root, 'claude', 's1')).toBe(false);
    expect(n).toEqual({ opens: 1, bytes: Buffer.byteLength(added), readFiles: 0 });
  });

  it('US-1508 FR4.1: with a matching audit turn the last turn is not free', async () => {
    await journal('claude-s1.jsonl', turn(1));
    const auditTurns = [{ session: 's1', atMs: at(9, 1), intent: 'i' }];
    expect(await lastTurnFree(root, 'claude', 's1', { auditTurns })).toBe(false);
    expect(await lastTurnFree(root, 'claude', 's1', { auditTurns: [{ ...auditTurns[0], session: 's2' }] })).toBe(true);
  });

  it('US-0098 FR1.4: a last turn still in the /aidlc run is not free; one after the run ended is, and credits the free bucket', async () => {
    const work = { end: { paths: ['aidlc/spaces/default/intents/i/aidlc-state.md'] } };
    await journal('claude-s1.jsonl', [...turn(1, { command: '/aidlc go' }), ...turn(2, work), ...turn(3, work)]);
    await journal('claude-s2.jsonl', [...turn(1, { command: '/aidlc go' }), ...turn(2, work), ...turn(3), ...turn(4, work)]);
    expect(await lastTurnBucket(root, 'claude', 's1', { activeIntent: 'i' })).toBeNull();
    expect(await lastTurnBucket(root, 'claude', 's2', { activeIntent: 'i' })).toBe('free-claude-s2');
  });

  it('shares the cache with the list, so a load after it reads nothing new', async () => {
    await journal('claude-s1.jsonl', turn(1));
    await lastTurnFree(root, 'claude', 's1');
    const n = countReads();
    expect(await readJournals(root)).toHaveLength(1);
    expect(n.opens + n.readFiles).toBe(0);
  });
});

describe('compact lines (US-0081 FR2.1, FR2.2)', () => {
  it('keeps the fields classifyTurns and the list read, and drops the rest', () => {
    const full = { name: 'tool', turn: 2, atMs: 5, command: '/aidlc', shard: 3, reason: 'question', path: 'a.js', output: 'x'.repeat(50), git: git('h') };
    expect(compactLine(full)).toEqual({
      name: 'tool',
      turn: 2,
      atMs: 5,
      command: '/aidlc',
      shard: 3,
      reason: 'question',
      path: 'a.js',
      git: { head: 'h', branch: 'feat/x' }
    });
  });

  it('leaves out fields the line does not have, and a git that is not an object', () => {
    expect(compactLine({ name: 'stop', turn: 1, git: 'nope' })).toEqual({ name: 'stop', turn: 1 });
  });

  it('classifyTurns gives the same result over compact lines, also with a 1 MB tool output', () => {
    const ask = { name: 'waiting', reason: 'question' };
    const lines = [
      ...turn(1, { command: '/aidlc go', extra: [ask] }),
      ...turn(2, { extra: [{ name: 'tool', output: 'y'.repeat(1_000_000), path: 'big.js' }] }),
      ...turn(3, {
        extra: [
          { name: 'tool', shard: 1 },
          { name: 'tool', shard: 4 }
        ]
      }),
      ...turn(4, { command: '/speckit-plan' })
    ];
    const ctx = { sessionId: 's1', activeIntent: 'i', activeFeature: 'f', auditTurns: [{ session: 's1', atMs: at(9, 3), intent: 'j' }] };
    const compact = lines.map(compactLine);
    expect(classifyTurns(compact, ctx)).toEqual(classifyTurns(lines, ctx));
    expect(JSON.stringify(compact).length).toBeLessThan(5_000);
  });
});

describe('session summary (US-0081 loop-back 1, FR2.1, NFR2)', () => {
  const ask = { name: 'waiting', reason: 'question' };
  const ctx = { sessionId: 's1', activeIntent: 'i', activeFeature: 'f', auditTurns: [{ session: 's1', atMs: at(9, 3), intent: 'j' }] };
  const fixtures = {
    rules: [
      ...turn(1, { command: '/aidlc go', extra: [ask, { name: 'tool' }] }),
      ...turn(2, { extra: [{ name: 'tool', output: 'y'.repeat(1000), path: 'big.js' }] }),
      ...turn(3, { extra: [{ name: 'tool', shard: 1 }, { name: 'tool' }, { name: 'tool', shard: 4 }] }),
      ...turn(4, { command: '/speckit-plan' }),
      ...turn(5, { extra: [{ name: 'tool' }, { name: 'waiting', reason: 'elicitation' }, { name: 'tool' }] }),
      ...turn(6)
    ],
    mixed: [1, 2, 3].flatMap((n) => turn(n, { command: '/aidlc go' })).concat(turn(4), turn(5)),
    files: turn(1, { extra: [{ name: 'tool', path: 'src/a.js' }, { name: 'tool', path: 'src/b.js' }, { name: 'tool', path: 'src/a.js' }, { name: 'tool' }] }),
    heads: [...turn(1, { head: 'aaa' }), ...turn(2, { head: 'bbb' })],
    asksFirst: [{ ...ask, turn: 1, atMs: 1, command: '/aidlc go' }, { name: 'stop', turn: 1, atMs: 2 }, ...turn(2)],
    interleaved: [
      { name: 'prompt', turn: 1, atMs: 1, command: '/aidlc go' },
      { name: 'prompt', turn: 2, atMs: 2 },
      { ...ask, turn: 1, atMs: 3 },
      { name: 'stop', turn: 2, atMs: 4 }
    ]
  };

  it('classifyTurns over the summary gives the same kinds as over the full lines, for every fixture', async () => {
    for (const [name, lines] of Object.entries(fixtures)) {
      await journal(`claude-${name}.jsonl`, lines);
    }
    for (const s of await readJournals(root)) {
      expect(classifyTurns(s.lines, ctx), s.key).toEqual(classifyTurns(fixtures[s.sessionId], ctx));
    }
  });

  it('a 2,000-line session with 3 turns keeps at most three lines per turn and counts the rest', async () => {
    const tools = () => Array.from({ length: 664 }, (_, i) => ({ name: 'tool', path: `src/f${i % 5}.js` }));
    const lines = [...turn(1, { extra: tools() }), ...turn(2, { extra: [ask, ...tools()] }), ...turn(3, { extra: tools() })];
    expect(lines).toHaveLength(1999);
    await journal('claude-s1.jsonl', [...lines, { name: 'note' }]);
    const [s] = await readJournals(root);
    expect(s.lineCount).toBe(2000);
    expect(s.lines.length).toBeLessThanOrEqual(9);
    expect(s.lines.map((l) => l.turn)).toEqual([1, 1, 2, 2, 2, 3, 3]);
  });

  it('keeps the list fields as running values: files, first and last head, branch and start', async () => {
    await journal('claude-s1.jsonl', [
      { name: 'note', atMs: 5, path: 'x.js' },
      ...turn(1, { head: 'aaa', extra: [{ name: 'tool', path: 'a.js' }] }),
      { name: 'note', git: { head: 'mid', branch: 'other' } },
      ...turn(2, { head: 'bbb', extra: [{ name: 'tool', path: 'x.js' }] })
    ]);
    const [s] = await readJournals(root);
    expect(s).toMatchObject({ files: ['x.js', 'a.js'], firstHead: 'aaa', lastHead: 'bbb', branch: 'feat/x', startMs: 5 });
  });

  it('the last turn stays open, so lines appended later join it', async () => {
    const first = [
      { name: 'prompt', turn: 1, atMs: 1, command: '/aidlc go' },
      { name: 'stop', turn: 1, atMs: 2 },
      { name: 'prompt', turn: 2, atMs: 3, shard: 1 }
    ];
    const later = [
      { name: 'tool', turn: 2, atMs: 4, shard: 1 },
      { name: 'stop', turn: 2, atMs: 5, shard: 3 }
    ];
    await journal('claude-s1.jsonl', first);
    await readJournals(root);
    await fs.appendFile(journalFile('claude-s1.jsonl'), later.map(jsonLine).join(''));
    const [s] = await readJournals(root);
    expect(classifyTurns(s.lines, ctx)).toEqual(classifyTurns([...first, ...later], ctx));
    expect(s.lines.at(-1)).toMatchObject({ name: 'stop', turn: 2, shard: 3 });
    expect(s.lineCount).toBe(5);
  });
});

describe('less file work (US-0081 loop-back 1, FR1.1, FR5, NFR3)', () => {
  let base;
  let indexDir;
  beforeEach(async () => {
    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'free-index-')));
    indexDir = path.join(base, 'free-flight');
  });
  afterEach(async () => {
    await fs.rm(base, { recursive: true, force: true });
  });

  it('a file not yet in the cache is read with one readFile, not open and read', async () => {
    await journal('claude-s1.jsonl', turn(1));
    const whole = (await fs.stat(journalFile('claude-s1.jsonl'))).size;
    const n = countReads();
    expect((await readJournals(root))[0].lines).toHaveLength(2);
    expect(n).toEqual({ opens: 0, bytes: whole, readFiles: 1 });
  });

  it('lastTurnFree never writes the index, with or without one on disk', async () => {
    await journal('claude-s1.jsonl', turn(1));
    expect(await lastTurnFree(root, 'claude', 's1', { indexDir })).toBe(true);
    expect(await fs.readdir(base)).toEqual([]);
    await fs.appendFile(journalFile('claude-s1.jsonl'), turn(2).map(jsonLine).join(''));
    await readJournals(root, { indexDir });
    const [file] = await fs.readdir(indexDir);
    const saved = await fs.readFile(path.join(indexDir, file), 'utf8');
    await fs.appendFile(journalFile('claude-s1.jsonl'), turn(3, { command: '/aidlc go' }).map(jsonLine).join(''));
    expect(await lastTurnFree(root, 'claude', 's1', { indexDir })).toBe(false);
    expect(await fs.readFile(path.join(indexDir, file), 'utf8')).toBe(saved);
  });
});

describe('session summary for the overhauled view (US-1509 FR4.3, FR4.4, FR6.4, FR7.1, FR8.2)', () => {
  const rebuilt = (lines) => lines.map((l) => ({ ...l, rebuilt: true }));

  it('FR4.3: changedFiles lists only written paths (Write, Edit, MultiEdit, opencode patch), never reads; files stays', async () => {
    const extra = [
      { name: 'toolStart', tool: 'Read', path: 'src/read.js' },
      { name: 'toolStart', tool: 'Edit', path: 'src/edit.js' },
      { name: 'toolStart', tool: 'Grep', path: 'src/grep.js' },
      { name: 'toolStart', tool: 'Write', path: 'src/write.js' },
      { name: 'toolStart', tool: 'MultiEdit', path: 'src/multi.js' },
      { name: 'toolStart', tool: 'patch', path: 'src/patch.js' },
      { name: 'toolStart', tool: 'read', path: 'src/oc-read.js' },
      { name: 'toolStart', tool: 'Edit', path: 'src/edit.js' }
    ];
    await journal('claude-s1.jsonl', turn(1, { extra }));
    const [s] = await listFreeSessions(root, { exec: fakeExec().exec });
    expect(s.changedFiles).toEqual(['src/edit.js', 'src/write.js', 'src/multi.js', 'src/patch.js']);
    expect(s.files).toContain('src/read.js'); // kept for compatibility
  });

  it('FR6.4, FR8.2: turnList has one entry per turn with its time, its prompt cleaned and shortened, and a cost only with a reading', async () => {
    const long = 'word '.repeat(60);
    const lines = rebuilt([...turn(1), ...turn(2), ...turn(3, edit)]);
    lines[0].prompt = '## **Fix** the `login` 🚀 form\nsecond line';
    lines[2].prompt = long;
    await journal('claude-s1.jsonl', lines);
    const reading = (at, usd) => ({ at, input: 1, output: 1, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, usd });
    const readings = { 'free-claude-s1': [reading(at(9, 1) + 5000, 0.5), reading(at(9, 3) + 5000, 0.75)] };
    const asked = [];
    const readingsOf = async (bucket) => (asked.push(bucket), readings[bucket] ?? []);
    const [s] = await listFreeSessions(root, { readingsOf, exec: fakeExec().exec });
    expect(asked).toEqual(['free-claude-s1']);
    expect(s.turnList).toHaveLength(3);
    expect(s.turnList[0]).toEqual({ at: at(9, 1), prompt: 'Fix the login form', costUsd: 0.5 });
    expect(s.turnList[1].prompt.length).toBeLessThanOrEqual(81);
    expect(s.turnList[1].prompt.endsWith('…')).toBe(true);
    expect('costUsd' in s.turnList[1]).toBe(false); // no reading inside the turn: no cost, never a guess
    expect(s.turnList[2]).toEqual({ at: at(9, 3), prompt: null, costUsd: 0.25 });
  });

  it('FR4.4: firstPrompt is set for every session; a rebuilt one takes it from its transcript, a hook one its command or null', async () => {
    const lines = rebuilt([...turn(1), ...turn(2, edit)]);
    lines[0].prompt = 'Refactor the login form';
    await journal('claude-r1.jsonl', lines);
    await journal('claude-h1.jsonl', turn(1, { command: '/review', ...edit }));
    await journal('claude-h2.jsonl', turn(1, edit));
    const byKey = Object.fromEntries((await listFreeSessions(root, { exec: fakeExec().exec })).map((s) => [s.key, s]));
    expect(byKey['claude-r1'].firstPrompt).toBe('Refactor the login form');
    expect(byKey['claude-h1'].firstPrompt).toBe('/review');
    expect(byKey['claude-h2'].firstPrompt).toBeNull();
  });

  it("FR7.1: a session's cost comes only from its free-<key> bucket", async () => {
    await journal('claude-s1.jsonl', turn(1, edit));
    const costs = { 'claude-s1': { usd: 9 }, '261204-x': { usd: 4 }, 'free-claude-s1': { usd: 1.25 } };
    const [s] = await listFreeSessions(root, { costs, exec: fakeExec().exec });
    expect(s.cost).toBe(1.25);
  });
});

describe('one session in full (US-1505 FR3)', () => {
  it('returns every line of one session, whole, with all its fields', async () => {
    const lines = [
      { name: 'prompt', turn: 1, atMs: 1 },
      { name: 'toolStart', tool: 'Read', toolId: 't1', agentId: 'a1', turn: 1, atMs: 2 },
      { name: 'stop', turn: 1, atMs: 3 }
    ];
    await journal('claude-s1.jsonl', lines);
    await journal('claude-s2.jsonl', [{ name: 'prompt', turn: 1, atMs: 9 }]);
    expect(await readSessionLines(root, 'claude-s1')).toEqual(lines);
  });

  it('skips a half-written last line and a broken one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await fs.mkdir(journalDir(), { recursive: true });
    await fs.writeFile(path.join(journalDir(), 'claude-s1.jsonl'), '{"name":"prompt","atMs":1}\n{bad\n{"name":"stop","atMs":2}\n{"name":"toolSt');
    expect(await readSessionLines(root, 'claude-s1')).toEqual([
      { name: 'prompt', atMs: 1 },
      { name: 'stop', atMs: 2 }
    ]);
  });

  it('gives [] for an empty journal and throws for a missing one, so the two can be told apart (FR4.5)', async () => {
    await journal('claude-s1.jsonl', []);
    await fs.writeFile(path.join(journalDir(), 'claude-s1.jsonl'), '');
    expect(await readSessionLines(root, 'claude-s1')).toEqual([]);
    await expect(readSessionLines(root, 'claude-gone')).rejects.toThrow();
  });

  it('refuses a key that is not a journal name', async () => {
    await expect(readSessionLines(root, '../etc/passwd')).rejects.toThrow(/bad session key/);
    await expect(readSessionLines(root, 'claude-..')).rejects.toThrow(/bad session key/);
  });
});

describe('one app tab, several Claude sessions (US-0096)', () => {
  /** A tab's hook journal: an `/aidlc` session, then `/clear`, then a session without AI-DLC that edited a file. */
  const withHarness = (lines, harnessSessionId) => lines.map((l) => (l.name === 'stop' ? l : { ...l, harnessSessionId }));
  const tabLines = () => [
    ...withHarness([...turn(1, { command: '/aidlc go' }), ...turn(2)], 'h-a'),
    ...withHarness([...turn(3, { head: 'h2' }), ...turn(4, { ...edit, head: 'h2' })], 'h-b')
  ];

  it('AC1, AC2: the session after /clear lists on its own key; the /aidlc session stays out', async () => {
    await journal('claude-tab.jsonl', tabLines());
    const sessions = await listFreeSessions(root, { activeIntent: '261214-x', exec: fakeExec().exec });
    expect(sessions.map((s) => [s.key, s.sessionId, s.turns.map((t) => t.turn)])).toEqual([['claude-tab.h-b', 'tab', [3, 4]]]);
    expect(sessions[0].changedFiles).toEqual(['src/a.js']);
  });

  it('AC4: titles, the timeline, promotions, turn costs and the free share go through the split key', async () => {
    await journal('claude-tab.jsonl', tabLines());
    const key = 'claude-tab.h-b';
    await writeTitle(root, key, 'after clear');
    await markPending(root, key, 'aidlc', 1);
    const titles = await readTitles(root);
    const [listed] = await listFreeSessions(root, { titles, activeIntent: '261214-x', exec: fakeExec().exec });
    expect(listed.title).toBe('after clear');
    expect(await listFreeSessions(root, { promoted: { [key]: { framework: 'aidlc', name: 'i' } }, exec: fakeExec().exec })).toEqual([]);
    expect((await readSessionLines(root, key)).map((l) => l.turn)).toEqual([3, 3, 4, 4, 4]);
    expect((await readSessionLines(root, 'claude-tab')).map((l) => l.turn)).toEqual([1, 1, 2, 2]);
    expect(await lastTurnBucket(root, 'claude', 'tab', { activeIntent: '261214-x' })).toBe(`free-${key}`);
    const shared = await cachedTurns(root, await readJournals(root), {}, at(10, 0));
    expect(shared.length).toBeGreaterThan(0);
  });
});
