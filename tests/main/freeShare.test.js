// US-1506 FR4.1–FR4.5: the free share of agent time and cost per ISO week, from journal turns and token readings.
import { describe, expect, it } from 'vitest';
import { costTurns, freeShareByWeek, turnsOfSession } from '../../src/shared/freeShare.js';
import { isoWeek } from '../../src/main/parsers/velocity.js';

const DAY = 864e5;
const MON = new Date(2026, 10, 30, 10, 0, 0).getTime(); // Monday 30 Nov 2026, ISO week 2026-W49
const turn = (kind, start, workingMs, cost = 0) => ({ kind, start, workingMs, cost });

describe('freeShareByWeek (US-1506 FR4.1, FR4.3–FR4.5)', () => {
  it('gives [] with no turns (FR4.5)', () => {
    expect(freeShareByWeek([])).toEqual([]);
    expect(freeShareByWeek(undefined)).toEqual([]);
  });

  it('gives one row per ISO week with free and all time and cost, newest week first (FR4.1)', () => {
    const rows = freeShareByWeek([
      turn('free', MON, 1000, 1),
      turn('aidlc', MON + DAY, 3000, 3),
      turn('free', MON + 8 * DAY, 500, 0),
      turn('speckit', MON + 9 * DAY, 500, 2)
    ]);
    expect(rows).toEqual([
      { week: isoWeek(MON + 8 * DAY), freeMs: 500, allMs: 1000, freeCost: 0, allCost: 2, timeShare: 0.5, costShare: 0 },
      { week: isoWeek(MON), freeMs: 1000, allMs: 4000, freeCost: 1, allCost: 4, timeShare: 0.25, costShare: 0.25 }
    ]);
  });

  it('gives share null, not NaN, for a week with no cost or no time', () => {
    const rows = freeShareByWeek([turn('free', MON, 0, 0), turn('aidlc', MON + 7 * DAY, 0, 0)]);
    expect(rows.every((r) => r.costShare === null && r.timeShare === null)).toBe(true);
  });

  it('with less than 7 days of data says so and gives the days it has (FR4.3)', () => {
    const res = freeShareByWeek([turn('free', MON, 1000, 1), turn('aidlc', MON + 2 * DAY, 1000, 1)]);
    expect(res).toMatchObject({ partial: true, days: 3 });
    expect(res.weeks).toHaveLength(1);
    expect(res.weeks[0].timeShare).toBe(0.5);
  });

  it('skips a turn without a start time', () => {
    expect(freeShareByWeek([turn('free', null, 1000, 1)])).toEqual([]);
  });
});

describe('turnsOfSession (US-1506 FR4.2)', () => {
  it('gives each turn its kind, start and working time, leaving permission waits out', () => {
    const lines = [
      { name: 'prompt', turn: 1, atMs: 1000 },
      { name: 'waiting', reason: 'permission', turn: 1, atMs: 2000 },
      { name: 'toolStart', tool: 'Bash', toolId: 't1', turn: 1, atMs: 5000 },
      { name: 'toolEnd', toolId: 't1', turn: 1, atMs: 6000 },
      { name: 'stop', turn: 1, atMs: 11000 },
      { name: 'prompt', turn: 2, atMs: 20000 },
      { name: 'stop', turn: 2, atMs: 24000 }
    ];
    const turns = turnsOfSession(lines, { sessionId: 's1' }, 30000);
    expect(turns).toEqual([
      { kind: 'free', start: 1000, workingMs: 7000, cost: 0 },
      { kind: 'free', start: 20000, workingMs: 4000, cost: 0 }
    ]);
  });

  it("gives a framework turn classifyTurns' kind", () => {
    const lines = [
      { name: 'prompt', turn: 1, atMs: 0, command: '/aidlc' },
      { name: 'stop', turn: 1, atMs: 4000 }
    ];
    expect(turnsOfSession(lines, {}, 5000)).toEqual([{ kind: 'aidlc', start: 0, workingMs: 4000, cost: 0 }]);
  });

  it('gives [] for no lines', () => {
    expect(turnsOfSession([], {}, 0)).toEqual([]);
  });

  it('US-1510 FR5.1: an all-free session that changed no file and made no commit still counts in the weekly share', () => {
    const lines = [
      { name: 'prompt', turn: 1, atMs: MON },
      { name: 'toolStart', tool: 'Read', toolId: 't1', path: 'src/a.js', turn: 1, atMs: MON + 1000 },
      { name: 'toolEnd', toolId: 't1', turn: 1, atMs: MON + 2000 },
      { name: 'stop', turn: 1, atMs: MON + 4000 }
    ];
    const res = freeShareByWeek([...turnsOfSession(lines, { sessionId: 's1' }, MON + 5000), turn('aidlc', MON + 6 * DAY, 4000, 0)]);
    expect(res[0]).toMatchObject({ freeMs: 4000, allMs: 8000, timeShare: 0.5 });
  });
});

describe('costTurns (US-1506 FR4.2)', () => {
  it("turns a token log's cumulative readings into one cost entry per reading, free for free- logs", () => {
    expect(
      costTurns('free-claude-s1', [
        { at: 10, usd: 1 },
        { at: 20, usd: 1.5 }
      ])
    ).toEqual([
      { kind: 'free', start: 10, workingMs: 0, cost: 1 },
      { kind: 'free', start: 20, workingMs: 0, cost: 0.5 }
    ]);
    expect(costTurns('261210-intent', [{ at: 10, usd: 2 }])).toEqual([{ kind: 'framework', start: 10, workingMs: 0, cost: 2 }]);
  });

  it('skips readings without a time or dollars', () => {
    expect(costTurns('free-x', [{ at: null, usd: 1 }, { at: 5, usd: 'x' }, null])).toEqual([]);
  });
});
