import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useVirtualizer } from '@tanstack/react-virtual';
import { categoryLabel, formatTime } from './format.js';
import { NOISY_EVENTS as NOISY } from '../main/parsers/audit.js'; // pure module, safe to bundle
import Tooltip from './Tooltip.jsx';
import { useAgentAvailability } from './useAgentAvailability.js';
import { fixErrorLine } from '../shared/fixRequest.js';

const ALL = '';
const ROW_ESTIMATE = 34; // px, a collapsed row
const AT_NEWEST = 40; // px from the top that still counts as "at the newest end" (FR1.5)
const NAV_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End']);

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

export default function Timeline({ events, newKeys, agentIntent, focusKey }) {
  const { t } = useTranslation();
  const [showNoise, setShowNoise] = useState(false);
  const [type, setType] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [openKeys, setOpenKeys] = useState(() => new Set()); // survives rows scrolling out of view (FR1.3)
  const scrollRef = useRef(null);
  const anchor = useRef(null); // {key, offset} of the first row in view; null at the newest end
  const pendingFocus = useRef(null);
  const pendingReveal = useRef(null); // US-0310 FR5: the focused event's key until its row is in view
  const seenNew = useRef(new Set());

  const types = useMemo(() => [...new Set(events.map((e) => e.event).filter(Boolean))].sort(), [events]);
  const stages = useMemo(() => [...new Set(events.map((e) => e.fields.Stage).filter(Boolean))].sort(), [events]);

  const visible = useMemo(
    () =>
      events.filter((e) => (showNoise || !NOISY.has(e.event)) && (type === ALL || e.event === type) && (stage === ALL || e.fields.Stage === stage)).reverse(), // newest first
    [events, showNoise, type, stage]
  );

  const virtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_ESTIMATE,
    overscan: 10,
    gap: 2,
    getItemKey: (i) => visible[i].key
  });
  const items = virtualizer.getVirtualItems();

  // Indexes of highlighted events in the filtered list, oldest-in-list last.
  const newIndexes = useMemo(() => {
    if (!newKeys) return [];
    const out = [];
    visible.forEach((e, i) => newKeys.has(e.key) && out.push(i));
    return out;
  }, [visible, newKeys]);

  // A new event counts as seen once it has been inside the viewport (FR2.4).
  if (!newKeys) seenNew.current.clear();
  const range = virtualizer.range;
  const inView = (i) => range != null && i >= range.startIndex && i <= range.endIndex;
  for (const i of newIndexes) if (inView(i)) seenNew.current.add(visible[i].key);
  const unseen = newIndexes.filter((i) => !seenNew.current.has(visible[i].key));

  // Keep the same event in view when rows are added above it, unless the user is at the newest end (FR1.5).
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!a) return;
    const i = visible.findIndex((e) => e.key === a.key);
    const start = virtualizer.measurementsCache[i]?.start;
    if (start == null) return;
    const target = start + a.offset;
    if (Math.abs(target - scrollRef.current.scrollTop) > 1) virtualizer.scrollToOffset(target);
  }, [visible, virtualizer]);

  // Focus follows keyboard navigation once the target row is rendered (FR1.6).
  useLayoutEffect(() => {
    if (pendingFocus.current == null) return;
    const btn = scrollRef.current?.querySelector(`[data-index="${pendingFocus.current}"] .event-row`);
    if (btn) {
      btn.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  });

  // US-0310 FR5, A3: a Waterfall bar click opens its event here, clearing filters that hide it.
  useEffect(() => {
    const e = focusKey && events.find((x) => x.key === focusKey);
    if (!e) return;
    if (stage !== ALL && e.fields.Stage !== stage) setStage(ALL);
    if (type !== ALL && e.event !== type) setType(ALL);
    if (NOISY.has(e.event)) setShowNoise(true);
    setOpenKeys((prev) => new Set(prev).add(focusKey));
    pendingReveal.current = focusKey;
  }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps -- only a new focusKey reveals; later filter changes are the user's

  useLayoutEffect(() => {
    if (pendingReveal.current == null) return;
    const i = visible.findIndex((e) => e.key === pendingReveal.current);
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
    if (i < 0 || i >= visible.length) return;
    virtualizer.scrollToIndex(i, { align: 'auto' });
    if (focus) pendingFocus.current = i;
  }

  function onKeyDown(ev) {
    if (!NAV_KEYS.has(ev.key) || !ev.target.classList.contains('event-row')) return;
    ev.preventDefault();
    const i = Number(ev.target.closest('[data-index]').dataset.index);
    const last = visible.length - 1;
    goTo({ ArrowDown: Math.min(i + 1, last), ArrowUp: Math.max(i - 1, 0), Home: 0, End: last }[ev.key]);
  }

  function jumpToStage(s) {
    if (!s) return;
    let i = visible.length - 1; // newest first, so the stage's oldest event has the highest index
    while (i >= 0 && visible[i].fields.Stage !== s) i--;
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
      <div className="filters">
        <label className="check">
          <input type="checkbox" checked={showNoise} onChange={(e) => setShowNoise(e.target.checked)} data-testid="timeline-noise-toggle" />
          {t('intents.timeline.showNoise')}
        </label>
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
        <span className="muted">{t('intents.timeline.count', { shown: visible.length, total: events.length })}</span>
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
            const e = visible[item.index];
            const isNew = !!newKeys?.has(e.key);
            return (
              <li
                key={item.key}
                ref={virtualizer.measureElement}
                data-index={item.index}
                role="listitem"
                aria-setsize={visible.length}
                aria-posinset={item.index + 1}
                className={`event cat-${e.category} ${isNew ? 'is-new' : ''}`}
                style={{ transform: `translateY(${item.start}px)` }}
              >
                <EventRow
                  e={e}
                  pos={item.index + 1}
                  total={visible.length}
                  isNew={isNew}
                  open={openKeys.has(e.key)}
                  onToggle={toggle}
                  agentIntent={agentIntent}
                />
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
