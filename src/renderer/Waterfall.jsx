// US-0305: Waterfall view — phases, stages, units and agents on one time axis.
// US-0310 FR1-FR7: phase rows, gate-wait hatch at the gate's own time, working/waiting/parked readout,
// folded pauses on a finished intent, bar-to-event click, live growth with attempt rows and jump markers, accessible bars.
// US-1505 FR4.1: a free session's journal spans too: turn and tool rows beside the agents, permission waits hatched on
// their tool row, a merged tool bar named with its count, and agent time and waiting time in the header.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useTicker } from './useTicker.js';
import { Group } from '@visx/group';
import { scaleLinear } from '@visx/scale';
import { AxisBottom } from '@visx/axis';
import { Bar } from '@visx/shape';
import { formatCostPair, formatDuration } from './format.js';
import { timeShare } from '../main/parsers/spans.js';

const WIDTH = 900;
const ROW_H = 24;
const BAR_H = 16;
const MARGIN = { top: 16, right: 24, bottom: 32, left: 120 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PAUSE_THRESHOLD = 30 * 60 * 1000;
const FOLD_W = 16;
const COLOR = {
  phase: 'var(--slate-3)',
  stage: 'var(--steel)',
  unit: 'var(--steel-light)',
  agent: 'var(--slate-5)',
  turn: 'var(--steel)',
  tool: 'var(--steel-light)'
};
// ponytail: one SVG row per bar; a free session of 2,000 merged bars is a 48,000 px tall plot. Virtualise rows if that drags.
const ROW_KINDS = ['stage', 'unit', 'agent', 'turn', 'tool'];
const mins = (ms) => `${Math.round(ms / 60000)} min`;

// US-0310 FR4: gaps over the threshold where no row runs. US-0308 FR3: skip idle passes its own threshold.
export function findGaps(rows, threshold = PAUSE_THRESHOLD) {
  const iv = rows.map((r) => [r.startMs, r.endMs]).sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let end = iv.length ? iv[0][1] : 0;
  for (const [s, e] of iv) {
    if (s - end > threshold) gaps.push({ start: end, end: s });
    end = Math.max(end, e);
  }
  return gaps;
}

// US-0310 FR4: a piecewise scale that keeps each fold as FOLD_W px and shares the rest of the plot out linearly.
export function foldedScale(minT, maxT, folds, width = PLOT_W) {
  const foldedMs = folds.reduce((n, f) => n + f.end - f.start, 0);
  const k = (width - folds.length * FOLD_W) / Math.max(1, maxT - minT - foldedMs);
  return (t) => {
    let x = 0;
    let prev = minT;
    for (const f of folds) {
      if (t <= f.start) break;
      if (t < f.end) return x + (f.start - prev) * k + (FOLD_W * (t - f.start)) / (f.end - f.start);
      x += (f.start - prev) * k + FOLD_W;
      prev = f.end;
    }
    return x + (t - prev) * k;
  };
}

export default function Waterfall({ spans, cost, finished = false, onEventClick }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const list = (Array.isArray(spans) ? spans : []).filter(Boolean);
  const anyOpen = list.some((s) => s.open);

  // US-0310 FR6: open bars grow once a second until the intent is finished. US-0083 FR1.1, FR2: and only while shown.
  const now = useTicker(!finished && anyOpen);

  const endOf = (s) => (s.open && !finished ? Math.max(now, s.endMs ?? s.startMs ?? 0) : (s.endMs ?? s.startMs ?? 0));
  const timed = list.map((s) => ({ ...s, startMs: s.startMs ?? 0, endMs: endOf(s) }));
  const rows = [...timed.filter((s) => s.kind === 'phase'), ...timed.filter((s) => ROW_KINDS.includes(s.kind)).sort((a, b) => a.startMs - b.startMs)];
  const free = timed.some((s) => s.kind === 'turn'); // US-1505 FR4.1: a free session's spans

  if (rows.length === 0) {
    return (
      <div className="waterfall waterfall--empty" data-testid="waterfall">
        <p data-testid="waterfall-empty">{t('intents.waterfall.empty')}</p>
      </div>
    );
  }

  const minT = Math.min(...timed.map((s) => s.startMs));
  const maxT = Math.max(...timed.map((s) => s.endMs), minT + 1);
  const totalMs = maxT - minT;
  const gaps = finished ? findGaps(rows) : [];
  const folds = expanded ? [] : gaps;
  const scale = foldedScale(minT, maxT, folds);
  // ponytail: no time axis while folded; a piecewise axis if people miss the ticks.
  const axisScale = scaleLinear({ domain: [minT, maxT], range: [0, PLOT_W] });

  // US-0310 FR3: share of the whole intent spent working, waiting at gates and questions, and parked.
  const intentSpan = timed.find((s) => s.kind === 'intent') ?? { startMs: minT, endMs: maxT };
  const share = Object.fromEntries(timeShare(intentSpan, timed).map((p) => [p.label, p.ms]));
  const shareLen = Math.max(1, intentSpan.endMs - intentSpan.startMs);
  const gateWait = timed.filter((s) => s.kind === 'stage').reduce((n, s) => n + (s.gateWaitMs ?? 0), 0);

  // US-0310 FR6.1: a stage run more than once names its attempt.
  const stageCount = new Map();
  for (const s of rows) if (s.kind === 'stage') stageCount.set(s.name, (stageCount.get(s.name) ?? 0) + 1);
  const nameOf = (s) => {
    if (s.kind === 'stage' && stageCount.get(s.name) > 1) return t('intents.waterfall.attempt', { name: s.name, n: s.attempt });
    if (s.kind === 'turn') return t('freeFlight.timeline.turn', { n: s.turn });
    if (s.kind === 'tool' && s.count > 1) return t('freeFlight.timeline.merged', { name: s.name, n: s.count });
    return s.name;
  };
  // US-1505 FR4.1: a free session's bars last seconds, so they read in seconds; a merged bar gives its calls' total.
  const fmt = free ? formatDuration : mins;
  const lengthOf = (s) => (s.kind === 'tool' && s.count > 1 ? s.totalMs : s.endMs - s.startMs);
  const turnShares = timed.filter((s) => s.kind === 'turn').map((s) => Object.fromEntries(timeShare(s, timed).map((p) => [p.label, p.ms])));
  const agentMs = turnShares.reduce((n, p) => n + p.working, 0);
  const permissionMs = turnShares.reduce((n, p) => n + p.waiting, 0);
  // US-1505 FR4.1: each permission wait on its tool's row, else on the turn it waited in.
  const rowOfWait = (w) => {
    const tool = rows.findIndex((r) => r.kind === 'tool' && w.toolId && r.toolId === w.toolId);
    return tool >= 0 ? tool : rows.findIndex((r) => r.kind === 'turn' && r.startMs <= w.startMs && w.startMs <= r.endMs);
  };
  const waits = timed
    .filter((s) => s.kind === 'wait-permission')
    .map((w) => ({ w, row: rowOfWait(w) }))
    .filter((x) => x.row >= 0);

  // US-0310 FR2: each gate's hatch goes on the stage attempt it waited in, at the gate's own time.
  const rowOfGate = (g) => rows.findIndex((r) => r.kind === 'stage' && r.name === g.name && r.startMs <= g.startMs && g.startMs <= r.endMs);
  const gates = timed
    .filter((s) => s.kind === 'gate')
    .map((g) => ({ g, row: rowOfGate(g) }))
    .filter((x) => x.row >= 0);

  const showCost = typeof cost?.total?.usd === 'number';
  const plotH = rows.length * ROW_H;
  const activate = (s) => onEventClick?.(s.eventKey);

  return (
    <div className="waterfall" data-testid="waterfall">
      {free ? (
        <header className="waterfall-header" data-testid="waterfall-header">
          <span data-testid="waterfall-total">{t('intents.waterfall.totalDuration', { value: fmt(totalMs) })}</span>
          <span data-testid="waterfall-agent-time">{t('freeFlight.timeline.agentTime', { value: fmt(agentMs) })}</span>
          <span data-testid="waterfall-waiting-time">{t('freeFlight.timeline.waitingTime', { value: fmt(permissionMs) })}</span>
        </header>
      ) : (
        <header className="waterfall-header" data-testid="waterfall-header">
          <span data-testid="waterfall-total">{t('intents.waterfall.totalDuration', { value: mins(totalMs) })}</span>
          <span data-testid="waterfall-working">{t('intents.waterfall.working', { value: mins(share.working ?? 0) })}</span>
          <span data-testid="waterfall-waiting-time">{t('intents.waterfall.waiting', { value: mins(share.waiting ?? 0) })}</span>
          <span data-testid="waterfall-parked">{t('intents.waterfall.parked', { value: mins(share.parked ?? 0) })}</span>
          <span data-testid="waterfall-waiting-share">
            {t('intents.waterfall.waitingShare', { value: `${Math.round(((share.waiting ?? 0) / shareLen) * 100)}%` })}
          </span>
        </header>
      )}
      <svg width={WIDTH} height={MARGIN.top + plotH + MARGIN.bottom} data-testid="waterfall-svg" role="group" aria-label={t('intents.waterfall.header')}>
        <defs>
          <pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--waterfall-wait)" strokeWidth="2" />
          </pattern>
        </defs>
        <Group left={MARGIN.left} top={MARGIN.top}>
          {folds.map((f, i) => (
            <g key={`f${i}`} data-testid="waterfall-fold">
              <rect x={scale(f.start)} y={0} width={FOLD_W} height={plotH} fill="var(--slate-1)" />
              <text x={scale(f.start) + FOLD_W / 2} y={plotH + 12} textAnchor="middle" fontSize="9" fill="currentColor">
                {t('intents.waterfall.pauseFolded', { value: mins(f.end - f.start) })}
              </text>
            </g>
          ))}
          {rows.map((s, i) => {
            const x = scale(s.startMs);
            const w = Math.max(2, scale(s.endMs) - x);
            const name = nameOf(s);
            const label = [name, fmt(lengthOf(s)), s.gateWaitMs > 0 ? t('intents.waterfall.waitingForApproval', { n: Math.round(s.gateWaitMs / 60000) }) : null]
              .filter(Boolean)
              .join(', ');
            const fill = COLOR[s.kind];
            return (
              <Group key={i} top={i * ROW_H}>
                <text x={-8} y={BAR_H / 2 + 4} textAnchor="end" fontSize="11" fill="currentColor">
                  {name}
                </text>
                <Bar
                  x={x}
                  y={0}
                  width={w}
                  height={BAR_H}
                  rx={2}
                  role="button"
                  tabIndex={0}
                  aria-label={label}
                  data-testid="waterfall-bar"
                  onClick={() => activate(s)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      activate(s);
                    }
                  }}
                  style={{ fill }}
                />
                {s.kind === 'stage' && s.attempt > 1 && (
                  <line x1={x} y1={-2} x2={x} y2={BAR_H + 2} stroke="var(--steel-light)" strokeWidth="2" data-testid="waterfall-jump">
                    <title>{t('intents.waterfall.jump')}</title>
                  </line>
                )}
              </Group>
            );
          })}
          {gates.map(({ g, row }, i) => (
            <rect
              key={`g${i}`}
              x={scale(g.startMs)}
              y={row * ROW_H}
              width={Math.max(2, scale(g.endMs) - scale(g.startMs))}
              height={BAR_H}
              fill="url(#hatch)"
              pointerEvents="none"
              data-testid="waterfall-gate-wait"
            />
          ))}
          {waits.map(({ w, row }, i) => (
            <rect
              key={`w${i}`}
              x={scale(w.startMs)}
              y={row * ROW_H}
              width={Math.max(2, scale(w.endMs) - scale(w.startMs))}
              height={BAR_H}
              fill="url(#hatch)"
              pointerEvents="none"
              data-testid="waterfall-permission-wait"
            />
          ))}
        </Group>
        {folds.length === 0 && <AxisBottom top={MARGIN.top + plotH} left={MARGIN.left} scale={axisScale} numTicks={5} />}
      </svg>
      {gaps.length > 0 && (
        <button type="button" className="lcars-chip" data-testid="waterfall-pause-toggle" onClick={() => setExpanded((e) => !e)}>
          {expanded ? t('intents.waterfall.collapse') : t('intents.waterfall.expand')}
        </button>
      )}
      {gateWait > 0 && (
        <aside className="waterfall-panel" data-testid="waterfall-panel">
          <span data-testid="waterfall-waiting">{t('intents.waterfall.waitingForApproval', { n: Math.round(gateWait / 60000) })}</span>
        </aside>
      )}
      {showCost && (
        <div className="waterfall-cost-track" data-testid="waterfall-cost-track">
          {t('intents.waterfall.costTrack')}: {formatCostPair(cost.total)}
        </div>
      )}
    </div>
  );
}
