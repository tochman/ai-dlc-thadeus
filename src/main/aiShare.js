// US-1306: the AI share of delivered code. Reads merged pull requests from local git and agent writes from Claude Code
// transcripts and opencode, classes each changed file as agent, hand or mixed, and caches the result in `.thadeus/`.
// Read-only towards `aidlc/` and git (NFR1); the caller checks the opt-in setting first (FR1, NFR2).
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { insideDir } from './contextSize.js';
import { writeAtomic } from './fileWrite.js';
import { catFileBatch, mergedPrLog } from './git.js';
import { prShare, spanOf } from './parsers/aiShare.js';
import { opencodeActivityEvents } from './opencodeActivity.js';
import { readJsonSafe, resolveInRoot } from './projectAccess.js';

export const CACHE_PATH = '.thadeus/ai-share.json';
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const record = (v) => {
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  return isPlainObject(v) ? v : null;
};
const texts = (content, newString) => ({
  ...(typeof content === 'string' ? { content } : {}),
  ...(typeof newString === 'string' ? { newString } : {})
});

// `src/{old.js => new.js}` and `old.js => new.js` are numstat's renames; the new path is the one in the merge commit.
const renamed = (p) =>
  p
    .replace(/\{[^{}]* => ([^{}]*)\}/, '$1')
    .replace(/^.* => /, '')
    .replace(/\/{2,}/g, '/');

/**
 * US-1306 FR2: the merged PRs in mergedPrLog's text, newest first. A PR is a first-parent commit whose subject holds
 * `(#NN)`; its story is the subject's `US-NNNN`. Each file's lines are added plus deleted; a binary file counts 0.
 * US-1307 FR1.2: `author` is the squash commit's author e-mail and name (A1).
 */
export function parseMergedPrs(text) {
  if (typeof text !== 'string') return [];
  const prs = [];
  for (const block of text.split('\0')) {
    const [head, ...rest] = block.split('\n');
    const [sha, iso, email, name, ...words] = head.split('\t');
    const subject = words.join('\t');
    const pr = subject.match(/\(#(\d+)\)/);
    const mergedAt = Date.parse(iso);
    if (!sha || !pr || !Number.isFinite(mergedAt)) continue;
    const files = [];
    for (const line of rest) {
      const m = line.match(/^(-|\d+)\t(-|\d+)\t(.+)$/);
      if (!m) continue;
      const text = m[1] !== '-';
      files.push({ path: renamed(m[3]), lines: text ? Number(m[1]) + Number(m[2]) : 0, text });
    }
    prs.push({ sha, mergedAt, subject, pr: Number(pr[1]), story: subject.match(/\b(US-\d{4})\b/)?.[1] ?? null, author: { email, name }, files });
  }
  return prs;
}

/**
 * US-1306 FR4, NFR3: each `{sha, path}` file's text at that commit, from one cat-file batch; a Map keyed `sha:path`
 * without the missing ones. Null when git fails.
 * ponytail: the batch output arrives as a UTF-8 string, so a file that is not UTF-8 shifts the byte sizes; reading
 * stops at the first header that does not fit. Ask exec for a Buffer if that shows.
 */
export async function blobsAt(root, specs, { exec } = {}) {
  const out = await catFileBatch(
    root,
    specs.map((s) => `${s.sha}:${s.path}`),
    { exec }
  );
  if (out == null) return null;
  const buf = Buffer.from(out, 'utf8');
  const blobs = new Map();
  let at = 0;
  for (const s of specs) {
    const nl = buf.indexOf(10, at);
    if (nl < 0) break;
    const head = buf.toString('utf8', at, nl);
    at = nl + 1;
    const m = head.match(/^\S+ (\w+) (\d+)$/);
    if (!m) continue; // `<name> missing`: no content follows
    const size = Number(m[2]);
    if (at + size > buf.length) break;
    if (m[1] === 'blob') blobs.set(`${s.sha}:${s.path}`, buf.toString('utf8', at, at + size));
    at += size + 1;
  }
  return blobs;
}

const CLAUDE_WRITE_TOOLS = {
  Write: (i) => [i.file_path, i.content, undefined],
  Edit: (i) => [i.file_path, undefined, i.new_string],
  MultiEdit: (i) => [i.file_path, undefined, Array.isArray(i.edits) ? i.edits.at(-1)?.new_string : undefined],
  NotebookEdit: (i) => [i.notebook_path, undefined, i.new_source]
};

/**
 * FR3: an absolute file's path in the project, relative to the root, else to the session folder (a worktree beside
 * the root). Anything else is outside and gives null.
 * ponytail: a worktree under `.claude/worktrees/<name>/` or `.worktrees/<name>/` is stripped by name; other layouts
 * inside the root keep their folder prefix and read as hand.
 */
function projectPath(file, cwd, root) {
  if (typeof file !== 'string' || !path.posix.isAbsolute(file)) return null;
  const abs = path.posix.normalize(file);
  for (const base of [root, cwd]) {
    if (typeof base !== 'string' || !path.posix.isAbsolute(base)) continue;
    const rel = path.posix.relative(base, abs);
    if (rel && rel !== '..' && !rel.startsWith('../')) return rel.replace(/^(?:\.claude\/worktrees|\.worktrees)\/[^/]+\//, '');
  }
  return null;
}

/**
 * US-1306 FR3: the agent writes in one Claude Code transcript (JSON lines): Write, Edit, MultiEdit and NotebookEdit
 * with project-relative file, time, model and the written text; the session spans every row with a time. Broken lines
 * and paths outside the project are skipped.
 */
export function claudeWrites(text, root) {
  const writes = [];
  let firstMs = null;
  let lastMs = null;
  for (const line of String(text ?? '').split('\n')) {
    if (!line.trim()) continue;
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const atMs = Date.parse(row?.timestamp);
    if (!Number.isFinite(atMs)) continue;
    firstMs = firstMs == null ? atMs : Math.min(firstMs, atMs);
    lastMs = lastMs == null ? atMs : Math.max(lastMs, atMs);
    const content = row.message?.content;
    if (row.type !== 'assistant' || !Array.isArray(content)) continue;
    const model = typeof row.message.model === 'string' ? row.message.model : 'unknown';
    for (const block of content) {
      if (block?.type !== 'tool_use' || !Object.hasOwn(CLAUDE_WRITE_TOOLS, block.name) || !isPlainObject(block.input)) continue;
      const [file, full, newString] = CLAUDE_WRITE_TOOLS[block.name](block.input);
      const rel = projectPath(file, row.cwd, root);
      if (rel) writes.push({ path: rel, atMs, model, harness: 'claude', ...texts(full, newString) });
    }
  }
  return { writes, firstMs, lastMs };
}

/**
 * US-1306 FR3: the Claude Code sessions of this project and its worktrees: transcripts in `projectsDir` folders named
 * like the root (Claude Code's encoding), changed at or after `sinceMs`. A missing folder gives [].
 * ponytail: the folder name is matched as a prefix, so a sibling project named `<root>-x` is read too; its paths fall
 * outside the root and drop out unless a session folder holds the same relative path.
 */
export async function readClaudeSessions(root, projectsDir, sinceMs = 0) {
  const enc = root.replace(/[^a-zA-Z0-9]/g, '-');
  let dirs;
  try {
    dirs = await fs.readdir(projectsDir, { withFileTypes: true });
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn('Kunde inte läsa Claude Codes sessioner för AI-andelen:', err.message);
    return [];
  }
  const sessions = [];
  for (const d of dirs) {
    if (!d.isDirectory() || (d.name !== enc && !d.name.startsWith(`${enc}-`))) continue;
    const dir = path.join(projectsDir, d.name);
    for (const name of await fs.readdir(dir).catch(() => [])) {
      const abs = name.endsWith('.jsonl') && insideDir(path.join(dir, name), projectsDir);
      if (!abs) continue;
      try {
        if ((await fs.stat(abs)).mtimeMs < sinceMs) continue;
        const session = claudeWrites(await fs.readFile(abs, 'utf8'), root);
        if (session.firstMs != null) sessions.push(session);
      } catch (err) {
        console.warn(`Kunde inte läsa ${name} för AI-andelen:`, err.message);
      }
    }
  }
  return sessions;
}

/**
 * US-1306 FR3: opencode sessions from its activity records (readOpencodeActivityRecords): each `toolEnd` with a write
 * path is a write, its text found by tool call id, its model the latest of `messages` (readOpencodeMessages) at or
 * before it. Sessions span all their events.
 */
export function opencodeWrites({ records, messages = [] } = {}, root) {
  const inputs = new Map();
  for (const part of records?.parts ?? []) {
    const data = record(part?.data);
    const input = record(record(data?.state)?.input);
    if (input) inputs.set(typeof data.callID === 'string' ? data.callID : part.id, input);
  }
  for (const message of records?.messages ?? []) {
    const content = record(message?.data)?.content;
    for (const item of Array.isArray(content) ? content : []) {
      const input = record(record(item?.state)?.input);
      if (input && typeof item.id === 'string') inputs.set(item.id, input);
    }
  }
  const byTime = messages.filter((m) => Number.isFinite(m?.at)).sort((a, b) => a.at - b.at);
  const modelAt = (ms) => byTime.findLast((m) => m.at <= ms)?.model ?? 'unknown';
  const sessions = new Map();
  for (const e of opencodeActivityEvents(records ?? {}, root)) {
    let s = sessions.get(e.sessionId);
    if (!s) sessions.set(e.sessionId, (s = { writes: [], firstMs: e.atMs, lastMs: e.atMs }));
    s.firstMs = Math.min(s.firstMs, e.atMs);
    s.lastMs = Math.max(s.lastMs, e.atMs);
    if (e.name !== 'toolEnd') continue;
    const input = inputs.get(e.toolId) ?? {};
    for (const p of e.paths ?? []) {
      if (p.kind !== 'write' || p.outside || p.path === '.') continue;
      s.writes.push({ path: p.path, atMs: e.atMs, model: modelAt(e.atMs), harness: 'opencode', ...texts(input.content, input.newString) });
    }
  }
  return [...sessions.values()];
}

/** US-1306 FR7: the cached PR results keyed by merge sha; a missing file gives {}, a broken one is logged and gives {}. */
export async function readCache(root) {
  const res = await readJsonSafe(root, CACHE_PATH);
  if (res.ok && isPlainObject(res.value)) {
    const kept = Object.fromEntries(Object.entries(res.value).filter(([sha, v]) => isPlainObject(v) && v.sha === sha));
    if (Object.keys(kept).length < Object.keys(res.value).length) console.warn(`${CACHE_PATH}: ogiltiga rader hoppades över`);
    return kept;
  }
  if (!res.missing) console.warn(`${CACHE_PATH} kunde inte läsas, AI-andelen räknas om:`, res.ok ? 'inget objekt' : res.error);
  return {};
}

/** US-1306 FR7, NFR1: writes the cache atomically under `.thadeus/`; a `.thadeus` leading out of the root is refused. */
export async function writeCache(root, cache) {
  await fs.mkdir(path.join(root, path.dirname(CACHE_PATH)), { recursive: true });
  const abs = path.join(await resolveInRoot(root, path.dirname(CACHE_PATH)), path.basename(CACHE_PATH));
  await writeAtomic(abs, Buffer.from(`${JSON.stringify(cache)}\n`, 'utf8'));
}

/**
 * US-1306 FR2–FR5, FR7, NFR3, NFR5: every merged PR's split, newest first. Cached PRs are taken as they are; only PRs
 * merged since are worked out, with one transcript read, one opencode read and one cat-file batch for all of them,
 * then the cache is written. A failed git log gives the cached PRs; a failed read leaves its PRs as no evidence.
 * @param {{root: string, projectsDir: string, storyStarts?: Record<string, number[]>, loadOpencode?: () => Promise<object|null>, exec?: Function}} opts
 */
export async function loadAiShare({ root, projectsDir, storyStarts = {}, loadOpencode = async () => null, exec }) {
  const cache = await readCache(root);
  const log = await mergedPrLog(root, { exec });
  if (log == null) return { prs: Object.values(cache).sort((a, b) => b.mergedAt - a.mergedAt) };
  const prs = parseMergedPrs(log);
  const fresh = prs.filter((p) => !cache[p.sha]);
  if (fresh.length) {
    const spans = new Map(fresh.map((p) => [p.sha, spanOf(p.mergedAt, storyStarts[p.story] ?? [])]));
    const since = Math.min(...[...spans.values()].map((s) => s.fromMs));
    let opencode = [];
    try {
      const data = await loadOpencode();
      if (data) opencode = opencodeWrites(data, root);
    } catch (err) {
      console.warn('Kunde inte läsa opencode för AI-andelen:', err.message);
    }
    const sessions = [...(await readClaudeSessions(root, projectsDir, since)), ...opencode];
    const written = new Set(sessions.flatMap((s) => s.writes.map((w) => w.path)));
    const specs = fresh.flatMap((p) => p.files.filter((f) => f.text && written.has(f.path)).map((f) => ({ sha: p.sha, path: f.path })));
    const blobs = await blobsAt(root, specs, { exec });
    for (const p of fresh) cache[p.sha] = prShare(p, sessions, blobs, spans.get(p.sha));
    await writeCache(root, cache);
  }
  // US-1307 FR1.2: the author from this parse, so PRs cached before it carry one too.
  return { prs: prs.map((p) => ({ ...cache[p.sha], author: p.author })) };
}
