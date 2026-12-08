// US-0216: the large full reads of an intent's main session, from its Claude Code transcripts. Full reads only (FR1.2),
// above 350 lines (FR1.3, FR1.4), grouped by file (FR1.5), costed and sorted (FR2.1, FR2.2), only main-session rows
// (FR2.3), no transcripts (FR4.1), safe paths (NFR2) and the cache for finished intents (FR2.5, FR3.2). Files go in a
// temp folder made per test, with a fake Claude Code projects folder.
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LARGE_LINES, loadLargeReads } from '../../src/main/largeReads.js';

const T0 = Date.parse('2026-12-08T06:00:00.000Z');
const UUID = 'u-216';
const EVENTS = [
  { event: 'WORKFLOW_STARTED', timeMs: T0, fields: {} },
  { event: 'STAGE_STARTED', timeMs: T0 + 1000, fields: {} },
  { event: 'STAGE_COMPLETED', timeMs: T0 + 600_000, fields: {} }
];
const textOf = (lines) => Array.from({ length: lines }, (_, i) => `line ${i + 1}`).join('\n');
const tokensOf = (lines) => Math.round(Buffer.byteLength(textOf(lines)) / 4);

let tmp;
let projectsDir;
let root;
let dir = 0;
beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'large-reads-'));
  projectsDir = path.join(tmp, 'claude-projects');
  root = path.join(tmp, 'project');
  await fs.mkdir(path.join(projectsDir, 'proj'), { recursive: true });
  await fs.mkdir(root, { recursive: true });
  dir += 1; // a fresh intent name per test, so the finished-intent cache never carries over
});
afterEach(() => fs.rm(tmp, { recursive: true, force: true }));

/** An assistant row asking for one Read, and the user row with its result (unless `result: false`). */
function read(id, file, lines, { at = T0 + 2000, input = {}, result = true, sidechain = false, record = true } = {}) {
  const ask = {
    type: 'assistant',
    isSidechain: sidechain,
    timestamp: new Date(at).toISOString(),
    message: { id: `m-${id}`, content: [{ type: 'tool_use', id, name: 'Read', input: { file_path: file, ...input } }] }
  };
  if (!result) return [JSON.stringify(ask)];
  const content = textOf(lines);
  const answer = {
    type: 'user',
    isSidechain: sidechain,
    timestamp: new Date(at + 10).toISOString(),
    message: {
      content: [
        {
          type: 'tool_result',
          tool_use_id: id,
          content: content
            .split('\n')
            .map((l, i) => `${i + 1}\t${l}`)
            .join('\n')
        }
      ]
    },
    ...(record ? { toolUseResult: { type: 'text', file: { filePath: file, content, numLines: lines, startLine: 1, totalLines: lines } } } : {})
  };
  return [JSON.stringify(ask), JSON.stringify(answer)];
}
async function transcript(name, rows) {
  const file = path.join(projectsDir, 'proj', name);
  await fs.writeFile(file, rows.flat().join('\n') + '\n');
  return file;
}
const ledgerOf = (files) => ({ workflows: { [`intent:${UUID}`]: { sessions: Object.fromEntries(files.map((f) => [`transcript:${f}`, { totals: {} }])) } } });
const load = (files, extra = {}) =>
  loadLargeReads({ root, dirName: `d${dir}`, uuid: UUID, ledger: ledgerOf(files), events: EVENTS, projectsDir, live: false, ...extra });

describe('loadLargeReads (US-0216)', () => {
  it('counts a full read and leaves out reads with an offset or a limit (FR1.1, FR1.2)', async () => {
    const big = path.join(root, 'src', 'big.js');
    const file = await transcript('a.jsonl', [
      read('t1', big, 400),
      read('t2', big, 400, { input: { offset: 10 } }),
      read('t3', big, 400, { input: { limit: 50 } })
    ]);
    expect(await load([file])).toEqual({ state: 'ok', rows: [{ path: big, shown: 'src/big.js', reads: 1, tokens: tokensOf(400) }] });
  });

  it(`leaves out a file of ${LARGE_LINES} lines and lists one of ${LARGE_LINES + 1} (FR1.3, FR1.4)`, async () => {
    expect(LARGE_LINES).toBe(350);
    const file = await transcript('b.jsonl', [read('t1', path.join(root, 'small.md'), 350), read('t2', path.join(root, 'large.md'), 351)]);
    const res = await load([file]);
    expect(res.rows.map((r) => r.shown)).toEqual(['large.md']);
  });

  it('leaves out a read with no result, and one outside the stage windows or by a subagent (FR1.3, FR2.3)', async () => {
    const file = await transcript('c.jsonl', [
      read('t1', path.join(root, 'cut.js'), 500, { result: false }),
      read('t2', path.join(root, 'late.js'), 500, { at: T0 + 700_000 }),
      read('t3', path.join(root, 'side.js'), 500, { sidechain: true })
    ]);
    expect(await load([file])).toEqual({ state: 'none', rows: [] });
  });

  it('groups reads of one file, costs them as bytes / 4 per read, and sorts the largest first (FR1.5, FR2.1, FR2.2)', async () => {
    const a = path.join(root, 'a.js');
    const b = path.join(root, 'b.js');
    const file = await transcript('d.jsonl', [read('t1', a, 400), read('t2', b, 1000), read('t3', a, 400), read('t4', a, 400)]);
    expect((await load([file])).rows).toEqual([
      { path: a, shown: 'a.js', reads: 3, tokens: tokensOf(400) * 3 },
      { path: b, shown: 'b.js', reads: 1, tokens: tokensOf(1000) }
    ]);
  });

  it('measures from the tool result text when the read record is missing, and shows a path outside the project in full (FR1.3, FR1.5)', async () => {
    const outside = path.join(tmp, 'elsewhere', 'notes.md');
    const file = await transcript('e.jsonl', [read('t1', outside, 360, { record: false })]);
    expect((await load([file])).rows).toEqual([{ path: outside, shown: outside, reads: 1, tokens: tokensOf(360) }]);
  });

  it('says noTranscripts when every transcript is missing or outside the projects folder (FR4.1, NFR2)', async () => {
    const elsewhere = path.join(tmp, 'outside.jsonl');
    await fs.writeFile(elsewhere, read('t1', path.join(root, 'x.js'), 500).join('\n'));
    expect(await load([path.join(projectsDir, 'proj', 'gone.jsonl'), elsewhere])).toEqual({ state: 'noTranscripts', rows: [] });
    expect(await loadLargeReads({ root, dirName: 'none', uuid: null, ledger: null, events: [], projectsDir, live: false })).toEqual({
      state: 'noTranscripts',
      rows: []
    });
  });

  it('skips an unreadable transcript with a warning, never a crash (NFR2)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const asDir = path.join(projectsDir, 'proj', 'dir.jsonl');
    await fs.mkdir(asDir);
    const file = await transcript('f.jsonl', [read('t1', path.join(root, 'ok.js'), 400)]);
    expect((await load([asDir, file])).rows.map((r) => r.shown)).toEqual(['ok.js']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('reads a finished intent once and a live one on every call, with its last window open to now (FR2.5, FR3.2)', async () => {
    const file = await transcript('g.jsonl', [read('t1', path.join(root, 'a.js'), 400)]);
    const first = await load([file]);
    await fs.appendFile(file, read('t2', path.join(root, 'a.js'), 400).join('\n') + '\n');
    expect(await load([file])).toBe(first);

    const now = Date.now();
    const liveEvents = [{ event: 'STAGE_STARTED', timeMs: now - 2000, fields: {} }]; // the stage started, nothing closed it yet
    await fs.appendFile(file, read('t3', path.join(root, 'new.js'), 400, { at: now - 1000 }).join('\n') + '\n');
    const live = await load([file], { dirName: `live${dir}`, events: liveEvents, live: true });
    expect(live.rows.map((r) => r.shown)).toEqual(['new.js']); // only the read inside the still-open window
    await fs.appendFile(file, read('t4', path.join(root, 'new.js'), 400, { at: now - 500 }).join('\n') + '\n');
    expect((await load([file], { dirName: `live${dir}`, events: liveEvents, live: true })).rows[0].reads).toBe(2);
  });
});
