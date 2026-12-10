// US-0308 FR1.2, FR1.3, FR2-FR5: the pure replay helpers.
import { describe, expect, it } from 'vitest';
import { advance, clipSpans, currentStage, markersOf, questionAt, stepMarker } from '../../src/renderer/replay.js';
import { findGaps } from '../../src/renderer/Waterfall.jsx';

const M = 60000;
const spans = [
  { kind: 'intent', name: 'intent', startMs: 0, endMs: 60 * M, open: false },
  { kind: 'stage', name: 'requirements-analysis', startMs: 0, endMs: 20 * M, open: false },
  { kind: 'gate', name: 'requirements-analysis', stage: 'requirements-analysis', startMs: 15 * M, endMs: 20 * M, open: false },
  { kind: 'stage', name: 'code-generation', startMs: 30 * M, endMs: 60 * M, open: true },
  { kind: 'question', name: 'q1', stage: 'code-generation', startMs: 35 * M, endMs: 40 * M, open: false, eventKey: 'k#2' },
  { kind: 'park', name: 'park', startMs: 45 * M, endMs: 50 * M, open: false }
];

describe('clipSpans (FR1.2)', () => {
  it('keeps only the spans started by t', () => {
    expect(clipSpans(spans, 10 * M).map((s) => s.name)).toEqual(['intent', 'requirements-analysis']);
  });

  it('ends a span still running at t at t and marks it open; a finished one is kept as it was', () => {
    const c = clipSpans(spans, 32 * M);
    const cg = c.find((s) => s.name === 'code-generation');
    expect(cg).toMatchObject({ endMs: 32 * M, open: true });
    expect(c.find((s) => s.kind === 'gate')).toMatchObject({ endMs: 20 * M, open: false });
  });

  it('copes with no spans', () => {
    expect(clipSpans(undefined, 0)).toEqual([]);
  });
});

describe('markersOf and stepMarker (FR4)', () => {
  const markers = markersOf(spans);

  it('lists stage starts, gates, questions and parks in time order', () => {
    expect(markers.map((m) => [m.kind, m.t / M])).toEqual([
      ['stage', 0],
      ['gate', 15],
      ['stage', 30],
      ['question', 35],
      ['park', 45]
    ]);
  });

  it('steps to the next and the previous marker, and null past the ends', () => {
    expect(stepMarker(markers, 15 * M, 1).t).toBe(30 * M);
    expect(stepMarker(markers, 31 * M, -1).t).toBe(30 * M);
    expect(stepMarker(markers, 45 * M, 1)).toBeNull();
    expect(stepMarker(markers, 0, -1)).toBeNull();
  });
});

describe('advance (FR2, FR3)', () => {
  it('moves the playhead by the elapsed time times the speed', () => {
    expect(advance(0, 1000, 60, [], 60 * M)).toEqual({ t: M, skippedMs: 0 });
  });

  it('stops at the end', () => {
    expect(advance(59 * M, 1000, 600, [], 60 * M).t).toBe(60 * M);
  });

  it('jumps over an idle gap it lands in and reports its length', () => {
    expect(advance(19 * M, 2000, 60, [{ start: 20 * M, end: 30 * M }], 60 * M)).toEqual({ t: 30 * M, skippedMs: 10 * M });
  });

  it('leaves a playhead outside every gap alone', () => {
    expect(advance(31 * M, 1000, 60, [{ start: 20 * M, end: 30 * M }], 60 * M)).toEqual({ t: 32 * M, skippedMs: 0 });
  });
});

describe('findGaps with a threshold (FR3)', () => {
  it('finds a 3-minute gap at 2 minutes, but not at the default 30', () => {
    const rows = [
      { startMs: 0, endMs: 10 * M },
      { startMs: 13 * M, endMs: 20 * M }
    ];
    expect(findGaps(rows, 2 * M)).toEqual([{ start: 10 * M, end: 13 * M }]);
    expect(findGaps(rows)).toEqual([]);
  });
});

describe('questionAt (FR5)', () => {
  const events = [
    { event: 'QUESTION_ASKED', key: 'k#2', timeMs: 35 * M, fields: { 'Question Id': 'q1', Options: '["A. Yes","B. No"]', Stage: 'code-generation' } },
    {
      event: 'QUESTION_REPLIED',
      key: 'k#3',
      timeMs: 40 * M,
      fields: { 'Question Id': 'q1', Question: 'Ship it?', Reply: 'A. Yes', Options: '["A. Yes","B. No"]' }
    }
  ];

  it('returns the question waiting at t with its text, options and reply', () => {
    expect(questionAt(events, spans, 36 * M)).toEqual({ id: 'q1', text: 'Ship it?', options: ['A. Yes', 'B. No'], reply: 'A. Yes' });
  });

  it('gives a null reply when none was logged, and options [] when they do not parse', () => {
    const asked = [{ ...events[0], fields: { 'Question Id': 'q1', Question: 'Ship it?', Options: 'not json' } }];
    expect(questionAt(asked, spans, 36 * M)).toEqual({ id: 'q1', text: 'Ship it?', options: [], reply: null });
  });

  it('is null outside every question', () => {
    expect(questionAt(events, spans, 41 * M)).toBeNull();
  });
});

describe('currentStage (FR1.3)', () => {
  it('names the stage in progress at t, or null between stages', () => {
    expect(currentStage(spans, 5 * M)).toBe('requirements-analysis');
    expect(currentStage(spans, 25 * M)).toBeNull();
    expect(currentStage(spans, 59 * M)).toBe('code-generation');
  });
});

// US-1505 FR4.3: commits are markers at their commit time.
describe('commit markers (US-1505 FR4.3)', () => {
  it('adds each commit with a time as a commit marker, in time order with the others', () => {
    const commits = [
      { hash: 'c2', subject: 'feat: two', time: 32 * M },
      { hash: 'c1', subject: 'feat: one', time: 5 * M },
      { hash: 'c3', subject: 'feat: three', time: null }
    ];
    const m = markersOf(spans, commits);
    expect(m.filter((x) => x.kind === 'commit')).toEqual([
      { t: 5 * M, kind: 'commit', name: 'feat: one' },
      { t: 32 * M, kind: 'commit', name: 'feat: two' }
    ]);
    expect(m.map((x) => x.t)).toEqual([...m.map((x) => x.t)].sort((a, b) => a - b));
  });

  it('gives the same markers as before without commits', () => {
    expect(markersOf(spans, undefined)).toEqual(markersOf(spans));
  });
});
