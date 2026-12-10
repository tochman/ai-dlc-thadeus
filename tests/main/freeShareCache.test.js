// US-1506 NFR2, FR4.1 (loop-back 1): the free share's per-journal turn cache. A journal is read once and its turns kept
// until its size or modified time changes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs, { promises as fsp } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cachedTurns } from '../../src/main/freeShareCache.js';

const JOURNAL = '.thadeus/journal';
const turnLines = (start) =>
  [
    { name: 'prompt', turn: 1, atMs: start },
    { name: 'stop', turn: 1, atMs: start + 4000 }
  ]
    .map((l) => JSON.stringify(l))
    .join('\n') + '\n';

let root;
let reads;
const write = (key, text) => fs.writeFileSync(path.join(root, JOURNAL, `${key}.jsonl`), text);
const journal = (key) => ({ key, sessionId: key.slice(key.indexOf('-') + 1) });
const readsOf = (key) => reads.mock.calls.filter(([file]) => String(file).endsWith(`${key}.jsonl`)).length;
const idx = () => ({ indexDir: path.join(root, 'index') }); // US-0094: the cache between calls is the saved index

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'free-share-cache-'));
  fs.mkdirSync(path.join(root, JOURNAL), { recursive: true });
  reads = vi.spyOn(fsp, 'readFile');
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(root, { recursive: true, force: true });
});

describe('cachedTurns (US-1506 NFR2, FR4.1)', () => {
  it('reads a journal once and gives the same turns from the cache on a second call', async () => {
    write('claude-s1', turnLines(1000));
    const first = await cachedTurns(root, [journal('claude-s1')], {}, 10000, idx());
    const second = await cachedTurns(root, [journal('claude-s1')], {}, 10000, idx());
    expect(first).toEqual([{ kind: 'free', start: 1000, workingMs: 4000, cost: 0 }]);
    expect(second).toEqual(first);
    expect(readsOf('claude-s1')).toBe(1);
  });

  it('reads it again when its size or modified time changes', async () => {
    write('claude-s1', turnLines(1000));
    await cachedTurns(root, [journal('claude-s1')], {}, 10000, idx());
    write('claude-s1', turnLines(2000) + turnLines(2000).replace(/"turn":1/g, '"turn":2'));
    const grown = await cachedTurns(root, [journal('claude-s1')], {}, 10000, idx());
    expect(grown.map((t) => t.start)).toEqual([2000, 2000]);
    const file = path.join(root, JOURNAL, 'claude-s1.jsonl');
    fs.utimesSync(file, new Date(), new Date(Date.now() + 60000));
    await cachedTurns(root, [journal('claude-s1')], {}, 10000, idx());
    expect(readsOf('claude-s1')).toBe(3);
  });

  it('reads a new journal and drops the turns of a removed one', async () => {
    write('claude-s1', turnLines(1000));
    await cachedTurns(root, [journal('claude-s1')], {}, 10000, idx());
    write('claude-s2', turnLines(5000));
    const both = await cachedTurns(root, [journal('claude-s1'), journal('claude-s2')], {}, 10000, idx());
    expect(both.map((t) => t.start)).toEqual([1000, 5000]);
    expect(readsOf('claude-s2')).toBe(1);
    const left = await cachedTurns(root, [journal('claude-s2')], {}, 10000, idx());
    expect(left.map((t) => t.start)).toEqual([5000]);
    // s1 was dropped: listing it again reads it again
    await cachedTurns(root, [journal('claude-s1'), journal('claude-s2')], {}, 10000, idx());
    expect(readsOf('claude-s1')).toBe(2);
  });

  it('gives [] for a journal it cannot read and does not cache it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await cachedTurns(root, [journal('claude-gone')], {}, 10000)).toEqual([]);
    write('claude-gone', turnLines(3000));
    expect((await cachedTurns(root, [journal('claude-gone')], {}, 10000)).map((t) => t.start)).toEqual([3000]);
  });

  it('US-0094: without an index it holds no turns in memory between calls', async () => {
    const file = path.join(root, JOURNAL, 'claude-s1.jsonl');
    const old = new Date(2026, 0, 1);
    write('claude-s1', turnLines(1000));
    fs.utimesSync(file, old, old);
    expect((await cachedTurns(root, [journal('claude-s1')], {}, 10000)).map((t) => t.start)).toEqual([1000]);
    write('claude-s1', turnLines(2000)); // same size
    fs.utimesSync(file, old, old); // same modified time
    expect((await cachedTurns(root, [journal('claude-s1')], {}, 10000)).map((t) => t.start)).toEqual([2000]);
  });

  it('keeps one cache per project root', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    write('claude-s1', turnLines(1000));
    const other = fs.mkdtempSync(path.join(os.tmpdir(), 'free-share-cache-'));
    try {
      expect(await cachedTurns(other, [journal('claude-s1')], {}, 10000)).toEqual([]);
      expect(await cachedTurns(root, [journal('claude-s1')], {}, 10000)).toHaveLength(1);
    } finally {
      fs.rmSync(other, { recursive: true, force: true });
    }
  });
});

// US-1506 NFR2 (loop-back 2): the turns are saved to an index outside the repository, so the first load after a restart
// reads no unchanged journal. A restart is a fresh module (vi.resetModules), so its memory cache is empty.
describe('cachedTurns with a saved index (US-1506 NFR2)', () => {
  let indexDir;
  const restarted = async () => {
    vi.resetModules();
    return (await import('../../src/main/freeShareCache.js')).cachedTurns;
  };
  const indexOf = () => {
    const [name] = fs.readdirSync(indexDir);
    return { file: path.join(indexDir, name), saved: JSON.parse(fs.readFileSync(path.join(indexDir, name), 'utf8')) };
  };

  beforeEach(() => {
    indexDir = fs.mkdtempSync(path.join(os.tmpdir(), 'free-share-index-'));
  });
  afterEach(() => fs.rmSync(indexDir, { recursive: true, force: true }));

  it('gives the same turns after a restart from the index, without reading the journal', async () => {
    write('claude-s1', turnLines(1000));
    const before = await (await restarted())(root, [journal('claude-s1')], {}, 10000, { indexDir });
    const after = await (await restarted())(root, [journal('claude-s1')], {}, 10000, { indexDir });
    expect(after).toEqual(before);
    expect(after).toHaveLength(1);
    expect(readsOf('claude-s1')).toBe(1);
  });

  it('names the index by a hash of the root, apart from the list index, with a version', async () => {
    write('claude-s1', turnLines(1000));
    await (
      await restarted()
    )(root, [journal('claude-s1')], {}, 10000, { indexDir });
    const { file, saved } = indexOf();
    expect(path.basename(file)).toMatch(/^share-[0-9a-f]{40}\.json$/);
    expect(saved.version).toEqual(expect.any(Number));
    expect(saved.files['claude-s1'].turns).toHaveLength(1);
  });

  it('parses a changed journal again after a restart and updates the index', async () => {
    write('claude-s1', turnLines(1000));
    await (
      await restarted()
    )(root, [journal('claude-s1')], {}, 10000, { indexDir });
    write('claude-s1', turnLines(2000) + turnLines(2000).replace(/"turn":1/g, '"turn":2'));
    const grown = await (await restarted())(root, [journal('claude-s1')], {}, 10000, { indexDir });
    expect(grown).toHaveLength(2);
    expect(readsOf('claude-s1')).toBe(2);
    expect(indexOf().saved.files['claude-s1'].turns).toHaveLength(2);
  });

  it('drops a removed journal from the index', async () => {
    write('claude-s1', turnLines(1000));
    write('claude-s2', turnLines(5000));
    await (
      await restarted()
    )(root, [journal('claude-s1'), journal('claude-s2')], {}, 10000, { indexDir });
    await (
      await restarted()
    )(root, [journal('claude-s2')], {}, 10000, { indexDir });
    expect(Object.keys(indexOf().saved.files)).toEqual(['claude-s2']);
  });

  it.each([
    ['broken', () => '{not json'],
    ['older-version', (saved) => JSON.stringify({ ...saved, version: saved.version - 1 })]
  ])('ignores a %s index and rebuilds it', async (_label, spoil) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    write('claude-s1', turnLines(1000));
    await (
      await restarted()
    )(root, [journal('claude-s1')], {}, 10000, { indexDir });
    const { file, saved } = indexOf();
    fs.writeFileSync(file, spoil(saved));
    const turns = await (await restarted())(root, [journal('claude-s1')], {}, 10000, { indexDir });
    expect(turns).toHaveLength(1);
    expect(readsOf('claude-s1')).toBe(2);
    expect(indexOf().saved).toEqual(saved);
  });

  it('logs a failed index write and still gives the turns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    write('claude-s1', turnLines(1000));
    const blocked = path.join(indexDir, 'a-file');
    fs.writeFileSync(blocked, '');
    const turns = await (await restarted())(root, [journal('claude-s1')], {}, 10000, { indexDir: blocked });
    expect(turns).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('index not saved'));
  });
});
