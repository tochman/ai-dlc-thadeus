// US-0428: a cost refresh parses only what was appended to an audit shard since the last one (splitFinished, the cache
// in loadAuditEvents), and gives the same timeline as parsing every shard in full.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import vm from 'node:vm';
import { openRoot } from '../../src/main/projectAccess.js';
import { clearAuditCache, loadAuditEvents } from '../../src/main/projectService.js';
import { categoryOf, mergeAudits, parseAudit, parseAuditFrom, splitFinished } from '../../src/main/parsers/audit.js';

const block = (title, ts, extra = '') => `## ${title}\n**Timestamp**: ${ts}\n**Event**: STAGE_STARTED\n${extra}`;
const A = block('A', '2026-12-08T07:00:00Z');
const B = block('B', '2026-12-08T07:01:00Z');
const C = block('C', '2026-12-08T07:02:00Z');

describe('splitFinished and parseAuditFrom (US-0428)', () => {
  it('splits at the last separator, and parsing head then tail equals parsing the whole text', () => {
    const text = `${A}\n---\n${B}\n---\n${C}`;
    const { head, tail } = splitFinished(text);
    expect(head + tail).toBe(text);
    expect(tail.startsWith('---')).toBe(true);
    const first = parseAuditFrom(head, 's.md', 0);
    expect([...first, ...parseAuditFrom(tail, 's.md', first.length)]).toEqual(parseAudit(text, 's.md'));
  });

  it('keeps everything in the tail when there is no separator yet', () => {
    expect(splitFinished(A)).toEqual({ head: '', tail: A });
  });
});

describe('loadAuditEvents with its shard cache (US-0428)', () => {
  const base = 'aidlc/spaces/default/intents/261208-x';
  let root;
  let shard;
  const full = async () => {
    const text = await fs.readFile(shard, 'utf8');
    return mergeAudits([{ source: 'm.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event, e.title) }));
  };

  beforeEach(async () => {
    const dir = path.join(process.cwd(), 'tests/.tmp');
    await fs.mkdir(dir, { recursive: true });
    root = await openRoot(await fs.mkdtemp(path.join(dir, 'audit-cache-')));
    await fs.mkdir(path.join(root, base, 'audit'), { recursive: true });
    shard = path.join(root, base, 'audit', 'm.md');
  });
  afterEach(async () => {
    clearAuditCache(root);
    vi.restoreAllMocks();
    await fs.rm(root, { recursive: true, force: true });
  });

  it('reads only the appended tail when a shard grew, including the end of a block that was still being written', async () => {
    await fs.writeFile(shard, `${A}\n---\n${B}`); // B may still grow
    expect(await loadAuditEvents(root, base)).toEqual(await full());
    await fs.appendFile(shard, `**Note**: finished\n---\n${C}`);
    const readFile = vi.spyOn(fs, 'readFile');
    const events = await loadAuditEvents(root, base);
    expect(readFile).not.toHaveBeenCalled(); // the tail was read by range, not the whole file
    readFile.mockRestore();
    expect(events).toEqual(await full());
    expect(events.find((e) => e.title === 'B').fields.Note).toBe('finished');
  });

  it('hands back the same merged timeline while no shard changed, and a new one when one did (US-0430 FR3.2)', async () => {
    await fs.writeFile(shard, `${A}\n---\n${B}`);
    const first = await loadAuditEvents(root, base);
    expect(await loadAuditEvents(root, base)).toBe(first); // not merged and sorted again
    await fs.appendFile(shard, `\n---\n${C}`);
    const grown = await loadAuditEvents(root, base);
    expect(grown).not.toBe(first);
    expect(grown).toEqual(await full());
  });

  it('reads nothing for an unchanged shard, and in full again after a shrink or clearAuditCache', async () => {
    await fs.writeFile(shard, `${A}\n---\n${B}\n---\n${C}`);
    await loadAuditEvents(root, base);
    const open = vi.spyOn(fs, 'open');
    const readFile = vi.spyOn(fs, 'readFile');
    await loadAuditEvents(root, base);
    expect(open).not.toHaveBeenCalled();
    expect(readFile).not.toHaveBeenCalled();
    await fs.writeFile(shard, A); // rewritten smaller: not a growth
    expect(await loadAuditEvents(root, base)).toEqual(await full());
    expect(readFile).toHaveBeenCalledTimes(1 + 1); // the load, then full() itself
    clearAuditCache(root);
    await loadAuditEvents(root, base);
    expect(readFile).toHaveBeenCalledTimes(3);
  });

  it('drops a shard that disappeared, and gives [] for an empty audit folder', async () => {
    await fs.writeFile(shard, A);
    expect(await loadAuditEvents(root, base)).toHaveLength(1);
    await fs.rm(shard);
    expect(await loadAuditEvents(root, base)).toEqual([]);
  });
});

// US-0429 FR2.1 (the idle profile: 32 MB of whole audit-shard texts held in the main process): the parsed events keep
// their own copies of the field values, not slices that keep the whole shard text alive.
describe('parsed audit events and the shard text (US-0429 FR2.1)', () => {
  const gc = (() => {
    v8.setFlagsFromString('--expose-gc');
    return vm.runInNewContext('gc');
  })();
  const heapMb = () => {
    /x/.exec('y'); // V8 keeps the last regex subject alive; point it at a tiny string
    'a b'.split(/ /);
    gc();
    gc();
    return process.memoryUsage().heapUsed / 1048576;
  };

  it('lets a large shard text go once it is parsed, while its events are kept', () => {
    const base = heapMb();
    // about 40 MB of text in one string: each block carries 2 KB of prose the parser does not keep, and short fields
    // (V8 copies a substring under 13 characters, so the values are longer, as real ones are)
    const prose = `${'p'.repeat(2000)}\n`;
    let text = Array.from(
      { length: 20000 },
      (_, i) => `## Stage ${i}\n${prose}**Timestamp**: 2026-12-08T07:00:00Z\n**Event**: STAGE_STARTED\n**Stage**: s${i}-code-generation\n`
    ).join('\n---\n');
    let events = parseAudit(text, 'big.md');
    expect(events).toHaveLength(20000);
    text = null;
    // the events themselves take a few MB; the 40 MB text must not stay behind them
    expect(heapMb() - base).toBeLessThan(20);
    expect(events[19999].fields.Stage).toBe('s19999-code-generation');
    events = null;
  });

  it('keeps every parsed value equal to the text it came from', () => {
    const [e] = parseAudit(block('A', '2026-12-08T07:00:00Z', '**Request**: hello\nmore\n'), 's.md');
    expect(e).toMatchObject({ title: 'A', timestamp: '2026-12-08T07:00:00Z', event: 'STAGE_STARTED', fields: { Request: 'hello\nmore' } });
  });
});
