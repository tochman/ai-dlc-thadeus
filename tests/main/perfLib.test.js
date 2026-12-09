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

// US-0429 FR1.1, FR1.2: summaries of the CPU profiles, heap snapshots and view-switch times perf records.
describe('summariseCpuProfile (US-0429 FR1.1)', () => {
  const frame = (functionName, url = 'app.js', lineNumber = 0) => ({ functionName, url, lineNumber, columnNumber: 0, scriptId: '1' });
  const profile = {
    nodes: [
      { id: 1, callFrame: frame('(root)', ''), children: [2, 3, 4, 5] },
      { id: 2, callFrame: frame('(idle)', '') },
      { id: 3, callFrame: frame('drawLinks', 'scene.js', 2064) },
      { id: 4, callFrame: frame('boltPath', 'scene.js', 1592) },
      { id: 5, callFrame: frame('drawLinks', 'scene.js', 2064) }
    ],
    samples: [2, 3, 3, 4, 5, 2],
    timeDeltas: [1000, 1000, 2000, 500, 1000, 1000]
  };

  it('ranks functions by self time in ms, merging nodes of the same function and skipping root and idle', () => {
    const top = lib.summariseCpuProfile(profile);
    expect(top.map((r) => r.name)).toEqual(['drawLinks', 'boltPath']);
    expect(top[0]).toMatchObject({ url: 'scene.js', line: 2065, selfMs: 4 });
    expect(top[1].selfMs).toBe(0.5);
  });

  it('gives each function its share of the busy time in percent', () => {
    const top = lib.summariseCpuProfile(profile);
    expect(top[0].percent).toBeCloseTo((4 / 4.5) * 100, 5);
  });

  it('keeps only the first n entries', () => {
    expect(lib.summariseCpuProfile(profile, 1)).toHaveLength(1);
  });

  it('returns an empty list for an empty or malformed profile', () => {
    expect(lib.summariseCpuProfile({})).toEqual([]);
    expect(lib.summariseCpuProfile(null)).toEqual([]);
  });
});

describe('summariseHeap (US-0429 FR1.1)', () => {
  // the V8 heap snapshot layout: flat `nodes` with `node_fields` per node, names in `strings`
  const snapshot = {
    snapshot: { meta: { node_fields: ['type', 'name', 'id', 'self_size', 'edge_count'], node_types: [['hidden', 'array', 'string', 'object', 'closure']] } },
    nodes: [3, 0, 1, 100, 0, 3, 0, 2, 300, 0, 3, 1, 3, 50, 0, 4, 2, 4, 20, 0, 0, 3, 5, 999, 0],
    strings: ['Map', 'Set', 'onFrame', '(system)']
  };

  it('sums shallow size and count per constructor, largest first, in MB', () => {
    const top = lib.summariseHeap(snapshot);
    expect(top[0]).toMatchObject({ name: 'Map', count: 2 });
    expect(top[0].mb).toBeCloseTo(400 / 1048576, 9);
    expect(top.map((r) => r.name)).toEqual(['Map', 'Set', 'onFrame']);
  });

  it('skips hidden system nodes and keeps only the first n entries', () => {
    expect(lib.summariseHeap(snapshot).some((r) => r.name === '(system)')).toBe(false);
    expect(lib.summariseHeap(snapshot, 1)).toHaveLength(1);
  });

  it('returns an empty list for a malformed snapshot', () => {
    expect(lib.summariseHeap({})).toEqual([]);
  });

  it('groups strings, code and other non-objects by their type, not by their text', () => {
    const s = {
      snapshot: { meta: { node_fields: ['type', 'name', 'self_size'], node_types: [['hidden', 'string', 'object', 'code']] } },
      nodes: [1, 0, 10, 1, 1, 20, 3, 2, 5, 2, 3, 1],
      strings: ['# a long audit log', '{"tokens":1}', 'lazy compile', 'Map']
    };
    expect(lib.summariseHeap(s)).toEqual([
      { name: '(string)', count: 2, mb: 30 / 1048576 },
      { name: '(code)', count: 1, mb: 5 / 1048576 },
      { name: 'Map', count: 1, mb: 1 / 1048576 }
    ]);
  });
});

describe('viewSwitchStats (US-0429 FR1.2)', () => {
  it('gives the median, p95 and max of click-to-painted times', () => {
    const s = lib.viewSwitchStats([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200]);
    expect(s).toEqual({ median: 105, p95: 200, max: 200, count: 20 });
  });

  it('gives zeros for no times', () => {
    expect(lib.viewSwitchStats([])).toEqual({ median: 0, p95: 0, max: 0, count: 0 });
  });
});

// US-0429 FR3.1, FR4.1-FR4.3: the written budgets and the check that fails a pull request.
describe('checkBudgets (US-0429 FR3.1, FR4.1-FR4.3)', () => {
  const budgets = {
    idleCpu: 2,
    memoryMb: 400,
    memoryHourMb: 500,
    memoryGrowthMbPerHour: 100,
    startupMs: 1000,
    viewSwitchP95Ms: 50,
    pulseFrameMs: 10,
    pulseFrameP95Ms: 20
  };
  const within = { idleCpu: 1, memoryMb: 300, startupMs: 900, viewSwitchP95Ms: 40, pulseFrameMs: 9, pulseFrameP95Ms: 18, memoryGrowthMb: 2, soakSeconds: 300 };

  it('passes with exit code 0 when every figure is within its budget', () => {
    const res = lib.checkBudgets(within, budgets);
    expect(res.failures).toEqual([]);
    expect(res.exitCode).toBe(0);
  });

  it.each([
    ['idleCpu', { idleCpu: 2.5 }],
    ['memoryMb', { memoryMb: 401 }],
    ['startupMs', { startupMs: 1001 }],
    ['viewSwitchP95Ms', { viewSwitchP95Ms: 51 }],
    ['pulseFrameMs', { pulseFrameMs: 11 }],
    ['pulseFrameP95Ms', { pulseFrameP95Ms: 21 }]
  ])('fails with exit code 1 when %s is over its budget', (figure, over) => {
    const res = lib.checkBudgets({ ...within, ...over }, budgets);
    expect(res.failures.map((f) => f.figure)).toEqual([figure]);
    expect(res.failures[0]).toMatchObject({ value: over[figure], budget: budgets[figure] });
    expect(res.exitCode).toBe(1);
  });

  it('scales growth over a short run to an hour: 10 MB in 5 minutes is 120 MB an hour, over a 100 budget', () => {
    const res = lib.checkBudgets({ ...within, memoryGrowthMb: 10 }, budgets);
    expect(res.failures.map((f) => f.figure)).toContain('memoryGrowthMbPerHour');
    expect(res.failures.find((f) => f.figure === 'memoryGrowthMbPerHour').value).toBe(120);
  });

  it('projects memory after an hour from the end of the run and its growth rate', () => {
    // 300 MB now, growing 60 MB an hour for the 55 minutes still to go: 355 MB, within 500
    expect(lib.checkBudgets({ ...within, memoryGrowthMb: 5 }, budgets).failures).toEqual([]);
    // 380 MB now (within its own 400 budget) plus 55 minutes at 60 MB an hour is 435, over a 420 budget
    const res = lib.checkBudgets({ ...within, memoryMb: 380, memoryGrowthMb: 5 }, { ...budgets, memoryHourMb: 420 });
    expect(res.failures.map((f) => f.figure)).toEqual(['memoryHourMb']);
  });

  it('never projects memory after an hour below the end of the run when memory shrank (garbage collection after startup)', () => {
    const res = lib.checkBudgets({ ...within, memoryMb: 310, memoryGrowthMb: -100 }, budgets);
    expect(res.values.memoryHourMb).toBe(310);
  });

  it('checks only memory, growth and CPU with steady', () => {
    const res = lib.checkBudgets({ ...within, startupMs: 9999, viewSwitchP95Ms: 999, pulseFrameMs: 99, pulseFrameP95Ms: 99 }, budgets, { steady: true });
    expect(res.failures).toEqual([]);
    expect(res.checked).toEqual(['idleCpu', 'memoryMb', 'memoryHourMb', 'memoryGrowthMbPerHour']);
  });

  it('fails a figure the run did not measure, so a broken run never passes', () => {
    const rest = { ...within };
    delete rest.idleCpu;
    const res = lib.checkBudgets(rest, budgets);
    expect(res.failures).toEqual([{ figure: 'idleCpu', value: null, budget: 2 }]);
    expect(res.exitCode).toBe(1);
  });

  it('skips figures that have no budget', () => {
    expect(lib.checkBudgets(within, { idleCpu: 2 }).checked).toEqual(['idleCpu']);
  });

  it('gives the baseline compare an exit code: 1 on a regression, 0 without', () => {
    const baseline = { figures: { startupMs: 1000, peakMemory: 1000 } };
    expect(lib.compare({ figures: { startupMs: 1300, peakMemory: 1000 } }, baseline).exitCode).toBe(1);
    expect(lib.compare({ figures: { startupMs: 1000, peakMemory: 1000 } }, baseline).exitCode).toBe(0);
    expect(lib.compare({ figures: {} }, null).exitCode).toBe(0);
  });
});

// US-0430 NFR1, FR5.4: the scenarios `--only` accepts, the Free flight fixture, and the counting helpers.
describe('SCENARIOS (US-0430 NFR1)', () => {
  it('names the US-0430 scenarios next to the older ones', () => {
    for (const s of [
      'astrometrics-heavy',
      'astrometrics-quiet',
      'watcher-churn',
      'bridge-hidden',
      'bridge-shown',
      'view-switch',
      'watcher-handles',
      'free-flight'
    ])
      expect(lib.SCENARIOS).toContain(s);
  });
});

describe('makeFreeFlightFixture (US-0430 FR5.1)', () => {
  it('writes one journal per session, each a free session whose HEADs span real commits', async () => {
    const dir = await tmpDir();
    const out = await lib.makeFreeFlightFixture(dir, { sessions: 6, commits: 4 });
    const names = (await fs.readdir(path.join(dir, '.thadeus/journal'))).sort();
    expect(names).toHaveLength(6);
    for (const n of names) expect(n).toMatch(/^claude-ff\d+\.jsonl$/);
    const lines = (await fs.readFile(path.join(dir, '.thadeus/journal', names[0]), 'utf8'))
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    const heads = lines.filter((l) => l.git).map((l) => l.git.head);
    expect(new Set(heads).size).toBe(2);
    expect(out.commits).toHaveLength(4);
    for (const h of heads) expect(out.commits).toContain(h);
    expect(lines.every((l) => !l.command)).toBe(true); // no /aidlc command: every turn is free
  });

  it('marks the project as no framework with a GitHub origin, so the merged pull requests are asked for', async () => {
    const dir = await tmpDir();
    await lib.makeFreeFlightFixture(dir, { sessions: 1, commits: 2 });
    expect(JSON.parse(await fs.readFile(path.join(dir, '.thadeus/project.json'), 'utf8')).framework).toBe('none');
    expect(readFileSync(path.join(dir, '.git/config'), 'utf8')).toMatch(/github\.com/);
  });

  it('needs at least two commits for a range', async () => {
    await expect(lib.makeFreeFlightFixture(await tmpDir(), { sessions: 1, commits: 1 })).rejects.toThrow(/two commits/);
  });
});

describe('makeBridgeFixture (US-0430 FR2.3)', () => {
  it('copies the fixture project with its in-flight intent, live token readings and a saved AI-DLC framework', async () => {
    const dir = path.join(await tmpDir(), 'p');
    const out = await lib.makeBridgeFixture(dir, path.resolve('tests/fixtures/project'), { now: 1_000_000_000 });
    expect(out.intent).toBe('261112-epic29-small-k2-fixes');
    expect(JSON.parse(readFileSync(path.join(dir, '.thadeus/project.json'), 'utf8')).framework).toBe('aidlc');
    const readings = JSON.parse(readFileSync(path.join(dir, `.thadeus/tokens/${out.intent}.json`), 'utf8'));
    expect(readings.length).toBeGreaterThan(2);
    expect(readings.at(-1).at).toBeLessThan(1_000_000_000);
    expect(readings.every((r, i) => i === 0 || r.usd > readings[i - 1].usd)).toBe(true);
    expect(readFileSync(path.join(dir, 'aidlc/.aidlc-sessions/usage-ledger.json'), 'utf8')).toMatch(/01a1d000-0000-7000-8000-000000000003/);
  });

  it('throws when the source has no in-flight intent', async () => {
    const src = await tmpDir();
    await fs.mkdir(path.join(src, 'aidlc/spaces/default/intents'), { recursive: true });
    await fs.writeFile(path.join(src, 'aidlc/spaces/default/intents/intents.json'), '[]');
    await expect(lib.makeBridgeFixture(path.join(await tmpDir(), 'p'), src)).rejects.toThrow(/in-flight/);
  });
});

describe('countResources (US-0430 FR4.1)', () => {
  it('counts the fs.watch and fs.watchFile handles in process.getActiveResourcesInfo()', () => {
    expect(lib.countResources(['FSEventWrap', 'TTYWrap', 'FSEventWrap', 'StatWatcher', 'Timeout'])).toEqual({ fsEvents: 2, statWatchers: 1 });
  });
  it('gives zeros for none or a bad list', () => {
    expect(lib.countResources([])).toEqual({ fsEvents: 0, statWatchers: 0 });
    expect(lib.countResources(null)).toEqual({ fsEvents: 0, statWatchers: 0 });
  });
});

describe('ipcStats (US-0430 FR3.1)', () => {
  it('gives each channel its call count and median handler time, slowest first', () => {
    const s = lib.ipcStats([
      { channel: 'a', ms: 1 },
      { channel: 'b', ms: 40 },
      { channel: 'b', ms: 60 },
      { channel: 'a', ms: 3 },
      { channel: 'b', ms: 50 }
    ]);
    expect(s).toEqual([
      { channel: 'b', count: 3, medianMs: 50, totalMs: 150 },
      { channel: 'a', count: 2, medianMs: 2, totalMs: 4 }
    ]);
  });
  it('gives an empty list for no records', () => {
    expect(lib.ipcStats([])).toEqual([]);
  });
});
