// US-1501 FR1–FR6, NFR2: the session journal. Every agent event the store parses becomes one line in
// `.thadeus/journal/<harness>-<sessionId>.jsonl`, with only whitelisted fields, turn numbers, the prompt's leading
// slash command and git state at each turn's edges. Lines are appended in batches, never synchronously, and a failed
// write is logged and never thrown, so the activity feed and the agent tab go on. US-1502 FR4.1: each turn edge also
// carries `shard`, the byte size of this clone's audit shard, when `shardSize()` gives a number. US-1503 FR2: a tool
// start may carry `path`, the project-relative file it writes, so free flight can list the files a session changed.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { runFixed } from './exec.js';
import { currentBranch } from './git.js';

export const JOURNAL_DIR = '.thadeus/journal';
export const DEFAULT_RETENTION_DAYS = 90;
const DAY_MS = 86400000;

/**
 * US-1501 FR1.1: the only fields a line may hold, besides `turn`, `command`, `git` and (US-1502 FR4.1) `shard`.
 * US-0092 AC1: `harnessSessionId` is the harness's own session id; the key stays the app's channel id.
 */
const FIELDS = [
  'sessionId',
  'harness',
  'atMs',
  'name',
  'tool',
  'toolId',
  'agentId',
  'agentType',
  'ref',
  'reason',
  'error',
  'final',
  'intentId',
  'harnessSessionId'
];
export const SESSION_ID = /^[\w.:@-]{1,128}$/; // US-1504: the backfill names its sessions by the same rule
const HARNESS = /^[a-z][\w-]{0,31}$/;
/** US-1501 FR2.1: the adapter hands over the first word only; anything else is dropped here too. */
export const COMMAND = /^\/[\w:.-]{1,64}$/;
const TURN_END = new Set(['stop', 'idle', 'error']);

/** US-1503 FR2.1: a written file's path, only relative to the project: not absolute, not from home, no `..` segment. */
const safePath = (p) => typeof p === 'string' && p.length > 0 && !p.startsWith('/') && !p.startsWith('~') && !p.split('/').includes('..');

function pick(ev) {
  const line = {};
  for (const key of FIELDS) if (ev[key] != null) line[key] = ev[key];
  if (safePath(ev.path)) line.path = ev.path;
  return line;
}

/** A link where a folder should be could send the journal outside the project: refuse it. */
export async function assertPlainDir(dir) {
  const st = await fs.lstat(dir);
  if (!st.isDirectory()) throw new Error(`${dir} is not a plain folder`);
}

/**
 * US-1501 FR3, FR3.2: `{head, branch, dirty}` for a turn edge: `rev-parse HEAD`, the branch (null when detached) and
 * whether `status --porcelain` is non-empty. No repository, or any failing command, gives null.
 */
export async function gitTurnState(root, { exec } = {}) {
  try {
    const head = (await runFixed('git', ['rev-parse', 'HEAD'], { cwd: root, exec })).trim();
    const branch = await currentBranch(root, { exec });
    const status = await runFixed('git', ['status', '--porcelain'], { cwd: root, exec });
    return { head, branch: branch || null, dirty: status.trim() !== '' };
  } catch {
    return null;
  }
}

/**
 * US-1501 FR1–FR6: a journal for one project root. `record(ev)` takes every parsed agent event and returns at once;
 * `flushAll()` writes every open batch (for quit); `prune({retentionDays})` deletes old journals (at start); `close()`
 * stops the batch timer. `prepare()` runs once before the first write (the share setting's nested `.gitignore`).
 * US-1502 FR4.1: `shardSize()` is awaited at each turn edge; a finite number becomes `shard`, anything else nothing.
 */
export function createJournal({
  root,
  now = Date.now,
  exec,
  log = console,
  maxBytes = 5 * 1024 * 1024,
  flushMs = 1000,
  prepare = async () => {},
  shardSize = async () => null
}) {
  const dir = path.join(root, JOURNAL_DIR);
  const sessions = new Map();
  let prepared = null;

  async function ensureDir() {
    prepared ??= (async () => {
      await fs.mkdir(dir, { recursive: true });
      // ponytail: lstat then append is not atomic; a link swapped in between wins. Open with O_NOFOLLOW if that matters.
      await assertPlainDir(path.join(root, '.thadeus'));
      await assertPlainDir(dir);
      await prepare();
    })();
    try {
      await prepared;
    } catch (err) {
      prepared = null;
      throw err;
    }
  }

  /** US-1501 FR4.1, FR5: on the first write, drop a cut-off last line and pick up the size and a capped end. */
  async function open(s) {
    let text;
    try {
      text = await fs.readFile(s.file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return;
      throw err;
    }
    const keep = text.endsWith('\n') ? text.length : text.lastIndexOf('\n') + 1;
    if (keep < text.length) await fs.truncate(s.file, Buffer.byteLength(text.slice(0, keep)));
    const whole = text.slice(0, keep);
    s.size = Buffer.byteLength(whole);
    const last = whole.trimEnd().split('\n').at(-1) ?? '';
    if (last.includes('"name":"capped"')) s.capped = true;
  }

  async function write(s) {
    if (s.buffer.length === 0) return;
    const batch = s.buffer.splice(0);
    if (s.capped) return;
    try {
      await ensureDir();
      if (!s.opened) {
        await open(s);
        s.opened = true;
        if (s.capped) return;
      }
      let out = '';
      let size = s.size;
      for (const line of batch) {
        const text = JSON.stringify(line) + '\n';
        const bytes = Buffer.byteLength(text);
        if (size + bytes > maxBytes) {
          out += JSON.stringify({ name: 'capped', atMs: now() }) + '\n';
          s.capped = true;
          break;
        }
        out += text;
        size += bytes;
      }
      await fs.appendFile(s.file, out);
      s.size = size;
    } catch (err) {
      log.warn(`Journal: could not write ${s.file}:`, err.message);
    }
  }

  const flush = (s) => (s.chain = s.chain.then(() => write(s)));

  function record(ev) {
    if (!ev || !SESSION_ID.test(ev.sessionId ?? '') || !HARNESS.test(ev.harness ?? '')) return;
    const key = `${ev.harness}-${ev.sessionId}`;
    let s = sessions.get(key);
    if (!s) {
      s = { file: path.join(dir, `${key}.jsonl`), buffer: [], chain: Promise.resolve(), turn: 0, inTurn: false, size: 0, opened: false, capped: false };
      sessions.set(key, s);
    }
    const line = pick(ev);
    let edge = null;
    // ponytail: opencode sends no prompt event, so a busy outside a turn starts one; its turns carry no command.
    if (ev.name === 'prompt' || (ev.name === 'busy' && !s.inTurn)) {
      s.turn += 1;
      s.inTurn = true;
      edge = 'start';
      if (ev.name === 'prompt' && typeof ev.command === 'string' && COMMAND.test(ev.command)) line.command = ev.command;
    } else if (s.inTurn && TURN_END.has(ev.name)) {
      s.inTurn = false;
      edge = 'end';
    }
    if (s.turn > 0) line.turn = s.turn;
    if (!edge) {
      s.chain = s.chain.then(() => s.buffer.push(line));
      return;
    }
    s.chain = s.chain.then(async () => {
      line.git = await gitTurnState(root, { exec });
      const shard = await shardSize().catch(() => null);
      if (Number.isFinite(shard)) line.shard = shard;
      s.buffer.push(line);
    });
    if (edge === 'end') flush(s);
  }

  async function flushAll() {
    await Promise.all([...sessions.values()].map(flush));
  }

  /** US-1501 FR6: deletes `*.jsonl` journals whose last change is older than the retention; returns their names. */
  async function prune({ retentionDays = DEFAULT_RETENTION_DAYS } = {}) {
    let names;
    try {
      names = await fs.readdir(dir);
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    const cutoff = now() - retentionDays * DAY_MS;
    const gone = [];
    for (const name of names.filter((n) => n.endsWith('.jsonl')).sort()) {
      const abs = path.join(dir, name);
      try {
        const st = await fs.lstat(abs);
        if (!st.isFile() || st.mtimeMs >= cutoff) continue;
        await fs.unlink(abs);
        gone.push(name);
      } catch (err) {
        log.warn(`Journal: could not prune ${abs}:`, err.message);
      }
    }
    return gone;
  }

  const timer = setInterval(() => void flushAll(), flushMs);
  timer.unref?.();

  return { record, flushAll, prune, close: () => clearInterval(timer) };
}
