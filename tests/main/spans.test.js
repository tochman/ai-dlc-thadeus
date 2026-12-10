import { describe, it, expect } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { mergeAudits } from '../../src/main/parsers/audit.js';
import { categoryOf } from '../../src/main/parsers/audit.js';
import { buildSpans, timeShare, stateAt } from '../../src/main/parsers/spans.js';
import { parseState } from '../../src/main/parsers/state.js';
import { buildJournalSpans } from '../../src/main/parsers/journalSpans.js';

describe('spans', () => {
  it('builds spans', async () => {
    const text = await fs.readFile(path.resolve(__dirname, '../fixtures/audit/spans/basic.md'), 'utf8');
    const events = mergeAudits([{ source: 'basic.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event) }));
    const spans = buildSpans(events);
    expect(spans.some((s) => s.kind === 'intent')).toBe(true);
    expect(spans.some((s) => s.kind === 'stage' && s.name === 'code-generation')).toBe(true);
    expect(spans.some((s) => s.kind === 'agent')).toBe(true);
  });
  it('timeShare sums', () => {
    const span = { startMs: 0, endMs: 100 };
    expect(timeShare(span)[0].ms).toBe(100);
  });
  it('stateAt', async () => {
    const text = await fs.readFile(path.resolve(__dirname, '../fixtures/audit/spans/basic.md'), 'utf8');
    const events = mergeAudits([{ source: 'basic.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event) }));
    const t = Date.parse('2026-11-14T02:01:30Z');
    const st = stateAt(events, t);
    expect(st['code-generation']).toBe('in-progress');
  });
  it('unknown events do not throw', () => {
    expect(() => buildSpans([{ event: 'FOO', fields: {}, timeMs: 1 }])).not.toThrow();
    expect(() => buildSpans([{ event: 'BAR', fields: {} }])).not.toThrow();
  });
});

// US-0309 FR2: one fixture per case, each with the exact spans buildSpans must return.
const FIX = path.resolve(__dirname, '../fixtures/audit/spans');
const load = async (...files) =>
  mergeAudits(await Promise.all(files.map(async (f) => ({ source: f, text: await fs.readFile(path.join(FIX, f), 'utf8') })))).map((e) => ({
    ...e,
    category: categoryOf(e.event, e.title)
  }));
const at = (hms) => Date.parse(`2026-11-30T${hms}Z`);
const intent = (from, to) => ({ kind: 'intent', name: 'intent', startMs: at(from), endMs: at(to), open: false });
const span = (kind, name, stage, from, to, extra = {}) => ({ kind, name, stage, startMs: at(from), endMs: at(to), open: false, ...extra });
const stage = (name, from, to, extra = {}) => span('stage', name, name, from, to, { attempt: 1, gateWaitMs: 0, ...extra });
const agent = (name, stageName, from, to, extra = {}) => span('agent', name, stageName, from, to, { agent: name, ...extra });

describe('buildSpans fixtures (US-0309 FR1, FR2)', () => {
  it('one stage', async () => {
    expect(buildSpans(await load('stage.md'))).toMatchObject([intent('10:00:00', '10:05:00'), stage('requirements-analysis', '10:00:00', '10:05:00')]);
  });

  it('gate waits: one span per wait, summed into gateWaitMs (FR1.1)', async () => {
    const s = 'requirements-analysis';
    expect(buildSpans(await load('gate.md'))).toMatchObject([
      intent('10:00:00', '10:07:00'),
      stage(s, '10:00:00', '10:07:00', { gateWaitMs: 3 * 60000 }),
      span('gate', s, s, '10:02:00', '10:03:00'),
      span('gate', s, s, '10:04:00', '10:06:00')
    ]);
  });

  it('questions paired by Question Id, answered out of order; a repeat show is not a new question (FR1.2)', async () => {
    const s = 'functional-design';
    expect(buildSpans(await load('question-id.md'))).toMatchObject([
      intent('10:00:00', '10:05:00'),
      stage(s, '10:00:00', '10:05:00'),
      span('question', 'q1', s, '10:01:00', '10:04:00'),
      span('question', 'q2', s, '10:02:00', '10:03:00')
    ]);
  });

  it('a question without Id ends at the next answer in its stage (FR1.2)', async () => {
    const s = 'functional-design';
    expect(buildSpans(await load('question-no-id.md'))).toMatchObject([
      intent('10:00:00', '10:03:00'),
      stage(s, '10:00:00', '10:03:00'),
      span('question', 'question', s, '10:01:00', '10:02:00')
    ]);
  });

  it('park spans; a span open at the last event ends there and stays open (FR1.3, FR1.5)', async () => {
    const s = 'code-generation';
    expect(buildSpans(await load('park.md'))).toMatchObject([
      intent('10:00:00', '11:20:00'),
      stage(s, '10:00:00', '11:20:00', { open: true }),
      span('park', 'park', s, '10:01:00', '11:00:00'),
      span('park', 'park', s, '11:10:00', '11:20:00', { open: true })
    ]);
  });

  it('a backward jump closes the source stage and opens attempt 2 of the target (FR1.4)', async () => {
    expect(buildSpans(await load('jump.md'))).toMatchObject([
      intent('10:00:00', '10:12:00'),
      stage('code-generation', '10:00:00', '10:05:00'),
      stage('build-and-test', '10:06:00', '10:08:00'),
      stage('code-generation', '10:08:00', '10:10:00', { attempt: 2 }),
      stage('build-and-test', '10:11:00', '10:12:00', { attempt: 2 })
    ]);
  });

  it('a redo opens attempt 2 and attempt 1 keeps its times (FR1.4)', async () => {
    expect(buildSpans(await load('redo.md'))).toMatchObject([
      intent('10:00:00', '10:04:00'),
      stage('user-stories', '10:00:00', '10:02:00'),
      stage('user-stories', '10:03:00', '10:04:00', { attempt: 2 })
    ]);
  });

  it('overlapping dispatches give one span per agent', async () => {
    const s = 'code-generation';
    expect(buildSpans(await load('overlap.md'))).toMatchObject([
      intent('10:00:00', '10:05:00'),
      stage(s, '10:00:00', '10:05:00'),
      agent('aidlc-developer-agent', s, '10:01:00', '10:03:00'),
      agent('aidlc-quality-agent', s, '10:02:00', '10:04:00')
    ]);
  });

  it('an unfinished dispatch stays open to the last event (FR1.5)', async () => {
    const s = 'code-generation';
    expect(buildSpans(await load('unfinished.md'))).toMatchObject([
      intent('10:00:00', '10:09:00'),
      stage(s, '10:00:00', '10:09:00', { open: true }),
      agent('aidlc-developer-agent', s, '10:01:00', '10:09:00', { open: true })
    ]);
  });

  it('two interleaved shards make one timeline', async () => {
    const s = 'code-generation';
    expect(buildSpans(await load('two-shards/a.md', 'two-shards/b.md'))).toMatchObject([
      intent('10:00:00', '10:05:00'),
      stage(s, '10:00:00', '10:05:00'),
      agent('aidlc-developer-agent', s, '10:01:00', '10:04:00')
    ]);
  });
});

describe('timeShare (US-0309 FR3)', () => {
  const parts = (working, waiting, parked) => [
    { label: 'working', ms: working },
    { label: 'waiting', ms: waiting },
    { label: 'parked', ms: parked }
  ];
  const w = (kind, startMs, endMs) => ({ kind, startMs, endMs });

  it('overlapping waits count once, park is not waiting, waits are clipped to the span', () => {
    const sp = w('stage', 0, 100);
    const all = [sp, w('gate', 10, 30), w('question', 20, 40), w('park', 35, 60), w('question', 90, 120), w('agent', 0, 100)];
    const res = timeShare(sp, all);
    expect(res).toEqual(parts(40, 35, 25));
    expect(res.reduce((n, p) => n + p.ms, 0)).toBe(100);
  });

  it('the one-argument call is all working', () => {
    expect(timeShare({ startMs: 0, endMs: 100 })).toEqual(parts(100, 0, 0));
    expect(timeShare(null)).toEqual([]);
  });

  it('splits real stage spans from the fixtures', async () => {
    const gate = buildSpans(await load('gate.md'));
    expect(timeShare(gate[1], gate)).toEqual(parts(4 * 60000, 3 * 60000, 0));
    const park = buildSpans(await load('park.md'));
    expect(timeShare(park[1], park)).toEqual(parts(11 * 60000, 0, 69 * 60000));
  });
});

// US-0309 FR4, NFR1: the real spec-kit intent, read in place from its committed record.
const SPEC = path.resolve(__dirname, '../../aidlc/spaces/default/intents/261119-spec-kit-framework');
const loadSpec = async () => {
  const text = await fs.readFile(path.join(SPEC, 'audit/macbookpro-95cba7b6a821.md'), 'utf8');
  return mergeAudits([{ source: 'spec-kit.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event, e.title) }));
};

describe('stateAt (US-0309 FR4)', () => {
  it('at the last event of the spec-kit shard, matches its aidlc-state.md', async () => {
    const events = await loadSpec();
    const lastT = events[events.length - 1].timeMs;
    const state = parseState(await fs.readFile(path.join(SPEC, 'aidlc-state.md'), 'utf8'));
    const want = {};
    for (const p of state.phases) for (const s of p.stages) if (s.status !== 'not-started') want[s.slug] = s.status;
    expect(Object.keys(want)).toHaveLength(16);
    expect(stateAt(events, lastT)).toEqual(want);
    const fromSpans = stateAt(buildSpans(events), lastT);
    expect(fromSpans).toEqual(want);
  });

  it('from spans: attempts and a span still open at the last event', async () => {
    const jump = buildSpans(await load('jump.md'));
    expect(stateAt(jump, at('10:07:00'))).toEqual({ 'code-generation': 'done', 'build-and-test': 'in-progress' });
    expect(stateAt(jump, at('10:09:00'))).toEqual({ 'code-generation': 'in-progress', 'build-and-test': 'done' });
    expect(stateAt(jump, at('09:00:00'))).toEqual({ 'code-generation': 'not-started', 'build-and-test': 'not-started' });
    const open = buildSpans(await load('unfinished.md'));
    expect(stateAt(open, at('10:09:00'))).toEqual({ 'code-generation': 'in-progress' });
  });
});

describe('performance (US-0309 NFR1)', () => {
  it('buildSpans on the spec-kit shard runs in under 50 ms, best of three, parsing excluded', async () => {
    const events = await loadSpec();
    let best = Infinity;
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      buildSpans(events);
      best = Math.min(best, performance.now() - t0);
    }
    expect(best).toBeLessThan(50);
  });
});

describe('robustness (US-0309 NFR2)', () => {
  it('blocks without a timestamp do not throw and do not move the intent start', () => {
    const text = [
      '## Note',
      '**Event**: STAGE_STARTED',
      '**Stage**: a',
      '',
      '---',
      '',
      '## Done',
      '**Timestamp**: 2026-11-30T10:00:00Z',
      '**Event**: STAGE_COMPLETED',
      '**Stage**: a',
      ''
    ].join('\n');
    const events = mergeAudits([{ source: 'x.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event, e.title) }));
    let spans;
    expect(() => (spans = buildSpans(events))).not.toThrow();
    expect(spans[0]).toEqual(intent('10:00:00', '10:00:00'));
    expect(spans.every((s) => Number.isFinite(s.startMs) && Number.isFinite(s.endMs))).toBe(true);
    expect(() => buildSpans([{ event: 'STAGE_STARTED', fields: { Stage: 'a' }, timeMs: -Infinity }, null, { event: 'X' }])).not.toThrow();
    expect(() => stateAt(events, at('10:00:00'))).not.toThrow();
  });
});

// US-0310 FR1, FR5, FR6.1: phase spans, an eventKey on each span, attempts at the jump.
describe('buildSpans for the waterfall (US-0310)', () => {
  const M = 60000;
  const ev = (i, event, fields, category) => ({ event, fields, category, timeMs: i * M, key: `a.md#${i}` });
  const events = [
    ev(0, 'STAGE_STARTED', { Stage: 'intent-capture', Phase: 'ideation' }, 'stage'),
    ev(5, 'STAGE_COMPLETED', { Stage: 'intent-capture', Phase: 'ideation' }, 'stage'),
    ev(6, 'STAGE_STARTED', { Stage: 'code-generation', Phase: 'construction' }, 'stage'),
    ev(7, 'SUBAGENT_DISPATCHED', { 'Agent Type': 'aidlc-developer-agent', Stage: 'code-generation' }, 'agent'),
    ev(8, 'UNIT_STARTED', { Unit: 'u1' }, 'unit'),
    ev(9, 'UNIT_COMPLETED', { Unit: 'u1' }, 'unit'),
    ev(10, 'SUBAGENT_COMPLETED', { 'Agent Type': 'aidlc-developer-agent' }, 'agent'),
    ev(11, 'STAGE_AWAITING_APPROVAL', { Stage: 'code-generation', Phase: 'construction' }, 'stage'),
    ev(15, 'GATE_APPROVED', { Stage: 'code-generation' }, 'gate'),
    ev(16, 'STAGE_COMPLETED', { Stage: 'code-generation', Phase: 'construction' }, 'stage')
  ];

  it('one phase span per Phase, from its first to its last event (FR1)', () => {
    const phases = buildSpans(events).filter((s) => s.kind === 'phase');
    expect(phases.map((p) => [p.name, p.startMs / M, p.endMs / M])).toEqual([
      ['ideation', 0, 5],
      ['construction', 6, 16]
    ]);
  });

  it('each span carries the key of the event that opened it (FR5)', () => {
    const spans = buildSpans(events);
    const key = (kind) => spans.find((s) => s.kind === kind).eventKey;
    expect(key('phase')).toBe('a.md#0');
    expect(spans.find((s) => s.kind === 'stage' && s.name === 'code-generation').eventKey).toBe('a.md#6');
    expect(key('agent')).toBe('a.md#7');
    expect(key('unit')).toBe('a.md#8');
    expect(key('gate')).toBe('a.md#11');
  });

  it('a backward jump keeps attempt numbers; attempt 2 opens at the jump (FR6.1)', () => {
    const jumped = [
      ev(0, 'STAGE_STARTED', { Stage: 'a' }, 'stage'),
      ev(2, 'STAGE_COMPLETED', { Stage: 'a' }, 'stage'),
      ev(3, 'STAGE_STARTED', { Stage: 'b' }, 'stage'),
      ev(4, 'STAGE_JUMPED', { Source: 'b', Target: 'a' }, 'stage'),
      ev(6, 'STAGE_COMPLETED', { Stage: 'a' }, 'stage')
    ];
    const a = buildSpans(jumped).filter((s) => s.kind === 'stage' && s.name === 'a');
    expect(a.map((s) => [s.attempt, s.startMs / M, s.eventKey])).toEqual([
      [1, 0, 'a.md#0'],
      [2, 4, 'a.md#4']
    ]);
  });
});

// US-1505 FR1, FR2.2, NFR3, NFR4: spans from one free session's journal lines.
describe('buildJournalSpans (US-1505)', () => {
  const FIX = path.resolve(__dirname, '../fixtures/journal/spans');
  const L = (name, atMs, extra = {}) => ({ sessionId: 's1', harness: 'claude', name, atMs, ...extra });
  // n sequential calls of one tool, each `dur` ms long, `gap` ms apart, from `t0`.
  const calls = (tool, n, { t0 = 100, dur = 100, gap = 10, turn = 1, agentId, id = tool } = {}) =>
    Array.from({ length: n }, (_, i) => {
      const s = t0 + i * (dur + gap);
      return [L('toolStart', s, { tool, toolId: `${id}${i}`, turn, agentId }), L('toolEnd', s + dur, { toolId: `${id}${i}`, turn, agentId })];
    }).flat();
  const tools = (spans) => spans.filter((s) => s.kind === 'tool');

  it('gives exactly the fixture expected spans, with the kinds turn, tool, agent and wait-permission (FR1.1, FR1.2)', async () => {
    const text = await fs.readFile(path.join(FIX, 'two-turns.jsonl'), 'utf8');
    const expected = JSON.parse(await fs.readFile(path.join(FIX, 'two-turns.expected.json'), 'utf8'));
    const lines = text
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    const { spans, skipped } = buildJournalSpans(lines, 99999);
    expect(spans).toEqual(expected);
    expect(skipped).toBe(0);
    expect(new Set(spans.map((s) => s.kind))).toEqual(new Set(['turn', 'tool', 'agent', 'wait-permission']));
  });

  it('merges 300 consecutive Read calls under 500 ms into one span with count 300 (FR1.3)', () => {
    const lines = [L('prompt', 0, { turn: 1 }), ...calls('Read', 300), L('stop', 40000, { turn: 1 })];
    const t = tools(buildJournalSpans(lines, 50000).spans);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ name: 'Read', count: 300, totalMs: 30000, startMs: 100, open: false });
  });

  it('starts a new span for a call of exactly 500 ms, another tool, another agent or the next turn (FR1.3)', () => {
    const long = [
      L('prompt', 0, { turn: 1 }),
      ...calls('Read', 2),
      ...calls('Read', 1, { t0: 500, dur: 500, id: 'L' }),
      ...calls('Read', 2, { t0: 1100, id: 'M' })
    ];
    expect(tools(buildJournalSpans(long, 9000).spans).map((s) => s.count)).toEqual([2, 1, 2]);
    const other = [L('prompt', 0, { turn: 1 }), ...calls('Read', 2), ...calls('Grep', 1, { t0: 400 }), ...calls('Read', 2, { t0: 600, id: 'R' })];
    expect(tools(buildJournalSpans(other, 9000).spans).map((s) => `${s.name}×${s.count}`)).toEqual(['Read×2', 'Grep×1', 'Read×2']);
    const agent = [L('prompt', 0, { turn: 1 }), ...calls('Read', 2), ...calls('Read', 2, { t0: 400, agentId: 'a1', id: 'A' })];
    expect(tools(buildJournalSpans(agent, 9000).spans).map((s) => [s.agentId, s.count])).toEqual([
      [null, 2],
      ['a1', 2]
    ]);
    const turns = [
      L('prompt', 0, { turn: 1 }),
      ...calls('Read', 2),
      L('stop', 320, { turn: 1 }),
      L('prompt', 350, { turn: 2 }),
      ...calls('Read', 2, { t0: 400, turn: 2, id: 'T' })
    ];
    expect(tools(buildJournalSpans(turns, 9000).spans).map((s) => [s.turn, s.count])).toEqual([
      [1, 2],
      [2, 2]
    ]);
  });

  it('keeps a running session last turn, an unfinished tool and an unfinished wait open up to nowMs (FR1.4)', () => {
    const lines = [
      L('prompt', 0, { turn: 1 }),
      L('toolStart', 100, { tool: 'Bash', toolId: 'b', turn: 1 }),
      L('waiting', 200, { reason: 'permission', toolId: 'b', turn: 1 })
    ];
    const { spans } = buildJournalSpans(lines, 5000);
    expect(spans.map((s) => [s.kind, s.open, s.endMs])).toEqual([
      ['turn', true, 5000],
      ['tool', true, 5000],
      ['wait-permission', true, 5000]
    ]);
    expect(buildJournalSpans(lines, 8000).spans[0].endMs).toBe(8000);
  });

  it('ends what is still open at the last line once the session is no longer running (FR1.4)', () => {
    const lines = [L('prompt', 0, { turn: 1 }), L('agentStart', 100, { agentId: 'a1', agentType: 'Explore', turn: 1 }), L('stop', 900, { turn: 1 })];
    const { spans } = buildJournalSpans(lines, 5000);
    expect(spans.find((s) => s.kind === 'turn')).toMatchObject({ open: false, endMs: 900 });
    expect(spans.find((s) => s.kind === 'agent')).toMatchObject({ open: true, endMs: 900 });
  });

  it('skips and counts an unpaired toolEnd, a toolEnd before its start and a malformed line; orders by start, then line order (FR1.5)', () => {
    const lines = [
      L('prompt', 0, { turn: 1 }),
      L('toolStart', 0, { tool: 'Read', toolId: 'r', turn: 1 }),
      L('toolEnd', 50, { toolId: 'nobody', turn: 1 }),
      '{not json',
      { name: 'toolStart', tool: 'Read', toolId: 'x' },
      L('toolEnd', 80, { toolId: 'r', turn: 1 }),
      L('toolStart', 300, { tool: 'Grep', toolId: 'g', turn: 1 }),
      L('toolEnd', 200, { toolId: 'g', turn: 1 }),
      L('agentEnd', 350, { agentId: 'ghost', turn: 1 }),
      L('stop', 400, { turn: 1 })
    ];
    const { spans, skipped } = buildJournalSpans(lines, 1000);
    expect(skipped).toBe(5);
    expect(spans.map((s) => s.kind + ':' + s.name)).toEqual(['turn:1', 'tool:Read', 'tool:Grep']);
    expect(spans[2]).toMatchObject({ open: true, endMs: 400 });
  });

  it('does not throw on a non-array or on empty input (FR1.5)', () => {
    expect(buildJournalSpans(null, 0)).toEqual({ spans: [], skipped: 0 });
    expect(buildJournalSpans([], 0)).toEqual({ spans: [], skipped: 0 });
  });

  it('ends a wait at the next line from the same agent, never after its tool end, and at the turn end when denied (FR2.2)', () => {
    const next = [
      L('prompt', 0, { turn: 1 }),
      L('toolStart', 10, { tool: 'Bash', toolId: 'b', turn: 1 }),
      L('waiting', 20, { reason: 'permission', toolId: 'b', turn: 1 }),
      L('toolStart', 30, { tool: 'Read', toolId: 'sub', agentId: 'a1', turn: 1 }),
      L('text', 70, { turn: 1 }),
      L('toolEnd', 90, { toolId: 'b', turn: 1 }),
      L('stop', 100, { turn: 1 })
    ];
    expect(buildJournalSpans(next, 999).spans.find((s) => s.kind === 'wait-permission')).toMatchObject({ startMs: 20, endMs: 70, open: false });
    const toolEnd = [
      L('prompt', 0, { turn: 1 }),
      L('toolStart', 10, { tool: 'Bash', toolId: 'b', agentId: 'a1', turn: 1 }),
      L('waiting', 20, { reason: 'permission', toolId: 'b', turn: 1 }),
      L('toolEnd', 40, { toolId: 'b', agentId: 'a1', turn: 1 }),
      L('stop', 100, { turn: 1 })
    ];
    expect(buildJournalSpans(toolEnd, 999).spans.find((s) => s.kind === 'wait-permission')).toMatchObject({ endMs: 40, open: false });
    const denied = [
      L('prompt', 0, { turn: 1 }),
      L('toolStart', 10, { tool: 'Bash', toolId: 'b', turn: 1 }),
      L('waiting', 20, { reason: 'permission', toolId: 'b', turn: 1 }),
      L('stop', 60, { turn: 1 })
    ];
    expect(buildJournalSpans(denied, 999).spans.find((s) => s.kind === 'wait-permission')).toMatchObject({ endMs: 60, open: false });
  });

  it('timeShare counts wait-permission time as waiting', () => {
    const { spans } = buildJournalSpans(
      [
        L('prompt', 0, { turn: 1 }),
        L('toolStart', 100, { tool: 'Bash', toolId: 'b', turn: 1 }),
        L('waiting', 200, { reason: 'permission', toolId: 'b', turn: 1 }),
        L('toolEnd', 600, { toolId: 'b', turn: 1 }),
        L('stop', 1000, { turn: 1 })
      ],
      2000
    );
    const turn = spans.find((s) => s.kind === 'turn');
    expect(timeShare(turn, spans).map((x) => x.ms)).toEqual([600, 400, 0]);
  });

  it('builds a 5 MB journal in under 500 ms (NFR3)', () => {
    const lines = [];
    let bytes = 0;
    let t = 0;
    for (let turn = 1; bytes < 5 * 1024 * 1024; turn++) {
      for (const l of [
        L('prompt', t, { turn }),
        ...calls(turn % 2 ? 'Read' : 'Edit', 50, { t0: t + 1, turn, id: `c${turn}-` }),
        L('stop', t + 6000, { turn })
      ]) {
        bytes += JSON.stringify(l).length + 1;
        lines.push(l);
      }
      t += 7000;
    }
    const started = performance.now();
    const { spans } = buildJournalSpans(lines, t);
    expect(performance.now() - started).toBeLessThan(500);
    expect(spans.length).toBeGreaterThan(100);
  });

  it('keeps no field outside the journal whitelist, so no prompt or tool text reaches a span (NFR4)', () => {
    const lines = [
      L('prompt', 0, { turn: 1, prompt: 'SECRET prompt', message: 'SECRET message' }),
      L('toolStart', 10, { tool: 'Bash', toolId: 'b', turn: 1, detail: 'SECRET detail', input: { command: 'SECRET' }, path: 'src/a.js' }),
      L('waiting', 20, { reason: 'permission', toolId: 'b', turn: 1, text: 'SECRET' }),
      L('toolEnd', 30, { toolId: 'b', turn: 1, output: 'SECRET output' }),
      L('agentStart', 40, { agentId: 'a1', agentType: 'Explore', turn: 1, task: 'SECRET task' }),
      L('stop', 50, { turn: 1 })
    ];
    const { spans } = buildJournalSpans(lines, 60);
    expect(JSON.stringify(spans)).not.toContain('SECRET');
    const allowed = new Set(['kind', 'name', 'turn', 'startMs', 'endMs', 'open', 'tool', 'toolId', 'agentId', 'agent', 'count', 'totalMs']);
    for (const s of spans) for (const k of Object.keys(s)) expect(allowed.has(k), k).toBe(true);
  });
});
