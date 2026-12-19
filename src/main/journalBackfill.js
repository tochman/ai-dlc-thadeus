// US-1504 FR1–FR5, FR7, NFR1–NFR3: rebuilds free sessions from the agent's own transcripts. A Claude Code transcript of
// this project that has no hook journal becomes `.thadeus/journal/claude-<sessionId>.jsonl`, in the line format of
// US-1501, with every line marked `rebuilt`; an opencode session from opencode's database becomes
// `opencode-<sessionId>.jsonl` the same way. Only this project's own transcript folder is read (NFR1), and a journal is
// replaced only after its whole source was read (FR5.1). Free flight (freeSessions.js) lists and classifies the result.
// US-0092 AC2, AC3: a transcript whose session a hook journal already holds under the app's channel id (its
// `harnessSessionId`) is not rebuilt, so a session from the app's terminal shows once.
// US-0098 FR1.5, FR1.6: each rebuilt turn end carries `paths` and `writesProject`, as journal.js writes them live. A
// transcript holds no git heads, so a rebuilt turn has none.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { insideDir } from './contextSize.js';
import { COMMAND, JOURNAL_DIR, SESSION_ID, assertPlainDir, shellWritesProject } from './journal.js';
import { pulsePaths } from './pulse.js';
import { readOpencodeSessionRows, readOpencodeSessions } from './opencodeDb.js';
import { shortPrompt } from '../shared/agentText.js';

/** US-1504 NFR1: the project's Claude Code transcript folder: the root path with every non-alphanumeric character a `-`. */
export const transcriptDirOf = (root, projectsDir) => path.join(projectsDir, path.resolve(root).replace(/[^a-zA-Z0-9]/g, '-'));

/**
 * US-1504 NFR1, NFR3: the `*.jsonl` transcripts in `dir` as `{file, sessionId, size, mtimeMs}`, sorted by file, from a
 * stat alone. A link, a file outside `dir` or a folder that is itself a link is refused; a missing folder gives [].
 */
export async function listTranscripts(dir) {
  let entries;
  try {
    if (!(await fs.lstat(dir)).isDirectory()) return [];
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[backfill] transcript folder unreadable: ${err.message}`);
    return [];
  }
  const out = [];
  for (const e of entries) {
    const sessionId = e.name.slice(0, -'.jsonl'.length);
    if (!e.isFile() || !e.name.endsWith('.jsonl') || !SESSION_ID.test(sessionId)) continue;
    const file = insideDir(path.join(dir, e.name), dir);
    if (!file) continue;
    try {
      const st = await fs.lstat(file);
      if (st.isFile()) out.push({ file, sessionId, size: st.size, mtimeMs: st.mtimeMs });
    } catch (err) {
      if (err.code !== 'ENOENT') console.warn(`[backfill] ${e.name} unreadable: ${err.message}`);
    }
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

const IDENT = /^[\w.:@/-]{1,128}$/; // the same rule agentAdapters.js applies to a hook's tool and agent names
const COMMAND_TAG = /<command-name>(\/[\w:.-]{1,64})<\/command-name>/;
const AGENT_TOOLS = new Set(['Agent', 'Task']); // Task is the Agent tool's older name
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ident = (v) => (typeof v === 'string' && IDENT.test(v) ? v : null);
const textOf = (content) => (typeof content === 'string' ? content : Array.isArray(content) ? content.find((c) => c?.type === 'text')?.text : null);

/** US-1504 FR1.2: a prompt's leading slash command (a typed `/x` or Claude Code's `<command-name>` tag), first word only. */
function commandOf(content) {
  const text = textOf(content);
  if (typeof text !== 'string') return null;
  const tag = text.match(COMMAND_TAG)?.[1];
  if (tag) return tag;
  const word = text.trimStart().split(/\s/, 1)[0];
  return COMMAND.test(word) ? word : null;
}

/**
 * US-1504 FR1.1–FR1.3: journal lines for one session, in the US-1501 format: `emit` adds a line with only the given
 * non-null fields, the current turn and `rebuilt: true`; `prompt` starts a turn; `end` closes an open one with `stop`.
 */
function lineBuilder(harness, sessionId) {
  const out = [];
  let turn = 0;
  let open = false;
  let paths = new Set();
  let writes = false;
  /**
   * US-0098 FR1.5, FR1.6, ADR-003: a tool call's facts for its turn, as journal.js keeps them for live lines: the
   * project-relative paths it writes (pulsePaths, against `root`) and whether its shell command is on the write list.
   */
  const touch = (tool, input, root) => {
    if (!isObject(input)) return;
    for (const e of pulsePaths(tool, input, root ?? null, root ?? null) ?? []) if (e.kind === 'write' && e.path) paths.add(e.path);
    if (shellWritesProject(input.command)) writes = true;
  };
  const emit = (atMs, name, fields = {}) => {
    const line = { sessionId, harness, atMs, name };
    for (const [k, v] of Object.entries(fields)) if (v != null) line[k] = v;
    if (turn > 0) line.turn = turn;
    line.rebuilt = true;
    out.push(line);
  };
  // US-1509 FR4.4: a turn without a slash command keeps its prompt, shortened (shortPrompt), so its row can tell it apart.
  const prompt = (atMs, command, text) => {
    turn += 1;
    open = true;
    paths = new Set();
    writes = false;
    emit(atMs, 'prompt', { command, prompt: command ? null : shortPrompt(text) });
  };
  const end = (atMs) => {
    if (open) emit(atMs, 'stop', { paths: [...paths], writesProject: writes });
    open = false;
  };
  return { out, emit, prompt, end, touch };
}

/** A line the person typed: not a subagent's, not expanded skill text, not a tool result or an interruption notice. */
function isPrompt(row) {
  if (row.type !== 'user' || row.isMeta) return false;
  const content = row.message?.content;
  if (Array.isArray(content) && content.some((c) => c?.type === 'tool_result')) return false;
  const text = textOf(content);
  return typeof text === 'string' && !text.startsWith('[Request interrupted');
}

/**
 * US-1504 FR1.1–FR1.3: a Claude Code transcript's text as journal lines: `prompt` (with its leading slash command) and
 * `stop` at each turn's edges, `toolStart`/`toolEnd` per tool call, `agentStart`/`agentEnd` per Agent (Task) call, each
 * with its turn number and `rebuilt: true`. Subagent (sidechain) lines are left out, as the hooks leave them out of the
 * main session. Only identifiers are copied, never input or message text; US-1509 FR4.4: a prompt only as its first
 * line, cleaned and shortened to 80 characters (the journal folder is git-ignored). A broken line throws; a last line
 * without its newline is still being written and is held back.
 */
export function linesOfTranscript(text, { sessionId }) {
  const rows = String(text).split('\n');
  rows.pop(); // '' after the last newline, or a cut-off last line
  const { out, emit, prompt, end, touch } = lineBuilder('claude', sessionId);
  let lastAt = null;
  const agents = new Set();
  rows.forEach((raw, i) => {
    if (!raw.trim()) return;
    let row;
    try {
      row = JSON.parse(raw);
    } catch {
      throw new Error(`line ${i + 1} is not JSON`);
    }
    if (!isObject(row) || row.isSidechain || (row.type !== 'user' && row.type !== 'assistant')) return;
    const atMs = Date.parse(row.timestamp);
    if (!Number.isFinite(atMs)) return;
    const content = row.message?.content;
    if (isPrompt(row)) {
      end(lastAt);
      prompt(atMs, commandOf(content), textOf(content));
    } else if (Array.isArray(content)) {
      for (const c of content) {
        if (row.type === 'assistant' && c?.type === 'tool_use') {
          emit(atMs, 'toolStart', { tool: ident(c.name), toolId: ident(c.id) });
          touch(c.name, c.input, typeof row.cwd === 'string' ? row.cwd : null); // US-0098 FR1.5: Claude Code's cwd is the project
          if (AGENT_TOOLS.has(c.name)) {
            agents.add(c.id);
            emit(atMs, 'agentStart', { agentId: ident(c.id), agentType: ident(c.input?.subagent_type) });
          }
        } else if (row.type === 'user' && c?.type === 'tool_result') {
          if (agents.delete(c.tool_use_id)) emit(atMs, 'agentEnd', { agentId: ident(c.tool_use_id) });
          emit(atMs, 'toolEnd', { toolId: ident(c.tool_use_id) });
        }
      }
    }
    lastAt = atMs;
  });
  end(lastAt);
  return out;
}

/** The journal key of a transcript entry: `<harness>-<sessionId>`, Claude Code when the entry names no harness. */
const keyOf = (t) => `${t.harness ?? 'claude'}-${t.sessionId}`;

/**
 * US-1504 FR4.1, FR4.2, NFR3: the transcripts to rebuild, from stats alone (no transcript is read). `journalFiles` maps
 * a journal key to `{rebuilt, mtimeMs}`; `index` a key to the `{size, mtimeMs}` of the transcript last rebuilt. A
 * hook-written journal is never rebuilt. With an index entry, a changed size or mtime rebuilds; without one (after a
 * restart) a rebuilt journal older than its transcript does. US-0092 AC2, AC3: a transcript whose session id a hook
 * journal names as its `harnessSessionId` is never rebuilt; a rebuilt journal's id does not count.
 */
export function planBackfill({ transcripts, journalFiles, index }) {
  // ponytail: matched on the id alone, not the harness; only Claude Code hooks set it and its ids are UUIDs.
  // US-0096 AC3: every harness session a hook journal names counts, not only its first.
  const hooked = new Set(
    [...journalFiles.values()].filter((j) => !j.rebuilt).flatMap((j) => j.harnessSessionIds ?? (j.harnessSessionId ? [j.harnessSessionId] : []))
  );
  return transcripts.filter((t) => {
    if (hooked.has(t.sessionId)) return false;
    const key = keyOf(t);
    const journal = journalFiles.get(key);
    if (!journal) return true;
    if (!journal.rebuilt) return false;
    const seen = index.get(key);
    return seen ? seen.size !== t.size || seen.mtimeMs !== t.mtimeMs : journal.mtimeMs < t.mtimeMs;
  });
}

const HEAD_BYTES = 4096;
const HARNESS_SESSION = /"harnessSessionId":"([\w.:@-]{1,128})"/g;

/**
 * US-1504 FR4.1: whether the journal at `file` was rebuilt (its first line carries `rebuilt`) or written by the hooks,
 * as `{rebuilt, mtimeMs, size}`; null when there is none. A rebuilt journal is read only to its first 4 KB. US-0092 AC2,
 * US-0096 AC3: a hook journal is read whole for every `harnessSessionId` it names (`harnessSessionIds`, first seen
 * first), since one app tab can run several Claude sessions; `harnessSessionId` is the first of them.
 * ponytail: a hook journal is read whole (at most the 5 MB journal cap) each time it changed; reading on from the last
 * size is the upgrade if passes get slow.
 */
export async function journalKind(file) {
  let fh;
  try {
    fh = await fs.open(file, 'r');
    const st = await fh.stat();
    const buf = Buffer.alloc(Math.min(HEAD_BYTES, st.size));
    await fh.read(buf, 0, buf.length, 0);
    const first = buf.toString('utf8').split('\n', 1)[0];
    const rebuilt = /"rebuilt":true/.test(first);
    const kind = { rebuilt, mtimeMs: st.mtimeMs, size: st.size };
    if (rebuilt) return kind;
    const all = buf.length < st.size ? await fs.readFile(file, 'utf8') : buf.toString('utf8');
    const ids = [...new Set(Array.from(all.matchAll(HARNESS_SESSION), (m) => m[1]))];
    return ids.length ? { ...kind, harnessSessionId: ids[0], harnessSessionIds: ids } : kind;
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  } finally {
    await fh?.close();
  }
}

/** US-1504 FR3.1: journal lines as file text, cut at `maxBytes` with a `capped` line, as journal.js does. */
function capText(lines, maxBytes, now) {
  let out = '';
  let size = 0;
  for (const line of lines) {
    const text = JSON.stringify(line) + '\n';
    const bytes = Buffer.byteLength(text);
    if (size + bytes > maxBytes) return out + JSON.stringify({ name: 'capped', atMs: now(), rebuilt: true }) + '\n';
    out += text;
    size += bytes;
  }
  return out;
}

/**
 * US-1504 FR5.1, FR5.2, FR3.1: rebuilds one session's journal. The whole transcript is read and turned into lines first;
 * only then is `<key>.jsonl.tmp` written and renamed over the old journal. A read or parse failure keeps the last good
 * journal and gives `{key, error}`; a journal the hooks wrote meanwhile is left alone (`{key, skipped: true}`); else
 * `{key}`. `toLines(source, entry)` maps what `entry.read()` (else the file's text) gives; the entry's own, else Claude Code's.
 */
export async function rebuildSession({
  root,
  transcript,
  toLines = transcript.toLines ?? linesOfTranscript,
  maxBytes = 5 * 1024 * 1024,
  now = Date.now,
  prepare = async () => {},
  log = console
}) {
  const key = keyOf(transcript);
  const dir = path.join(root, JOURNAL_DIR);
  const file = path.join(dir, `${key}.jsonl`);
  let text;
  try {
    const source = transcript.read ? await transcript.read() : await fs.readFile(transcript.file, 'utf8');
    text = capText(toLines(source, transcript), maxBytes, now);
  } catch (err) {
    log.warn(`[backfill] ${key} not rebuilt, the last good journal stays: ${err.message}`);
    return { key, error: err.message };
  }
  await fs.mkdir(dir, { recursive: true });
  await assertPlainDir(path.join(root, '.thadeus'));
  await assertPlainDir(dir);
  await prepare();
  // ponytail: check, then rename; a hook line appended in between lands in the rebuilt file and the next rebuild drops it.
  if ((await journalKind(file))?.rebuilt === false) return { key, skipped: true };
  await fs.writeFile(`${file}.tmp`, text);
  await fs.rename(`${file}.tmp`, file);
  return { key };
}

const yieldToLoop = () => new Promise((resolve) => setImmediate(resolve));
const sameStat = (a, b) => a?.size === b.size && a?.mtimeMs === b.mtimeMs;

/**
 * US-1504 FR2.1, FR2.2, FR3.1, NFR2, NFR3: the backfill of one project. `start()` runs one pass over every transcript of
 * the project (no age limit) on a deferred tick, `chunk` rebuilds at a time with a yield to the event loop between
 * chunks, then watches the transcript folder with `watch` (watchFiles) and passes over only the changed sessions.
 * `onUpdate()` follows a pass that rebuilt or failed something. `sources` add other harnesses' sessions to every full
 * pass; `refresh()` runs one (FR7.2). `errors()` gives `{[key]: message}` of the sessions whose
 * last rebuild failed (FR5.2). `idle()` resolves when the running pass is done; `close()` stops it all.
 */
export function createBackfill({ root, projectsDir, watch, onUpdate = () => {}, rebuild = rebuildSession, sources = [], prepare, log = console, chunk = 20 }) {
  const dir = transcriptDirOf(root, projectsDir);
  const journalDir = path.join(root, JOURNAL_DIR);
  const index = new Map(); // key -> {size, mtimeMs} of the transcript last rebuilt
  const failed = new Map(); // key -> {size, mtimeMs, error} of the transcript whose last rebuild failed
  const kinds = new Map(); // key -> journalKind's result; a rebuilt journal stays rebuilt, a hook journal is read again when it changed
  let running = Promise.resolve();
  let timer = null;
  let watcher = null;
  let closed = false;

  /**
   * The journals on disk as `key -> {rebuilt, mtimeMs, harnessSessionId?, harnessSessionIds?}`; a rebuilt journal's head
   * is read once per run, a hook journal again whenever its size or mtime changed (US-0092 AC2, US-0096 AC3).
   */
  async function journalFiles() {
    const out = new Map();
    let names;
    try {
      names = await fs.readdir(journalDir);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      return out;
    }
    for (const name of names.filter((n) => n.endsWith('.jsonl'))) {
      const key = name.slice(0, -'.jsonl'.length);
      const file = path.join(journalDir, name);
      const cached = kinds.get(key);
      const st = cached ? await fs.lstat(file).catch(() => null) : null;
      if (cached && !st) continue;
      const fresh = cached && (cached.rebuilt || (cached.size === st.size && cached.mtimeMs === st.mtimeMs));
      const kind = fresh ? cached : await journalKind(file);
      if (!kind) continue;
      if (!fresh) kinds.set(key, kind);
      const { rebuilt, harnessSessionId, harnessSessionIds } = kind;
      out.set(key, { rebuilt, mtimeMs: (fresh ? st : kind).mtimeMs, ...(harnessSessionId && { harnessSessionId, harnessSessionIds }) });
    }
    return out;
  }

  async function pass(only) {
    const transcripts = (await listTranscripts(dir)).filter((t) => !only || only.has(t.sessionId));
    // FR7.2: other harnesses' sessions join every full pass; a watched change names Claude Code transcripts only.
    if (!only)
      for (const source of sources) transcripts.push(...(await source.list().catch((err) => (log.warn(`[backfill] ${source.harness}: ${err.message}`), []))));
    const todo = planBackfill({ transcripts, journalFiles: await journalFiles(), index }).filter((t) => !sameStat(failed.get(keyOf(t)), t));
    let changed = false;
    for (let i = 0; i < todo.length && !closed; i++) {
      if (i > 0 && i % chunk === 0) await yieldToLoop(); // NFR2: the main process stays responsive
      const t = todo[i];
      const key = keyOf(t);
      const res = await rebuild({ root, transcript: t, prepare, log }).catch((err) => ({ key, error: err.message }));
      if (res.skipped) continue;
      changed = true;
      if (res.error) failed.set(key, { size: t.size, mtimeMs: t.mtimeMs, error: res.error });
      else {
        failed.delete(key);
        index.set(key, { size: t.size, mtimeMs: t.mtimeMs });
        kinds.set(key, { rebuilt: true });
      }
    }
    if (changed && !closed) onUpdate();
  }

  const queue = (only) =>
    (running = running.then(() => (closed ? undefined : pass(only))).catch((err) => log.warn(`[backfill] pass failed for ${root}: ${err.message}`)));

  /** FR2.2: the changed direct `*.jsonl` children of the transcript folder; a subagent's own file below it is not a session. */
  function onChange(changed) {
    const prefix = `${path.basename(dir)}/`;
    const ids = changed.filter((rel) => rel.startsWith(prefix) && !rel.slice(prefix.length).includes('/') && rel.endsWith('.jsonl'));
    if (ids.length) queue(new Set(ids.map((rel) => rel.slice(prefix.length, -'.jsonl'.length))));
  }

  function start() {
    timer = setTimeout(() => {
      timer = null;
      running = queue(null).then(() => {
        if (closed) return;
        // FR2.2: the folder's parent is watched, so the folder is seen even when it appears after the project opened.
        watcher = watch({
          root: projectsDir,
          paths: [`${path.basename(dir)}/**`],
          onChange,
          onError: (err) => log.warn(`[backfill] watch failed: ${err.message}`)
        });
      });
    }, 0);
  }

  async function close() {
    closed = true;
    clearTimeout(timer);
    await watcher?.close();
    await running;
  }

  return { start, close, refresh: () => queue(null), idle: () => running, errors: () => Object.fromEntries([...failed].map(([k, v]) => [k, v.error])) };
}

/**
 * US-1504 FR7.2: an opencode session's message rows (`{type, data}`, data as JSON text) and its subagent sessions as
 * journal lines: a `user` row starts a turn (its leading slash command kept), `idle` ends it, each `tool` entry of an
 * `assistant` row gives `toolStart` and `toolEnd`, and each child session `agentStart` and `agentEnd`, in time order.
 * Only identifiers are copied. A row whose data is not JSON throws.
 */
export function linesOfOpencodeSession({ rows, children = [] }, { sessionId, root = null }) {
  const events = [];
  for (const [i, row] of rows.entries()) {
    let data;
    try {
      data = JSON.parse(row.data);
    } catch {
      throw new Error(`message ${i + 1} is not JSON`);
    }
    const at = data?.time?.created;
    if (!Number.isFinite(at)) continue;
    if (row.type === 'user') events.push({ atMs: at, name: 'prompt', command: commandOf(data.text), text: data.text });
    else if (row.type === 'idle') events.push({ atMs: at, name: 'stop' });
    else if (row.type === 'assistant' && Array.isArray(data.content)) {
      const done = Number.isFinite(data.time.completed) ? data.time.completed : at;
      for (const c of data.content.filter((c) => c?.type === 'tool')) {
        events.push({ atMs: at, name: 'toolStart', tool: ident(c.name), toolId: ident(c.id), facts: [c.name, c.state?.input] });
        events.push({ atMs: done, name: 'toolEnd', toolId: ident(c.id) });
      }
    }
  }
  for (const c of children) {
    events.push({ atMs: c.time_created, name: 'agentStart', agentId: ident(c.id), agentType: ident(c.agent) });
    events.push({ atMs: c.time_updated, name: 'agentEnd', agentId: ident(c.id) });
  }
  events.sort((a, b) => a.atMs - b.atMs); // stable, so a row's own order holds within one instant
  const { out, emit, prompt, end, touch } = lineBuilder('opencode', sessionId);
  for (const { atMs, name, command, text, facts, ...fields } of events) {
    if (name === 'prompt') {
      end(atMs);
      prompt(atMs, command, text);
    } else if (name === 'stop') end(atMs);
    else {
      emit(atMs, name, fields);
      if (facts) touch(...facts, root); // US-0098 FR1.6: opencode's absolute paths, against the project root
    }
  }
  return out;
}

/**
 * US-1504 FR7.2, NFR3: opencode's sessions of `root` as backfill entries `{harness, sessionId, size, mtimeMs, read,
 * toLines}`: the message count stands in for the size and the last update for the mtime, so an unchanged session is
 * skipped without reading its messages. A subagent session is no entry of its own; it shows in its parent's journal.
 */
export function opencodeSource(root, { readSessions = readOpencodeSessions, readRows = readOpencodeSessionRows } = {}) {
  return {
    harness: 'opencode',
    async list() {
      const sessions = await readSessions(root);
      return sessions
        .filter((s) => !s.parent_id && SESSION_ID.test(s.id ?? ''))
        .map((s) => ({
          harness: 'opencode',
          sessionId: s.id,
          root, // US-0098 FR1.6: linesOfOpencodeSession makes the tool paths relative to it
          size: s.messages,
          mtimeMs: s.time_updated,
          read: async () => ({ rows: await readRows([s.id]), children: sessions.filter((c) => c.parent_id === s.id) }),
          toLines: linesOfOpencodeSession
        }));
    }
  };
}

/** US-1504 FR7.2, FR7.3: which harnesses' sessions outside the app can be rebuilt; any other gives its reason. */
const REBUILT_HARNESSES = new Set(['claude', 'opencode']);
export const backfillSources = (harnessIds) =>
  harnessIds.map((harness) => (REBUILT_HARNESSES.has(harness) ? { harness, available: true } : { harness, available: false, reason: 'noReader' }));
