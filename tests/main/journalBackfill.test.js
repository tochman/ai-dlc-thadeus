// US-1504 FR1–FR5, FR7, NFR1, NFR3: rebuilding free sessions from agent transcripts, on real temp folders with the
// transcript fixtures under tests/fixtures/transcripts/claude.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  backfillSources,
  createBackfill,
  journalKind,
  linesOfTranscript,
  listTranscripts,
  opencodeSource,
  planBackfill,
  rebuildSession,
  transcriptDirOf
} from '../../src/main/journalBackfill.js';
import { JOURNAL_DIR } from '../../src/main/journal.js';
import { readOpencodeSessionRows, readOpencodeSessions } from '../../src/main/opencodeDb.js';

const FIX = path.resolve(__dirname, '../fixtures/transcripts/claude');

let tmp, root, projectsDir, dir;
beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-bf-'));
  root = path.join(tmp, 'work', 'my.app');
  projectsDir = path.join(tmp, 'projects');
  await fs.mkdir(root, { recursive: true });
  dir = transcriptDirOf(root, projectsDir);
  await fs.mkdir(dir, { recursive: true });
  await fs.mkdir(path.join(projectsDir, '-other-project'), { recursive: true });
  await fs.copyFile(path.join(FIX, '-other-project', 'decoy.jsonl'), path.join(projectsDir, '-other-project', 'decoy.jsonl'));
});
afterEach(async () => {
  await fs.rm(tmp, { recursive: true, force: true });
});

const put = (name, fixture = name) => fs.copyFile(path.join(FIX, fixture), path.join(dir, name));

describe('transcript folder and boundary (NFR1)', () => {
  it('names the project folder after the root, every non-alphanumeric character a dash', () => {
    expect(transcriptDirOf('/Users/a b/my.app_x', '/p')).toBe(path.join('/p', '-Users-a-b-my-app-x'));
    expect(dir).toBe(path.join(projectsDir, root.replace(/[^a-zA-Z0-9]/g, '-')));
  });

  it("lists the project's transcripts and never another project's", async () => {
    await put('plain.jsonl');
    await fs.writeFile(path.join(dir, 'notes.txt'), 'x');
    const list = await listTranscripts(dir);
    expect(list.map((e) => path.basename(e.file))).toEqual(['plain.jsonl']);
    expect(list[0]).toMatchObject({ sessionId: 'plain', size: expect.any(Number), mtimeMs: expect.any(Number) });
    expect(JSON.stringify(list)).not.toContain('decoy');
  });

  it('refuses a link, even one to a transcript of another project', async () => {
    await put('plain.jsonl');
    await fs.symlink(path.join(projectsDir, '-other-project', 'decoy.jsonl'), path.join(dir, 'decoy.jsonl'));
    const list = await listTranscripts(dir);
    expect(list.map((e) => e.sessionId)).toEqual(['plain']);
  });

  it('gives [] for a missing folder, and refuses a folder that is itself a link', async () => {
    expect(await listTranscripts(path.join(projectsDir, 'nope'))).toEqual([]);
    const link = path.join(projectsDir, 'linked');
    await fs.symlink(path.join(projectsDir, '-other-project'), link);
    expect(await listTranscripts(link)).toEqual([]);
  });
});

const read = (fixture) => fs.readFile(path.join(FIX, fixture), 'utf8');
const ALLOWED = new Set([
  'sessionId',
  'harness',
  'atMs',
  'name',
  'tool',
  'toolId',
  'agentId',
  'agentType',
  'turn',
  'command',
  'rebuilt',
  'prompt',
  'paths',
  'writesProject'
]);
const count = (lines, name) => lines.filter((l) => l.name === name).length;

describe('transcript to journal lines (FR1.1–FR1.3)', () => {
  it('gives the turns, tool calls and subagents of the transcript, numbered and marked rebuilt', async () => {
    const lines = linesOfTranscript(await read('plain.jsonl'), { sessionId: 'plain' });
    expect(count(lines, 'prompt')).toBe(2);
    expect(count(lines, 'stop')).toBe(2);
    expect(lines.filter((l) => l.name === 'toolStart').map((l) => l.tool)).toEqual(['Read', 'Task', 'Bash']);
    expect(count(lines, 'toolEnd')).toBe(3);
    expect(lines.filter((l) => l.name === 'agentStart')).toEqual([expect.objectContaining({ agentType: 'Explore', agentId: 'toolu_02', turn: 1 })]);
    expect(count(lines, 'agentEnd')).toBe(1);
    expect(lines.at(-1)).toMatchObject({ name: 'stop', turn: 2, atMs: Date.parse('2026-12-01T10:05:12.000Z') });
    expect(lines.every((l) => l.rebuilt === true && l.harness === 'claude' && l.sessionId === 'plain' && Number.isFinite(l.atMs))).toBe(true);
  });

  it('holds no tool input or message text, only whitelisted fields; the prompt only shortened (US-1509 FR4.4)', async () => {
    for (const fixture of ['plain.jsonl', 'slash.jsonl', 'grown-longer.jsonl']) {
      const lines = linesOfTranscript(await read(fixture), { sessionId: 's' });
      expect(JSON.stringify(lines.map((l) => ({ ...l, prompt: undefined })))).not.toContain('SECRET');
      expect(JSON.stringify(lines)).not.toMatch(/SECRET-(?!PROMPT)/);
      for (const l of lines) for (const k of Object.keys(l)) expect(ALLOWED.has(k), k).toBe(true);
    }
  });

  it("US-1509 FR4.4, FR8.2: each prompt line keeps the turn's prompt, first line only, cleaned and at most 80 characters", async () => {
    const prompts = linesOfTranscript(await read('plain.jsonl'), { sessionId: 'plain' }).filter((l) => l.name === 'prompt');
    expect(prompts[0].prompt).toBe('Please refactor the login form SECRET-PROMPT-ALPHA');
    const long = JSON.stringify({ type: 'user', timestamp: '2026-12-01T10:00:00.000Z', message: { content: `**Big** ${'x'.repeat(200)} 🚀\nmore` } });
    const [line] = linesOfTranscript(long + '\n', { sessionId: 'l' });
    expect(line.prompt.startsWith('Big xxx')).toBe(true);
    expect(line.prompt.endsWith('…')).toBe(true);
    expect([...line.prompt].length).toBe(81);
  });

  it('keeps only the leading slash command; a turn without one has no command field', async () => {
    const lines = linesOfTranscript(await read('slash.jsonl'), { sessionId: 'slash' });
    const prompts = lines.filter((l) => l.name === 'prompt');
    expect(prompts).toHaveLength(2); // the expanded skill text (isMeta) starts no turn
    expect(prompts[0].command).toBe('/speckit-plan');
    expect('command' in prompts[1]).toBe(false);
  });

  it('US-0098 FR1.5, NFR3: each turn end carries the project paths its Edit and Write calls touched and writesProject, as live lines do', () => {
    const row = (o) => JSON.stringify({ timestamp: '2026-12-01T10:00:00.000Z', cwd: '/proj', ...o });
    const use = (id, name, input) => ({ type: 'tool_use', id, name, input });
    const text = [
      row({ type: 'user', message: { content: 'Fix the form' } }),
      row({
        type: 'assistant',
        message: {
          content: [
            use('t1', 'Edit', { file_path: '/proj/src/a.js', old_string: 'SECRET-IN' }),
            use('t2', 'Write', { file_path: '/elsewhere/x.js', content: 'SECRET-IN' }),
            use('t3', 'Bash', { command: 'npm install SECRET-CMD' })
          ]
        }
      }),
      row({ type: 'user', message: { content: 'Now just look' } }),
      row({ type: 'assistant', message: { content: [use('t4', 'Read', { file_path: '/proj/src/b.js' }), use('t5', 'Bash', { command: 'git status' })] } })
    ].join('\n');
    const lines = linesOfTranscript(text + '\n', { sessionId: 's' });
    expect(lines.filter((l) => l.name === 'stop').map((l) => [l.paths, l.writesProject])).toEqual([
      [['src/a.js'], true],
      [[], false]
    ]);
    expect(JSON.stringify(lines)).not.toContain('SECRET');
  });

  it('throws on a broken line, and holds back a cut-off last line', async () => {
    const broken = await read('broken.jsonl');
    expect(() => linesOfTranscript(broken, { sessionId: 'broken' })).toThrow(/line 2/);
    const grown = await read('grown.jsonl');
    expect(linesOfTranscript(grown + '{"type":"user","mess', { sessionId: 'g' })).toEqual(linesOfTranscript(grown, { sessionId: 'g' }));
  });
});

describe('skip and refresh (FR4.1, FR4.2, NFR3)', () => {
  const t = (sessionId, size = 100, mtimeMs = 1000) => ({ file: `/d/${sessionId}.jsonl`, sessionId, size, mtimeMs });
  const ids = (list) => list.map((x) => x.sessionId);

  it('never rebuilds a session the hooks journaled', () => {
    const journalFiles = new Map([['claude-a', { rebuilt: false, mtimeMs: 1 }]]);
    expect(planBackfill({ transcripts: [t('a')], journalFiles, index: new Map() })).toEqual([]);
  });

  it('US-0092 AC2: skips a transcript a hook journal under another key already names as its harnessSessionId', () => {
    const journalFiles = new Map([
      ['claude-chan-1', { rebuilt: false, mtimeMs: 1, harnessSessionId: 'a' }],
      ['claude-b', { rebuilt: true, mtimeMs: 0, harnessSessionId: 'c' }]
    ]);
    expect(ids(planBackfill({ transcripts: [t('a'), t('c')], journalFiles, index: new Map() }))).toEqual(['c']);
  });

  it('US-0092 AC3: still rebuilds a transcript no hook journal names', () => {
    const journalFiles = new Map([['claude-chan-1', { rebuilt: false, mtimeMs: 1, harnessSessionId: 'x' }]]);
    expect(ids(planBackfill({ transcripts: [t('a')], journalFiles, index: new Map() }))).toEqual(['a']);
  });

  it("US-0092 AC2: journalKind reads a hook journal's harnessSessionId from its head", async () => {
    const file = path.join(tmp, 'claude-chan-1.jsonl');
    await fs.writeFile(file, '{"name":"stop"}\n{"name":"prompt","harnessSessionId":"cc-9"}\n');
    expect(await journalKind(file)).toMatchObject({ rebuilt: false, harnessSessionId: 'cc-9' });
  });

  it('rebuilds a transcript with no journal yet', () => {
    expect(ids(planBackfill({ transcripts: [t('a')], journalFiles: new Map(), index: new Map() }))).toEqual(['a']);
  });

  it('skips an unchanged transcript and rebuilds a grown one, by size and mtime alone', () => {
    const journalFiles = new Map([
      ['claude-a', { rebuilt: true, mtimeMs: 1 }],
      ['claude-b', { rebuilt: true, mtimeMs: 1 }]
    ]);
    const index = new Map([
      ['claude-a', { size: 100, mtimeMs: 1000 }],
      ['claude-b', { size: 100, mtimeMs: 1000 }]
    ]);
    expect(ids(planBackfill({ transcripts: [t('a'), t('b', 180, 2000)], journalFiles, index }))).toEqual(['b']);
  });

  it('after a restart (no index entry), trusts a rebuilt journal newer than its transcript', () => {
    const journalFiles = new Map([
      ['claude-a', { rebuilt: true, mtimeMs: 5000 }],
      ['claude-b', { rebuilt: true, mtimeMs: 500 }]
    ]);
    expect(ids(planBackfill({ transcripts: [t('a'), t('b')], journalFiles, index: new Map() }))).toEqual(['b']);
  });

  it('rescans 500 unchanged transcripts from a stat alone, in under 1 s', async () => {
    const index = new Map();
    const journalFiles = new Map();
    await Promise.all(Array.from({ length: 500 }, (_, i) => fs.writeFile(path.join(dir, `s${i}.jsonl`), '{}\n')));
    for (const e of await listTranscripts(dir)) {
      index.set(`claude-${e.sessionId}`, { size: e.size, mtimeMs: e.mtimeMs });
      journalFiles.set(`claude-${e.sessionId}`, { rebuilt: true, mtimeMs: 0 });
    }
    const readFile = vi.spyOn(fs, 'readFile');
    const open = vi.spyOn(fs, 'open');
    const started = performance.now();
    const todo = planBackfill({ transcripts: await listTranscripts(dir), journalFiles, index });
    expect(performance.now() - started).toBeLessThan(1000);
    expect(todo).toEqual([]);
    expect(readFile).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

describe('safe replace (FR5.1, FR5.2, FR3.1)', () => {
  const journal = (key) => path.join(root, JOURNAL_DIR, `${key}.jsonl`);
  const entryOf = async (sessionId) => (await listTranscripts(dir)).find((e) => e.sessionId === sessionId);
  const parsed = async (key) =>
    (await fs.readFile(journal(key), 'utf8'))
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));

  it('writes the whole rebuilt journal through a temp file', async () => {
    await put('plain.jsonl');
    const res = await rebuildSession({ root, transcript: await entryOf('plain') });
    expect(res).toEqual({ key: 'claude-plain' });
    const lines = await parsed('claude-plain');
    expect(lines.filter((l) => l.name === 'prompt')).toHaveLength(2);
    expect(await fs.readdir(path.join(root, JOURNAL_DIR))).toEqual(['claude-plain.jsonl']);
  });

  it('replaces a rebuilt journal once the grown transcript reads clean', async () => {
    await put('grown.jsonl');
    await rebuildSession({ root, transcript: await entryOf('grown') });
    await put('grown.jsonl', 'grown-longer.jsonl');
    await rebuildSession({ root, transcript: await entryOf('grown') });
    expect((await parsed('claude-grown')).filter((l) => l.name === 'prompt')).toHaveLength(2);
  });

  it('keeps the last good journal and gives the error when the transcript is broken', async () => {
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    const good = '{"name":"prompt","turn":1,"rebuilt":true}\n';
    await fs.writeFile(journal('claude-broken'), good);
    await put('broken.jsonl');
    const res = await rebuildSession({ root, transcript: await entryOf('broken'), log: { warn() {} } });
    expect(res).toEqual({ key: 'claude-broken', error: expect.stringMatching(/line 2/) });
    expect(await fs.readFile(journal('claude-broken'), 'utf8')).toBe(good);
    expect(await fs.readdir(path.join(root, JOURNAL_DIR))).toEqual(['claude-broken.jsonl']);
  });

  it('honours the 5 MB cap with a capped line, as the journal does', async () => {
    await put('plain.jsonl');
    await rebuildSession({ root, transcript: await entryOf('plain'), maxBytes: 400, now: () => 42 });
    const text = await fs.readFile(journal('claude-plain'), 'utf8');
    const lines = text
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    expect(lines.at(-1)).toEqual({ name: 'capped', atMs: 42, rebuilt: true });
    expect(Buffer.byteLength(text) - Buffer.byteLength(JSON.stringify(lines.at(-1)) + '\n')).toBeLessThanOrEqual(400);
  });

  it('never writes over a journal the hooks started meanwhile', async () => {
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    const hook = '{"sessionId":"plain","harness":"claude","name":"prompt","turn":1}\n';
    await fs.writeFile(journal('claude-plain'), hook);
    await put('plain.jsonl');
    expect(await rebuildSession({ root, transcript: await entryOf('plain') })).toEqual({ key: 'claude-plain', skipped: true });
    expect(await fs.readFile(journal('claude-plain'), 'utf8')).toBe(hook);
  });
});

describe('scan on open and on change (FR2.1, FR2.2, FR3.1, NFR2)', () => {
  let fire, closed, backfill, onUpdate, rebuild;
  const watch = vi.fn((opts) => {
    fire = opts.onChange;
    return { close: async () => void (closed = true) };
  });
  const base = () => path.basename(dir);
  const journals = async () => (await fs.readdir(path.join(root, JOURNAL_DIR))).filter((n) => n.endsWith('.jsonl')).sort();

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fire = null;
    closed = false;
    watch.mockClear();
    onUpdate = vi.fn();
    rebuild = vi.fn((args) => rebuildSession({ ...args, log: { warn() {} } }));
    for (const f of ['plain.jsonl', 'slash.jsonl', 'grown.jsonl', 'broken.jsonl']) await put(f);
    backfill = createBackfill({ root, projectsDir, watch, onUpdate, rebuild, chunk: 2 });
  });
  afterEach(async () => {
    await backfill.close();
    vi.useRealTimers();
  });

  it('runs one full pass over all history on a deferred tick, then watches the folder', async () => {
    backfill.start();
    expect(rebuild).not.toHaveBeenCalled(); // opening the project never waits on the scan
    vi.advanceTimersByTime(0);
    await backfill.idle();
    expect(await journals()).toEqual(['claude-grown.jsonl', 'claude-plain.jsonl', 'claude-slash.jsonl']);
    expect(backfill.errors()).toEqual({ 'claude-broken': expect.stringMatching(/line 2/) });
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(watch).toHaveBeenCalledWith(expect.objectContaining({ root: projectsDir, paths: [`${base()}/**`] }));
  });

  it('rebuilds only the grown session and tells the view once', async () => {
    backfill.start();
    vi.advanceTimersByTime(0);
    await backfill.idle();
    rebuild.mockClear();
    await put('grown.jsonl', 'grown-longer.jsonl');
    fire([`${base()}/grown.jsonl`, `${base()}/grown/subagents/agent-1.jsonl`]);
    await backfill.idle();
    expect(rebuild).toHaveBeenCalledTimes(1);
    expect(rebuild.mock.calls[0][0].transcript.sessionId).toBe('grown');
    expect(onUpdate).toHaveBeenCalledTimes(2);
  });

  it('a second pass over unchanged transcripts rebuilds nothing and stays quiet', async () => {
    backfill.start();
    vi.advanceTimersByTime(0);
    await backfill.idle();
    rebuild.mockClear();
    fire([`${base()}/plain.jsonl`]);
    await backfill.idle();
    expect(rebuild).not.toHaveBeenCalled();
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('US-0096 AC3: rebuilds none of the Claude sessions a hook journal names, past its first 4 KB and after it grows', async () => {
    const hook = path.join(root, JOURNAL_DIR, 'claude-chan-1.jsonl');
    const line = (harnessSessionId, n) => JSON.stringify({ name: 'text', turn: n, harnessSessionId, pad: 'x'.repeat(200) }) + '\n';
    await fs.mkdir(path.dirname(hook), { recursive: true });
    await fs.writeFile(hook, line('plain', 1) + Array.from({ length: 30 }, (_, i) => line('plain', i)).join('') + line('slash', 31));
    backfill.start();
    vi.advanceTimersByTime(0);
    await backfill.idle();
    expect(await journals()).toEqual(['claude-chan-1.jsonl', 'claude-grown.jsonl']);
    rebuild.mockClear();
    await fs.appendFile(hook, line('grown', 32));
    await put('grown.jsonl', 'grown-longer.jsonl');
    fire([`${base()}/grown.jsonl`]);
    await backfill.idle();
    expect(rebuild).not.toHaveBeenCalled();
  });

  it('close stops the deferred pass and the watcher', async () => {
    backfill.start();
    await backfill.close();
    vi.advanceTimersByTime(0);
    await backfill.idle();
    expect(rebuild).not.toHaveBeenCalled();
    expect(watch).not.toHaveBeenCalled();
    expect(closed).toBe(false);
  });
});

describe('opencode and other harnesses (FR7.2, FR7.3)', () => {
  // Shaped like opencodeDb.js's rows: session_v2 with a message count, session_message with its JSON `data`.
  const SESSIONS = [
    { id: 'ses_main', parent_id: null, agent: 'build', time_created: 1000, time_updated: 9000, messages: 5 },
    { id: 'ses_child', parent_id: 'ses_main', agent: 'explore', time_created: 3000, time_updated: 4000, messages: 2 },
    { id: 'ses_hooked', parent_id: null, agent: 'build', time_created: 1000, time_updated: 2000, messages: 2 }
  ];
  const msg = (type, data) => ({ session_id: 'ses_main', type, data: JSON.stringify(data) });
  const ROWS = [
    msg('user', { time: { created: 1000 }, text: '/speckit-plan SECRET-OC-ALPHA', files: [], agents: [] }),
    msg('assistant', {
      time: { created: 1100, completed: 2000 },
      content: [
        { type: 'text', text: 'SECRET-OC-BRAVO' },
        { type: 'tool', id: 'call_1', name: 'shell', executed: true, state: { input: 'SECRET-OC-CHARLIE' } }
      ]
    }),
    msg('idle', { time: { created: 5000 }, outcome: 'done' }),
    msg('user', { time: { created: 6000 }, text: 'Second SECRET-OC-DELTA' }),
    msg('idle', { time: { created: 9000 }, outcome: 'done' })
  ];
  const source = () =>
    opencodeSource(root, {
      readSessions: async () => SESSIONS,
      readRows: async (ids) => (ids.includes('ses_main') ? ROWS : [])
    });

  it('maps an opencode session to turns, tool calls and its subagent, with no text but a shortened prompt (US-1509 FR4.4)', async () => {
    const [entry] = await source().list();
    expect(entry).toMatchObject({ harness: 'opencode', sessionId: 'ses_main', size: 5, mtimeMs: 9000 });
    const lines = entry.toLines(await entry.read(), entry);
    expect(lines.map((l) => [l.name, l.turn])).toEqual([
      ['prompt', 1],
      ['toolStart', 1],
      ['toolEnd', 1],
      ['agentStart', 1],
      ['agentEnd', 1],
      ['stop', 1],
      ['prompt', 2],
      ['stop', 2]
    ]);
    expect(lines[0].command).toBe('/speckit-plan');
    expect(lines[3]).toMatchObject({ agentId: 'ses_child', agentType: 'explore' });
    expect(lines.every((l) => l.harness === 'opencode' && l.rebuilt === true)).toBe(true);
    expect(JSON.stringify(lines.map((l) => ({ ...l, prompt: undefined })))).not.toContain('SECRET');
    expect(lines.filter((l) => l.prompt).every((l) => l.name === 'prompt' && [...l.prompt].length <= 81)).toBe(true);
  });

  it('US-0098 FR1.5, FR1.6, NFR3: an opencode turn end carries its edit and write paths relative to the project, and writesProject', async () => {
    const rows = [
      msg('user', { time: { created: 1000 }, text: 'Edit it' }),
      msg('assistant', {
        time: { created: 1100 },
        content: [
          { type: 'tool', id: 'c1', name: 'edit', state: { input: { filePath: `${root}/src/b.js`, oldString: 'SECRET-OC' } } },
          { type: 'tool', id: 'c2', name: 'bash', state: { input: { command: 'git commit -m SECRET-OC' } } }
        ]
      }),
      msg('idle', { time: { created: 2000 } })
    ];
    const src = opencodeSource(root, { readSessions: async () => SESSIONS.slice(0, 1), readRows: async () => rows });
    const [entry] = await src.list();
    const lines = entry.toLines(await entry.read(), entry);
    expect(lines.at(-1)).toMatchObject({ name: 'stop', turn: 1, paths: ['src/b.js'], writesProject: true });
    expect(JSON.stringify(lines)).not.toContain('SECRET');
  });

  it('rebuilds opencode sessions in a pass, never one the plugin journaled', async () => {
    await fs.mkdir(path.join(root, JOURNAL_DIR), { recursive: true });
    const hooked = '{"sessionId":"ses_hooked","harness":"opencode","name":"busy","turn":1}\n';
    await fs.writeFile(path.join(root, JOURNAL_DIR, 'opencode-ses_hooked.jsonl'), hooked);
    const backfill = createBackfill({ root, projectsDir, watch: () => ({ close: async () => {} }), sources: [source()] });
    await backfill.refresh();
    expect((await fs.readdir(path.join(root, JOURNAL_DIR))).sort()).toEqual(['opencode-ses_hooked.jsonl', 'opencode-ses_main.jsonl']);
    expect(await fs.readFile(path.join(root, JOURNAL_DIR, 'opencode-ses_hooked.jsonl'), 'utf8')).toBe(hooked);
    await backfill.close();
  });

  it('reads the sessions with a message count, and the rows of one session, from a database file', async () => {
    const { DatabaseSync } = await import('node:sqlite');
    const file = path.join(tmp, 'opencode.db');
    const db = new DatabaseSync(file);
    db.exec(`CREATE TABLE session_v2 (id TEXT, parent_id TEXT, agent TEXT, time_created INT, time_updated INT, directory TEXT);
      CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, seq INT, data TEXT);
      INSERT INTO session_v2 VALUES ('ses_a', NULL, 'build', 1, 2, '/p'), ('ses_b', NULL, 'build', 1, 2, '/elsewhere');
      INSERT INTO session_message VALUES ('m2', 'ses_a', 'idle', 2, '{}'), ('m1', 'ses_a', 'user', 1, '{}'), ('m3', 'ses_b', 'user', 1, '{}');`);
    db.close();
    expect(await readOpencodeSessions('/p', file)).toEqual([expect.objectContaining({ id: 'ses_a', messages: 2 })]);
    expect((await readOpencodeSessionRows(['ses_a'], file)).map((r) => r.type)).toEqual(['user', 'idle']);
    expect(await readOpencodeSessions('/p', path.join(tmp, 'none.db'))).toEqual([]);
    await expect(readOpencodeSessionRows(['ses_a'], path.join(tmp, 'none.db'))).rejects.toThrow();
  });

  it('names every other harness as not available, with the reason', () => {
    expect(backfillSources(['claude', 'opencode', 'codex', 'kiro'])).toEqual([
      { harness: 'claude', available: true },
      { harness: 'opencode', available: true },
      { harness: 'codex', available: false, reason: 'noReader' },
      { harness: 'kiro', available: false, reason: 'noReader' }
    ]);
  });
});
