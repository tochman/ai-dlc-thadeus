// US-1307: the team insight rows, groups and good patterns, from fixture data only.
import { describe, expect, it } from 'vitest';
import { goodPatterns, groupRows, intentRows } from '../../src/main/parsers/teamInsights.js';

const ANNA = { email: 'anna@x.se', name: 'Anna' };
const BO = { email: 'bo@x.se', name: 'Bo' };
const pr = (story, author, agent = 0, hand = 10) => ({ sha: `s-${story}`, story, author, evidence: true, agent, hand, mixed: 0, mergedAt: 1 });

const cost = (usd, rework, hosts, models = ['opus']) => ({
  total: { usd },
  rework: { total: { usd: rework }, share: rework / usd },
  machines: hosts.map((host) => ({ host })),
  byModel: models.map((name) => ({ name }))
});

const INPUT = {
  intents: [
    { dirName: 'a', scope: 'feature', status: 'complete' },
    { dirName: 'b', scope: 'quick-fix', status: 'complete' },
    { dirName: 'c', scope: 'feature', status: 'in-flight' }
  ],
  perIntent: { a: cost(10, 1, ['mac']), b: cost(4, 2, ['mac', 'linux'], ['sonnet']), c: null },
  stories: { a: ['US-1'], b: ['US-2'], c: ['US-3'] },
  prs: [pr('US-1', ANNA, 10, 0), pr('US-2', BO)],
  hints: [{ intent: 'a' }, { intent: 'a' }, { intent: 'b' }]
};

describe('intentRows (US-1307 FR1.1, FR1.2)', () => {
  it('gives each intent its machines, cost, rework, models, scope and hint count', () => {
    const [a, b] = intentRows(INPUT);
    expect(a).toMatchObject({ dirName: 'a', machines: ['mac'], usd: 10, reworkUsd: 1, models: ['opus'], scope: 'feature', finished: true, hints: 2 });
    expect(b.machines).toEqual(['mac', 'linux']);
  });

  it("takes the author from its first story's merged PR", () => {
    expect(intentRows(INPUT)[0].author).toEqual(ANNA);
  });

  it('marks an intent without a merged PR as not merged yet (author null) and without cost as zero', () => {
    const c = intentRows(INPUT)[2];
    expect(c).toMatchObject({ author: null, usd: 0, reworkUsd: 0, machines: [], finished: false, hints: 0 });
  });
});

describe('estimated cost in the team rows (US-0090 AC3)', () => {
  const input = { ...INPUT, perIntent: { ...INPUT.perIntent, b: { ...cost(4, 2, ['linux']), total: { usd: 4, estimated: true } } } };

  it('marks an intent and every group holding it as estimated, and leaves confirmed costs unmarked', () => {
    const rows = intentRows(input);
    expect(rows.map((r) => r.estimated)).toEqual([false, true, false]);
    expect(groupRows(rows, 'team')[0].estimated).toBe(true);
    const byMachine = Object.fromEntries(groupRows(rows, 'machine').map((g) => [g.key, g.estimated]));
    expect(byMachine).toEqual({ mac: false, linux: true, null: false });
    expect(groupRows(intentRows(INPUT), 'team')[0].estimated).toBe(false);
  });
});

describe('groupRows (US-1307 FR1, FR1.3, FR2.1, FR2.2)', () => {
  const rows = intentRows(INPUT);

  it('gives the team one group with the same figures as the total', () => {
    const [team] = groupRows(rows, 'team');
    expect(team).toMatchObject({ key: 'team', intents: 3, usd: 14, reworkUsd: 3, stories: 3, hints: 3 });
    expect(team.reworkShare).toBeCloseTo(3 / 14);
    expect(team.costPerStory).toBeCloseTo(14 / 3);
    expect(team.aiShare).toBeCloseTo(10 / 20);
  });

  it('counts an intent that ran on two machines in both machine groups', () => {
    const groups = groupRows(rows, 'machine');
    expect(groups.map((g) => [g.key, g.intents, g.usd])).toEqual([
      ['linux', 1, 4],
      ['mac', 2, 14],
      [null, 1, 0]
    ]);
  });

  it('groups by person by e-mail, shown by name, with not merged yet last', () => {
    const groups = groupRows(rows, 'person');
    expect(groups.map((g) => [g.key, g.label, g.intents])).toEqual([
      ['anna@x.se', 'Anna', 1],
      ['bo@x.se', 'Bo', 1],
      [null, null, 1]
    ]);
    expect(groups[0].aiShare).toBe(1);
  });

  it("gives Me only this clone's own intents, and nothing without an e-mail", () => {
    expect(groupRows(rows, 'me', 'bo@x.se').map((g) => [g.key, g.usd, g.hints])).toEqual([['bo@x.se', 4, 1]]);
    expect(groupRows(rows, 'me', null)).toEqual([]);
  });

  it('gives null shares when there is nothing to divide', () => {
    const [g] = groupRows([{ ...rows[2], stories: [] }], 'team');
    expect(g).toMatchObject({ reworkShare: null, costPerStory: null, aiShare: null });
  });
});

describe('goodPatterns (US-1307 FR3)', () => {
  const row = (dirName, usd, reworkUsd, models, scope) => ({
    dirName,
    usd,
    reworkUsd,
    models,
    scope,
    stories: ['US-x'],
    finished: true,
    author: ANNA,
    machines: [],
    hints: 0,
    prs: []
  });

  it('says there is not enough data below three finished intents', () => {
    expect(goodPatterns([row('a', 1, 0, ['opus'], 'feature'), row('b', 1, 0, ['opus'], 'feature'), { ...row('c', 1, 0, [], 'x'), finished: false }])).toEqual({
      enough: false
    });
  });

  it('counts the models and scopes of the lowest third by rework share and by cost per story', () => {
    const rows = [
      row('cheap', 1, 0.5, ['haiku'], 'quick-fix'), // lowest cost per story
      row('clean', 9, 0, ['sonnet'], 'feature'), // lowest rework share
      row('mid1', 10, 6, ['opus'], 'feature'),
      row('mid2', 11, 7, ['opus'], 'feature'),
      row('mid3', 12, 8, ['opus'], 'feature'),
      row('dear', 13, 9, ['opus'], 'enterprise')
    ];
    expect(goodPatterns(rows)).toEqual({
      enough: true,
      intents: 2,
      models: [
        { name: 'haiku', count: 1 },
        { name: 'sonnet', count: 1 }
      ],
      scopes: [
        { name: 'feature', count: 1 },
        { name: 'quick-fix', count: 1 }
      ]
    });
  });

  it('never names a person', () => {
    const rows = ['a', 'b', 'c'].map((d) => row(d, 1, 0, ['opus'], 'feature'));
    expect(JSON.stringify(goodPatterns(rows))).not.toMatch(/anna|Anna/);
  });
});
