// US-1503 FR1, FR2, FR3, FR5, FR6, FR8: the Free flight view. US-1507 FR1–FR6: laid out like the intents view, a
// ListDrawer of LCARS rows (the intents list's row classes) with the chosen session's detail beside it. A row shows the
// saved title or the start time to the second, the cost ("–" with the intents tooltip when none) and a meta line of date,
// coding tool, branch, turn count and first file. The detail shows every turn's kind with the rule that decided it, the
// files (opened in the app's editor) and the commits with their pull request. US-1504 FR6.2, FR5.2, FR7.2, FR2.2: a
// session rebuilt from its transcript carries a "rebuilt" chip in its row and detail, a failed rebuild its error, a coding
// tool whose sessions cannot be rebuilt a line with the reason, and the list reloads when a session was rebuilt.
// US-1509 FR1–FR8: overhauled from the intents view's parts and mounted like it; the old view and its switch are gone
// since the screenshots were approved (FR2.3).
// US-1505 FR4: a Timeline tab (waterfall, subagent graph, Replay) for recorded and rebuilt sessions.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { locale } from '../shared/i18n.js';
import { dropEmoji, shortPrompt } from '../shared/agentText.js';
import { formatDuration, formatUsd } from './format.js';
import { Block, DiagonalFrame, Dots, Frame, ListDrawer, Pill, ReadoutTable, TabIn, progressStates, stagger, useEntrance } from './Lcars.jsx';
import Tooltip from './Tooltip.jsx';
import { harnessLabel } from './AgentHooksPreview.jsx';
import { useEditor } from './editor/EditorContext.jsx';
import { RenameControl } from './IntentDetail.jsx';
import { memoByValue } from './memoByValue.js';
import Waterfall from './Waterfall.jsx';
import Replay from './Replay.jsx';
import AgentTree from './AgentTree.jsx';

const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const RELOAD_MS = 1000;

/** The activity states of a chat at work now (the same set as WORKING_STATES in ipc.js). */
const WORKING = new Set(['working', 'tool', 'writing', 'thinking']);
const liveKeysOf = (rows) => new Set((Array.isArray(rows) ? rows : []).filter((r) => WORKING.has(r?.state)).map((r) => `${r.harness}-${r.sessionId}`));
const SORTS = ['date', 'cost', 'name'];
const timeOf = (ms) => (ms == null ? '–' : new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }));
const dateTimeOf = (ms) => (ms == null ? '–' : new Date(ms).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'medium' }));

/**
 * US-1509 FR4.2, FR4.4, FR4.5, FR8.2: what tells a row apart: the saved title, else the first changed file, else the
 * first prompt, else the start time to the second; titles and prompts without Markdown or emojis, file names without
 * emojis (a file name keeps its underscores).
 */
function rowTitle(s) {
  const title = shortPrompt(s.title ?? '', 200);
  if (title) return title;
  const file = s.changedFiles?.[0] && dropEmoji(s.changedFiles[0]);
  if (file) return file;
  return shortPrompt(s.firstPrompt ?? '', 48) ?? (s.startMs == null ? s.key : timeOf(s.startMs));
}

/** US-1509 FR4.1: newest first (date), highest cost first (no cost last), or by the row's name. */
function sortSessions(list, sort) {
  const out = [...list];
  if (sort === 'cost') return out.sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1));
  if (sort === 'name') return out.sort((a, b) => rowTitle(a).localeCompare(rowTitle(b)));
  return out.sort((a, b) => (b.startMs ?? 0) - (a.startMs ?? 0));
}

/** US-1509 FR5.3: the intents list's filters with free-session values: live/finished, rebuilt/recorded, a search. */
function filterSessions(list, { status, source, query }, live) {
  const q = query.trim().toLowerCase();
  return list.filter(
    (s) =>
      (status === '' || (status === 'live') === live.has(s.key)) &&
      (source === '' || (source === 'rebuilt') === (s.rebuilt === true)) &&
      (q === '' || [rowTitle(s), s.branch, ...(s.changedFiles ?? [])].some((v) => typeof v === 'string' && v.toLowerCase().includes(q)))
  );
}

/** US-1509 FR1.2, FR5.1, FR5.2: one session as an intents row: status strip, name, badge, cost, meta left and turns right. */
const FreeRow = memoByValue(function FreeRow({ s, n, live, selected, onSelect }) {
  const { t } = useTranslation();
  const turns = s.turns.length;
  const when = dateTimeOf(s.startMs);
  const costTip = s.cost === null ? t('freeFlight.costNone') : t('cost.label');
  return (
    <li className="lcars-e-rise" style={stagger(n)} data-testid="free-flight-session">
      <Tooltip text={when} focusText={[when, costTip, t('freeFlight.turnCount', { n: turns })].join('\n')}>
        <button
          role="option"
          aria-selected={selected}
          className={`intent-row status-${live ? 'live' : 'done'} ${selected ? 'is-selected' : ''}`}
          onClick={() => onSelect(s.key)}
          data-testid="free-flight-open"
        >
          <span className="intent-row-top">
            <span className="intent-slug">{rowTitle(s)}</span>
            {s.rebuilt && (
              <span className="intent-badge" data-testid="free-flight-rebuilt-badge">
                {t('freeFlight.rebuilt')}
              </span>
            )}
            {s.sub && (
              <span className="intent-badge" data-testid="free-flight-kind">
                {t(`freeFlight.kind.${s.sub}`)}
              </span>
            )}
            <Tooltip text={costTip}>
              <span className="intent-cost">{formatUsd(s.cost)}</span>
            </Tooltip>
          </span>
          <span className="intent-row-meta">
            <span>{[timeOf(s.startMs), harnessLabel(s.harness), s.branch].filter(Boolean).join(' · ')}</span>
            <span className="intent-steps">
              <Dots states={progressStates(turns, turns, live)} small />
              <span>{t('freeFlight.turnCount', { n: turns })}</span>
            </span>
          </span>
        </button>
      </Tooltip>
    </li>
  );
});

/**
 * US-1509 FR6.1: the readouts below the elbow's turns figure (the cost, one block as the intents detail keeps it) and
 * the body row the intents detail uses for its step line: started, duration and branch.
 */
function readoutsOf(t, s) {
  return [{ k: t('freeFlight.readout.cost'), v: formatUsd(s.cost), tone: 'steel', strip: 'live' }];
}
function readoutRowOf(t, s) {
  const ats = (s.turnList ?? []).map((x) => x.at).filter(Number.isFinite);
  const duration = ats.length > 1 ? Math.max(...ats) - Math.min(...ats) : null;
  return [
    [t('freeFlight.readout.started'), dateTimeOf(s.startMs)],
    [t('freeFlight.readout.duration'), formatDuration(duration)],
    [t('freeFlight.readout.branch'), s.branch ?? t('freeFlight.readout.none')]
  ];
}

/** US-1509 FR4.2: the detail's title: the saved title, else the changed file's name (its path is the sub line). */
function detailTitleOf(s) {
  const title = shortPrompt(s.title ?? '', 200);
  if (title) return { title, sub: null };
  const file = s.changedFiles?.[0] && dropEmoji(s.changedFiles[0]);
  if (file) return { title: file.split('/').pop(), sub: file };
  return { title: rowTitle(s), sub: null };
}

/**
 * US-1505 FR4, FR4.4, FR4.5: the Timeline tab: the waterfall, then the subagent graph, then Replay, from the session's
 * journal (freeflight:timeline). It reads again whenever the list loads (`loaded`, the list's answer), so it follows
 * the session's activity at the list's pace (at most once a second). An empty journal and a failed read say so apart.
 * ponytail: any session's activity reloads the list and so this timeline; a per-session trigger if that reads too often.
 */
function FreeTimeline({ projectId, session: s, live, loaded }) {
  const { t } = useTranslation();
  const [res, setRes] = useState(null);
  useEffect(() => {
    let alive = true;
    window.bridge.freeFlight.timeline(projectId, s.key).then(
      (r) => alive && setRes(r?.status ? r : { status: 'error' }),
      () => alive && setRes({ status: 'error' })
    );
    return () => {
      alive = false;
    };
  }, [projectId, s.key, loaded]);
  if (!res) return <p className="muted">{t('freeFlight.timeline.loading')}</p>;
  if (res.status === 'error')
    return (
      <p className="banner banner-error" role="alert" data-testid="free-timeline-error">
        {t('freeFlight.timeline.readFailed')}
      </p>
    );
  if (res.status === 'empty')
    return (
      <p className="muted" data-testid="free-timeline-empty">
        {t('freeFlight.timeline.empty')}
      </p>
    );
  return (
    <div className="free-timeline" data-testid="free-timeline" aria-label={t('freeFlight.timeline.label')}>
      {(s.rebuilt || res.rebuilt) && (
        <p className="muted" data-testid="free-timeline-rebuilt-note">
          {t('freeFlight.timeline.rebuiltNote')}
        </p>
      )}
      <Waterfall spans={res.spans} cost={null} finished={!live} />
      <AgentTree spans={res.spans} />
      <Replay spans={res.spans} commits={res.commits} live={live} />
    </div>
  );
}

/** US-1509 FR1.3, FR6: the chosen session in the intents detail frame, with tiles for its turns, files and commits. */
function FreePanel({ projectId, session: s, live, loaded, onRenamed }) {
  const { t } = useTranslation();
  const editor = useEditor();
  const entering = useEntrance(`freeflight:${s.key}`);
  const [tab, setTab] = useState('turns');
  // FR6.6: a rebuilt session has no files, branch or commits on record, so it says so instead of showing empty tiles.
  // US-1505 FR4.4: both kinds get the Timeline tab.
  const tabs = s.rebuilt ? ['turns', 'timeline'] : ['turns', 'files', 'commits', 'timeline'];
  const shown = tabs.includes(tab) ? tab : 'turns';
  const save = (name) => window.bridge.freeFlight.rename(projectId, s.key, name).then(() => (onRenamed(), { ok: true }));
  const head = detailTitleOf(s);
  const anyPrompt = (s.turnList ?? []).some((x) => shortPrompt(x.prompt ?? ''));
  return (
    <article className={`intent-detail${entering ? ' is-entering' : ''}`} data-testid="free-flight-detail">
      <DiagonalFrame
        className="intent-df lcars-df--plain-title"
        title={head.title}
        sub={head.sub ?? harnessLabel(s.harness)}
        tag={s.sessionId.slice(0, 8)}
        corner={{ label: t('freeFlight.readout.turns'), value: String(s.turns.length) }}
        footer={<span>{t('freeFlight.turnCount', { n: s.turns.length })}</span>}
        readouts={readoutsOf(t, s)}
      >
        {/* The intents detail's head: the chips row, the actions row beneath it (US-1509 FR6.1). */}
        <header className="intent-head">
          <div className="intent-head-main">
            <div className="lcars-chips">
              <span className="lcars-chip">{harnessLabel(s.harness)}</span>
              {s.branch && <span className="lcars-chip">{s.branch}</span>}
              {s.rebuilt && (
                <Tooltip text={t('freeFlight.rebuiltTitle')} focusable>
                  <span className="lcars-chip" data-testid="free-flight-rebuilt-badge">
                    {t('freeFlight.rebuilt')}
                  </span>
                </Tooltip>
              )}
            </div>
            <div className="intent-head-actions">
              <RenameControl
                key={`rename:${s.key}`}
                projectId={projectId}
                intent={{ dirName: s.key, slug: s.title ?? '' }}
                onSave={save}
                hint={t('freeFlight.renameHint')}
                maxLength={200}
              />
            </div>
          </div>
        </header>
        <div className="intent-progress" data-testid="free-flight-readouts">
          {readoutRowOf(t, s).map(([k, v]) => (
            <span key={k} className="intent-progress-step">
              {k} {v}
            </span>
          ))}
          {live && <span className="intent-progress-now">{t('freeFlight.status.live')}</span>}
        </div>
        {s.error && (
          <p className="banner banner-warn" role="alert" data-testid="free-flight-rebuild-error">
            {t('freeFlight.rebuildError', { reason: s.error })}
          </p>
        )}
        {s.rebuilt && (
          <p className="muted" data-testid="free-flight-not-recorded">
            {t('freeFlight.notRecorded')}
          </p>
        )}
        <div className="detail-tabs" role="tablist" aria-label={t('freeFlight.title')}>
          {tabs.map((id, i) => (
            <Block
              key={id}
              as="button"
              role="tab"
              aria-selected={shown === id}
              selected={shown === id}
              strip={shown === id ? 'live' : undefined}
              tone={i % 2 ? 'dark' : undefined}
              index={i}
              className="lcars-tile"
              onClick={() => setTab(id)}
              data-testid={`free-flight-tab-${id}`}
            >
              {t(`freeFlight.tabs.${id}`)}
            </Block>
          ))}
        </div>
        <TabIn tab={shown} className="detail-body" role="tabpanel">
          {shown === 'turns' && (
            <ReadoutTable
              caption={t('freeFlight.tabs.turns')}
              // FR6.4: a hook-recorded session has no prompt text, so its Prompt column is left out rather than all "–".
              columns={[
                { label: t('freeFlight.col.time') },
                anyPrompt && { label: t('freeFlight.col.prompt') },
                { label: t('freeFlight.col.cost'), align: 'right', value: true }
              ].filter(Boolean)}
              rows={(s.turnList ?? []).map((x, i) => ({
                id: i,
                attrs: { 'data-testid': 'free-flight-turn' },
                cells: [timeOf(x.at), ...(anyPrompt ? [shortPrompt(x.prompt ?? '') ?? '–'] : []), formatUsd(x.costUsd)]
              }))}
            />
          )}
          {shown === 'files' &&
            (s.changedFiles?.length ? (
              <div className="lcars-chips">
                {s.changedFiles.map((p) => (
                  <Pill key={p} tone="quiet" onClick={() => editor?.open(p)} data-testid="free-flight-file">
                    {dropEmoji(p)}
                  </Pill>
                ))}
              </div>
            ) : (
              <p className="muted">{t('freeFlight.noFiles')}</p>
            ))}
          {shown === 'commits' &&
            (s.commits.length ? (
              <ReadoutTable
                caption={t('freeFlight.tabs.commits')}
                columns={[{ label: t('freeFlight.col.commit') }, { label: t('freeFlight.col.subject') }, { label: t('freeFlight.col.pull'), align: 'right' }]}
                rows={s.commits.map((c) => ({
                  id: c.hash,
                  attrs: { 'data-testid': 'free-flight-commit' },
                  cells: [
                    <code key="h">{c.hash.slice(0, 7)}</code>,
                    dropEmoji(c.subject),
                    c.pull ? (
                      <a key="p" className="lcars-pill lcars-pill--quiet" href={c.pull.url} target="_blank" rel="noreferrer">
                        #{c.pull.number}
                      </a>
                    ) : (
                      '–'
                    )
                  ]
                }))}
              />
            ) : (
              <p className="muted">{t('freeFlight.noCommits')}</p>
            ))}
          {shown === 'timeline' && <FreeTimeline projectId={projectId} session={s} live={live} loaded={loaded} />}
        </TabIn>
      </DiagonalFrame>
    </article>
  );
}

/**
 * US-1509 FR1–FR8: the overhauled Free flight view, mounted like the intents view (.project-mode > .project-body) and
 * kept mounted (`hidden` while another view shows), so its state survives a switch. It reports the session count and
 * whether one is live to the arm through `onMeta` (FR5.4). NFR4: while hidden it only follows the live state; the list
 * is not reloaded until it shows again.
 */
export default function FreeFlightView({ projectId, hidden = false, onMeta }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [live, setLive] = useState(() => new Set());
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('date');
  const timer = useRef(null);
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;
  const entering = useEntrance(`freeflight:${projectId}:${hidden}`);

  const load = useCallback(
    () =>
      window.bridge.freeFlight.list(projectId).then(
        (d) => {
          setData(d);
          setError(null);
        },
        (err) => setError(t('freeFlight.loadFailed', { reason: errorText(err) }))
      ),
    [projectId, t]
  );

  useEffect(() => {
    if (!hidden) load();
  }, [hidden, load]);

  useEffect(() => {
    if (hiddenRef.current) load(); // the first load also feeds the arm while the view is hidden
    window.bridge.agentActivity.list?.(projectId)?.then(
      (rows) => setLive(liveKeysOf(rows)),
      () => {}
    );
    // ponytail: one reload per second at most while a session writes; a per-session reload if the list grows large.
    const off = window.bridge.agentActivity.onChanged((p) => {
      if (p?.projectId !== projectId) return;
      setLive(liveKeysOf(p.rows));
      if (timer.current || hiddenRef.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        load();
      }, RELOAD_MS);
    });
    const offRebuilt = window.bridge.freeFlight.onChanged?.((p) => {
      if (p?.projectId === projectId && !hiddenRef.current) load(); // US-1504 FR2.2
    });
    return () => {
      off?.();
      offRebuilt?.();
      clearTimeout(timer.current);
      timer.current = null;
    };
  }, [projectId, load]);

  const sessions = useMemo(() => data?.sessions ?? [], [data]);
  const anyLive = sessions.some((s) => live.has(s.key));
  useEffect(() => {
    if (data) onMeta?.(projectId, { freeCount: sessions.length, freeLive: anyLive });
  }, [data, projectId, sessions.length, anyLive, onMeta]);

  const visible = filterSessions(sortSessions(sessions, sort), { status, source, query }, live);
  const chosen = visible.find((s) => s.key === selected) ?? visible[0] ?? null;
  // FR7.2: the listed sessions only; US-0089 AC3: a stories session's cost is story work, not free flight.
  const total = visible.reduce((sum, s) => sum + (s.sub ? 0 : (s.cost ?? 0)), 0);
  const select = useCallback((key) => setSelected(key), []);

  // The heading row holds only the sort, as the intents list's does; the total sits in the Select bar under the filters.
  const controls = (
    <>
      <select
        className="lcars-select"
        aria-label={t('intents.sortLabel')}
        value={sort}
        onChange={(e) => setSort(e.target.value)}
        data-testid="free-flight-sort"
      >
        {SORTS.map((id) => (
          <option key={id} value={id}>
            {t('intents.sortBy', { label: t(`intents.sort.${id}`) })}
          </option>
        ))}
      </select>
    </>
  );

  return (
    <div className={`project-mode${entering ? ' is-entering' : ''}`} hidden={hidden} data-testid="free-flight-view">
      <div className="project-body">
        <aside className="intents-col" aria-label={t('freeFlight.title')}>
          <ListDrawer viewId="freeflight" title={t('freeFlight.title')} count={sessions.length} live={anyLive} controls={controls} className="intent-drawer">
            <div className="intent-list">
              {error && (
                <p className="banner banner-error" role="alert">
                  {error}
                </p>
              )}
              {(data?.sources ?? []).map((s) => (
                <p key={s.harness} className="muted" data-testid="free-flight-source-unavailable">
                  {t('freeFlight.sourceUnavailable', { harness: harnessLabel(s.harness), reason: s.reason })}
                </p>
              ))}
              <div className="filters">
                <input
                  type="search"
                  placeholder={t('freeFlight.searchPlaceholder')}
                  aria-label={t('freeFlight.searchLabel')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  data-testid="free-flight-search"
                />
                <select
                  className="lcars-select"
                  aria-label={t('freeFlight.statusLabel')}
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  data-testid="free-flight-status-filter"
                >
                  <option value="">{t('freeFlight.status.all')}</option>
                  <option value="live">{t('freeFlight.status.live')}</option>
                  <option value="done">{t('freeFlight.status.done')}</option>
                </select>
                <select
                  className="lcars-select"
                  aria-label={t('freeFlight.sourceLabel')}
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  data-testid="free-flight-source-filter"
                >
                  <option value="">{t('freeFlight.source.all')}</option>
                  <option value="rebuilt">{t('freeFlight.source.rebuilt')}</option>
                  <option value="recorded">{t('freeFlight.source.recorded')}</option>
                </select>
              </div>
              {/* FR7.2: the total in the bar where the intents list keeps Select. */}
              {data && (
                <div className="intent-select">
                  <span className="lcars-sect-meta" data-testid="free-flight-total">
                    {t('freeFlight.total', { usd: formatUsd(total) })}
                  </span>
                </div>
              )}
              <ul className="intent-rows" role="listbox" aria-label={t('freeFlight.title')} tabIndex={-1}>
                {visible.map((s, n) => (
                  <FreeRow key={s.key} s={s} n={n} live={live.has(s.key)} selected={s.key === chosen?.key} onSelect={select} />
                ))}
              </ul>
              {!data && !error && (
                <p className="muted" data-testid="free-flight-loading">
                  {t('freeFlight.loading')}
                </p>
              )}
              {data && visible.length === 0 && (
                <p className="muted" data-testid="free-flight-list-empty">
                  {sessions.length === 0 ? t('freeFlight.empty') : t('intents.noMatch')}
                </p>
              )}
            </div>
          </ListDrawer>
        </aside>
        <section className="content">
          {chosen ? (
            <FreePanel key={chosen.key} projectId={projectId} session={chosen} live={live.has(chosen.key)} loaded={data} onRenamed={load} />
          ) : (
            <Frame>
              <p className="muted" data-testid="free-flight-detail-empty">
                {!data ? t('freeFlight.loading') : sessions.length === 0 ? t('freeFlight.empty') : t('intents.noMatch')}
              </p>
            </Frame>
          )}
        </section>
      </div>
    </div>
  );
}
