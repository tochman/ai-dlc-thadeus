// US-1501 FR1, FR2, FR4–FR6, NFR2, NFR3: the session journal writer, on real temp folders with a fake clock.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createJournal, JOURNAL_DIR, shellWritesProject } from '../../src/main/journal.js';

let root;
let journal;
const log = { warn: vi.fn() };
// No repository: every git call fails, so turn edges carry `git: null` (FR3.2); the git cases are in journalGit.test.js.
const noGit = async (file) => {
  if (file !== 'git') return '__AIDLC_DASH_PATH__/usr/bin';
  throw new Error('fatal: not a git repository');
};

beforeEach(async () => {
  log.warn.mockReset();
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'journal-'));
});
afterEach(async () => {
  journal?.close();
  journal = null;
  vi.useRealTimers();
  await fs.rm(root, { recursive: true, force: true });
});

const make = (opts = {}) => (journal = createJournal({ root, exec: noGit, log, ...opts }));
const file = (name = 'claude-s1.jsonl') => path.join(root, JOURNAL_DIR, name);
const lines = async (name) =>
  (await fs.readFile(file(name), 'utf8'))
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
const ev = (name, extra = {}) => ({ sessionId: 's1', harness: 'claude', atMs: 1000, name, ...extra });

describe('fields (FR1)', () => {
  it('writes only whitelisted fields and leaves out missing ones', async () => {
    make();
    journal.record(ev('toolStart', { tool: 'Bash', toolId: 't1', detail: 'rm -rf /secret', task: 'do x', taskType: 'y', paths: ['/a'], projectId: 'p' }));
    await journal.flushAll();
    expect(await lines()).toEqual([{ sessionId: 's1', harness: 'claude', atMs: 1000, name: 'toolStart', tool: 'Bash', toolId: 't1' }]);
  });

  it('US-1505 FR2.1: keeps the toolId on a permission wait line', async () => {
    make();
    journal.record(ev('waiting', { reason: 'permission', toolId: 'toolu_1', detail: 'SECRET' }));
    await journal.flushAll();
    expect(await lines()).toEqual([{ sessionId: 's1', harness: 'claude', atMs: 1000, name: 'waiting', reason: 'permission', toolId: 'toolu_1' }]);
  });

  it("US-0092 AC1: keeps harnessSessionId, Claude Code's own session id", async () => {
    make();
    journal.record(ev('prompt', { harnessSessionId: 'cc-42' }));
    await journal.flushAll();
    expect((await lines())[0].harnessSessionId).toBe('cc-42');
  });

  it('US-1503 FR2, FR2.1: keeps a project-relative path and drops an absolute one or one with ..', async () => {
    make();
    journal.record(ev('toolStart', { tool: 'Write', toolId: 't1', path: 'src/a.js' }));
    journal.record(ev('toolStart', { tool: 'Write', toolId: 't2', path: '/etc/passwd' }));
    journal.record(ev('toolStart', { tool: 'Write', toolId: 't3', path: '../x.js' }));
    journal.record(ev('toolStart', { tool: 'Write', toolId: 't4', path: { evil: 1 } }));
    await journal.flushAll();
    expect((await lines()).map((l) => l.path)).toEqual(['src/a.js', undefined, undefined, undefined]);
  });

  it('never writes prompt, message or reasoning text', async () => {
    make();
    journal.record(ev('prompt', { prompt: 'add login', text: 'hello', message: 'm' }));
    journal.record(ev('text', { text: 'secret reply', final: true }));
    await journal.flushAll();
    const raw = await fs.readFile(file(), 'utf8');
    expect(raw).not.toMatch(/add login|hello|secret reply/);
    expect((await lines())[1]).toEqual({ sessionId: 's1', harness: 'claude', atMs: 1000, name: 'text', final: true, turn: 1 });
  });

  it('ignores an event whose session id or harness cannot be a file name', async () => {
    make();
    journal.record(ev('busy', { sessionId: '../escape' }));
    journal.record(ev('busy', { harness: undefined }));
    await journal.flushAll();
    await expect(fs.readdir(path.join(root, JOURNAL_DIR))).rejects.toThrow();
  });
});

describe('turns and commands (FR2, FR3.2)', () => {
  it('counts turns from 1, prompt to stop, and puts git on the edges', async () => {
    make();
    journal.record(ev('prompt'));
    journal.record(ev('toolStart', { tool: 'Read' }));
    journal.record(ev('stop'));
    journal.record(ev('prompt'));
    journal.record(ev('idle'));
    await journal.flushAll();
    const got = await lines();
    expect(got.map((l) => [l.name, l.turn, 'git' in l ? l.git : 'none'])).toEqual([
      ['prompt', 1, null],
      ['toolStart', 1, 'none'],
      ['stop', 1, null],
      ['prompt', 2, null],
      ['idle', 2, null]
    ]);
  });

  it('keeps only a leading slash command, first word only', async () => {
    make();
    journal.record(ev('prompt', { command: '/speckit-plan' }));
    journal.record(ev('stop'));
    journal.record(ev('prompt', { command: 'not a command' }));
    journal.record(ev('stop'));
    journal.record(ev('prompt'));
    await journal.flushAll();
    const prompts = (await lines()).filter((l) => l.name === 'prompt');
    expect(prompts[0].command).toBe('/speckit-plan');
    expect('command' in prompts[1]).toBe(false);
    expect('command' in prompts[2]).toBe(false);
  });

  it('starts a turn on busy when no prompt came (opencode) and ends one on error', async () => {
    make();
    journal.record(ev('busy', { harness: 'opencode' }));
    journal.record(ev('error', { harness: 'opencode', error: 'boom' }));
    journal.record(ev('busy', { harness: 'opencode' }));
    await journal.flushAll();
    expect((await lines('opencode-s1.jsonl')).map((l) => l.turn)).toEqual([1, 1, 2]);
  });
});

describe('per-turn facts (US-0098 FR1.1, FR1.6, NFR3)', () => {
  /** git that answers `rev-parse HEAD` with the given heads in turn, a branch and a clean status. */
  const heads =
    (...list) =>
    async (f, args) => {
      if (f !== 'git') return '__AIDLC_DASH_PATH__/usr/bin';
      if (args.join(' ') === 'rev-parse HEAD') return `${list.shift()}\n`;
      return args[0] === 'status' ? '' : 'main\n';
    };

  it('the turn end line carries the written paths, the heads at both edges and writesProject; no command text', async () => {
    make({ exec: heads('aaa', 'bbb') });
    journal.record(ev('prompt'));
    journal.record(
      ev('toolStart', {
        tool: 'Edit',
        path: 'src/a.js',
        paths: [
          { path: 'src/a.js', kind: 'write' },
          { outside: true, kind: 'write' }
        ]
      })
    );
    journal.record(ev('toolStart', { tool: 'Read', paths: [{ path: 'src/r.js', kind: 'read' }] }));
    journal.record(ev('toolStart', { tool: 'Bash', writesProject: true, command: 'npm install SECRET' }));
    journal.record(ev('stop'));
    await journal.flushAll();
    const got = await lines();
    expect(got.at(-1)).toMatchObject({ name: 'stop', turn: 1, paths: ['src/a.js'], headBefore: 'aaa', headAfter: 'bbb', writesProject: true });
    expect(JSON.stringify(got)).not.toContain('SECRET');
    expect(got.some((l) => l.name === 'toolStart' && 'writesProject' in l)).toBe(false);
  });

  it('a turn of reads only ends with no paths and writesProject false; the next turn starts fresh', async () => {
    make({ exec: heads('a', 'a', 'a', 'a') });
    journal.record(ev('prompt'));
    journal.record(ev('toolStart', { tool: 'Bash', writesProject: true, paths: [{ path: 'src/x', kind: 'write' }] }));
    journal.record(ev('stop'));
    journal.record(ev('prompt'));
    journal.record(ev('toolStart', { tool: 'Bash' }));
    journal.record(ev('stop'));
    await journal.flushAll();
    const ends = (await lines()).filter((l) => l.name === 'stop');
    expect(ends.map((l) => [l.paths, l.writesProject])).toEqual([
      [['src/x'], true],
      [[], false]
    ]);
  });
});

describe('the known write list (US-0098 FR1.1, ADR-003)', () => {
  it.each([
    'npm install',
    'npm i lodash',
    'yarn add x',
    'pnpm install',
    'pip install -r req.txt',
    'npx prisma migrate dev',
    'python manage.py migrate',
    'git commit -m x',
    'git merge main',
    'echo hi > src/x',
    'cat a >> notes.md',
    'ls && npm ci'
  ])('%s writes to the project', (command) => {
    expect(shellWritesProject(command)).toBe(true);
  });

  it.each(['ls', 'git status', 'git log --oneline', 'npm test', 'cat a > /dev/null', 'node x.js 2>&1', 'echo > ~/x', 'grep -r foo src', '', null])(
    '%s does not',
    (command) => {
      expect(shellWritesProject(command)).toBe(false);
    }
  );
});

describe('audit shard size on turn edges (US-1502 FR4.1)', () => {
  const queue = (...values) => {
    const fn = vi.fn(async () => {
      const v = values.shift();
      if (v instanceof Error) throw v;
      return v;
    });
    return fn;
  };

  it('puts the shard size on the start and end lines', async () => {
    make({ shardSize: queue(120, 180) });
    journal.record(ev('prompt'));
    journal.record(ev('stop'));
    await journal.flushAll();
    expect((await lines()).map((l) => l.shard)).toEqual([120, 180]);
  });

  it('leaves the field out when the size is null or the read throws, and still writes', async () => {
    make({ shardSize: queue(null, new Error('EACCES')) });
    journal.record(ev('prompt'));
    journal.record(ev('stop'));
    await journal.flushAll();
    const got = await lines();
    expect(got).toHaveLength(2);
    expect(got.some((l) => 'shard' in l)).toBe(false);
  });

  it('puts no shard on lines between the edges', async () => {
    make({ shardSize: queue(1, 2) });
    journal.record(ev('prompt'));
    journal.record(ev('toolStart', { tool: 'Read' }));
    journal.record(ev('stop'));
    await journal.flushAll();
    expect((await lines()).map((l) => ('shard' in l ? l.shard : 'none'))).toEqual([1, 'none', 2]);
  });
});

describe('batching (FR4, NFR2, NFR3)', () => {
  it('appends within a second, at turn end, and on flushAll', async () => {
    vi.useFakeTimers();
    make();
    journal.record(ev('prompt'));
    journal.record(ev('toolStart', { tool: 'Read' }));
    await vi.advanceTimersByTimeAsync(999);
    await expect(fs.readFile(file(), 'utf8')).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(async () => expect(await lines()).toHaveLength(2));
    journal.record(ev('stop'));
    await vi.waitFor(async () => expect(await lines()).toHaveLength(3));
    journal.record(ev('prompt'));
    await journal.flushAll();
    expect(await lines()).toHaveLength(4);
  });

  it('logs a failed write and keeps taking events', async () => {
    make();
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    await fs.mkdir(file()); // a folder where the file should be: appendFile fails
    expect(() => journal.record(ev('busy'))).not.toThrow();
    await journal.flushAll();
    expect(log.warn).toHaveBeenCalled();
    journal.record(ev('busy', { sessionId: 's2' }));
    await journal.flushAll();
    expect(await lines('claude-s2.jsonl')).toHaveLength(1);
  });
});

describe('a cut-off last line (FR4.1)', () => {
  it('is removed before anything new is appended; whole lines stay', async () => {
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    await fs.writeFile(file(), '{"name":"busy","atMs":1}\n{"name":"to');
    make();
    journal.record(ev('toolEnd', { atMs: 2 }));
    await journal.flushAll();
    expect(await fs.readFile(file(), 'utf8')).toBe('{"name":"busy","atMs":1}\n' + JSON.stringify(ev('toolEnd', { atMs: 2 })) + '\n');
  });
});

describe('size cap (FR5)', () => {
  it('writes one capped line and nothing more for that session', async () => {
    make({ maxBytes: 300, now: () => 5000 });
    for (let i = 0; i < 10; i++) journal.record(ev('toolStart', { tool: 'Read', toolId: `t${i}` }));
    await journal.flushAll();
    journal.record(ev('toolEnd'));
    await journal.flushAll();
    const got = await lines();
    expect(got.at(-1)).toEqual({ name: 'capped', atMs: 5000 });
    expect(got.filter((l) => l.name === 'capped')).toHaveLength(1);
    expect(got.some((l) => l.name === 'toolEnd')).toBe(false);
    const size = (await fs.stat(file())).size;
    expect(size - JSON.stringify({ name: 'capped', atMs: 5000 }).length - 1).toBeLessThanOrEqual(300);
  });

  it('stays capped after a restart', async () => {
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    await fs.writeFile(file(), '{"name":"busy"}\n{"name":"capped","atMs":1}\n');
    make();
    journal.record(ev('busy'));
    await journal.flushAll();
    expect(await lines()).toHaveLength(2);
  });
});

describe('retention (FR6)', () => {
  const DAY = 86400000;
  const NOW = Date.UTC(2026, 11, 4);

  async function put(name, ageDays) {
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    await fs.writeFile(file(name), '{}\n');
    const t = new Date(NOW - ageDays * DAY);
    await fs.utimes(file(name), t, t);
  }

  it('deletes only *.jsonl files older than the retention, 90 days by default', async () => {
    await put('claude-old.jsonl', 91);
    await put('claude-new.jsonl', 89);
    await put('notes.txt', 400);
    await put('.gitignore', 400);
    make({ now: () => NOW });
    expect(await journal.prune()).toEqual(['claude-old.jsonl']);
    expect((await fs.readdir(path.join(root, JOURNAL_DIR))).sort()).toEqual(['.gitignore', 'claude-new.jsonl', 'notes.txt']);
  });

  it('takes the project retention and does nothing without a journal folder', async () => {
    make({ now: () => NOW });
    expect(await journal.prune({ retentionDays: 7 })).toEqual([]);
    await put('claude-a.jsonl', 8);
    expect(await journal.prune({ retentionDays: 7 })).toEqual(['claude-a.jsonl']);
  });
});
