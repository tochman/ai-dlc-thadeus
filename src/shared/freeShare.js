// US-1506 FR4.1–FR4.5: the free share of agent time and cost per ISO week. A "turn" here is `{kind, start, workingMs,
// cost}`: journal turns carry their working time (cost 0), token readings their dollars (time 0), so both sum the same way.
// Pure: no fs, no Electron; main gathers the journal lines and readings.
import { isoWeek } from '../main/parsers/velocity.js';
import { timeShare } from '../main/parsers/spans.js';
import { buildJournalSpans } from '../main/parsers/journalSpans.js';
import { classifyTurns } from './turnKind.js';

const DAY_MS = 864e5;
const WAIT_KINDS = new Set(['gate', 'question', 'wait-permission', 'park']); // timeShare's waiting and parked kinds
const share = (part, all) => (all > 0 ? part / all : null);

/**
 * US-1506 FR4.1, FR4.3, FR4.5: one row per ISO week, newest first, as `{week, freeMs, allMs, freeCost, allCost,
 * timeShare, costShare}`; a share is null when its total is 0. No turns gives []; data spanning less than 7 days gives
 * `{partial: true, days, weeks}`.
 */
export function freeShareByWeek(turns) {
  const valid = (Array.isArray(turns) ? turns : []).filter((x) => Number.isFinite(x?.start));
  if (!valid.length) return [];
  const byWeek = new Map();
  for (const x of valid) {
    const week = isoWeek(x.start);
    const row = byWeek.get(week) ?? { week, freeMs: 0, allMs: 0, freeCost: 0, allCost: 0 };
    const ms = Number(x.workingMs) || 0;
    const cost = Number(x.cost) || 0;
    row.allMs += ms;
    row.allCost += cost;
    if (x.kind === 'free') {
      row.freeMs += ms;
      row.freeCost += cost;
    }
    byWeek.set(week, row);
  }
  const weeks = [...byWeek.values()]
    .sort((a, b) => b.week.localeCompare(a.week))
    .map((r) => ({ ...r, timeShare: share(r.freeMs, r.allMs), costShare: share(r.freeCost, r.allCost) }));
  const starts = valid.map((x) => x.start);
  const days = Math.floor((Math.max(...starts) - Math.min(...starts)) / DAY_MS) + 1;
  return days < 7 ? { partial: true, days, weeks } : weeks;
}

/**
 * US-1506 FR4.2: one session's journal lines as turns: classifyTurns' kind, the turn's start, and its working time as
 * the waterfall counts it (timeShare's `working`: permission waits left out). Cost stays 0; the readings carry it.
 */
export function turnsOfSession(lines, context = {}, nowMs = Date.now()) {
  const { spans } = buildJournalSpans(lines, nowMs);
  const turnSpans = new Map(spans.filter((s) => s.kind === 'turn').map((s) => [s.turn, s]));
  // NFR2 (loop-back 1): only the spans timeShare subtracts, so each turn scans the waits, not every tool span.
  const waits = spans.filter((s) => WAIT_KINDS.has(s.kind));
  const out = [];
  for (const { turn, kind } of classifyTurns(lines, context)) {
    const span = turnSpans.get(turn);
    if (!span) continue;
    const working = timeShare(span, waits).find((p) => p.label === 'working')?.ms ?? 0;
    out.push({ kind, start: span.startMs, workingMs: Math.max(0, working), cost: 0 });
  }
  return out;
}

/**
 * US-1506 FR4.2: a token log's cumulative readings as cost entries, one per reading with its growth since the one
 * before. `free-` logs are free; every other log is framework work.
 * ponytail: a `stories-` log (US-0089) counts as framework work here, as the list's total treats it.
 */
export function costTurns(key, readings) {
  const kind = key.startsWith('free-') ? 'free' : 'framework';
  const out = [];
  let last = 0;
  for (const r of Array.isArray(readings) ? readings : []) {
    if (!Number.isFinite(r?.at) || !Number.isFinite(r?.usd)) continue;
    out.push({ kind, start: r.at, workingMs: 0, cost: r.usd - last });
    last = r.usd;
  }
  return out;
}
