// US-1502 FR1–FR6, NFR2: turn kinds from journal lines, one test or more per rule.
import { describe, expect, it } from 'vitest';
import { TURN_RULES, classifyTurns } from '../../src/shared/turnKind.js';

/** One turn's lines: a start, an optional waiting, an end. Times default to n*100 .. n*100+50. */
function turn(n, { command, atMs = n * 100, endMs = atMs + 50, shard, endShard, waiting } = {}) {
  const start = { sessionId: 's1', harness: 'claude', atMs, name: 'prompt', turn: n, git: null };
  if (command) start.command = command;
  if (shard != null) start.shard = shard;
  const out = [start];
  if (waiting) out.push({ sessionId: 's1', harness: 'claude', atMs: atMs + 10, name: 'waiting', reason: waiting, turn: n });
  const end = { sessionId: 's1', harness: 'claude', atMs: endMs, name: 'stop', turn: n, git: null };
  if (endShard != null) end.shard = endShard;
  out.push(end);
  return out;
}

const ctx = (extra = {}) => ({ sessionId: 's1', activeIntent: 'i-1', activeFeature: '001-login', auditTurns: [], shardIntent: 'i-shard', ...extra });

describe('classifyTurns', () => {
  it('lists the rules in the order they are tried (FR1.1)', () => {
    expect(TURN_RULES).toEqual(['command', 'audit', 'shard', 'carry', 'session', 'free']);
  });

  it('US-1508 FR2.1: three /aidlc turns give aidlc by command, two plain prompts after them aidlc by session', () => {
    const lines = [
      ...turn(1, { command: '/aidlc' }),
      ...turn(2, { command: '/aidlc-code-generation' }),
      ...turn(3, { command: '/aidlc' }),
      ...turn(4),
      ...turn(5)
    ];
    expect(classifyTurns(lines, ctx())).toEqual([
      { turn: 1, kind: 'aidlc', ref: 'i-1', rule: 'command', sub: null },
      { turn: 2, kind: 'aidlc', ref: 'i-1', rule: 'command', sub: null },
      { turn: 3, kind: 'aidlc', ref: 'i-1', rule: 'command', sub: null },
      { turn: 4, kind: 'aidlc', ref: 'i-1', rule: 'session', sub: null },
      { turn: 5, kind: 'aidlc', ref: 'i-1', rule: 'session', sub: null }
    ]);
  });

  it('FR2.2: /speckit-plan gives speckit with the active feature, even when an audit turn falls in its window', () => {
    const lines = turn(1, { command: '/speckit-plan' });
    const got = classifyTurns(lines, ctx({ auditTurns: [{ session: 's1', atMs: 120, intent: 'i-2' }] }));
    expect(got).toEqual([{ turn: 1, kind: 'speckit', ref: '001-login', rule: 'command', sub: null }]);
  });

  it('FR3: an audit turn of the same session inside the window gives aidlc with its intent', () => {
    const got = classifyTurns(turn(1), ctx({ auditTurns: [{ session: 's1', atMs: 125, intent: 'i-2' }] }));
    expect(got).toEqual([{ turn: 1, kind: 'aidlc', ref: 'i-2', rule: 'audit', sub: null }]);
  });

  it('FR3: an audit turn of another session, or outside the window, does not match', () => {
    const auditTurns = [
      { session: 's2', atMs: 125, intent: 'i-2' },
      { session: 's1', atMs: 99, intent: 'i-2' },
      { session: 's1', atMs: 151, intent: 'i-2' }
    ];
    expect(classifyTurns(turn(1), ctx({ auditTurns }))[0].rule).toBe('free');
  });

  it('FR4: a shard that grew between start and end gives aidlc with the shard intent', () => {
    expect(classifyTurns(turn(1, { shard: 100, endShard: 180 }), ctx())).toEqual([{ turn: 1, kind: 'aidlc', ref: 'i-shard', rule: 'shard', sub: null }]);
  });

  it('FR4: an equal or missing shard size does not match', () => {
    const lines = [...turn(1, { shard: 100, endShard: 100 }), ...turn(2, { shard: 100 }), ...turn(3, { endShard: 5 })];
    expect(classifyTurns(lines, ctx()).map((t) => t.rule)).toEqual(['free', 'free', 'free']);
  });

  it('FR5: a free prompt after a turn that ended asking keeps its kind and reference', () => {
    const lines = [
      ...turn(1, { command: '/aidlc', waiting: 'question' }),
      ...turn(2),
      ...turn(3, { command: '/speckit-clarify', waiting: 'elicitation' }),
      ...turn(4)
    ];
    expect(classifyTurns(lines, ctx()).slice(1)).toEqual([
      { turn: 2, kind: 'aidlc', ref: 'i-1', rule: 'carry', sub: null },
      { turn: 3, kind: 'speckit', ref: '001-login', rule: 'command', sub: null },
      { turn: 4, kind: 'speckit', ref: '001-login', rule: 'carry', sub: null }
    ]);
  });

  it('FR5: after a plain turn, or a free turn that asked, carry does not fire (the session rule decides instead)', () => {
    const lines = [...turn(1, { command: '/aidlc' }), ...turn(2), ...turn(3, { waiting: 'question' }), ...turn(4)];
    expect(classifyTurns(lines, ctx()).map((t) => t.rule)).toEqual(['command', 'session', 'session', 'carry']);
    expect(classifyTurns([...turn(1, { waiting: 'question' }), ...turn(2)], ctx()).map((t) => t.rule)).toEqual(['free', 'free']);
  });

  it('US-1508 FR2.1: a plain reply right after /aidlc is aidlc by session', () => {
    expect(classifyTurns([...turn(1, { command: '/aidlc' }), ...turn(2)], ctx())[1]).toEqual({
      turn: 2,
      kind: 'aidlc',
      ref: 'i-1',
      rule: 'session',
      sub: null
    });
  });

  it('US-1508 FR2.2: a turn several turns after the work finished is still aidlc', () => {
    const lines = [...turn(1, { command: '/aidlc' }), ...turn(2), ...turn(3), ...turn(4), ...turn(5), ...turn(6)];
    expect(classifyTurns(lines, ctx()).at(-1)).toEqual({ turn: 6, kind: 'aidlc', ref: 'i-1', rule: 'session', sub: null });
  });

  it('US-1508 FR2.2: two plain turns before /aidlc take its kind', () => {
    const lines = [...turn(1), ...turn(2), ...turn(3, { command: '/aidlc' })];
    expect(classifyTurns(lines, ctx()).map((t) => [t.kind, t.ref, t.rule])).toEqual([
      ['aidlc', 'i-1', 'session'],
      ['aidlc', 'i-1', 'session'],
      ['aidlc', 'i-1', 'command']
    ]);
  });

  it('US-1508 FR2.1: a plain turn after /speckit-plan is speckit with the active feature', () => {
    expect(classifyTurns([...turn(1, { command: '/speckit-plan' }), ...turn(2)], ctx())[1]).toEqual({
      turn: 2,
      kind: 'speckit',
      ref: '001-login',
      rule: 'session',
      sub: null
    });
  });

  it('US-1508 FR2.2: with /aidlc then /speckit-plan, each plain turn takes the nearest earlier command, one before both the first', () => {
    const lines = [...turn(1), ...turn(2, { command: '/aidlc' }), ...turn(3), ...turn(4, { command: '/speckit-plan' }), ...turn(5)];
    expect(classifyTurns(lines, ctx()).map((t) => `${t.kind}:${t.rule}`)).toEqual([
      'aidlc:session',
      'aidlc:command',
      'aidlc:session',
      'speckit:command',
      'speckit:session'
    ]);
  });

  it('US-1508 FR3.1: a session with no command, audit or shard growth stays all free', () => {
    const lines = [...turn(1), ...turn(2, { command: '/clear' }), ...turn(3, { shard: 5, endShard: 5 })];
    expect(classifyTurns(lines, ctx()).map((t) => t.rule)).toEqual(['free', 'free', 'free']);
  });

  it('FR1.1: when the command and the audit rule both match, the command decides', () => {
    const got = classifyTurns(turn(1, { command: '/aidlc', shard: 1, endShard: 2 }), ctx({ auditTurns: [{ session: 's1', atMs: 120, intent: 'i-2' }] }));
    expect(got[0]).toEqual({ turn: 1, kind: 'aidlc', ref: 'i-1', rule: 'command', sub: null });
  });

  it('FR1.2: the same input gives the same output, and the input is not changed', () => {
    const lines = [...turn(1, { command: '/aidlc', waiting: 'question' }), ...turn(2), ...turn(3, { shard: 1, endShard: 2 })];
    const context = ctx({ auditTurns: [{ session: 's1', atMs: 210, intent: 'i-2' }] });
    const before = structuredClone({ lines, context });
    const first = classifyTurns(lines, context);
    expect(classifyTurns(lines, context)).toEqual(first);
    expect({ lines, context }).toEqual(before);
  });

  it('gives [] for empty input and skips lines before the first turn', () => {
    expect(classifyTurns([], ctx())).toEqual([]);
    expect(classifyTurns([{ name: 'busy', atMs: 1 }], ctx())).toEqual([]);
  });

  it('NFR2: classifies about 5 MB of journal lines with their audit turns in under 100 ms', () => {
    const lines = [];
    let bytes = 0;
    for (let n = 1; bytes < 5_000_000; n++) {
      const t = turn(n, { command: n % 7 === 0 ? '/aidlc' : undefined, shard: n, endShard: n % 5 === 0 ? n + 1 : n });
      for (let i = 0; i < 6; i++)
        t.splice(1, 0, { sessionId: 's1', harness: 'claude', atMs: n * 100 + i, name: 'toolStart', tool: 'Read', toolId: `t${n}-${i}`, turn: n });
      for (const l of t) bytes += JSON.stringify(l).length + 1;
      lines.push(...t);
    }
    const turns = lines.at(-1).turn;
    const auditTurns = Array.from({ length: 1000 }, (_, i) => ({
      session: i % 2 ? 's1' : 's2',
      atMs: Math.floor((i * turns * 100) / 1000) + 20,
      intent: 'i-2'
    }));
    classifyTurns(lines.slice(0, 1000), ctx({ auditTurns })); // warm up the JIT
    // Fastest of three runs: the limit stays 100 ms, but a full parallel suite under coverage must not decide it.
    let got;
    let ms = Infinity;
    for (let run = 0; run < 3; run++) {
      const t0 = performance.now();
      got = classifyTurns(lines, ctx({ auditTurns }));
      ms = Math.min(ms, performance.now() - t0);
    }
    expect(got).toHaveLength(turns);
    expect(ms).toBeLessThan(100);
  });
});

describe('US-0089 sub marks', () => {
  const at = (stage) => classifyTurns(turn(1), ctx({ auditTurns: [{ session: 's1', atMs: 125, intent: 'i-2', stage }] }))[0];

  it('AC1, AC2: an audit turn in a planning stage is planning, in user-stories stories, in a build stage none', () => {
    expect(at('requirements-analysis')).toEqual({ turn: 1, kind: 'aidlc', ref: 'i-2', rule: 'audit', sub: 'planning' });
    expect(at('user-stories').sub).toBe('stories');
    expect(at('code-generation').sub).toBeNull();
    expect(at('build-and-test').sub).toBeNull();
    expect(at(null).sub).toBeNull();
  });

  it('AC4: free and speckit turns keep their kind with no sub', () => {
    const got = classifyTurns([...turn(1, { command: '/speckit-plan' }), ...turn(2, { atMs: 1000 })], ctx({ activeFeature: null }));
    expect(got.map((t) => [t.kind, t.sub])).toEqual([
      ['speckit', null],
      ['speckit', null]
    ]);
    expect(classifyTurns(turn(1), ctx())[0]).toMatchObject({ kind: 'free', sub: null });
  });
});
