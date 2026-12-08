import { describe, it, expect } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { mergeAudits } from '../../src/main/parsers/audit.js';
import { categoryOf } from '../../src/main/parsers/audit.js';
import { buildSpans, timeShare, stateAt } from '../../src/main/parsers/spans.js';
import { parseState } from '../../src/main/parsers/state.js';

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
