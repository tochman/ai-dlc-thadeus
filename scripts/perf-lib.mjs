// US-0080 FR2, FR3, FR4, FR5: pure logic for the perf baseline tool — the fixture generator and the
// figure, baseline-file and regression helpers used by scripts/perf.mjs. No Electron, no DOM, no mocks.
import { promises as fs } from 'node:fs';
import path from 'node:path';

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

/** US-0080 FR5.1-FR5.3: compares a run against a baseline; only startup and peak memory can fail. */
export function compare(result, baseline) {
  if (baseline == null) return { failures: [], noBaseline: true };
  const runFigures = result && result.figures ? result.figures : {};
  const baseFigures = baseline.figures || {};
  const failures = [];
  for (const key of REGRESS_FIGURES) {
    const old = baseFigures[key];
    const value = runFigures[key];
    if (typeof old !== 'number' || typeof value !== 'number' || !Number.isFinite(old) || !Number.isFinite(value) || old <= 0) continue;
    if (value > old * OVER) {
      failures.push({ figure: key, old, new: value, percent: Math.round(((value - old) / old) * 100) });
    }
  }
  return { failures, noBaseline: false };
}
