// US-0305: Waterfall view — stages, units and agents on one time axis.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Group } from '@visx/group';
import { scaleLinear } from '@visx/scale';
import { AxisBottom } from '@visx/axis';
import { Bar } from '@visx/shape';

const WIDTH = 900;
const ROW_H = 24;
const BAR_H = 16;
const MARGIN = { top: 16, right: 24, bottom: 32, left: 120 };
const PAUSE_THRESHOLD = 30 * 60 * 1000;

function reducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

function costTotal(cost) {
  if (!cost || !cost.available || !cost.perIntent) return null;
  const vals = Object.values(cost.perIntent);
  if (!vals.length) return null;
  const t = vals[0]?.total;
  return typeof t === 'number' ? t : null;
}

export default function Waterfall({ spans, cost, onEventClick }) {
  const { t } = useTranslation();
  const [expandedPauses, setExpandedPauses] = useState(false);
  const rm = reducedMotion();

  const list = Array.isArray(spans) ? spans : [];
  const bars = list.filter((s) => (s && s.kind !== 'intent') || (s && s.kind === 'intent' && s.endMs - s.startMs > 0));
  const hasBars = bars.length > 0 && !(bars.length === 1 && bars[0].kind === 'intent');

  if (!hasBars) {
    return (
      <div className="waterfall waterfall--empty" data-testid="waterfall">
        <p data-testid="waterfall-empty">{t('intents.waterfall.empty')}</p>
      </div>
    );
  }

  const starts = list.map((s) => s.startMs ?? 0);
  const ends = list.map((s) => (s.open ? (s.endMs ?? Date.now()) : (s.endMs ?? s.startMs ?? 0)));
  const minT = Math.min(...starts);
  const maxT = Math.max(...ends, minT + 1);
  const totalMs = maxT - minT;

  const scale = scaleLinear({ domain: [minT, maxT], range: [0, WIDTH - MARGIN.left - MARGIN.right] });

  // detect pauses > threshold between consecutive bar boundaries
  const boundaries = [...new Set(list.flatMap((s) => [s.startMs, s.endMs]).filter((x) => typeof x === 'number'))].sort((a, b) => a - b);
  const pauses = [];
  for (let i = 1; i < boundaries.length; i++) {
    if (boundaries[i] - boundaries[i - 1] > PAUSE_THRESHOLD) pauses.push({ start: boundaries[i - 1], end: boundaries[i] });
  }

  const ct = costTotal(cost);
  const showCost = ct !== null;

  const reduced = rm;

  return (
    <div className="waterfall" data-testid="waterfall">
      <header className="waterfall-header" data-testid="waterfall-header">
        <span data-testid="waterfall-total">{t('intents.waterfall.totalDuration', { value: `${Math.round(totalMs / 60000)} min` })}</span>
        <span data-testid="waterfall-waiting-share">{t('intents.waterfall.waitingShare', { value: '0%' })}</span>
      </header>
      <svg
        width={WIDTH}
        height={MARGIN.top + list.length * ROW_H + MARGIN.bottom}
        data-testid="waterfall-svg"
        role="img"
        aria-label={t('intents.waterfall.header')}
      >
        <defs>
          <pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="coral" strokeWidth="2" />
          </pattern>
        </defs>
        <Group left={MARGIN.left} top={MARGIN.top}>
          {list.map((s, i) => {
            const x = scale(s.startMs ?? minT);
            const w = Math.max(2, scale(s.open ? (s.endMs ?? Date.now()) : (s.endMs ?? s.startMs)) - x);
            const gw = s.gateWaitMs ?? s.waitMs ?? s.wait ?? 0;
            const waitW = gw > 0 ? Math.max(2, scale((s.startMs ?? 0) + gw) - x) : 0;
            const kind = s.kind || 'stage';
            const color = kind === 'phase' ? 'var(--steel)' : kind === 'unit' ? 'var(--go)' : kind === 'agent' ? 'var(--steel-light)' : 'var(--coral)';
            return (
              <Group key={i} top={i * ROW_H}>
                <text x={-8} y={BAR_H / 2 + 4} textAnchor="end" fontSize="11" fill="currentColor">
                  {s.name}
                </text>
                <Bar
                  x={x}
                  y={0}
                  width={w}
                  height={BAR_H}
                  rx={2}
                  data-testid="waterfall-bar"
                  onClick={() => onEventClick?.(s.name)}
                  style={reduced ? { fill: color } : { fill: color, transition: 'width 0.2s ease' }}
                />
                {gw > 0 && <rect x={x + (w - waitW)} y={0} width={waitW} height={BAR_H} fill="url(#hatch)" data-testid="waterfall-gate-wait" />}
              </Group>
            );
          })}
        </Group>
        <AxisBottom top={MARGIN.top + list.length * ROW_H} scale={scale} numTicks={5} />
      </svg>
      {pauses.length > 0 && (
        <div className="waterfall-pauses" data-testid="waterfall-pauses">
          {pauses.map((p, i) => (
            <button key={i} data-testid="waterfall-pause-toggle" onClick={() => setExpandedPauses((e) => !e)}>
              {expandedPauses ? t('intents.waterfall.collapse') : t('intents.waterfall.pauseFolded', { value: `${Math.round((p.end - p.start) / 60000)} min` })}
            </button>
          ))}
        </div>
      )}
      {list.some((s) => (s.gateWaitMs ?? s.waitMs ?? s.wait ?? 0) > 0) && (
        <aside className="waterfall-panel" data-testid="waterfall-panel">
          {(() => {
            const s = list.find((x) => (x.gateWaitMs ?? x.waitMs ?? x.wait ?? 0) > 0);
            const gw = s.gateWaitMs ?? s.waitMs ?? s.wait ?? 0;
            return <span data-testid="waterfall-waiting">{t('intents.waterfall.waitingForApproval', { n: Math.round(gw / 60000) })}</span>;
          })()}
        </aside>
      )}
      {showCost && (
        <div className="waterfall-cost-track" data-testid="waterfall-cost-track">
          {t('intents.waterfall.costTrack')}: {ct}
        </div>
      )}
    </div>
  );
}
