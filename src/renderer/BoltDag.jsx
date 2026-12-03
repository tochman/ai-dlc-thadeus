// US-0306: the live unit graph. A hand-built SVG (FR6.1): node states with stage, agent and a live clock, edge pulses,
// rework arrows, a side panel per unit, pan and zoom, a minimap and keyboard focus along the edges.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDuration, formatTokens, formatUsd, stageTitle, unitStatusLabel } from './format.js';

const NODE_W = 200;
const NODE_H = 64;
const COL_GAP = 80;
const ROW_GAP = 6;
const PAD = 16;
const ZOOM = 1.25;

/** Columns from `batches`; units no batch mentions get a final column so none disappear. */
function layout(dag) {
  const columns = (dag.batches ?? []).map((b) => b.filter((n) => dag.units.some((u) => u.name === n)));
  const placed = new Set(columns.flat());
  const rest = dag.units.map((u) => u.name).filter((n) => !placed.has(n));
  if (rest.length) columns.push(rest);
  const pos = {};
  columns.forEach((col, c) =>
    col.forEach((name, r) => {
      pos[name] = { x: PAD + c * (NODE_W + COL_GAP), y: PAD + r * (NODE_H + ROW_GAP), c, r };
    })
  );
  const width = PAD * 2 + columns.length * NODE_W + (columns.length - 1) * COL_GAP;
  const height = PAD * 2 + Math.max(...columns.map((c) => c.length)) * (NODE_H + ROW_GAP) - ROW_GAP;
  return { pos, columns, width, height };
}

// US-0306 FR1.1: "aidlc-developer-agent" reads "developer" on a 200px node.
const agentName = (a) =>
  String(a)
    .replace(/^aidlc-/, '')
    .replace(/-agent$/, '');

// US-0306 FR1.2, NFR2: one 1 s interval for the whole graph, and only while the intent is live and a unit runs.
function useNow(ticking) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);
  return now;
}

// US-0306 FR5.1: zoom keeps the centre; pan moves by screen pixels scaled to the viewBox.
function zoomBy(vb, f) {
  const w = vb.w / f;
  const h = vb.h / f;
  return { x: vb.x + (vb.w - w) / 2, y: vb.y + (vb.h - h) / 2, w, h };
}

/** US-0306 FR4: the unit's stages, artifacts, reviews and cost; artifacts open in the existing reader. */
function UnitPanel({ name, unit, onOpenFile, onClose }) {
  const { t } = useTranslation();
  const files = (list, testid) =>
    list?.length ? (
      <ul data-testid={testid}>
        {list.map((f) => (
          <li key={f.rel}>
            <button type="button" className="link" onClick={() => onOpenFile?.(f.rel)}>
              {f.name}
            </button>
          </li>
        ))}
      </ul>
    ) : (
      <p className="muted">{t('intents.units.none')}</p>
    );
  const cost = unit?.cost;
  return (
    <aside className="dag-panel" data-testid="dag-panel" aria-label={t('intents.units.panelLabel', { name })}>
      <header className="dag-panel-head">
        <h3>{name}</h3>
        <button type="button" className="dag-panel-close" data-testid="dag-panel-close" onClick={onClose}>
          {t('intents.units.close')}
        </button>
      </header>
      <h4>{t('intents.units.stages')}</h4>
      {unit?.stages?.length ? (
        <ul data-testid="dag-panel-stages">
          {unit.stages.map((s) => (
            <li key={s}>{stageTitle(s)}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">{t('intents.units.none')}</p>
      )}
      <h4>{t('intents.units.artifacts')}</h4>
      {files(unit?.artifacts, 'dag-panel-artifacts')}
      <h4>{t('intents.units.reviews')}</h4>
      {files(unit?.reviews, 'dag-panel-reviews')}
      <h4>{t('intents.units.cost')}</h4>
      <p data-testid="dag-panel-cost">
        {cost
          ? t(cost.estimate ? 'intents.units.costEstimate' : 'intents.units.costValue', { usd: formatUsd(cost.usd), tokens: formatTokens(cost.tokens) })
          : t('intents.units.none')}
      </p>
    </aside>
  );
}

/** US-0306 FR5.2: the whole graph in small, with the visible area framed. */
function Minimap({ dag, pos, width, height, vb }) {
  return (
    <svg className="dag-minimap" data-testid="dag-minimap" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {dag.units.map((u) => (
        <rect key={u.name} x={pos[u.name].x} y={pos[u.name].y} width={NODE_W} height={NODE_H} className="dag-minimap-node" />
      ))}
      <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} className="dag-minimap-view" />
    </svg>
  );
}

export default function BoltDag({ dag, statuses, info, live = false, onOpenFile }) {
  const { t } = useTranslation();
  const has = dag && dag.units.length > 0;
  const { pos, columns, width, height } = has ? layout(dag) : { pos: {}, columns: [], width: 0, height: 0 };
  const full = { x: 0, y: 0, w: width, h: height };
  const [vb, setVb] = useState(full);
  const [open, setOpen] = useState(null);
  const [overflow, setOverflow] = useState(false);
  const boxRef = useRef(null);
  const svgRef = useRef(null);
  const drag = useRef(null);
  const nodes = useRef({});
  const running = has && dag.units.some((u) => statuses?.[u.name] === 'running');
  const now = useNow(live && running);

  // US-0306 FR5.1: a new layout (units added) starts from the whole graph again.
  useEffect(() => setVb({ x: 0, y: 0, w: width, h: height }), [width, height]);
  // US-0306 FR5.2: the minimap shows when the graph is larger than the view.
  // ponytail: measured on mount and window resize only; a ResizeObserver if the panel ever resizes the view.
  useLayoutEffect(() => {
    const measure = () => setOverflow(!!boxRef.current && (width > boxRef.current.clientWidth || height > boxRef.current.clientHeight));
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [width, height]);

  if (!has) {
    return (
      <p className="muted" data-testid="bolt-dag-empty">
        {t('intents.units.empty')}
      </p>
    );
  }

  const stateOf = (name) => (info?.[name]?.gateOpen ? 'gate' : (statuses?.[name] ?? 'pending'));
  const labelOf = (state) => unitStatusLabel(state) ?? state;
  const zoomed = vb.w < width || vb.h < height;

  // US-0306 FR5.4: right to a dependent, left to a dependency, up and down within the column.
  const neighbour = (name, key) => {
    const p = pos[name];
    if (key === 'ArrowRight') return dag.units.find((u) => u.dependsOn?.includes(name))?.name;
    if (key === 'ArrowLeft') return dag.units.find((u) => u.name === name)?.dependsOn?.find((d) => pos[d]);
    if (key === 'ArrowUp') return columns[p.c][p.r - 1];
    if (key === 'ArrowDown') return columns[p.c][p.r + 1];
    return undefined;
  };
  const onNodeKey = (e, name) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(name);
      return;
    }
    const next = neighbour(name, e.key);
    if (next && nodes.current[next]) {
      e.preventDefault();
      nodes.current[next].focus();
    }
  };

  const scale = () => (svgRef.current?.clientWidth ? vb.w / svgRef.current.clientWidth : 1);
  const onPointerDown = (e) => {
    if (e.button === 0) drag.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const s = scale();
    const dx = (e.clientX - drag.current.x) * s;
    const dy = (e.clientY - drag.current.y) * s;
    drag.current = { x: e.clientX, y: e.clientY };
    setVb((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
  };
  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      className="bolt-dag"
      data-testid="bolt-dag"
      ref={boxRef}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) setOpen(null); // US-0306 FR4.3
      }}
    >
      <div className="dag-tools" role="toolbar" aria-label={t('intents.units.tools')}>
        <button type="button" data-testid="dag-zoom-in" onClick={() => setVb((v) => zoomBy(v, ZOOM))}>
          {t('intents.units.zoomIn')}
        </button>
        <button type="button" data-testid="dag-zoom-out" onClick={() => setVb((v) => zoomBy(v, 1 / ZOOM))}>
          {t('intents.units.zoomOut')}
        </button>
        <button type="button" data-testid="dag-fit" onClick={() => setVb(full)}>
          {t('intents.units.fit')}
        </button>
      </div>
      <div className="dag-stage">
        <svg
          ref={svgRef}
          data-testid="dag-svg"
          className="dag-svg"
          width="100%"
          height={height}
          viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
          role="group"
          aria-label={t('intents.units.label')}
          onWheel={(e) => setVb((v) => zoomBy(v, e.deltaY < 0 ? ZOOM : 1 / ZOOM))}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
        >
          <defs>
            <marker id="dag-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" className="dag-arrow" />
            </marker>
          </defs>
          {dag.units.flatMap((u) =>
            (u.dependsOn ?? [])
              .filter((d) => pos[d])
              .map((d) => {
                const a = pos[d];
                const b = pos[u.name];
                const x1 = a.x + NODE_W;
                const y1 = a.y + NODE_H / 2;
                const x2 = b.x - 2;
                const y2 = b.y + NODE_H / 2;
                const mid = (x1 + x2) / 2;
                // US-0306 FR2.1: work handed on: the source is done and the dependent has started.
                const pulse = statuses?.[d] === 'done' && statuses?.[u.name] === 'running';
                return (
                  <path
                    key={`${d}->${u.name}`}
                    data-testid={`dag-edge-${d}-${u.name}`}
                    className={pulse ? 'dag-edge dag-edge-pulse' : 'dag-edge'}
                    d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
                    markerEnd="url(#dag-arrow)"
                  />
                );
              })
          )}
          {dag.units.map((u) => {
            const p = pos[u.name];
            const unit = info?.[u.name];
            const state = stateOf(u.name);
            const label = labelOf(state);
            const active = state === 'running' || state === 'gate';
            const work = active && unit?.stage ? [stageTitle(unit.stage), unit.agent && agentName(unit.agent)].filter(Boolean).join(' · ') : null;
            const clock = active && unit?.startMs != null ? formatDuration(Math.max(0, now - unit.startMs)) : null;
            const rework = unit?.rework ?? [];
            return (
              <g
                key={u.name}
                ref={(el) => {
                  nodes.current[u.name] = el;
                }}
                data-testid={`dag-node-${u.name}`}
                transform={`translate(${p.x},${p.y})`}
                className={`dag-node unit-${state}${open === u.name ? ' is-open' : ''}`}
                tabIndex={0}
                role="button"
                aria-label={t('intents.units.nodeLabel', { name: u.name, state: label, work: work ?? '–' })}
                onClick={() => setOpen(u.name)}
                onKeyDown={(e) => onNodeKey(e, u.name)}
              >
                <title>{`${u.name} (${u.kind ?? t('intents.units.unknownKind')}): ${label}`}</title>
                {/* An LCARS block: kind and state at the top, stage and agent below, the name at the bottom right. */}
                <rect width={NODE_W} height={NODE_H} />
                <text x="10" y="18" className="dag-meta">
                  {u.kind ?? '–'} · <tspan data-testid="dag-state">{label}</tspan>
                </text>
                {clock && (
                  <text x={NODE_W - 10} y="18" textAnchor="end" className="dag-meta" data-testid="dag-clock">
                    {clock}
                  </text>
                )}
                {work && (
                  <text x="10" y="36" className="dag-meta" data-testid="dag-work">
                    {work}
                  </text>
                )}
                <text x={NODE_W - 10} y={NODE_H - 10} textAnchor="end" className="dag-name">
                  {u.name}
                </text>
                {/* US-0306 FR3: a back arrow over the node's top edge, the count beside it. */}
                {rework.length > 0 && (
                  <g className="dag-rework" data-testid={`dag-rework-${u.name}`}>
                    <title>
                      {rework
                        .map((j) =>
                          t('intents.units.reworkJump', { from: stageTitle(j.from), to: stageTitle(j.to), time: new Date(j.atMs).toLocaleTimeString() })
                        )
                        .join('\n')}
                    </title>
                    <path d={`M${NODE_W - 30},-2 C${NODE_W - 30},-14 ${NODE_W - 70},-14 ${NODE_W - 70},-4`} markerEnd="url(#dag-arrow)" />
                    <text x={NODE_W - 24} y="-6" className="dag-rework-count">
                      {rework.length}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        {(overflow || zoomed) && <Minimap dag={dag} pos={pos} width={width} height={height} vb={vb} />}
      </div>
      {open && <UnitPanel name={open} unit={info?.[open]} onOpenFile={onOpenFile} onClose={() => setOpen(null)} />}
    </div>
  );
}
