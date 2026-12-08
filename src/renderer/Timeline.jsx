import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVirtualizer } from '@tanstack/react-virtual';
import { categoryLabel, formatDuration, formatTime } from './format.js';
import { NOISY_EVENTS as NOISY } from '../main/parsers/audit.js'; // pure module, safe to bundle
import Tooltip from './Tooltip.jsx';
import { Block } from './Lcars.jsx';
import { useAgentAvailability } from './useAgentAvailability.js';
import { fixErrorLine } from '../shared/fixRequest.js';
import { TIMELINE_LENSES, groupEvents } from '../shared/eventGroups.js';

const ALL = '';
const ROW_ESTIMATE = 34; // px, a collapsed row
const AT_NEWEST = 40; // px from the top that still counts as "at the newest end" (FR1.5)
const NAV_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End']);
const GROUP = 'group:'; // a group row's key is GROUP + the key of its first event

/** US-0512 FR8, FR10: Fix this on a logged error types the cleaned error into the agent tab, never submitted. */
function FixError({ e, agentIntent }) {
  const { t } = useTranslation();
  const agent = useAgentAvailability(agentIntent, { ownSession: true });
  if (!agent.terminal || !agentIntent) return null;
  const fix = () => {
    if (agent.missing ?? agent.working()) return;
    agent.terminal.type('agent', fixErrorLine(agent.command, e.fields.Error ?? e.title), { submit: false });
  };
  return (
    <Tooltip text={agent.reason}>
      <button className="lcars-pill lcars-pill--primary" onClick={fix} aria-disabled={!!agent.reason} data-testid="timeline-fix">
        {t('intents.timeline.fix')}
      </button>
    </Tooltip>
  );
}

function EventRow({ e, pos, total, isNew, open, onToggle, agentIntent }) {
  const { t } = useTranslation();
  const values = { pos, total, type: e.event ?? t('intents.timeline.untyped'), time: formatTime(e.timestamp) };
  const label = isNew ? t('intents.timeline.eventLabelNew', values) : t('intents.timeline.eventLabel', values);
  return (
    <>
      <button className="event-row" onClick={() => onToggle(e.key)} aria-expanded={open} aria-label={label} data-testid="timeline-event">
        <span className="event-time">{formatTime(e.timestamp)}</span>
        <span className="tag cat-tag">{categoryLabel(e.category) ?? e.category}</span>
        <span className="event-type">
          {e.event ?? `(${t('intents.timeline.untyped')})`}
          {isNew && <span className="tag tag-new">{t('intents.timeline.new')}</span>}
        </span>
        <span className="event-title">{e.fields.Stage ? `${e.fields.Stage}` : e.title}</span>
      </button>
      {e.event === 'ERROR_LOGGED' && <FixError e={e} agentIntent={agentIntent} />}
      {open && (
        // US-0050 item 7: the fields open with the shared fold. ponytail: an open row scrolled back into view
        // remounts and unfolds once more (virtualized); track the last toggled key if that ever bothers anyone.
        <dl className="event-fields lcars-reveal">
          <div>
            <dt>{t('intents.timeline.titleField')}</dt>
            <dd>{e.title ?? '–'}</dd>
          </div>
          {Object.entries(e.fields).map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          <div>
            <dt>{t('intents.timeline.source')}</dt>
            <dd>{e.source}</dd>
          </div>
        </dl>
      )}
    </>
  );
}

/** US-0307 FR1.2–FR1.4: the one-line summary of a group. */
function groupSummary(t, { kind, summary: s }) {
  if (kind === 'gate')
    return t('intents.timeline.group.gate', { stage: s.stage, wait: formatDuration(s.waitMs), outcome: t(`intents.timeline.group.${s.outcome}`) });
  if (kind === 'review') return t('intents.timeline.group.review', { stage: s.stage, unit: s.unit ?? 'none', verdicts: s.verdicts.join(' → ') || '–' });
  return t('intents.timeline.group.jump', { direction: s.direction ?? '–', source: s.source ?? '–', target: s.target ?? '–', n: s.invalidated });
}

/** US-0307 FR2.3: a group as one row in Compact; open, it lists its events oldest first, noise left out. */
function GroupRow({ rowKey, g, open, openKeys, onToggle, agentIntent }) {
  const { t } = useTranslation();
  const shown = g.events.filter((e) => !NOISY.has(e.event));
  return (
    <>
      <button className="event-row group-row" onClick={() => onToggle(rowKey)} aria-expanded={open} data-testid="timeline-group">
        <span className="event-time">{formatTime(g.events[0].timestamp)}</span>
        <span className="tag cat-tag">{t(`intents.timeline.group.kind.${g.kind}`)}</span>
        <span className="event-title">{groupSummary(t, g)}</span>
      </button>
      {open && (
        <ol className="group-events lcars-reveal">
          {shown.map((e, i) => (
            <li key={e.key} className={`event cat-${e.category}`}>
              <EventRow e={e} pos={i + 1} total={shown.length} isNew={false} open={openKeys.has(e.key)} onToggle={onToggle} agentIntent={agentIntent} />
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export default function Timeline({ events, newKeys, agentIntent, focusKey }) {
  const { t } = useTranslation();
  const [lens, setLens] = useState('timeline');
  const [showNoise, setShowNoise] = useState(false);
  const [type, setType] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [openKeys, setOpenKeys] = useState(() => new Set()); // survives rows scrolling out of view (FR1.3)
  const scrollRef = useRef(null);
  const anchor = useRef(null); // {key, offset} of the first row in view; null at the newest end
  const pendingFocus = useRef(null);
  const pendingReveal = useRef(null); // US-0310 FR5: the focused event's key until its row is in view
  const seenNew = useRef(new Set());

  // US-0307 FR3.3: the lens is read from the app settings the useFold way; a failed read keeps Timeline.
  useEffect(() => {
    let live = true;
    Promise.resolve(window.bridge?.getSettings?.()) // no bridge (a test) keeps Timeline
      .then((s) => live && TIMELINE_LENSES.includes(s?.timelineLens) && setLens(s.timelineLens))
      .catch((err) => console.error('Tidslinjens vy kunde inte läsas:', err));
    return () => {
      live = false;
    };
  }, []);

  function chooseLens(id) {
    setLens(id); // a failed save keeps the choice for this session
    Promise.resolve(window.bridge?.setSettings?.({ timelineLens: id })).catch((err) => console.error('Tidslinjens vy kunde inte sparas:', err));
  }

  const types = useMemo(() => [...new Set(events.map((e) => e.event).filter(Boolean))].sort(), [events]);
  const stages = useMemo(() => [...new Set(events.map((e) => e.fields.Stage).filter(Boolean))].sort(), [events]);
  const groupOf = useMemo(() => {
    const m = new Map();
    for (const g of groupEvents(events)) for (const e of g.events) m.set(e.key, g);
    return m;
  }, [events]);

  // The list's rows, newest first: `{key, e}` for an event, `{key, group}` for a group in Compact (FR2.2–FR2.4, A2).
  const rows = useMemo(() => {
    const matches = (e) => (type === ALL || e.event === type) && (stage === ALL || e.fields.Stage === stage);
    const out = [];
    for (const e of events) {
      const g = lens === 'compact' && groupOf.get(e.key);
      if (g) {
        if (g.events[0] === e && g.events.some((x) => !NOISY.has(x.event) && matches(x))) out.push({ key: GROUP + e.key, group: g });
        continue;
      }
      const noiseShown = lens === 'full' || (lens === 'timeline' && showNoise);
      if ((noiseShown || !NOISY.has(e.event)) && matches(e)) out.push({ key: e.key, e });
    }
    return out.reverse();
  }, [events, groupOf, lens, showNoise, type, stage]);
  const shownCount = useMemo(() => rows.reduce((n, r) => n + (r.group ? r.group.events.filter((x) => !NOISY.has(x.event)).length : 1), 0), [rows]);

  // US-0307 FR3.2, FR4.2: the row that shows `key`: the row itself, or the group or event row standing in for it.
  function rowIndexOf(key) {
    const i = rows.findIndex((r) => r.key === key);
    if (i >= 0) return i;
    const own = key.startsWith(GROUP) ? key.slice(GROUP.length) : key;
    const g = groupOf.get(own);
    return rows.findIndex((r) => r.key === own || (g && (r.group ?? groupOf.get(r.key)) === g));
  }

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_ESTIMATE,
    overscan: 10,
    gap: 2,
    getItemKey: (i) => rows[i].key
  });
  const items = virtualizer.getVirtualItems();

  const isNewRow = (r) => !!newKeys && (r.group ? r.group.events.some((x) => newKeys.has(x.key)) : newKeys.has(r.key));

  // Indexes of highlighted rows in the list, oldest-in-list last.
  const newIndexes = useMemo(() => {
    if (!newKeys) return [];
    const out = [];
    rows.forEach((r, i) => isNewRow(r) && out.push(i));
    return out;
  }, [rows, newKeys]); // eslint-disable-line react-hooks/exhaustive-deps -- isNewRow reads only newKeys

  // A new event counts as seen once it has been inside the viewport (FR2.4).
  if (!newKeys) seenNew.current.clear();
  const range = virtualizer.range;
  const inView = (i) => range != null && i >= range.startIndex && i <= range.endIndex;
  for (const i of newIndexes) if (inView(i)) seenNew.current.add(rows[i].key);
  const unseen = newIndexes.filter((i) => !seenNew.current.has(rows[i].key));

  // Keep the same row in view when rows are added above it or the lens changes, unless at the newest end (FR1.5, US-0307 FR3.2).
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!a) return;
    const start = virtualizer.measurementsCache[rowIndexOf(a.key)]?.start;
    if (start == null) return;
    const target = start + a.offset;
    if (Math.abs(target - scrollRef.current.scrollTop) > 1) virtualizer.scrollToOffset(target);
  }, [rows, virtualizer]); // eslint-disable-line react-hooks/exhaustive-deps -- rowIndexOf reads rows

  // Focus follows keyboard navigation once the target row is rendered (FR1.6).
  useLayoutEffect(() => {
    if (pendingFocus.current == null) return;
    const btn = scrollRef.current?.querySelector(`[data-index="${pendingFocus.current}"] .event-row`);
    if (btn) {
      btn.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  });

  // US-0310 FR5, A3: a Waterfall bar click opens its event here, clearing filters that hide it; in Compact also its group (US-0307 FR4.2).
  useEffect(() => {
    const e = focusKey && events.find((x) => x.key === focusKey);
    if (!e) return;
    if (stage !== ALL && e.fields.Stage !== stage) setStage(ALL);
    if (type !== ALL && e.event !== type) setType(ALL);
    if (NOISY.has(e.event)) setShowNoise(true);
    const g = lens === 'compact' && groupOf.get(focusKey);
    setOpenKeys((prev) => {
      const next = new Set(prev).add(focusKey);
      return g ? next.add(GROUP + g.events[0].key) : next;
    });
    pendingReveal.current = focusKey;
  }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps -- only a new focusKey reveals; later filter changes are the user's

  useLayoutEffect(() => {
    if (pendingReveal.current == null) return;
    const i = rowIndexOf(pendingReveal.current);
    if (i < 0) return;
    virtualizer.scrollToIndex(i, { align: 'start' });
    const row = scrollRef.current?.querySelector(`[data-index="${i}"]`);
    if (row) {
      row.scrollIntoView({ block: 'nearest' });
      pendingReveal.current = null;
    }
  });

  function onScroll() {
    const top = scrollRef.current.scrollTop;
    const item = top < AT_NEWEST ? null : virtualizer.getVirtualItemForOffset(top);
    anchor.current = item ? { key: item.key, offset: top - item.start } : null;
  }

  function goTo(i, focus = true) {
    if (i < 0 || i >= rows.length) return;
    virtualizer.scrollToIndex(i, { align: 'auto' });
    if (focus) pendingFocus.current = i;
  }

  function onKeyDown(ev) {
    if (!NAV_KEYS.has(ev.key) || !ev.target.classList.contains('event-row')) return;
    ev.preventDefault();
    const i = Number(ev.target.closest('[data-index]').dataset.index);
    const last = rows.length - 1;
    goTo({ ArrowDown: Math.min(i + 1, last), ArrowUp: Math.max(i - 1, 0), Home: 0, End: last }[ev.key]);
  }

  function jumpToStage(s) {
    if (!s) return;
    let i = rows.length - 1; // newest first, so the stage's oldest row has the highest index
    while (i >= 0 && (rows[i].group?.stage ?? rows[i].e.fields.Stage) !== s) i--;
    if (i >= 0) virtualizer.scrollToIndex(i, { align: 'start' });
    pendingFocus.current = i >= 0 ? i : null;
  }

  function toggle(key) {
    setOpenKeys((cur) => {
      const next = new Set(cur);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  return (
    <div className="timeline" data-testid="timeline">
      <div className="timeline-lenses" role="group" aria-label={t('intents.timeline.lens.label')}>
        {TIMELINE_LENSES.map((id) => (
          <Block
            key={id}
            as="button"
            selected={lens === id}
            tone={lens === id ? undefined : 'dark'}
            size="sm"
            aria-pressed={lens === id}
            onClick={() => chooseLens(id)}
            data-testid={`timeline-lens-${id}`}
          >
            {t(`intents.timeline.lens.${id}`)}
          </Block>
        ))}
      </div>
      <div className="filters">
        {lens === 'timeline' && (
          <label className="check">
            <input type="checkbox" checked={showNoise} onChange={(e) => setShowNoise(e.target.checked)} data-testid="timeline-noise-toggle" />
            {t('intents.timeline.showNoise')}
          </label>
        )}
        <select
          className="lcars-select"
          aria-label={t('intents.timeline.typeLabel')}
          value={type}
          onChange={(e) => setType(e.target.value)}
          data-testid="timeline-type-filter"
        >
          <option value={ALL}>{t('intents.timeline.allTypes')}</option>
          {types.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          className="lcars-select"
          aria-label={t('intents.timeline.stageLabel')}
          value={stage}
          onChange={(e) => setStage(e.target.value)}
          data-testid="timeline-stage-filter"
        >
          <option value={ALL}>{t('intents.timeline.allStages')}</option>
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <span className="muted">{t('intents.timeline.count', { shown: shownCount, total: events.length })}</span>
      </div>
      <div className="filters timeline-nav">
        <button className="btn btn-quiet" onClick={() => virtualizer.scrollToIndex(0)} data-testid="timeline-jump-newest">
          {t('intents.timeline.jumpNewest')}
        </button>
        <select
          className="lcars-select"
          aria-label={t('intents.timeline.jumpStage')}
          value={ALL}
          onChange={(e) => jumpToStage(e.target.value)}
          data-testid="timeline-jump-stage"
        >
          <option value={ALL}>{t('intents.timeline.jumpStageOption')}</option>
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {unseen.length > 0 && (
          <button className="btn btn-accent timeline-new-counter" onClick={() => goTo(unseen[0], false)} data-testid="timeline-new-counter">
            {t('intents.timeline.newCount', { n: unseen.length })}
          </button>
        )}
      </div>
      {events.length === 0 && <p className="muted">{t('intents.timeline.none')}</p>}
      <div className="timeline-scroll" ref={scrollRef} onScroll={onScroll} data-testid="timeline-scroll">
        <ol className="events" role="list" aria-label={t('intents.timeline.listLabel')} style={{ height: virtualizer.getTotalSize() }} onKeyDown={onKeyDown}>
          {items.map((item) => {
            const r = rows[item.index];
            const isNew = isNewRow(r);
            const cat = (r.e ?? r.group.events[0]).category;
            const inGroup = lens === 'full' && groupOf.has(r.key) ? 'in-group' : ''; // FR2.4: the gutter
            return (
              <li
                key={item.key}
                ref={virtualizer.measureElement}
                data-index={item.index}
                role="listitem"
                aria-setsize={rows.length}
                aria-posinset={item.index + 1}
                className={`event cat-${cat} ${r.group ? 'group' : ''} ${inGroup} ${isNew ? 'is-new' : ''}`}
                style={{ transform: `translateY(${item.start}px)` }}
              >
                {r.group ? (
                  <GroupRow rowKey={r.key} g={r.group} open={openKeys.has(r.key)} openKeys={openKeys} onToggle={toggle} agentIntent={agentIntent} />
                ) : (
                  <EventRow
                    e={r.e}
                    pos={item.index + 1}
                    total={rows.length}
                    isNew={isNew}
                    open={openKeys.has(r.key)}
                    onToggle={toggle}
                    agentIntent={agentIntent}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
