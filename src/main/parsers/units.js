// Derives each unit's status from the audit events for it: UNIT_STARTED / UNIT_COMPLETED by `Unit`, and the
// build events by `Bolt slug` (US-0507 FR6.1: builds log WORKTREE_CREATED and BOLT_STARTED, never UNIT_STARTED).
// US-0306: unitDetails adds what the live unit graph shows per unit (stage, agent, clock, gate, rework, files, cost).

import { priceAttempt } from '../rework.js';

const RUNNING = new Set(['UNIT_STARTED', 'WORKTREE_CREATED', 'BOLT_STARTED']);
const DONE = new Set(['UNIT_COMPLETED', 'BOLT_COMPLETED']);
const unitOf = (e) => e?.fields?.Unit ?? e?.fields?.['Bolt slug'];
const stageOf = (e) => e.fields?.Target ?? e.fields?.Stage;

export function unitStatuses(dag, events) {
  const status = Object.fromEntries((dag?.units ?? []).map((u) => [u.name, 'pending']));
  for (const e of events ?? []) {
    const unit = unitOf(e);
    if (!unit || !(unit in status)) continue;
    if (RUNNING.has(e.event)) status[unit] = 'running';
    else if (DONE.has(e.event)) status[unit] = 'done';
  }
  return status;
}

// US-0306 FR1.2, A1: each unit's [from, to] windows; an open window runs to `now` (the latest event or reading).
function unitWindows(names, events, now) {
  const windows = Object.fromEntries(names.map((n) => [n, []]));
  for (const e of events) {
    const w = windows[unitOf(e)];
    if (!w || !Number.isFinite(e.timeMs)) continue;
    const last = w[w.length - 1];
    if (RUNNING.has(e.event) && !(last && last.open)) w.push({ from: e.timeMs, to: now, open: true });
    else if (DONE.has(e.event) && last?.open) Object.assign(last, { to: e.timeMs, open: false });
  }
  return windows;
}

/**
 * US-0306 FR1, FR3, FR4, A1: per-unit details for the live unit graph, from the audit events, their spans, the
 * intent's artifact listing ([{dir, files:[{name, rel}]}]) and the cumulative token readings.
 */
export function unitDetails(dag, events, spans, files, readings) {
  const names = (dag?.units ?? []).map((u) => u.name);
  const evs = events ?? [];
  const sps = spans ?? [];
  const reads = readings ?? [];
  const now = Math.max(-Infinity, ...evs.map((e) => e.timeMs).filter(Number.isFinite), ...reads.map((r) => r.at));
  const windows = unitWindows(names, evs, now);
  const status = unitStatuses(dag, evs);
  const attempts = Object.values(windows).flat();
  const inWindow = (name, t) => windows[name].some((w) => t >= w.from && t <= w.to);

  const out = {};
  for (const name of names) {
    const mine = evs.filter((e) => unitOf(e) === name);
    // FR1.1: the stage is the last one an event for this unit names; the agent is the open one in that stage.
    const stage = mine.map(stageOf).findLast(Boolean) ?? null;
    const running = status[name] === 'running';
    const agent = running ? (sps.findLast((s) => s.kind === 'agent' && s.open && s.stage === stage)?.agent ?? null) : null;
    // FR3.1, FR3.2: backward jumps inside the unit's windows, unless the jump names another unit.
    const rework = evs
      .filter((e) => e.event === 'STAGE_JUMPED' && String(e.fields?.Direction).toUpperCase() === 'BACKWARD')
      .filter((e) => (unitOf(e) ? unitOf(e) === name : inWindow(name, e.timeMs)))
      .map((e) => ({ from: e.fields.Source, to: e.fields.Target, atMs: e.timeMs }));
    // FR4.1, A4: files under construction/<unit>/; a reviews folder or a review-* file is a review.
    const own = (files ?? []).filter((d) => d.dir === `construction/${name}` || d.dir?.startsWith(`construction/${name}/`));
    const isReview = (d, f) => /(^|\/)reviews$/.test(d.dir) || f.name.startsWith('review');
    const pick = (want) => own.flatMap((d) => d.files.filter((f) => isReview(d, f) === want).map(({ name: n, rel }) => ({ name: n, rel })));
    const dirStages = own.map((d) => d.dir.split('/')[2]).filter(Boolean);
    const stages = [...new Set([...mine.map(stageOf).filter(Boolean), ...dirStages])];
    const last = windows[name][windows[name].length - 1];
    // A1: shared windows are split evenly with the parallel units and marked an estimate (priceAttempt).
    const priced = windows[name].map((w) => priceAttempt(w, attempts, reads));
    const cost = priced.length
      ? {
          tokens: priced.reduce((n, c) => n + c.tokens, 0),
          usd: priced.some((c) => c.usd == null) ? null : priced.reduce((n, c) => n + c.usd, 0),
          estimate: priced.some((c) => c.estimate)
        }
      : null;
    out[name] = {
      stage,
      agent,
      startMs: last?.from ?? null,
      gateOpen: running && sps.some((s) => s.kind === 'gate' && s.open && s.stage === stage),
      rework,
      stages,
      artifacts: pick(false),
      reviews: pick(true),
      cost
    };
  }
  return out;
}
