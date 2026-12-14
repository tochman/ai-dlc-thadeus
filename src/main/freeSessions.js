// US-1503: free flight. Reads the session journal (US-1501) back, one file per session, and keeps the session titles
// in `.thadeus/sessions.json`. US-0081 FR1–FR5: reads only the journal bytes added since the last load, keeps a short
// summary per session in a per-root cache, and the list saves that cache as an index under the app's own folder for the
// next start.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { writeAtomic } from './fileWrite.js';
import { JOURNAL_DIR } from './journal.js';
import { changedFiles as committedFiles, commitsBetween } from './git.js';
import { matchPull } from './teamActivity.js';
import { classifyTurns } from '../shared/turnKind.js';
import { qualifiesFreeSession } from '../shared/freeQualification.js';
import { shortPrompt } from '../shared/agentText.js';

const TITLES_FILE = '.thadeus/sessions.json';
export const KEY = /^[a-z]+-[\w.-]+$/; // US-1506: promotions.js checks session keys by the same rule
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
// US-0089 AC2: a free session that wrote an epic file creates user stories.
const EPIC_FILE = /^docs\/features\/epic-[^/]*\.md$/;
const subOfWritten = (written) => ((written ?? []).some((p) => EPIC_FILE.test(p)) ? 'stories' : null);
/** US-1503 FR4.1, US-0089 AC3: a session's dollars over its `free-` and `stories-` buckets, or null when it has neither. */
function costOf(costs, key) {
  const usd = ['free', 'stories'].map((b) => costs[`${b}-${key}`]?.usd).filter((v) => v != null);
  return usd.length ? usd.reduce((a, b) => a + b, 0) : null;
}

// US-0081 FR1, FR4.1, NFR2: per project root, per journal file `{ino, mtimeMs, size, summary}`, where `size` is the byte
// offset after the last complete line read and `summary` the session summary (see addLine). It lives until the app quits.
// ponytail: the cache never shrinks while the app runs; its ceiling is one summary per journal file of every project
// opened: up to three small rule lines per turn plus the touched paths, so a journal of one-line turns still keeps one
// line per turn. Dropping a root's entry when its project closes is the upgrade; a per-turn tuple if turns run to millions.
const caches = new Map();

// US-0081 FR3.1: the saved index, one file per project under the app's own folder, never under the project root.
// Version 2 stores summaries (loop-back 1); an older index is read whole once. Version 3 (US-1509) adds the written
// paths and the turns' prompts.
const INDEX_VERSION = 3;
const READ_POOL = 4;
const indexFile = (indexDir, root) => path.join(indexDir, `${createHash('sha1').update(root).digest('hex')}.json`);

/**
 * US-0081 FR3.2, FR3.3: a root's cache, from memory, else from its saved index in `indexDir`. A missing, broken or
 * other-version index gives an empty cache, so the journal is read whole; a broken one is logged.
 */
async function cacheOf(root, indexDir) {
  let cache = caches.get(root);
  if (cache) return cache;
  cache = new Map();
  if (indexDir) {
    try {
      const saved = JSON.parse(await fs.readFile(indexFile(indexDir, root), 'utf8'));
      if (saved?.version === INDEX_VERSION && isObject(saved.files)) {
        for (const [name, e] of Object.entries(saved.files)) {
          const ok = isObject(e) && Number.isFinite(e.ino) && Number.isFinite(e.mtimeMs) && Number.isInteger(e.size);
          // US-0096: an entry saved before the split has no `parts`, so that journal is read whole once.
          const parts = ok && Array.isArray(e.parts) && e.parts.length && Number.isInteger(e.cur) && e.parts[e.cur] ? e.parts : null;
          if (parts?.every(({ summary: s }) => isObject(s) && Array.isArray(s.turns) && Array.isArray(s.files) && Array.isArray(s.changed))) cache.set(name, e);
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') console.warn(`[free flight] index unreadable, reading the journal whole: ${err.message}`);
    }
  }
  caches.set(root, cache);
  return cache;
}

/** US-0081 FR3.1, FR3.4: writes a root's cache as its index; only the list calls it. A failure is logged; the result stands. */
async function saveIndex(root, indexDir, cache) {
  try {
    await fs.mkdir(indexDir, { recursive: true });
    await writeAtomic(indexFile(indexDir, root), JSON.stringify({ version: INDEX_VERSION, files: Object.fromEntries(cache) }));
  } catch (err) {
    console.warn(`[free flight] index not saved: ${err.message}`);
  }
}

/**
 * US-0081 FR1.1–FR1.3: one journal file brought up to date from its cached entry. Unchanged gives the same entry, with
 * no read; grown reads only the bytes after `size`; shorter, replaced (new inode) or rewritten is read whole again.
 * A whole read is one readFile (loop-back 1). A last line without a newline is held back until it is complete. Throws
 * when the file is missing or unreadable.
 */
async function refresh(file, name, prev) {
  const st = await fs.stat(file);
  if (!st.isFile()) throw new Error('not a file');
  if (prev && prev.ino === st.ino && prev.size === st.size && prev.mtimeMs === st.mtimeMs) return prev;
  const grown = prev?.ino === st.ino && st.size > prev.size;
  const start = grown ? prev.size : 0;
  const buf = grown ? await readFrom(file, start, st.size - start) : await fs.readFile(file);
  const end = buf.lastIndexOf(0x0a) + 1;
  const parts = grown ? prev.parts : [{ hsid: null, summary: newSummary() }];
  let cur = grown ? prev.cur : 0;
  for (const line of parseLines(buf.subarray(0, end).toString('utf8'), name)) {
    cur = partOf(parts, cur, line, () => ({ summary: newSummary() }));
    addLine(parts[cur].summary, line);
  }
  return { ino: st.ino, mtimeMs: st.mtimeMs, size: start + end, parts, cur };
}

/**
 * US-0096: the index in `parts` of the Claude session `line` belongs to. One app tab's journal can hold several harness
 * sessions (`/clear` starts a new one), each its own free-flight session. A line naming a `harnessSessionId` goes to that
 * session's part, a new one (`make()` plus `hsid`) when it is new; a line naming none (a stop, a wait) stays with the
 * current part. The first id seen names the first part, so a journal with one harness session stays one part.
 */
function partOf(parts, cur, line, make) {
  const hsid = typeof line.harnessSessionId === 'string' && line.harnessSessionId ? line.harnessSessionId : null;
  if (!hsid) return cur;
  const at = parts.findIndex((p) => p.hsid === hsid);
  if (at !== -1) return at;
  if (parts[cur].hsid === null) {
    parts[cur].hsid = hsid;
    return cur;
  }
  parts.push({ ...make(), hsid });
  return parts.length - 1;
}

/** US-0096: a part's session key: the journal's own key for the first part, so a one-session journal keeps it; `<key>.<hsid>` after. */
const partKey = (fileKey, parts, i) => (i === 0 ? fileKey : `${fileKey}.${parts[i].hsid}`);

/** The bytes of `file` from `start`, at most `length` of them. */
async function readFrom(file, start, length) {
  const fh = await fs.open(file, 'r');
  try {
    const buf = Buffer.alloc(length);
    let got = 0;
    while (got < length) {
      const { bytesRead } = await fh.read(buf, got, length - got, start + got);
      if (!bytesRead) break;
      got += bytesRead;
    }
    return buf.subarray(0, got);
  } finally {
    await fh.close();
  }
}

// US-0081 loop-back 1, NFR2: the summary of one session. Per turn, in the order turns first appear, only the lines a rule
// in src/shared/turnKind.js reads: the first (command, atMs, shard), the first asking `waiting` line (byCarry) and the
// last (atMs, shard). A kept line holds only the fields those rules read (RULE_FIELDS); git and path live in the running
// values. Every other line is counted in `lineCount`, not kept. A turn is its one line, or `[first, ask?, last]` once it
// has more. Turns stay open, so a line appended later joins its turn. Plain data, so it round-trips through the index.
const ASKING = new Set(['question', 'elicitation']); // the same set as turnKind.js; a new asking reason goes in both
// US-1509 FR4.4: `prompt` rides on a turn's first line (a rebuilt session's shortened prompt), for the turn list only.
const RULE_FIELDS = ['name', 'turn', 'atMs', 'command', 'shard', 'reason', 'prompt']; // KEPT_FIELDS without path, plus prompt
const isAsk = (l) => l.name === 'waiting' && ASKING.has(l.reason);
// US-1509 FR4.3: a path a read tool touched is never "changed". Hook journals record only written paths; this guards
// older lines and any adapter that records a read. Lower case, so opencode's `read` matches Claude Code's `Read`.
const READ_TOOLS = new Set(['read', 'grep', 'glob', 'list', 'ls']);
const newSummary = () => ({
  lineCount: 0,
  maxTurn: null,
  turns: [],
  files: [],
  changed: [],
  firstHead: null,
  lastHead: null,
  branch: null,
  startMs: null,
  rebuilt: false
});

function ruleLine(line) {
  const out = {};
  for (const k of RULE_FIELDS) if (line[k] != null) out[k] = line[k];
  return out;
}

/** US-0081 loop-back 1: adds one journal line to a summary, in place. */
function addLine(s, line) {
  s.lineCount++;
  if (line.rebuilt === true) s.rebuilt = true; // US-1504 FR6.2: a line the backfill wrote
  if (typeof line.path === 'string') {
    if (!s.files.includes(line.path)) s.files.push(line.path);
    const read = typeof line.tool === 'string' && READ_TOOLS.has(line.tool.toLowerCase());
    if (!read && !s.changed.includes(line.path)) s.changed.push(line.path); // US-1509 FR4.3
  }
  const head = isObject(line.git) ? line.git.head : null;
  if (head) {
    s.firstHead ??= head;
    s.lastHead = head;
  }
  if (s.branch === null && isObject(line.git) && line.git.branch) s.branch = line.git.branch;
  if (s.startMs === null && Number.isFinite(line.atMs)) s.startMs = line.atMs;
  if (line.turn == null) return;
  const l = ruleLine(line);
  // A turn number above every one seen is a new turn, with no search; journals count turns up.
  const isNew = typeof line.turn === 'number' && (s.maxTurn === null || line.turn > s.maxTurn);
  if (isNew) s.maxTurn = line.turn;
  const at = isNew ? -1 : s.turns.findLastIndex((t) => (Array.isArray(t) ? t[0] : t).turn === line.turn);
  if (at === -1) return void s.turns.push(l);
  const t = s.turns[at];
  if (!Array.isArray(t)) s.turns[at] = [t, l];
  else if (t.length === 2 && isAsk(t[1]) && !isAsk(t[0]))
    t.push(l); // keep the asking line, add a last
  else t[t.length - 1] = l;
}

/** US-0081 loop-back 1: a summary's kept lines, turn by turn, for classifyTurns. */
const summaryLines = (s) => s.turns.flat();

/**
 * US-1503 FR1.3, US-0081 FR1: every `<harness>-<sessionId>.jsonl` in the journal as
 * `{key, harness, sessionId, lines, lineCount, files, firstHead, lastHead, branch, startMs}`, sorted by key. `lines` are
 * the summary's compact lines (FR2.1, loop-back 1), the rest the summary's counts and running values. Only bytes added
 * since the last load are read. An unreadable file or a broken line is skipped with a log line; the rest still show. No
 * journal gives []. With `indexDir`, the cache is saved there after a load that read something, and loaded from there
 * after a restart (FR3); without it nothing is saved. US-0096: a file holding several harness sessions gives one entry
 * each (partOf, partKey), all with the file's `sessionId` and its name as `file`.
 */
export async function readJournals(root, { indexDir } = {}) {
  const dir = path.join(root, JOURNAL_DIR);
  let names;
  try {
    names = await fs.readdir(dir);
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[free flight] journal unreadable: ${err.message}`);
    return [];
  }
  const cache = await cacheOf(root, indexDir);
  const keyOf = (n) => n.slice(0, -'.jsonl'.length);
  const files = names.filter((n) => n.endsWith('.jsonl') && KEY.test(keyOf(n)) && !keyOf(n).includes('..')).sort();
  // ponytail: READ_POOL files at a time, so the file waits overlap (NFR3) while only a few files' text is in memory at
  // once (NFR2). Tune the number if either figure moves.
  const entries = new Array(files.length);
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      entries[i] = await refresh(path.join(dir, files[i]), files[i], cache.get(files[i])).catch((err) => {
        console.warn(`[free flight] skipped ${files[i]}: ${err.message}`);
        return null;
      });
    }
  };
  await Promise.all(Array.from({ length: READ_POOL }, worker));
  const kept = new Set();
  let changed = false;
  const out = [];
  for (const [i, name] of files.entries()) {
    const entry = entries[i];
    if (!entry) continue;
    if (entry !== cache.get(name)) changed = true;
    cache.set(name, entry);
    kept.add(name);
    const fileKey = keyOf(name);
    const cut = fileKey.indexOf('-');
    // US-0096: one entry per harness session in the file; `sessionId` stays the app tab's, `file` names the journal.
    for (const [i, { summary }] of entry.parts.entries()) {
      const { lineCount, files: touched, changed: written, firstHead, lastHead, branch, startMs, rebuilt } = summary;
      out.push({
        key: partKey(fileKey, entry.parts, i),
        harness: fileKey.slice(0, cut),
        sessionId: fileKey.slice(cut + 1),
        file: name,
        lines: summaryLines(summary),
        lineCount,
        files: touched,
        changedFiles: written, // US-1509 FR4.3
        firstHead,
        lastHead,
        branch,
        startMs,
        rebuilt: rebuilt === true // US-1504 FR6.2; an index saved before US-1504 has no such field
      });
    }
  }
  for (const name of [...cache.keys()]) {
    if (kept.has(name)) continue;
    cache.delete(name); // FR1.3: a deleted or unreadable file drops its session
    changed = true;
  }
  if (changed && indexDir) await saveIndex(root, indexDir, cache);
  return out;
}

/**
 * US-1505 FR3: every line of one session's journal, whole, for its timeline. Reads only that file; a half-written last
 * line is left out and a broken line skipped. An empty file gives []; a missing or unreadable one throws (FR4.5), as
 * does a key that is not a journal name.
 * ponytail: reads the whole file (at most the 5 MB journal cap) on every call, outside the list's cache.
 */
export async function readSessionLines(root, key) {
  if (typeof key !== 'string' || !KEY.test(key) || key.includes('..')) throw new Error(`bad session key: ${key}`);
  // US-0096: a key is a journal name (its first harness session), else `<journal>.<hsid>` (a later one).
  // ponytail: split at the last dot, so a harness session id with a dot never resolves; Claude's and opencode's have none.
  const dot = key.lastIndexOf('.');
  const exists = await fs.stat(path.join(root, JOURNAL_DIR, `${key}.jsonl`)).then(
    () => true,
    () => dot === -1
  );
  const name = exists ? `${key}.jsonl` : `${key.slice(0, dot)}.jsonl`;
  const text = await fs.readFile(path.join(root, JOURNAL_DIR, name), 'utf8');
  const parts = [{ hsid: null, lines: [] }];
  let cur = 0;
  for (const line of parseLines(text.slice(0, text.lastIndexOf('\n') + 1), name)) {
    cur = partOf(parts, cur, line, () => ({ lines: [] }));
    parts[cur].lines.push(line);
  }
  const part = exists ? parts[0] : parts.find((p, i) => i > 0 && p.hsid === key.slice(dot + 1));
  if (!part) throw Object.assign(new Error(`no session ${key}`), { code: 'ENOENT' });
  return part.lines;
}

/** The journal objects of one file's text, one at a time (NFR2); a broken line is skipped with a log line. */
function* parseLines(text, name) {
  for (const raw of text.split('\n')) {
    if (!raw) continue;
    let line;
    try {
      line = JSON.parse(raw);
    } catch {
      console.warn(`[free flight] skipped a broken line in ${name}`);
      continue;
    }
    if (isObject(line)) yield line;
  }
}

// US-0081 FR2.1: the line fields kept in memory. Tied to src/shared/turnKind.js (groupTurns and its RULES read name,
// turn, atMs, command, shard, reason) and to listFreeSessions below (path, git.head, git.branch). A rule that reads a
// new field adds it here and in RULE_FIELDS, which the session summary keeps (loop-back 1).
const KEPT_FIELDS = ['name', 'turn', 'atMs', 'command', 'shard', 'reason', 'path'];

/** US-0081 FR2.1: a journal line with only the fields Free flight reads; the rest, such as a long tool output, is dropped. */
export function compactLine(line) {
  const out = {};
  for (const k of KEPT_FIELDS) if (line[k] !== undefined) out[k] = line[k];
  if (isObject(line.git)) out.git = { head: line.git.head, branch: line.git.branch };
  return out;
}

/** US-1503 FR5: the saved titles `{[key]: title}`; a missing or broken file gives {}. */
export async function readTitles(root) {
  try {
    const titles = JSON.parse(await fs.readFile(path.join(root, TITLES_FILE), 'utf8'));
    return isObject(titles) ? Object.fromEntries(Object.entries(titles).filter(([, v]) => typeof v === 'string')) : {};
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[free flight] ${TITLES_FILE} unreadable, no titles: ${err.message}`);
    return {};
  }
}

/** US-1503 FR5: saves a session's title (trimmed); an empty one removes it. A bad key or a non-string title throws. */
export async function writeTitle(root, key, title) {
  if (typeof key !== 'string' || !KEY.test(key) || key.includes('..')) throw new Error(`bad session key: ${key}`);
  if (typeof title !== 'string') throw new Error('a title is text');
  // ponytail: read-modify-write without a lock; two renames at the same instant keep one. Queue per root if that bites.
  const titles = await readTitles(root);
  const text = title.trim().slice(0, 200);
  if (text) titles[key] = text;
  else delete titles[key];
  await fs.mkdir(path.join(root, '.thadeus'), { recursive: true });
  await writeAtomic(path.join(root, TITLES_FILE), JSON.stringify(titles, null, 2) + '\n');
}

/**
 * US-1503 FR4.1, US-0081 FR5, US-1508 FR4.1: whether the last turn in one session's journal is free, so its turn end goes to the free
 * token log. Reads through the same cache as readJournals, so only the bytes the turn added are read; with `indexDir`
 * the index is loaded after a restart. It never writes the index (loop-back 1): only the list saves it, so a turn end
 * does no more file work than the read. No journal for the session gives false.
 */
export async function lastTurnFree(root, harness, sessionId, context = {}) {
  return (await lastTurnBucket(root, harness, sessionId, context)) !== null;
}

/**
 * US-0089 AC3: the token bucket a turn end credits: `stories-<harness>-<sessionId>` when the last turn is free and the
 * session wrote an epic file, `free-<harness>-<sessionId>` when it is free otherwise, else null (lastTurnFree's rules).
 */
export async function lastTurnBucket(root, harness, sessionId, { auditTurns, activeIntent, activeFeature, indexDir } = {}) {
  const key = `${harness}-${sessionId}`;
  const name = `${key}.jsonl`;
  if (!KEY.test(key) || name.includes('..')) return null;
  const cache = await cacheOf(root, indexDir);
  const prev = cache.get(name);
  let entry;
  try {
    entry = await refresh(path.join(root, JOURNAL_DIR, name), name, prev);
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[free flight] ${name} unreadable: ${err.message}`);
    cache.delete(name);
    return null;
  }
  cache.set(name, entry);
  // US-0096: the last turn is in the harness session the journal is on now, which is classified and credited on its own.
  const { summary } = entry.parts[entry.cur];
  const free = classifyTurns(summaryLines(summary), { sessionId, auditTurns, activeIntent, activeFeature }).at(-1)?.kind === 'free'; // US-1508 FR4.1
  if (!free) return null;
  return `${subOfWritten(summary.changed) ?? 'free'}-${partKey(key, entry.parts, entry.cur)}`;
}

/**
 * US-1509 FR6.4, FR8.2: one entry per turn, in turn order, as `{at, prompt, costUsd?}`: `at` its first line's time,
 * `prompt` its shortened prompt (a rebuilt session's) or its slash command, else null. `costUsd` is the growth of the
 * session's free bucket over the readings inside the turn (from its start to the next turn's start); a turn with no
 * reading inside it has no cost, never a guess.
 * ponytail: readings under 30 s apart are merged (tokenReadings.mergeReading), so of two turns ending within 30 s the
 * first shows no cost and the second carries both. A per-turn reading in the token log is the upgrade.
 */
function turnListOf(lines, readings) {
  const firsts = new Map();
  for (const l of lines) if (l.turn != null && !firsts.has(l.turn)) firsts.set(l.turn, l);
  const starts = [...firsts.values()];
  const sorted = [...readings].filter((r) => Number.isFinite(r?.at) && Number.isFinite(r?.usd)).sort((a, b) => a.at - b.at);
  return starts.map((l, i) => {
    const at = Number.isFinite(l.atMs) ? l.atMs : null;
    const entry = { at, prompt: shortPrompt(l.prompt) ?? (typeof l.command === 'string' ? l.command : null) };
    if (at === null) return entry;
    const next = starts.slice(i + 1).find((x) => Number.isFinite(x.atMs))?.atMs ?? Infinity;
    const inside = sorted.filter((r) => r.at >= at && r.at < next).at(-1);
    if (inside) entry.costUsd = inside.usd - (sorted.filter((r) => r.at < at).at(-1)?.usd ?? 0);
    return entry;
  });
}

/**
 * US-1503 FR1.1, FR2.2, FR3.1, FR4.1, FR5: the journal's sessions whose turns are all free (US-1507 FR8: one AI-DLC or
 * Spec Kit turn leaves the session out), as `{key, harness, sessionId, title, startMs, branch, turns, files, commits,
 * cost}`. `title` is the saved title or null (US-1507 NFR2: the view builds the default). `turns` is classifyTurns' result;
 * `files` the paths touched, first touch first; `commits` those between the first and last HEAD, each with its matched
 * pull request or null; `cost` the session's `free-<key>` token total in dollars, or null. `indexDir` goes to
 * readJournals (US-0081 FR3). US-1504 FR6.1, FR6.2, FR5.2: a rebuilt session goes through classifyTurns like any other
 * and carries `rebuilt: true`; `error` is its last failed rebuild from `errors` (`{[key]: message}`), else null.
 * US-1509 FR4.3, FR4.4, FR6.4: `changedFiles` the written paths only (`files` stays for compatibility), `turnList` per
 * turn (turnListOf) with its costs from `readingsOf(bucket)` (the `free-<key>` token log; none gives no turn costs),
 * and `firstPrompt` the first turn's prompt or command, else null. US-0093 AC1: `files` and `changedFiles` also carry
 * the files the session's commits changed, after the written paths, each path once. US-1506 FR3.2: `promotedTo` from
 * `promoted` (promotions.js's record), else null.
 * US-1510 FR1.3, FR2.1–FR2.5: a session that was promoted, or that changed no project file and made no commit, is left
 * out of the list altogether (freeQualification.js decides; see the two rules below the free list).
 */
/**
 * US-0430 FR5.2 (Step 1: one `git log` per session on every reload, 76% of main's time in Free flight): the commits
 * between two commit hashes never change, so each range is asked of git once. A range with a ref that is not a hash
 * (it could move) is asked every time. ponytail: the oldest range is dropped past COMMITS_CAP.
 */
const COMMITS = new Map();
const COMMITS_CAP = 2000;
const GIT_POOL = 8; // US-0430 FR5.3: git processes at once on a first load
const HASH = /^[0-9a-f]{7,64}$/i;
/**
 * US-0093 AC1: a range's commits and the repository-relative files they changed (`git diff --name-only from...to`),
 * so a file a shell command changed and the session committed is listed. No commits asks no diff; a failing diff gives
 * no files, so the list stays as the written paths make it.
 */
async function askRange(root, from, to, exec) {
  const commits = await commitsBetween(root, from, to, { exec });
  if (!commits.length) return { commits, files: [] };
  const files = await committedFiles(root, to, from, { exec }).catch((err) => {
    console.info(`[free flight] no committed files for ${from}..${to}: ${err.message}`);
    return [];
  });
  return { commits, files };
}

async function cachedCommits(root, from, to, exec) {
  if (!HASH.test(from ?? '') || !HASH.test(to ?? '')) return askRange(root, from, to, exec);
  const key = `${root}\0${from}..${to}`;
  if (!COMMITS.has(key)) {
    // an empty answer may be a failed git (commitsBetween logs it and gives []), so it is asked again next time.
    // ponytail: a failed diff beside found commits stays cached as no files until the range drops out past COMMITS_CAP.
    const asked = askRange(root, from, to, exec).then((range) => {
      if (!range.commits.length) COMMITS.delete(key);
      return range;
    });
    COMMITS.set(key, asked);
    if (COMMITS.size > COMMITS_CAP) COMMITS.delete(COMMITS.keys().next().value);
  }
  return COMMITS.get(key);
}

/** US-1507 FR8: the one membership rule, kept as it is (US-1510 FR1.1, FR1.2): every turn must be free, and there must be one. */
const allTurnsFree = (turns) => turns.length > 0 && turns.every((t) => t.kind === 'free');

/** US-1510 FR1.3: a promoted session belongs to the intent or feature it was promoted to, not to Free flight. */
const isPromoted = (promotedTo) => promotedTo !== null;

export async function listFreeSessions(
  root,
  { auditTurns, activeIntent, activeFeature, pulls, titles = {}, promoted = {}, costs = {}, errors = {}, exec, indexDir, readingsOf } = {}
) {
  const free = [];
  for (const s of await readJournals(root, { indexDir })) {
    const turns = classifyTurns(s.lines, { sessionId: s.sessionId, auditTurns, activeIntent, activeFeature });
    if (allTurnsFree(turns)) free.push({ ...s, turns });
  }
  // US-0430 FR5.3: a first load asks git for up to GIT_POOL sessions at once instead of one after the other
  const ranges = new Array(free.length);
  let next = 0;
  const worker = async () => {
    while (next < free.length) {
      const i = next++;
      ranges[i] = await cachedCommits(root, free[i].firstHead, free[i].lastHead, exec);
    }
  };
  await Promise.all(Array.from({ length: Math.min(GIT_POOL, free.length) }, worker));
  const out = [];
  for (const [i, { key, harness, sessionId, lines, files, changedFiles, branch, startMs, rebuilt, turns }] of free.entries()) {
    // US-1506 FR3.1, FR3.2: the intent or feature it was promoted to (promotions.json's `promoted`), else null.
    const promotedTo = promoted[key]?.name ? { framework: promoted[key].framework, name: promoted[key].name } : null;
    // US-1510 FR1.3, FR2.1–FR2.5: a promoted session belongs elsewhere; an incidental one changed no project file and made no commit.
    if (isPromoted(promotedTo) || !qualifiesFreeSession({ turns, changedFiles, commits: ranges[i].commits })) continue;
    const commits = ranges[i].commits.map((c) => ({
      ...c,
      pull: matchPull(pulls, c.subject.match(/US-\d+/gi) ?? [])
    }));
    const sub = subOfWritten(changedFiles); // US-0089 AC2
    // ponytail: turn costs read the session's current bucket only, so turns before its first epic write show no cost.
    const readings = readingsOf
      ? await Promise.resolve(readingsOf(`${sub ?? 'free'}-${key}`)).catch((err) => {
          console.warn(`[free flight] no turn costs for ${key}: ${err.message}`);
          return [];
        })
      : [];
    const turnList = turnListOf(lines, Array.isArray(readings) ? readings : []);
    out.push({
      key,
      harness,
      sessionId,
      title: titles[key] ?? null,
      startMs,
      branch,
      turns,
      sub,
      files: [...new Set([...files, ...ranges[i].files])], // US-0093 AC1: written paths first, then committed ones
      changedFiles: [...new Set([...changedFiles, ...ranges[i].files])],
      turnList,
      firstPrompt: turnList.find((x) => x.prompt)?.prompt ?? null,
      commits,
      cost: costOf(costs, key), // US-0089 AC3: a stories session's turns before its epic write stayed in free-
      rebuilt,
      error: errors[key] ?? null,
      // US-1506 FR3.1, FR3.2: always null here, since a promoted session left the list above (US-1510 FR1.3)
      promotedTo
    });
  }
  return out;
}
