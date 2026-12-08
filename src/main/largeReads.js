// US-0216: the large files an intent's main session read in full, from its Claude Code transcripts (FR1). Only `Read`
// calls without `offset` or `limit` count (FR1.2), measured from their own result so a file changed since still counts
// as read (FR1.3); subagent rows are skipped (FR2.3). Read-only (NFR1), only inside ~/.claude/projects (NFR2).
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { insideDir } from './contextSize.js';
import { stageWindows, transcriptFiles } from './tokenHistory.js';

/** US-0216 FR1.4: a file is large above this many lines. Fixed in code; US-0217 may make it a setting. */
export const LARGE_LINES = 350;

const blocksOf = (row) => (Array.isArray(row?.message?.content) ? row.message.content : []);
const textOfResult = (content) =>
  typeof content === 'string'
    ? content
    : Array.isArray(content)
      ? content
          .filter((b) => b?.type === 'text')
          .map((b) => b.text)
          .join('\n')
      : '';

/** US-0216 FR1.3: lines and bytes of a read's result, from its own record, else from the result text without line numbers. */
function measure(block, record) {
  const file = record?.file;
  if (file && typeof file.content === 'string') {
    const lines = Number.isFinite(file.totalLines) ? file.totalLines : file.numLines;
    return { lines: Number.isFinite(lines) ? lines : file.content.split('\n').length, bytes: Buffer.byteLength(file.content) };
  }
  const text = textOfResult(block.content)
    .split('\n')
    .map((l) => l.replace(/^\s*\d+[\t→]/, ''))
    .join('\n');
  return { lines: text.split('\n').length, bytes: Buffer.byteLength(text) };
}

/** One transcript line into `asks` (tool_use id -> full read) and `results` (tool_use id -> size). A broken line is skipped. */
function addLine(asks, results, line) {
  let row;
  try {
    row = JSON.parse(line);
  } catch {
    return;
  }
  if (!row || row.isSidechain) return; // FR2.3: the main session only
  const at = Date.parse(row.timestamp);
  for (const b of blocksOf(row)) {
    if (row.type === 'assistant' && b?.type === 'tool_use' && b.name === 'Read' && Number.isFinite(at)) {
      const input = b.input ?? {};
      if (typeof input.file_path === 'string' && input.offset == null && input.limit == null) asks.set(b.id, { path: input.file_path, at });
    } else if (row.type === 'user' && b?.type === 'tool_result' && !b.is_error) {
      results.set(b.tool_use_id, measure(b, row.toolUseResult));
    }
  }
}

/** US-0216 FR1.1, NFR2: one transcript's full reads with their sizes, read line by line; null when outside or unreadable. */
async function readTranscriptReads(file, allowedDir) {
  const abs = insideDir(file, allowedDir);
  if (!abs) return null;
  try {
    const fh = await fs.open(abs, 'r');
    const asks = new Map();
    const results = new Map();
    for await (const line of fh.readLines()) addLine(asks, results, line); // the stream closes the file at its end or error
    return [...asks].filter(([id]) => results.has(id)).map(([id, ask]) => ({ ...ask, ...results.get(id) })); // no result: not counted
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn('[large reads] transcript read failed:', err.code ?? err.message);
    return null;
  }
}

// US-0216 FR2.5, FR3.2: a finished intent's list per project root and intent while the app runs; a live one is read anew.
// ponytail: never evicted, as tokenHistory's rebuilds; an LRU if many hundreds are opened in one run.
const finished = new Map();

/**
 * US-0216 FR1–FR4: the intent's large full reads, grouped by file, largest estimated tokens first. For a live intent
 * the last stage window stays open to now, so new reads show (FR3.2).
 * @param {{root: string, dirName: string, uuid: string|null, ledger: object|null, events: object[], projectsDir: string, live: boolean}} args
 * @returns {Promise<{state: 'noTranscripts'|'none'|'ok', rows: {path: string, shown: string, reads: number, tokens: number}[]}>}
 */
export async function loadLargeReads({ root, dirName, uuid, ledger, events, projectsDir, live }) {
  const key = `${root}\0${dirName}`;
  if (!live && finished.has(key)) return finished.get(key);

  const read = await Promise.all(transcriptFiles(ledger, uuid).map((f) => readTranscriptReads(f, projectsDir)));
  let result;
  if (!read.some(Boolean)) result = { state: 'noTranscripts', rows: [] };
  else {
    const windows = stageWindows(live ? [...events, { event: 'NOW', timeMs: Date.now() }] : events);
    const byPath = new Map();
    for (const r of read.flat()) {
      if (!r || r.lines <= LARGE_LINES || !windows.some((w) => r.at >= w.start && r.at <= w.end)) continue;
      const row = byPath.get(r.path) ?? { path: r.path, shown: r.path, reads: 0, tokens: 0 };
      const inside = insideDir(r.path, root);
      if (inside) row.shown = path.relative(path.resolve(root), inside);
      row.reads += 1;
      row.tokens += Math.round(r.bytes / 4); // FR2.1: the estimate, per read as it was read
      byPath.set(r.path, row);
    }
    const rows = [...byPath.values()].sort((a, b) => b.tokens - a.tokens);
    result = { state: rows.length ? 'ok' : 'none', rows };
  }
  if (!live) finished.set(key, result);
  return result;
}
