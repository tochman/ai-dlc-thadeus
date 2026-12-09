// US-0080 FR2, FR3, FR4, FR5: pure logic for the perf baseline tool — the fixture generator and the
// figure, baseline-file and regression helpers used by scripts/perf.mjs. No Electron, no DOM, no mocks.
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const HEX = '0123456789abcdef';

/** A small deterministic seeded generator (LCG). Same seed => same sequence. */
function createRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function randStr(rng, n) {
  let out = '';
  for (let i = 0; i < n; i++) out += HEX[Math.floor(rng() * 16)];
  return out;
}

const NOW_BASE = 1733000000000; // deterministic clock for fixture content

function stateMd(index, started) {
  return [
    '# AI-DLC State Tracking',
    '',
    '## Project Information',
    `- **Project**: perf fixture intent ${index}`,
    '- **Project Description Source**: project-description.json',
    '- **Project Type**: Brownfield',
    '- **Project Type Source**: workspace scan',
    '- **Scope**: ultra-express',
    `- **Start Date**: ${started}`,
    '- **State Version**: 8',
    '- **Active Agent**: aidlc-developer-agent',
    '',
    '## Scope Configuration',
    '- **Stages to Execute**: 3.5 (code-generation)',
    '- **Depth**: Standard',
    '- **Test Strategy**: Standard',
    '- **Guard Policy**: off (from scope ultra-express)',
    '',
    '## Phase Progress',
    '<!-- Status values: Pending, Active, Verified, Skipped -->',
    '',
    '- **Initialization**: Verified',
    '- **Ideation**: Skipped',
    '- **Inception**: Verified',
    '- **Construction**: Active',
    '- **Operation**: Skipped',
    '',
    '## Stage Progress',
    '<!-- Checkbox states: [ ] not started, [-] in progress, [?] awaiting approval (gate open), [R] revising (user rejected gate), [x] completed, [S] skipped via --stage/--phase jump -->',
    '',
    '### CONSTRUCTION PHASE',
    '- [ ] code-generation — EXECUTE',
    '',
    '## Current Status',
    '- **Lifecycle Phase**: CONSTRUCTION',
    '- **Current Stage**: code-generation',
    '- **Next Stage**: build-and-test',
    '- **Status**: Running',
    `- **Last Updated**: ${started}`,
    '',
    '## Session Resume Point',
    '- **Last Completed Stage**: requirements-analysis',
    '- **Next Action**: Execute Code Generation',
    '- **Pending Artifacts**: none',
    ''
  ].join('\n');
}

function auditMd(started) {
  return [
    '# AI-DLC Audit Log',
    '',
    '## Workflow Start',
    `**Timestamp**: ${started}`,
    '**Event**: WORKFLOW_STARTED',
    '**Request**: perf fixture',
    '',
    '---',
    '',
    '## Stage Completion',
    `**Timestamp**: ${started}`,
    '**Event**: STAGE_COMPLETED',
    '**Stage**: code-generation',
    ''
  ].join('\n');
}

/** US-0080 FR2.1, FR2.2: writes a fixture project (intents + journals) into `dir`; same seed => byte-identical. */
export async function makeFixture(dir, { intents = 120, journals = 25, journalBytes = 4 * 1024 * 1024, seed = 0 } = {}) {
  const rng = createRng(seed);
  const intentsRoot = path.join(dir, 'aidlc', 'spaces', 'default', 'intents');
  const journalRoot = path.join(dir, '.thadeus', 'journal');
  await fs.mkdir(intentsRoot, { recursive: true });
  await fs.mkdir(journalRoot, { recursive: true });

  const written = { intents: [], journals: [] };

  for (let i = 0; i < intents; i++) {
    const label = `261205-perf-intent-${i}-${randStr(rng, 6)}`;
    const intentDir = path.join(intentsRoot, label);
    await fs.mkdir(path.join(intentDir, 'audit'), { recursive: true });
    const started = new Date(NOW_BASE + i * 1000).toISOString();
    await fs.writeFile(path.join(intentDir, 'aidlc-state.md'), stateMd(i, started));
    const shardName = `${randStr(rng, 8)}.md`;
    await fs.writeFile(path.join(intentDir, 'audit', shardName), auditMd(started));
    written.intents.push({ dir: intentDir, label });
  }

  for (let j = 0; j < journals; j++) {
    const session = `sess-${j}-${randStr(rng, 6)}`;
    const file = path.join(journalRoot, `${session}.jsonl`);
    let size = 0;
    let turn = 0;
    const stream = await fs.open(file, 'w');
    try {
      while (size < journalBytes) {
        turn += 1;
        const line =
          JSON.stringify({
            sessionId: session,
            harness: 'opencode',
            atMs: NOW_BASE + j * 1000 + turn,
            name: turn % 2 === 0 ? 'prompt' : 'busy',
            command: turn % 3 === 0 ? '/aidlc' : undefined,
            turn,
            tool: null,
            toolId: null,
            agentId: 'agent-1',
            agentType: 'developer',
            ref: null,
            reason: null,
            error: null,
            final: null,
            intentId: intents ? `261205-perf-intent-${j % intents}-${randStr(rng, 4)}` : null,
            git: { head: randStr(rng, 8), branch: 'main', dirty: false },
            shard: Math.floor(rng() * 100000)
          }) + '\n';
        const bytes = Buffer.byteLength(line, 'utf8');
        await stream.write(line);
        size += bytes;
      }
    } finally {
      await stream.close();
    }
    written.journals.push({ path: file, size });
  }

  return written;
}

// US-0430 NFR1: what `--only` accepts; each name has its own branch in scripts/perf.mjs.
export const SCENARIOS = [
  'astrometrics-heavy',
  'astrometrics-quiet',
  'watcher-churn',
  'bridge-hidden',
  'bridge-shown',
  'view-switch',
  'watcher-handles',
  'free-flight'
];

/**
 * US-0430 FR5.1: a no-framework project for the Free flight scenario: a git repository with `commits` commits and a
 * GitHub `origin` (so the list asks for the merged pull requests, as a real project does), and `sessions` hook-recorded
 * sessions of three free turns each, every one spanning two neighbouring commits, so each has commits to list.
 * Returns the commit hashes, oldest first.
 */
export async function makeFreeFlightFixture(dir, { sessions = 200, commits = 40 } = {}) {
  if (commits < 2) throw new Error('makeFreeFlightFixture: needs at least two commits for a range');
  const env = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' };
  const git = (...args) =>
    execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, env, encoding: 'utf8' }).trim();
  await fs.mkdir(dir, { recursive: true });
  git('init', '-q');
  git('remote', 'add', 'origin', 'https://github.com/perf/fixture.git');
  const hashes = [];
  for (let c = 0; c < commits; c++) {
    await fs.writeFile(path.join(dir, `file${c % 10}.js`), `export const n = ${c};\n`);
    git('add', '.');
    git('commit', '-q', '-m', `feat(US-${String(1000 + c)}): change ${c}`);
    hashes.push(git('rev-parse', 'HEAD'));
  }
  const journal = path.join(dir, '.thadeus', 'journal');
  await fs.mkdir(journal, { recursive: true });
  await fs.writeFile(path.join(dir, '.thadeus', 'project.json'), JSON.stringify({ version: 1, framework: 'none' }));
  for (let i = 0; i < sessions; i++) {
    const sessionId = `ff${i}`;
    const heads = [hashes[i % (commits - 1)], hashes[(i % (commits - 1)) + 1]];
    const start = NOW_BASE + i * 10 * 60000;
    const lines = [];
    for (let n = 1; n <= 3; n++) {
      const at = start + (n - 1) * 3 * 60000;
      const base = { sessionId, harness: 'claude', turn: n };
      lines.push({ ...base, atMs: at, name: 'prompt', git: { head: heads[0], branch: 'main', dirty: false } });
      lines.push({ ...base, atMs: at + 20000, name: 'toolStart', tool: 'Edit', path: `file${(i + n) % 10}.js` });
      lines.push({ ...base, atMs: at + 120000, name: 'stop', git: { head: n === 3 ? heads[1] : heads[0], branch: 'main', dirty: false } });
    }
    await fs.writeFile(path.join(journal, `claude-${sessionId}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  }
  return { commits: hashes };
}

/**
 * US-0430 FR2.3: a project for the Bridge scenarios: a copy of `src` (the test fixture project) saved as AI-DLC, its
 * in-flight intent given a reading a minute for the ten minutes before `now` and a usage-ledger total, so Bridge shows
 * lit token meters and the moving rate line. Returns the intent's folder name.
 */
export async function makeBridgeFixture(dir, src, { now = Date.now() } = {}) {
  const intentsDir = path.join(src, 'aidlc/spaces/default/intents');
  const live = JSON.parse(await fs.readFile(path.join(intentsDir, 'intents.json'), 'utf8')).find((i) => i.status === 'in-flight');
  if (!live) throw new Error(`makeBridgeFixture: no in-flight intent in ${intentsDir}`);
  await fs.cp(src, dir, { recursive: true });
  await fs.mkdir(path.join(dir, '.thadeus/tokens'), { recursive: true });
  await fs.writeFile(path.join(dir, '.thadeus/project.json'), JSON.stringify({ version: 1, framework: 'aidlc' }));
  const readings = Array.from({ length: 10 }, (_, i) => ({
    at: now - (10 - i) * 60000,
    input: 4000 * (i + 1),
    output: 2000 * (i + 1),
    cacheWrite5m: 0,
    cacheWrite1h: 0,
    cacheRead: 60000 * (i + 1),
    usd: 0.4 * (i + 1)
  }));
  await fs.writeFile(path.join(dir, `.thadeus/tokens/${live.dirName}.json`), JSON.stringify(readings));
  const tokens = { input: 48000, output: 22000, cacheCreate5m: 2000, cacheCreate1h: 1000, cacheRead: 800000 };
  await fs.mkdir(path.join(dir, 'aidlc/.aidlc-sessions'), { recursive: true });
  await fs.writeFile(
    path.join(dir, 'aidlc/.aidlc-sessions/usage-ledger.json'),
    JSON.stringify({ schemaVersion: 3, totals: { tokens, usd: 9 }, workflows: { [`intent:${live.uuid}`]: { totals: { tokens, usd: 9 } } } })
  );
  return { intent: live.dirName, slug: live.slug };
}

/** US-0430 FR4.1: the fs.watch (`FSEventWrap`) and fs.watchFile (`StatWatcher`) handles in `process.getActiveResourcesInfo()`. */
export function countResources(list) {
  const out = { fsEvents: 0, statWatchers: 0 };
  for (const r of Array.isArray(list) ? list : []) {
    if (r === 'FSEventWrap') out.fsEvents++;
    else if (r === 'StatWatcher') out.statWatchers++;
  }
  return out;
}

/** US-0430 FR3.1: per IPC channel, from `{channel, ms}` handler timings: its calls, median and total time, slowest median first. */
export function ipcStats(records) {
  const by = new Map();
  for (const { channel, ms } of records) by.set(channel, [...(by.get(channel) ?? []), ms]);
  return [...by]
    .map(([channel, times]) => ({ channel, count: times.length, medianMs: median(times), totalMs: times.reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.medianMs - a.medianMs);
}

/** US-0080 FR1.3: the median of a list; throws on an empty list. */
export function median(values) {
  if (!Array.isArray(values) || values.length === 0) throw new Error('median: empty list');
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** US-0080 FR3.2: main and renderer working set in MB from `app.getAppMetrics()` rows (KB). */
export function memoryOf(metrics) {
  const out = { main: 0, renderer: 0 };
  for (const row of metrics) {
    const kb = row && row.memory && row.memory.workingSetSize;
    if (typeof kb === 'number') {
      const mb = kb / 1024;
      if (row.type === 'main') out.main = mb;
      else if (row.type === 'renderer') out.renderer = mb;
    }
  }
  return out;
}

/** US-0080 FR3.3: the average `percentCPUUsage` summed over all processes, across samples. */
export function cpuOf(samples) {
  let total = 0;
  let count = 0;
  for (const snapshot of samples) {
    let sum = 0;
    for (const row of snapshot) {
      const p = row && row.cpu && row.cpu.percentCPUUsage;
      if (typeof p === 'number') sum += p;
    }
    total += sum;
    count += 1;
  }
  return count ? total / count : 0;
}

/** US-0428 FR4.1: average screen (`Tab`) and GPU (`GPU`) `percentCPUUsage`, apart, across `app.getAppMetrics()` samples. */
export function screenAndGpuCpu(samples) {
  const out = { screen: 0, gpu: 0 };
  for (const snapshot of samples) {
    for (const row of snapshot) {
      const p = row && row.cpu && row.cpu.percentCPUUsage;
      if (typeof p !== 'number') continue;
      if (row.type === 'Tab') out.screen += p;
      else if (row.type === 'GPU') out.gpu += p;
    }
  }
  if (samples.length) {
    out.screen /= samples.length;
    out.gpu /= samples.length;
  }
  return out;
}

/** US-0080 FR3.4: the median per figure over three runs. */
export function combineRuns(runs) {
  if (!Array.isArray(runs) || runs.length === 0) throw new Error('combineRuns: empty');
  const keys = Object.keys(runs[0]);
  const out = {};
  for (const key of keys) {
    const vals = runs.map((r) => r[key]).filter((v) => typeof v === 'number');
    if (vals.length === runs.length) out[key] = median(vals);
  }
  return out;
}

const REGRESS_FIGURES = ['startupMs', 'peakMemory'];
const OVER = 1.25;

/** US-0080 FR4.1: one platform section of the baseline file (date, commit, platform, machine, figures table). */
export function renderSection(result, meta) {
  const figures = result && result.figures ? result.figures : {};
  const m = meta && meta.machine ? meta.machine : {};
  const gb = typeof m.totalMemory === 'number' ? (m.totalMemory / 1024).toFixed(1) : '';
  const lines = [
    `## ${meta.platform}`,
    '',
    `Date: ${meta.date}`,
    `Commit: ${meta.commit}`,
    `Platform: ${meta.platform}`,
    `Machine: ${m.model || ''} · ${m.cpus == null ? '' : m.cpus} CPUs · ${gb} GB`,
    '',
    '| Figure | Value |',
    '| --- | --- |'
  ];
  for (const [key, value] of Object.entries(figures)) {
    lines.push(`| ${key} | ${Number(value)} |`);
  }
  lines.push('');
  return lines.join('\n');
}

const SECTION_HEAD = /^## (\S+)\s*$/;

/** US-0080 FR4.2: parses the `## <platform>` section of a baseline file; null when it is missing. */
export function readBaseline(md, platform) {
  const lines = String(md == null ? '' : md).split('\n');
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(SECTION_HEAD);
    if (m && m[1] === platform) {
      idx = i;
      break;
    }
  }
  if (idx === -1) return null;
  let end = lines.findIndex((l, i) => i > idx && SECTION_HEAD.test(l));
  if (end === -1) end = lines.length;
  const fields = { date: '', commit: '', platform, machine: '' };
  const figures = {};
  let inTable = false;
  for (const l of lines.slice(idx + 1, end)) {
    if (/^\s*$/.test(l)) continue;
    if (l.startsWith('|')) {
      inTable = true;
      const cells = l
        .split('|')
        .map((c) => c.trim())
        .filter(Boolean);
      if (!cells.length || cells[0] === 'Figure' || cells[0] === '---') continue;
      const value = Number(cells[1]);
      if (!Number.isFinite(value)) throw new Error(`malformed baseline section for ${platform}: ${cells[0]}`);
      figures[cells[0]] = value;
      continue;
    }
    if (inTable) continue;
    const kv = l.match(/^(Date|Commit|Platform|Machine):\s*(.*)$/);
    if (kv) fields[kv[1].toLowerCase()] = kv[2].trim();
  }
  return { date: fields.date, commit: fields.commit, platform: fields.platform, machine: fields.machine, figures };
}

/** US-0080 FR4.3: replaces only the named platform section, keeps the others, appends when absent. */
export function writeBaseline(md, platform, section) {
  const lines = String(md == null ? '' : md).split('\n');
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(SECTION_HEAD);
    if (m && m[1] === platform) {
      idx = i;
      break;
    }
  }
  const out = section.split('\n');
  if (idx === -1) {
    const prefix = lines.length && lines[lines.length - 1].trim() !== '' ? [...lines, ''] : lines;
    return [...prefix, ...out, ''].join('\n');
  }
  let end = lines.findIndex((l, i) => i > idx && SECTION_HEAD.test(l));
  if (end === -1) end = lines.length;
  while (end > idx && lines[end - 1].trim() === '') end -= 1;
  return [...lines.slice(0, idx), ...out, '', ...lines.slice(end)].join('\n');
}

const SKIP_FRAMES = new Set(['(root)', '(idle)']);

/**
 * US-0429 FR1.1: the top functions by self time from a Chrome DevTools protocol CPU profile (`Profiler.stop`). Each
 * sample's time delta is its node's self time; nodes of the same function (name, url, line) are merged. Lines are 1-based.
 * ponytail: delta i is credited to sample i (DevTools shifts by one); fine for a ranking, not for exact microseconds.
 */
export function summariseCpuProfile(profile, top = 15) {
  if (!profile || !Array.isArray(profile.nodes) || !Array.isArray(profile.samples)) return [];
  const byId = new Map(profile.nodes.map((n) => [n.id, n.callFrame || {}]));
  const totals = new Map();
  let busy = 0;
  profile.samples.forEach((id, i) => {
    const f = byId.get(id);
    if (!f || SKIP_FRAMES.has(f.functionName)) return;
    const us = (profile.timeDeltas && profile.timeDeltas[i]) || 0;
    const key = `${f.functionName}|${f.url}|${f.lineNumber}`;
    const row = totals.get(key) ?? { name: f.functionName || '(anonymous)', url: f.url || '', line: (f.lineNumber ?? -1) + 1, us: 0 };
    row.us += us;
    busy += us;
    totals.set(key, row);
  });
  return [...totals.values()]
    .sort((a, b) => b.us - a.us)
    .slice(0, top)
    .map(({ us, ...r }) => ({ ...r, selfMs: us / 1000, percent: busy ? (us / busy) * 100 : 0 }));
}

const NAMED_TYPES = new Set(['object', 'closure', 'native']);

/**
 * US-0429 FR1.1: the largest constructors in a V8 heap snapshot (`HeapProfiler.takeHeapSnapshot`), by summed size in MB.
 * ponytail: shallow (self) size, not retained size, which needs the dominator tree; open the .heapsnapshot in DevTools for that.
 */
export function summariseHeap(snapshot, top = 15) {
  const meta = snapshot && snapshot.snapshot && snapshot.snapshot.meta;
  if (!meta || !Array.isArray(snapshot.nodes) || !Array.isArray(snapshot.strings)) return [];
  const fields = meta.node_fields;
  const types = meta.node_types[0];
  const [iType, iName, iSize] = ['type', 'name', 'self_size'].map((f) => fields.indexOf(f));
  const totals = new Map();
  for (let i = 0; i < snapshot.nodes.length; i += fields.length) {
    const type = types[snapshot.nodes[i + iType]];
    if (type === 'hidden') continue;
    // objects and closures by constructor or function name, as DevTools' Summary; strings, code and the rest by type
    const name = NAMED_TYPES.has(type) ? snapshot.strings[snapshot.nodes[i + iName]] : `(${type})`;
    const row = totals.get(name) ?? { name, count: 0, bytes: 0 };
    row.count += 1;
    row.bytes += snapshot.nodes[i + iSize];
    totals.set(name, row);
  }
  return [...totals.values()]
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, top)
    .map(({ bytes, ...r }) => ({ ...r, mb: bytes / 1048576 }));
}

/** US-0429 FR1.2: median, p95 and max of view-switch times (ms, click to the next painted frame). */
export function viewSwitchStats(times) {
  if (!times.length) return { median: 0, p95: 0, max: 0, count: 0 };
  const s = [...times].sort((a, b) => a - b);
  return { median: median(s), p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))], max: s.at(-1), count: s.length };
}

// US-0429 FR4.1: the figures CI checks; startup, view switch and frame times are checked locally (FR4.2)
const STEADY_FIGURES = new Set(['idleCpu', 'memoryMb', 'memoryHourMb', 'memoryGrowthMbPerHour']);
const HOUR_S = 3600;

/**
 * US-0429 FR3.1, FR4.1-FR4.3: checks a run's figures against budgets (`{ figure: max }`). Growth over a short soak
 * (`memoryGrowthMb` over `soakSeconds`) is scaled to MB an hour, and memory after an hour is projected from the end of the
 * run at that rate. A budgeted figure the run did not measure fails, so a broken run never passes. `steady` checks only
 * memory, growth and CPU. Returns the failures, the figures checked, the values with the derived ones, and the exit code.
 */
export function checkBudgets(figures, budgets, { steady = false } = {}) {
  const f = { ...figures };
  if (typeof f.memoryGrowthMb === 'number' && f.soakSeconds > 0) f.memoryGrowthMbPerHour = (f.memoryGrowthMb / f.soakSeconds) * HOUR_S;
  if (typeof f.memoryMb === 'number' && typeof f.memoryGrowthMbPerHour === 'number' && f.memoryHourMb == null) {
    // shrinking memory (garbage collection after startup) never projects below the end of the run
    f.memoryHourMb = f.memoryMb + (Math.max(0, f.memoryGrowthMbPerHour) * Math.max(0, HOUR_S - (f.soakSeconds || 0))) / HOUR_S;
  }
  const checked = Object.keys(budgets || {}).filter((k) => !steady || STEADY_FIGURES.has(k));
  const failures = [];
  for (const figure of checked) {
    const value = Number.isFinite(f[figure]) ? f[figure] : null;
    if (value === null || value > budgets[figure]) failures.push({ figure, value, budget: budgets[figure] });
  }
  return { failures, checked, values: f, exitCode: failures.length ? 1 : 0 };
}

/** US-0080 FR5.1-FR5.3: compares a run against a baseline; only startup and peak memory can fail. US-0429 FR4.1: with an exit code. */
export function compare(result, baseline) {
  if (baseline == null) return { failures: [], noBaseline: true, exitCode: 0 };
  const runFigures = result && result.figures ? result.figures : {};
  const baseFigures = baseline.figures || {};
  const budgets = {};
  for (const key of REGRESS_FIGURES) {
    const old = baseFigures[key];
    if (Number.isFinite(old) && old > 0 && Number.isFinite(runFigures[key])) budgets[key] = old * OVER;
  }
  const { failures, exitCode } = checkBudgets(runFigures, budgets);
  return {
    failures: failures.map(({ figure, value }) => {
      const old = baseFigures[figure];
      return { figure, old, new: value, percent: Math.round(((value - old) / old) * 100) };
    }),
    noBaseline: false,
    exitCode
  };
}
