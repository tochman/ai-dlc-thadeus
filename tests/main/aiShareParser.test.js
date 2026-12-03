// US-1306: the pure AI share rules (class per file, span, evidence, roll-up), shared by main and the renderer.
import { describe, expect, it } from 'vitest';
import { NOT_READ_YET, classifyFile, prShare, rollUp, spanOf } from '../../src/main/parsers/aiShare.js';
import { isoWeek } from '../../src/main/parsers/velocity.js';

const H = 3600 * 1000;
const MERGED = Date.parse('2026-12-01T12:00:00Z');
const w = (path, atMs, extra = {}) => ({ path, atMs, model: 'claude-opus-5-5', harness: 'claude', ...extra });

describe('classifyFile, the class of one changed file (US-1306 FR4, AC1.2.2–AC1.2.4)', () => {
  it('is hand when no agent wrote the file', () => {
    expect(classifyFile([], 'x\n')).toBe('hand');
  });

  it('is agent when the last write is the merged text, or its Edit text is still in it', () => {
    expect(classifyFile([w('a.js', 1, { content: 'old\n' }), w('a.js', 2, { content: 'A\n' })], 'A\n')).toBe('agent');
    expect(classifyFile([w('a.js', 1, { newString: 'const b = 2;' })], 'const a = 1;\nconst b = 2;\n')).toBe('agent');
  });

  it('is mixed when the merged text changed after the last agent write, or the file is gone', () => {
    expect(classifyFile([w('a.js', 1, { content: 'A\n' })], 'A changed by hand\n')).toBe('mixed');
    expect(classifyFile([w('a.js', 1, { newString: 'mine' })], 'theirs\n')).toBe('mixed');
    expect(classifyFile([w('a.js', 1, { newString: '' })], 'x\n')).toBe('mixed'); // an empty edit proves nothing
    expect(classifyFile([w('a.js', 1, { content: 'A\n' })], undefined)).toBe('mixed');
  });
});

describe('spanOf, the time a PR was worked in (US-1306 FR3.1, AC1.2.5)', () => {
  it('starts at the earliest intent start before the merge, labelled estimate', () => {
    expect(spanOf(MERGED, [MERGED - 2 * H, MERGED - 5 * H, MERGED + H])).toEqual({ fromMs: MERGED - 5 * H, toMs: MERGED, estimate: true, basis: 'intent' });
  });

  it('starts 24 hours before the merge with no intent start', () => {
    expect(spanOf(MERGED, [])).toEqual({ fromMs: MERGED - 24 * H, toMs: MERGED, estimate: true, basis: '24h' });
    expect(spanOf(MERGED, [MERGED + H, null])).toMatchObject({ basis: '24h' });
  });
});

const PR = {
  sha: 'aaa',
  pr: 220,
  story: 'US-1306',
  mergedAt: MERGED,
  subject: 'feat(US-1306): x (#220)',
  files: [
    { path: 'src/a.js', lines: 10, text: true },
    { path: 'src/b.js', lines: 4, text: true },
    { path: 'src/c.js', lines: 6, text: true },
    { path: 'img.png', lines: 0, text: false }
  ]
};
const SPAN = spanOf(MERGED, []);
const blobs = new Map([
  ['aaa:src/a.js', 'A\n'],
  ['aaa:src/b.js', 'B by hand\n'],
  ['aaa:src/c.js', 'C\n']
]);

describe('prShare, one PR split into agent, hand and mixed lines (US-1306 FR4, FR5, AC1.3.x)', () => {
  it('gives each file its class, the agent lines by harness and model, and the span basis', () => {
    const sessions = [
      {
        firstMs: MERGED - 3 * H,
        lastMs: MERGED - H,
        writes: [
          w('src/a.js', MERGED - 2 * H, { content: 'A\n' }),
          w('src/b.js', MERGED - 2 * H, { content: 'B\n', harness: 'opencode', model: 'gpt-5' }),
          w('src/a.js', MERGED - 30 * H, { content: 'outside the span' })
        ]
      }
    ];
    expect(prShare(PR, sessions, blobs, SPAN)).toEqual({
      sha: 'aaa',
      pr: 220,
      story: 'US-1306',
      mergedAt: MERGED,
      subject: 'feat(US-1306): x (#220)',
      evidence: true,
      estimate: true,
      basis: '24h',
      agent: 10,
      hand: 6,
      mixed: 4,
      byTool: { 'claude|claude-opus-5-5': 10 }
    });
  });

  it('is no evidence, with no lines counted, when no session overlaps the span or the blobs could not be read', () => {
    const before = [{ firstMs: MERGED - 48 * H, lastMs: MERGED - 30 * H, writes: [] }];
    expect(prShare(PR, before, blobs, SPAN)).toMatchObject({ evidence: false, agent: 0, hand: 0, mixed: 0, byTool: {} });
    expect(prShare(PR, [{ firstMs: MERGED - H, lastMs: MERGED, writes: [] }], null, SPAN)).toMatchObject({ evidence: false, hand: 0 });
  });
});

const result = (sha, story, mergedAt, split, extra = {}) => ({
  sha,
  pr: 1,
  story,
  mergedAt,
  subject: sha,
  evidence: true,
  estimate: true,
  basis: 'intent',
  agent: 0,
  hand: 0,
  mixed: 0,
  byTool: {},
  ...split,
  ...extra
});

describe('rollUp per story, epic, release, week and tool (US-1306 FR5.2, FR6, AC1.4.x, AC1.5.x)', () => {
  const prs = [
    result('p1', 'US-1306', MERGED, { agent: 30, hand: 10 }, { byTool: { 'claude|opus': 20, 'opencode|gpt-5': 10 } }),
    result('p2', 'US-1306', MERGED - 24 * H, { hand: 20, mixed: 20 }),
    result('p3', 'US-1305', MERGED - 8 * 24 * H, {}, { evidence: false }),
    result('p4', 'US-1305', MERGED - 8 * 24 * H, { hand: 5 }),
    result('p5', null, MERGED, { agent: 5 }, { byTool: { 'claude|opus': 5 } })
  ];
  const epics = [{ id: 'EPIC-13', parsed: { stories: [{ id: 'US-1305' }, { id: 'US-1306' }, { id: 'US-1399' }] } }];
  const releases = [{ version: 'v0.3.39', stories: [{ story: { id: 'US-1306' } }] }];
  const out = rollUp({ prs, epics, releases });

  it('sums a story over its PRs with the share over lines with evidence, and lists its PRs newest first', () => {
    expect(out.stories['US-1306']).toMatchObject({ agent: 30, hand: 30, mixed: 20, prs: 2, noEvidence: 0, withAgent: 2, share: 30 / 80 });
    expect(out.stories['US-1306'].list.map((p) => p.sha)).toEqual(['p1', 'p2']);
    expect(out.stories['US-1305']).toMatchObject({ hand: 5, prs: 2, noEvidence: 1, withAgent: 0, share: 0 });
  });

  it('sums an epic and a release over their stories, and leaves out what has no PRs', () => {
    expect(out.epics['EPIC-13']).toMatchObject({ agent: 30, hand: 35, mixed: 20, prs: 4, noEvidence: 1 });
    expect(out.releases['v0.3.39']).toMatchObject({ agent: 30, prs: 2 });
    expect(rollUp({ prs: [], epics, releases })).toMatchObject({ epics: {}, releases: {}, weeks: [], total: { prs: 0, share: null } });
  });

  it('gives the share per ISO week, the share of PRs with agent work, and the agent lines by harness and model', () => {
    expect(out.weeks.map((x) => x.week)).toEqual([isoWeek(MERGED - 8 * 24 * H), isoWeek(MERGED)].filter((v, i, a) => a.indexOf(v) === i).sort());
    expect(out.total).toMatchObject({ agent: 35, prs: 5, noEvidence: 1, withAgent: 3, prShare: 3 / 4 });
    expect(out.tools.filter((x) => !x.notReadYet)).toEqual([
      { harness: 'claude', model: 'opus', lines: 25 },
      { harness: 'opencode', model: 'gpt-5', lines: 10 }
    ]);
    expect(out.tools.filter((x) => x.notReadYet).map((x) => x.harness)).toEqual(NOT_READ_YET);
    expect(NOT_READ_YET).toEqual(['codex', 'kiro']);
  });
});
