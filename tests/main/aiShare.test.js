// US-1306: the AI share reader, against fixture git output, fixture transcripts and fixture opencode events only.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CACHE_PATH, blobsAt, claudeWrites, opencodeWrites, parseMergedPrs, readCache, readClaudeSessions, writeCache } from '../../src/main/aiShare.js';

const TMP = path.resolve(__dirname, '../.tmp/aiShare');
let root;

beforeEach(async () => {
  await fs.rm(TMP, { recursive: true, force: true });
  root = path.join(TMP, 'project');
  await fs.mkdir(root, { recursive: true });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(TMP, { recursive: true, force: true });
});

describe('the cache in .thadeus/ai-share.json (US-1306 FR7, NFR1)', () => {
  it('reads empty when there is no file', async () => {
    expect(await readCache(root)).toEqual({});
  });

  it('keeps each PR result keyed by its merge sha', async () => {
    const pr = { sha: 'abc123', pr: 7, story: 'US-1306', agent: 10, hand: 2, mixed: 0 };
    await writeCache(root, { abc123: pr });
    expect(JSON.parse(await fs.readFile(path.join(root, CACHE_PATH), 'utf8'))).toEqual({ abc123: pr });
    expect(await readCache(root)).toEqual({ abc123: pr });
  });

  it('reads a broken or wrong-shaped file as empty and logs why', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await fs.mkdir(path.join(root, '.thadeus'), { recursive: true });
    await fs.writeFile(path.join(root, CACHE_PATH), '{ broken');
    expect(await readCache(root)).toEqual({});
    await fs.writeFile(path.join(root, CACHE_PATH), '[1, 2]');
    expect(await readCache(root)).toEqual({});
    await fs.writeFile(path.join(root, CACHE_PATH), JSON.stringify({ abc: 'junk', def: { sha: 'def', pr: 1 } }));
    expect(await readCache(root)).toEqual({ def: { sha: 'def', pr: 1 } });
    expect(warn).toHaveBeenCalled();
  });
});

function fakeExec(responses) {
  const calls = [];
  const exec = async (file, args, opts) => {
    calls.push({ file, args, opts });
    if (file !== 'git') return '__AIDLC_DASH_PATH__/usr/bin'; // the login-shell PATH probe
    const key = args.join(' ');
    if (!(key in responses)) throw Object.assign(new Error(`fatal: ${key}`), { code: 128 });
    return responses[key];
  };
  return { exec, calls };
}

const LOG = [
  '\0aaa\t2026-12-01T10:00:00+01:00\tann@x.se\tAnn A\tfeat(US-1306): the AI share (#220)\n\n10\t2\tsrc/main/aiShare.js\n-\t-\tdocs/img.png\n3\t0\tsrc/{old.js => new.js}\n',
  '\0bbb\t2026-11-30T09:00:00Z\tann@x.se\tAnn A\tchore: sync .thadeus\n\n1\t1\t.thadeus/x.json\n',
  '\0ccc\t2026-11-29T09:00:00Z\tbo@x.se\tBo B\tfix: a hand fix (#90)\n\n4\t4\tlib/a.js => lib/b.js\n'
].join('');

describe('merged pull requests from the git log (US-1306 FR2, US1.2)', () => {
  it('reads the PR number, story ID, merge time, author (US-1307 FR1.2) and each file with its changed lines', () => {
    const prs = parseMergedPrs(LOG);
    expect(prs.map((p) => p.sha)).toEqual(['aaa', 'ccc']); // the commit without (#NN) is no PR
    expect(prs[0]).toEqual({
      sha: 'aaa',
      mergedAt: Date.parse('2026-12-01T10:00:00+01:00'),
      subject: 'feat(US-1306): the AI share (#220)',
      pr: 220,
      story: 'US-1306',
      author: { email: 'ann@x.se', name: 'Ann A' },
      files: [
        { path: 'src/main/aiShare.js', lines: 12, text: true },
        { path: 'docs/img.png', lines: 0, text: false },
        { path: 'src/new.js', lines: 3, text: true }
      ]
    });
    expect(prs[1]).toMatchObject({ pr: 90, story: null, author: { email: 'bo@x.se', name: 'Bo B' }, files: [{ path: 'lib/b.js', lines: 8, text: true }] });
  });

  it('gives an empty list for no log or a log without PRs', () => {
    expect(parseMergedPrs(null)).toEqual([]);
    expect(parseMergedPrs('')).toEqual([]);
    expect(parseMergedPrs('\0bbb\t2026-11-30T09:00:00Z\ta@x\tA\tchore: x\n')).toEqual([]);
  });
});

describe('blobs at the merge commit (US-1306 FR4)', () => {
  it('reads every blob from one cat-file batch, by byte size, and leaves missing ones out', async () => {
    const out = 'o1 blob 6\nhello\n\naaa:gone.js missing\no2 blob 5\nå b\n\n';
    const { exec, calls } = fakeExec({ 'cat-file --batch': out });
    const specs = [
      { sha: 'aaa', path: 'a.js' },
      { sha: 'aaa', path: 'gone.js' },
      { sha: 'aaa', path: 'c.js' }
    ];
    const blobs = await blobsAt(root, specs, { exec });
    expect(blobs.get('aaa:a.js')).toBe('hello\n');
    expect(blobs.has('aaa:gone.js')).toBe(false);
    expect(blobs.get('aaa:c.js')).toBe('å b\n');
    expect(calls.filter((c) => c.file === 'git')).toHaveLength(1);
  });

  it('gives null when git fails, so the PRs read as no evidence', async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    expect(await blobsAt(root, [{ sha: 'aaa', path: 'a.js' }], { exec: fakeExec({}).exec })).toBeNull();
  });
});

const ROOT = '/work/app';
const row = (ts, extra = {}) => JSON.stringify({ type: 'user', timestamp: ts, cwd: ROOT, ...extra });
const tool = (ts, name, input, cwd = ROOT) =>
  JSON.stringify({ type: 'assistant', timestamp: ts, cwd, message: { model: 'claude-opus-5-5', content: [{ type: 'tool_use', name, input }] } });

describe('agent writes in Claude Code transcripts (US-1306 FR3, US1.2)', () => {
  const lines = [
    row('2026-12-01T08:00:00Z'),
    tool('2026-12-01T08:05:00Z', 'Write', { file_path: '/work/app/src/a.js', content: 'A\n' }),
    '{ broken',
    tool('2026-12-01T08:06:00Z', 'Edit', { file_path: '/work/app-wt1/src/b.js', old_string: 'w', new_string: 'x' }, '/work/app-wt1'),
    tool('2026-12-01T08:07:00Z', 'MultiEdit', { file_path: '/work/app/src/c.js', edits: [{ new_string: 'first' }, { new_string: 'last' }] }),
    tool('2026-12-01T08:08:00Z', 'Write', { file_path: '/etc/passwd', content: 'no' }),
    tool('2026-12-01T08:09:00Z', 'Edit', { file_path: '../other/x.js', new_string: 'no' }),
    tool('2026-12-01T08:10:00Z', 'Read', { file_path: '/work/app/src/a.js' }),
    tool('2026-12-01T08:11:00Z', 'NotebookEdit', { notebook_path: '/work/app/n.ipynb', new_source: 'cell' }),
    row('2026-12-01T09:00:00Z')
  ].join('\n');

  it('takes Write, Edit, MultiEdit and NotebookEdit with file, time and model, paths relative to the session folder', () => {
    const { writes } = claudeWrites(lines, ROOT);
    expect(writes.map((w) => [w.path, w.content ?? w.newString, w.model, w.harness])).toEqual([
      ['src/a.js', 'A\n', 'claude-opus-5-5', 'claude'],
      ['src/b.js', 'x', 'claude-opus-5-5', 'claude'],
      ['src/c.js', 'last', 'claude-opus-5-5', 'claude'],
      ['n.ipynb', 'cell', 'claude-opus-5-5', 'claude']
    ]);
    expect(writes[0].atMs).toBe(Date.parse('2026-12-01T08:05:00Z'));
  });

  it('ignores paths outside the project and broken lines, and spans every row with a time', () => {
    const { writes, firstMs, lastMs } = claudeWrites(lines, ROOT);
    expect(writes.some((w) => w.path.includes('passwd') || w.path.includes('..'))).toBe(false);
    expect(firstMs).toBe(Date.parse('2026-12-01T08:00:00Z'));
    expect(lastMs).toBe(Date.parse('2026-12-01T09:00:00Z'));
    expect(claudeWrites('', ROOT)).toEqual({ writes: [], firstMs: null, lastMs: null });
  });

  it('reads the transcripts of this project and its worktrees only, from the projects folder', async () => {
    const projects = path.join(TMP, 'projects');
    const enc = root.replace(/[^a-zA-Z0-9]/g, '-');
    const write = async (dir, text) => {
      await fs.mkdir(path.join(projects, dir), { recursive: true });
      await fs.writeFile(path.join(projects, dir, 's.jsonl'), text);
    };
    await write(enc, JSON.stringify({ timestamp: '2026-12-01T08:00:00Z', cwd: root }));
    await write(`${enc}-wt1`, JSON.stringify({ timestamp: '2026-12-02T08:00:00Z', cwd: root }));
    await write('-somewhere-else', JSON.stringify({ timestamp: '2026-12-03T08:00:00Z', cwd: root }));
    const sessions = await readClaudeSessions(root, projects);
    expect(sessions.map((s) => s.firstMs).sort()).toEqual([Date.parse('2026-12-01T08:00:00Z'), Date.parse('2026-12-02T08:00:00Z')]);
    expect(await readClaudeSessions(root, path.join(TMP, 'none'))).toEqual([]);
  });
});

describe('agent writes in opencode (US-1306 FR3, US1.2)', () => {
  const T = Date.parse('2026-12-01T08:00:00Z');
  const records = {
    sessions: [{ id: 's1', directory: ROOT }],
    parts: [
      {
        id: 'p1',
        type: 'tool',
        session_id: 's1',
        data: JSON.stringify({
          tool: 'write',
          callID: 'c1',
          state: { status: 'completed', input: { filePath: '/work/app/src/o.js', content: 'O\n' }, time: { start: T + 1000, end: T + 2000 } }
        })
      },
      {
        id: 'p2',
        type: 'tool',
        session_id: 's1',
        data: JSON.stringify({
          tool: 'read',
          callID: 'c3',
          state: { status: 'completed', input: { filePath: '/work/app/src/o.js' }, time: { start: T + 3000, end: T + 4000 } }
        })
      }
    ],
    messages: [
      {
        id: 'm1',
        session_id: 's1',
        data: {
          time: { created: T, completed: T + 9000 },
          content: [
            {
              type: 'tool',
              name: 'edit',
              id: 'c2',
              state: { status: 'completed', input: { filePath: '/work/app/src/p.js', oldString: 'a', newString: 'b' } },
              time: { ran: T + 5000, completed: T + 6000 }
            }
          ]
        }
      }
    ]
  };
  const messages = [
    { at: T - 1000, model: 'gpt-5' },
    { at: T + 5500, model: 'kimi-k2' }
  ];

  it('takes the write and edit tool ends with their content and the model of the message before them', () => {
    const [session] = opencodeWrites({ records, messages }, ROOT);
    expect(session.writes.map((w) => [w.path, w.content ?? w.newString, w.model, w.harness])).toEqual([
      ['src/o.js', 'O\n', 'gpt-5', 'opencode'],
      ['src/p.js', 'b', 'kimi-k2', 'opencode']
    ]);
    expect(session.firstMs).toBe(T);
    expect(session.lastMs).toBe(T + 9000);
  });

  it('gives no sessions for no records, and an unknown model when no message came before', () => {
    expect(opencodeWrites({ records: { sessions: [], parts: [], messages: [] }, messages: [] }, ROOT)).toEqual([]);
    const [session] = opencodeWrites({ records, messages: [] }, ROOT);
    expect(session.writes.every((w) => w.model === 'unknown')).toBe(true);
  });
});

describe('loadAiShare, every merged PR worked out once and cached (US-1306 FR7, NFR1, NFR3, NFR5)', () => {
  const LOG_ARGS = 'log main --first-parent --numstat --format=%x00%H%x09%cI%x09%ae%x09%an%x09%s';
  const prLog = (sha, iso, n, files) =>
    `\0${sha}\t${iso}\tann@x.se\tAnn A\tfeat(US-1306): x (#${n})\n\n${files.map((f) => `${f.lines}\t0\t${f.path}`).join('\n')}\n`;
  const batch = (texts) => texts.map((t) => `o blob ${Buffer.byteLength(t)}\n${t}\n`).join('');
  let projects;

  beforeEach(async () => {
    projects = path.join(TMP, 'projects');
    const dir = path.join(projects, root.replace(/[^a-zA-Z0-9]/g, '-'));
    await fs.mkdir(dir, { recursive: true });
    const lines = [
      JSON.stringify({ type: 'user', timestamp: '2026-12-01T08:00:00Z', cwd: root }),
      JSON.stringify({
        type: 'assistant',
        timestamp: '2026-12-01T08:05:00Z',
        cwd: root,
        message: { model: 'claude-opus-5-5', content: [{ type: 'tool_use', name: 'Write', input: { file_path: path.join(root, 'a.js'), content: 'A\n' } }] }
      })
    ];
    await fs.writeFile(path.join(dir, 's.jsonl'), lines.join('\n'));
  });

  it('works out new PRs, writes the cache, and on the next open reads blobs only for PRs merged since', async () => {
    const { loadAiShare } = await import('../../src/main/aiShare.js');
    const first = prLog('aaa', '2026-12-01T10:00:00Z', 1, [
      { path: 'a.js', lines: 5 },
      { path: 'h.js', lines: 2 }
    ]);
    const one = fakeExec({ [LOG_ARGS]: first, 'cat-file --batch': batch(['A\n']) });
    const loadOpencode = vi.fn(async () => ({ records: { sessions: [], parts: [], messages: [] }, messages: [] }));
    const res = await loadAiShare({ root, projectsDir: projects, exec: one.exec, loadOpencode });
    expect(res.prs).toEqual([expect.objectContaining({ sha: 'aaa', evidence: true, agent: 5, hand: 2, byTool: { 'claude|claude-opus-5-5': 5 } })]);
    expect(one.calls.find((c) => c.args?.[0] === 'cat-file').opts.input).toBe('aaa:a.js\n'); // only files an agent wrote
    expect(Object.keys(await readCache(root))).toEqual(['aaa']);

    const second = prLog('bbb', '2026-12-02T10:00:00Z', 2, [{ path: 'a.js', lines: 1 }]) + first;
    const two = fakeExec({ [LOG_ARGS]: second, 'cat-file --batch': batch(['A\n']) });
    const again = await loadAiShare({ root, projectsDir: projects, exec: two.exec, loadOpencode });
    expect(again.prs.map((p) => [p.sha, p.evidence])).toEqual([
      ['bbb', false],
      ['aaa', true]
    ]); // bbb's 24 h span has no session
    const cat = two.calls.filter((c) => c.args?.[0] === 'cat-file');
    expect(cat.every((c) => !c.opts.input.includes('aaa:'))).toBe(true);

    const three = fakeExec({ [LOG_ARGS]: second });
    loadOpencode.mockClear();
    await loadAiShare({ root, projectsDir: projects, exec: three.exec, loadOpencode });
    expect(three.calls.filter((c) => c.args?.[0] === 'cat-file')).toEqual([]); // nothing new: no reads past the log
    // US-1307 FR1.2: the author comes from the fresh parse, so cached PRs carry it without a cache rewrite
    expect((await loadAiShare({ root, projectsDir: projects, exec: three.exec, loadOpencode })).prs[1].author).toEqual({ email: 'ann@x.se', name: 'Ann A' });
    expect(loadOpencode).not.toHaveBeenCalled();
  });

  it('starts the span at the story intent start, and shows the cached PRs when git fails', async () => {
    const { loadAiShare } = await import('../../src/main/aiShare.js');
    vi.spyOn(console, 'info').mockImplementation(() => {});
    const log = prLog('ccc', '2026-12-03T10:00:00Z', 3, [{ path: 'a.js', lines: 4 }]);
    const { exec } = fakeExec({ [LOG_ARGS]: log, 'cat-file --batch': batch(['A\n']) });
    const storyStarts = { 'US-1306': [Date.parse('2026-12-01T07:00:00Z')] };
    const res = await loadAiShare({ root, projectsDir: projects, exec, storyStarts, loadOpencode: async () => null });
    expect(res.prs[0]).toMatchObject({ sha: 'ccc', evidence: true, basis: 'intent', agent: 4 });

    const failed = await loadAiShare({ root, projectsDir: projects, exec: fakeExec({}).exec });
    expect(failed.prs.map((p) => p.sha)).toEqual(['ccc']);
  });

  it('leaves a PR as no evidence and logs the cause when a transcript read fails', async () => {
    const { loadAiShare } = await import('../../src/main/aiShare.js');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const log = prLog('ddd', '2026-12-01T10:00:00Z', 4, [{ path: 'a.js', lines: 4 }]);
    const { exec } = fakeExec({ [LOG_ARGS]: log, 'cat-file --batch': batch(['A\n']) });
    const res = await loadAiShare({ root, projectsDir: path.join(TMP, 'none'), exec, loadOpencode: async () => Promise.reject(new Error('db locked')) });
    expect(res.prs[0]).toMatchObject({ sha: 'ddd', evidence: false });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('opencode'), 'db locked');
  });

  it('works out 200 PRs in under 10 seconds (NFR3)', async () => {
    const { loadAiShare } = await import('../../src/main/aiShare.js');
    const files = [{ path: 'a.js', lines: 3 }, ...Array.from({ length: 20 }, (_, i) => ({ path: `f${i}.js`, lines: 3 }))];
    const log = Array.from({ length: 200 }, (_, n) =>
      prLog(`s${n}`, new Date(Date.parse('2026-12-01T10:00:00Z') - n * 3600e3).toISOString(), n + 1, files)
    ).join('');
    const { exec } = fakeExec({ [LOG_ARGS]: log, 'cat-file --batch': '' });
    const started = Date.now();
    const res = await loadAiShare({ root, projectsDir: projects, exec, loadOpencode: async () => null });
    expect(res.prs).toHaveLength(200);
    expect(Date.now() - started).toBeLessThan(10_000);
  });
});
