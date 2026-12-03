// US-0507 FR6.1: a Unit runs from BOLT_STARTED or WORKTREE_CREATED until BOLT_COMPLETED, as builds log today.
import { describe, expect, it } from 'vitest';
import { unitDetails, unitStatuses } from '../../src/main/parsers/units.js';
import { buildSpans } from '../../src/main/parsers/spans.js';

const dag = { units: [{ name: 'u1-a' }, { name: 'u2-b' }, { name: 'u3-c' }] };
const ev = (event, slug) => ({ event, fields: { 'Bolt slug': slug } });

describe('unitStatuses (US-0507 FR6.1)', () => {
  it('counts a Unit as running from WORKTREE_CREATED or BOLT_STARTED and done from BOLT_COMPLETED', () => {
    const events = [ev('WORKTREE_CREATED', 'u1-a'), ev('BOLT_STARTED', 'u2-b'), ev('BOLT_STARTED', 'u1-a'), ev('BOLT_COMPLETED', 'u1-a')];
    expect(unitStatuses(dag, events)).toEqual({ 'u1-a': 'done', 'u2-b': 'running', 'u3-c': 'pending' });
  });

  it('still reads UNIT_STARTED and UNIT_COMPLETED by their Unit field, and ignores unknown Units', () => {
    const events = [{ event: 'UNIT_STARTED', fields: { Unit: 'u3-c' } }, { event: 'UNIT_COMPLETED', fields: { Unit: 'u2-b' } }, ev('BOLT_STARTED', 'u9-x')];
    expect(unitStatuses(dag, events)).toEqual({ 'u1-a': 'pending', 'u2-b': 'done', 'u3-c': 'running' });
  });
});

// US-0306 FR1, FR3, FR4, A1: per-unit details for the live unit graph.
describe('unitDetails (US-0306)', () => {
  const at = (t, event, fields = {}) => ({ timeMs: t, event, fields, category: fields.Stage ? 'stage' : undefined });
  const events = [
    at(1000, 'BOLT_STARTED', { 'Bolt slug': 'u1-a' }),
    at(1100, 'STAGE_STARTED', { Stage: 'functional-design', Unit: 'u1-a' }),
    at(2000, 'STAGE_COMPLETED', { Stage: 'functional-design', Unit: 'u1-a' }),
    at(2000, 'BOLT_COMPLETED', { 'Bolt slug': 'u1-a' }),
    at(3000, 'BOLT_STARTED', { 'Bolt slug': 'u2-b' }),
    at(3000, 'BOLT_STARTED', { 'Bolt slug': 'u3-c' }),
    at(3100, 'STAGE_STARTED', { Stage: 'code-generation', Unit: 'u2-b' }),
    at(3500, 'STAGE_JUMPED', { Source: 'code-generation', Target: 'functional-design', Direction: 'BACKWARD', Unit: 'u2-b' }),
    at(3600, 'STAGE_JUMPED', { Source: 'functional-design', Target: 'code-generation', Direction: 'FORWARD', Unit: 'u2-b' }),
    at(3700, 'SUBAGENT_DISPATCHED', { 'Agent Type': 'aidlc-developer-agent', Stage: 'code-generation' }),
    at(3800, 'STAGE_AWAITING_APPROVAL', { Stage: 'code-generation', Unit: 'u2-b' })
  ];
  const files = [
    { dir: 'construction/u1-a/functional-design', files: [{ name: 'design.md', rel: 'construction/u1-a/functional-design/design.md' }] },
    { dir: 'construction/u1-a/functional-design/reviews', files: [{ name: 'review-1.md', rel: 'construction/u1-a/functional-design/reviews/review-1.md' }] },
    { dir: 'construction/build-and-test', files: [{ name: 'results.md', rel: 'construction/build-and-test/results.md' }] }
  ];
  const r = (t, tokens, usd) => ({ at: t, input: tokens, output: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, usd });
  const readings = [r(500, 0, 0), r(2000, 1000, 1), r(3000, 1000, 1), r(4000, 2000, 3)];
  const info = unitDetails(dag, events, buildSpans(events), files, readings);

  it('gives a running unit its stage, agent and start time (FR1.1, FR1.2)', () => {
    expect(info['u2-b']).toMatchObject({ stage: 'code-generation', agent: 'aidlc-developer-agent', startMs: 3000 });
    expect(info['u1-a'].startMs).toBe(1000);
  });

  it('marks a running unit waiting at a gate on its stage (FR1.3)', () => {
    expect(info['u2-b'].gateOpen).toBe(true);
    expect(info['u1-a'].gateOpen).toBe(false);
  });

  it('counts backward jumps with from, to and time, and ignores forward ones (FR3.1, FR3.2)', () => {
    expect(info['u2-b'].rework).toEqual([{ from: 'code-generation', to: 'functional-design', atMs: 3500 }]);
    expect(info['u1-a'].rework).toEqual([]);
  });

  it('lists the stages, artifacts and reviews of a unit, and empty lists when there are none (FR4.1)', () => {
    expect(info['u1-a'].stages).toEqual(['functional-design']);
    expect(info['u1-a'].artifacts).toEqual([{ name: 'design.md', rel: 'construction/u1-a/functional-design/design.md' }]);
    expect(info['u1-a'].reviews).toEqual([{ name: 'review-1.md', rel: 'construction/u1-a/functional-design/reviews/review-1.md' }]);
    expect(info['u3-c']).toMatchObject({ stages: [], artifacts: [], reviews: [], rework: [] });
  });

  it('splits cost evenly between parallel units and marks it an estimate (A1)', () => {
    expect(info['u1-a'].cost).toMatchObject({ tokens: 1000, estimate: false });
    expect(info['u2-b'].cost).toMatchObject({ tokens: 500, usd: 1, estimate: true });
    expect(info['u3-c'].cost.tokens).toBe(500);
  });

  it('returns an empty object without a DAG and survives missing inputs', () => {
    expect(unitDetails(null, events, [], [], [])).toEqual({});
    expect(unitDetails(dag, undefined, undefined, undefined, undefined)['u1-a']).toMatchObject({ stage: null, agent: null, startMs: null, cost: null });
  });
});
