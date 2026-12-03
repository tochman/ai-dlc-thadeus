// US-0307 FR1, NFR1, NFR3: groupEvents folds audit events into gate, review and jump groups.
import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { groupEvents } from '../../src/shared/eventGroups.js';
import { NOISY_EVENTS, categoryOf, mergeAudits } from '../../src/main/parsers/audit.js';

let n = 0;
const ev = (event, minute, fields = {}) => ({ key: `a.md#${n++}`, event, fields, timeMs: minute * 60000, timestamp: new Date(minute * 60000).toISOString() });
const keys = (g) => g.events.map((e) => e.key);

describe('groupEvents (US-0307 FR1)', () => {
  it('gate approved: takes in the stage’s questions, leaves other events out, carries the wait', () => {
    const wait = ev('STAGE_AWAITING_APPROVAL', 0, { Stage: 'design' });
    const ask = ev('QUESTION_ASKED', 1, { Stage: 'design' });
    const other = ev('QUESTION_ASKED', 2, { Stage: 'code-generation' });
    const started = ev('STAGE_STARTED', 3, { Stage: 'design' });
    const answer = ev('QUESTION_ANSWERED', 4, { Stage: 'design' });
    const ok = ev('GATE_APPROVED', 10, { Stage: 'design' });
    const groups = groupEvents([wait, ask, other, started, answer, ok]);
    expect(groups).toHaveLength(1);
    const [g] = groups;
    expect(g).toMatchObject({ kind: 'gate', stage: 'design', startMs: 0, endMs: 600000 });
    expect(keys(g)).toEqual([wait.key, ask.key, answer.key, ok.key]);
    expect(g.summary).toEqual({ stage: 'design', waitMs: 600000, outcome: 'approved' });
  });

  it('gate rejected', () => {
    const [g] = groupEvents([ev('STAGE_AWAITING_APPROVAL', 0, { Stage: 'design' }), ev('GATE_REJECTED', 5, { Stage: 'design' })]);
    expect(g.summary).toEqual({ stage: 'design', waitMs: 300000, outcome: 'rejected' });
  });

  it('gate still open at the end, and an approval of another stage does not close it', () => {
    const groups = groupEvents([
      ev('STAGE_AWAITING_APPROVAL', 0, { Stage: 'design' }),
      ev('QUESTION_REPLIED', 2, { Stage: 'design' }),
      ev('GATE_APPROVED', 3, { Stage: 'other' })
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].events).toHaveLength(2);
    expect(groups[0].summary.outcome).toBe('open');
  });

  it('review rounds of one stage and unit form a group, split by a gate', () => {
    const r = (event, m, Verdict, Unit = 'u1') => ev(event, m, { Stage: 'functional-design', Unit, ...(Verdict ? { Verdict } : {}) });
    const groups = groupEvents([
      r('REVIEW_REQUESTED', 0),
      r('REVIEW_COMPLETED', 1, 'NOT-READY'),
      r('REVIEW_REQUESTED', 2, null, 'u2'),
      r('REVIEW_REQUESTED', 3),
      r('REVIEW_COMPLETED', 4, 'READY'),
      ev('GATE_APPROVED', 5, { Stage: 'functional-design' }),
      r('REVIEW_REQUESTED', 6),
      r('REVIEW_COMPLETED', 7, 'READY')
    ]);
    const reviews = groups.filter((g) => g.kind === 'review');
    expect(reviews).toHaveLength(3);
    expect(reviews[0].summary).toEqual({ stage: 'functional-design', unit: 'u1', verdicts: ['NOT-READY', 'READY'] });
    expect(reviews[0].events).toHaveLength(4);
    expect(reviews[1].summary.unit).toBe('u2');
    expect(reviews[2].summary.verdicts).toEqual(['READY']);
  });

  it('jump: the events with the same timestamp, and the invalidated count', () => {
    const jump = ev('STAGE_JUMPED', 5, {
      Direction: 'BACKWARD',
      Source: 'build-and-test',
      Target: 'code-generation',
      'Invalidated Downstream Artifacts': '["a.md","b.md"]'
    });
    const same = { ...ev('STAGE_STARTED', 5, { Stage: 'code-generation' }) };
    const later = ev('STAGE_COMPLETED', 6, { Stage: 'code-generation' });
    const [g, ...rest] = groupEvents([ev('STAGE_STARTED', 1), jump, same, later]);
    expect(rest).toHaveLength(0);
    expect(g.kind).toBe('jump');
    expect(keys(g)).toEqual([jump.key, same.key]);
    expect(g.summary).toEqual({ direction: 'BACKWARD', source: 'build-and-test', target: 'code-generation', invalidated: 2 });
  });

  it('jump with the invalidated field missing or unreadable counts 0', () => {
    expect(groupEvents([ev('STAGE_JUMPED', 1, { Direction: 'FORWARD' })])[0].summary.invalidated).toBe(0);
    expect(groupEvents([ev('STAGE_JUMPED', 1, { 'Invalidated Downstream Artifacts': '[not json' })])[0].summary.invalidated).toBe(0);
  });

  it('gives the same result twice and leaves events that fit no group out (FR1.5)', () => {
    const events = [ev('STAGE_STARTED', 0), ev('STAGE_AWAITING_APPROVAL', 1, { Stage: 's' }), ev('GATE_APPROVED', 2, { Stage: 's' })];
    const copy = structuredClone(events);
    const once = groupEvents(events);
    expect(groupEvents(events)).toEqual(once);
    expect(events).toEqual(copy);
    expect(once.flatMap(keys)).not.toContain(events[0].key);
  });
});

// NFR1, A4: the real spec-kit intent, read in place (pattern from spans.test.js).
const SPEC = path.resolve(__dirname, '../../aidlc/spaces/default/intents/261119-spec-kit-framework');

describe('groupEvents speed (US-0307 NFR1)', () => {
  it('groups and filters the spec-kit audit in under 100 ms', async () => {
    const text = await fs.readFile(path.join(SPEC, 'audit/macbookpro-95cba7b6a821.md'), 'utf8');
    const events = mergeAudits([{ source: 'spec-kit.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event, e.title) }));
    expect(events.length).toBeGreaterThan(2000);
    const t0 = performance.now();
    const groups = groupEvents(events);
    const shown = events.filter((e) => !NOISY_EVENTS.has(e.event));
    const ms = performance.now() - t0;
    expect(groups.length).toBeGreaterThan(0);
    expect(shown.length).toBeGreaterThan(0);
    expect(ms).toBeLessThan(100);
  });
});
