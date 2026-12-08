import { afterEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import { readdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as lib from '../../scripts/perf-lib.mjs';

// US-0080 FR2.1, FR2.2: the fixture generator. Tests use small sizes and a temp folder under os.tmpdir(),
// removed in afterEach.

const dirs = [];
afterEach(async () => {
  for (const d of dirs) await fs.rm(d, { recursive: true, force: true });
  dirs.length = 0;
});

async function tmpDir() {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), 'perf-lib-'));
  dirs.push(d);
  return d;
}

function readTree(dir) {
  const out = new Map();
  const walk = (d, base) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      const rel = path.join(base, entry.name).split(path.sep).join('/');
      if (entry.isDirectory()) walk(full, rel);
      else out.set(rel, readFileSync(full));
    }
  };
  walk(dir, '');
  return out;
}

describe('makeFixture (FR2.1, FR2.2)', () => {
  it('writes intents, each with an aidlc-state.md and an audit shard', async () => {
    const dir = await tmpDir();
    const result = await lib.makeFixture(dir, { intents: 3, journals: 0, journalBytes: 0, seed: 1 });
    expect(result.intents).toHaveLength(3);
    for (const intent of result.intents) {
      const state = await fs.readFile(path.join(intent.dir, 'aidlc-state.md'), 'utf8');
      expect(state).toContain('# AI-DLC State Tracking');
      const audit = await fs.readdir(path.join(intent.dir, 'audit'));
      expect(audit).toHaveLength(1);
    }
  });

  it('writes journal files whose every line is valid JSON', async () => {
    const dir = await tmpDir();
    await lib.makeFixture(dir, { intents: 0, journals: 2, journalBytes: 4096, seed: 2 });
    const journal = path.join(dir, '.thadeus', 'journal');
    const files = await fs.readdir(journal);
    expect(files).toHaveLength(2);
    for (const f of files) {
      const text = await fs.readFile(path.join(journal, f), 'utf8');
      for (const line of text.split('\n').filter(Boolean)) {
        expect(() => JSON.parse(line)).not.toThrow();
      }
    }
  });

  it('gives byte-identical output for the same seed', async () => {
    const a = await tmpDir();
    const b = await tmpDir();
    await lib.makeFixture(a, { intents: 3, journals: 2, journalBytes: 4096, seed: 7 });
    await lib.makeFixture(b, { intents: 3, journals: 2, journalBytes: 4096, seed: 7 });
    expect(readTree(a)).toEqual(readTree(b));
  });

  it('writes about journalBytes per journal file', async () => {
    const dir = await tmpDir();
    await lib.makeFixture(dir, { intents: 0, journals: 1, journalBytes: 4096, seed: 3 });
    const journal = path.join(dir, '.thadeus', 'journal');
    const files = await fs.readdir(journal);
    expect(files).toHaveLength(1);
    const size = (await fs.stat(path.join(journal, files[0]))).size;
    expect(size).toBeGreaterThanOrEqual(4096);
  });

  it('writes nothing when intents and journals are zero', async () => {
    const dir = await tmpDir();
    const result = await lib.makeFixture(dir, { intents: 0, journals: 0, journalBytes: 0, seed: 3 });
    expect(result.intents).toEqual([]);
    expect(result.journals).toEqual([]);
  });
});

describe('median (FR1.3)', () => {
  it('returns the middle value for an odd-length list', () => {
    expect(lib.median([5, 1, 3])).toBe(3);
  });

  it('returns the mean of the two middle values for an even-length list', () => {
    expect(lib.median([4, 1, 3, 2])).toBe(2.5);
  });

  it('returns the single value for a one-element list', () => {
    expect(lib.median([7])).toBe(7);
  });

  it('throws on an empty list', () => {
    expect(() => lib.median([])).toThrow('median');
  });
});

describe('memoryOf (FR3.2)', () => {
  it('returns main and renderer working set in MB from getAppMetrics rows', () => {
    const metrics = [
      { type: 'main', memory: { workingSetSize: 2048 }, cpu: { percentCPUUsage: 1 } },
      { type: 'renderer', memory: { workingSetSize: 4096 }, cpu: { percentCPUUsage: 2 } }
    ];
    expect(lib.memoryOf(metrics)).toEqual({ main: 2, renderer: 4 });
  });

  it('returns zero for a missing process type', () => {
    const metrics = [{ type: 'renderer', memory: { workingSetSize: 4096 }, cpu: { percentCPUUsage: 2 } }];
    expect(lib.memoryOf(metrics)).toEqual({ main: 0, renderer: 4 });
  });

  it('returns zeros for an empty metrics list', () => {
    expect(lib.memoryOf([])).toEqual({ main: 0, renderer: 0 });
  });
});

describe('cpuOf (FR3.3)', () => {
  it('sums percentCPUUsage over all processes in one sample', () => {
    const samples = [
      [
        { type: 'main', cpu: { percentCPUUsage: 10 } },
        { type: 'renderer', cpu: { percentCPUUsage: 20 } }
      ]
    ];
    expect(lib.cpuOf(samples)).toBe(30);
  });

  it('averages the per-sample sums across multiple samples', () => {
    const samples = [
      [
        { type: 'main', cpu: { percentCPUUsage: 10 } },
        { type: 'renderer', cpu: { percentCPUUsage: 20 } }
      ],
      [
        { type: 'main', cpu: { percentCPUUsage: 20 } },
        { type: 'renderer', cpu: { percentCPUUsage: 30 } }
      ]
    ];
    expect(lib.cpuOf(samples)).toBe(40);
  });

  it('returns zero for no samples', () => {
    expect(lib.cpuOf([])).toBe(0);
  });
});

// US-0428 FR4.1: screen (Tab) and GPU CPU apart, averaged over samples.
describe('screenAndGpuCpu (US-0428 FR4.1)', () => {
  it('sums Tab and GPU rows separately and averages across samples', () => {
    const samples = [
      [
        { type: 'Browser', cpu: { percentCPUUsage: 50 } },
        { type: 'Tab', cpu: { percentCPUUsage: 10 } },
        { type: 'Tab', cpu: { percentCPUUsage: 5 } },
        { type: 'GPU', cpu: { percentCPUUsage: 20 } }
      ],
      [
        { type: 'Tab', cpu: { percentCPUUsage: 25 } },
        { type: 'GPU', cpu: { percentCPUUsage: 40 } }
      ]
    ];
    expect(lib.screenAndGpuCpu(samples)).toEqual({ screen: 20, gpu: 30 });
  });

  it('skips rows without a numeric percentCPUUsage', () => {
    expect(lib.screenAndGpuCpu([[{ type: 'GPU' }, { type: 'Tab', cpu: {} }, null]])).toEqual({ screen: 0, gpu: 0 });
  });

  it('returns zeros for no samples', () => {
    expect(lib.screenAndGpuCpu([])).toEqual({ screen: 0, gpu: 0 });
  });
});

describe('combineRuns (FR3.4)', () => {
  it('returns the median per figure over three runs', () => {
    const runs = [
      { startupMs: 1000, peakMemory: 400 },
      { startupMs: 3000, peakMemory: 600 },
      { startupMs: 2000, peakMemory: 500 }
    ];
    expect(lib.combineRuns(runs)).toEqual({ startupMs: 2000, peakMemory: 500 });
  });

  it('returns the value unchanged for a single run', () => {
    expect(lib.combineRuns([{ startupMs: 1500 }])).toEqual({ startupMs: 1500 });
  });

  it('throws on an empty runs list', () => {
    expect(() => lib.combineRuns([])).toThrow('combineRuns');
  });

  it('skips figures that are not numeric in every run', () => {
    const runs = [
      { startupMs: 1000, label: 'a' },
      { startupMs: 2000, label: 'b' },
      { startupMs: 3000, label: 'c' }
    ];
    expect(lib.combineRuns(runs)).toEqual({ startupMs: 2000 });
  });
});

const figures = {
  startupMs: 1200,
  peakMemory: 800,
  idleCpu: 4,
  memoryStartMain: 100,
  memoryStartRenderer: 150,
  memoryIdleMain: 110,
  memoryIdleRenderer: 160
};

const meta = {
  date: '2026-12-05T08:00:00.000Z',
  commit: 'abc1234',
  platform: 'darwin',
  machine: { model: 'MacBookPro18,1', cpus: 8, totalMemory: 16 * 1024 }
};

describe('renderSection (FR4.1)', () => {
  it('renders date, commit, platform, machine and the figures table', () => {
    const section = lib.renderSection({ figures }, meta);
    expect(section).toContain('## darwin');
    expect(section).toContain('Date: 2026-12-05T08:00:00.000Z');
    expect(section).toContain('Commit: abc1234');
    expect(section).toContain('Platform: darwin');
    expect(section).toContain('MacBookPro18,1 · 8 CPUs · 16.0 GB');
    expect(section).toContain('| Figure | Value |');
    expect(section).toContain('| startupMs | 1200 |');
    expect(section).toContain('| peakMemory | 800 |');
  });

  it('renders an empty figures table without crashing', () => {
    const section = lib.renderSection({ figures: {} }, { ...meta, platform: 'linux' });
    expect(section).toContain('## linux');
    expect(section).toContain('| Figure | Value |');
  });
});

describe('readBaseline (FR4.2)', () => {
  const section = lib.renderSection({ figures }, meta);

  it('finds the platform section and returns its figures', () => {
    const md = `some intro\n\n${section}\n\n## linux\n\nDate: x\n`;
    const base = lib.readBaseline(md, 'darwin');
    expect(base).not.toBeNull();
    expect(base.platform).toBe('darwin');
    expect(base.commit).toBe('abc1234');
    expect(base.figures.startupMs).toBe(1200);
    expect(base.figures.peakMemory).toBe(800);
  });

  it('returns null when the platform section is missing', () => {
    expect(lib.readBaseline('## linux\n\nx\n', 'darwin')).toBeNull();
    expect(lib.readBaseline('', 'darwin')).toBeNull();
  });

  it('reports a malformed section as a clear error, not NaN', () => {
    const bad = `## darwin\n\nDate: d\nCommit: c\nPlatform: darwin\nMachine: m\n\n| Figure | Value |\n| --- | --- |\n| startupMs | not-a-number |\n`;
    expect(() => lib.readBaseline(bad, 'darwin')).toThrow(/malformed|startupMs/i);
  });
});

describe('writeBaseline (FR4.3)', () => {
  const section = lib.renderSection({ figures }, meta);
  const linuxSection = lib.renderSection({ figures: { startupMs: 900 } }, { ...meta, platform: 'linux' });

  it('replaces only the named platform section and keeps the other', () => {
    const md = `intro\n\n${linuxSection}\n`;
    const next = lib.writeBaseline(md, 'darwin', section);
    expect(next).toContain(section);
    expect(next).toContain('## linux');
    expect(next).toContain('startupMs | 900');
  });

  it('appends the section when the platform is not yet present', () => {
    const next = lib.writeBaseline('intro\n', 'darwin', section);
    expect(next).toContain('## darwin');
    expect(next).toContain('| startupMs | 1200 |');
  });
});

describe('compare (FR5.1, FR5.2, FR5.3)', () => {
  const baseline = { figures: { startupMs: 1000, peakMemory: 1000, idleCpu: 5, memoryStartMain: 100 } };

  it('lists startup and peak memory more than 25% over with old, new and percent', () => {
    const res = lib.compare({ figures: { startupMs: 1300, peakMemory: 1300, idleCpu: 5 } }, baseline);
    expect(res.noBaseline).toBe(false);
    expect(res.failures.map((f) => f.figure)).toEqual(['startupMs', 'peakMemory']);
    for (const f of res.failures) {
      expect(f.old).toBe(1000);
      expect(f.new).toBe(1300);
      expect(f.percent).toBe(30);
    }
  });

  it('passes when exactly 25% over', () => {
    const res = lib.compare({ figures: { startupMs: 1250, peakMemory: 1250 } }, baseline);
    expect(res.failures).toEqual([]);
  });

  it('never fails on idle CPU or per-view figures', () => {
    const res = lib.compare({ figures: { startupMs: 1000, peakMemory: 1000, idleCpu: 1000, memoryViewArmPulseMain: 99999 } }, baseline);
    expect(res.failures).toEqual([]);
  });

  it('reports no failures and noBaseline when there is no baseline', () => {
    const res = lib.compare({ figures: { startupMs: 99999 } }, null);
    expect(res.noBaseline).toBe(true);
    expect(res.failures).toEqual([]);
  });
});
