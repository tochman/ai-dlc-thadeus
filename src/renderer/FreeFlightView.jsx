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
// US-1506 FR1, FR2, FR3.2, FR4, FR6.1: a promote action on each row and in the detail (PromoteMenu), the "Promoted to"
// link, and the weekly free share above the list (FreeShare), in neutral colours.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { locale } from '../shared/i18n.js';
import { dropEmoji, shortPrompt } from '../shared/agentText.js';
import { formatDuration, formatUsd, tokenBreakdown } from './format.js';
import { Block, Dots, Frame, ListDrawer, Pill, ReadoutTable, progressStates, useEntrance } from './Lcars.jsx';
import { IntentRow } from './IntentList.jsx';
import Tooltip from './Tooltip.jsx';
import { harnessLabel } from './AgentHooksPreview.jsx';
import { useEditor } from './editor/EditorContext.jsx';
import { DetailShell, RenameControl } from './IntentDetail.jsx';
import { CostLabel } from './CostTab.jsx';
import { memoByValue } from './memoByValue.js';
import Waterfall from './Waterfall.jsx';
import Replay from './Replay.jsx';
import AgentTree from './AgentTree.jsx';
import { lazyView } from './LazyView.jsx';
const TokenView = lazyView(() => import('./TokenView.jsx')); // US-0082 FR1.1, as the intents detail loads it
const TokenDetail = lazyView(() => import('./TokenDetail.jsx')); // US-0082 FR1.1
import { useAgentAvailability } from './useAgentAvailability.js';
import { promoteText } from '../shared/promoteRequest.js';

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

/**
 * US-1506 FR1.1–FR1.6, FR2: the promote action. The installed frameworks as choices (the project's first), an editable
 * title, then the filled request placed unsent in the agent tab and the session marked pending. Disabled, with the reason
 * in its tooltip, while the agent tab cannot take the text; not shown when no framework is installed.
 */
function PromoteMenu({ projectId, session: s, frameworks, className, testId }) {
  const { t } = useTranslation();
  const agent = useAgentAvailability(null);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState(null);
  if (!frameworks?.length) return null;
  const blocked = () => (agent.terminal ? (agent.missing ?? agent.working()) : t('freeFlight.promote.noAgent'));
  const reason = agent.terminal ? agent.reason : t('freeFlight.promote.noAgent');
  const close = () => {
    setOpen(false);
    setChoice(null);
  };
  const toggle = () => {
    if (open) return close();
    if (blocked()) return;
    setTitle(rowTitle(s));
    setError(null);
    setOpen(true);
  };
  const place = async (e) => {
    e.preventDefault();
    if (blocked()) return;
    const text = promoteText({
      framework: choice,
      harnessId: agent.terminal.harness?.id,
      command: agent.command ?? undefined,
      title,
      paths: s.changedFiles ?? s.files ?? [],
      commits: s.commits ?? []
    });
    if (!text) return;
    const framework = choice;
    close();
    await agent.terminal.type('agent', text, { submit: false });
    window.bridge.freeFlight.promote(projectId, s.key, framework).then(
      (res) => res?.ok === false && setError(t('freeFlight.promote.failed', { reason: res.error })),
      (err) => setError(t('freeFlight.promote.failed', { reason: errorText(err) }))
    );
  };
  return (
    <span className={className}>
      <Tooltip text={reason ?? t('freeFlight.promote.tip')}>
        <button className="resume-button lcars-pill lcars-pill--primary" aria-disabled={!!reason} aria-expanded={open} onClick={toggle} data-testid={testId}>
          {t('freeFlight.promote.button')}
        </button>
      </Tooltip>
      {open && (
        <span className="lcars-chips" role="group" aria-label={t('freeFlight.promote.button')}>
          {frameworks.map((f) => (
            <Pill key={f} tone={choice === f ? undefined : 'quiet'} aria-pressed={choice === f} onClick={() => setChoice(f)} data-testid="free-promote-choice">
              {t(`freeFlight.promote.to.${f}`)}
            </Pill>
          ))}
        </span>
      )}
      {open && choice && (
        <form className="intent-rename" onSubmit={place} onKeyDown={(e) => e.key === 'Escape' && close()}>
          <label className="field">
            <span className="field-label">{t('freeFlight.promote.titleLabel')}</span>
            <input className="lcars-input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} data-testid="free-promote-title" />
          </label>
          <div className="intent-rename-actions">
            <Pill type="submit" data-testid="free-promote-place">
              {t('freeFlight.promote.place')}
            </Pill>
            <Pill tone="quiet" onClick={close}>
              {t('freeFlight.promote.cancel')}
            </Pill>
          </div>
        </form>
      )}
      {error && (
        <span className="refresh-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}

/**
 * US-1506 FR3.2, US-0099 FR2.2: a pill that opens an intent (AI-DLC) or a feature's spec in the editor (Spec Kit); for
 * "Promoted to <name>" and for a framework turn's link. Without a name it only names the framework.
 */
function FrameworkLink({ framework, name, label, testId, onOpenIntent }) {
  const editor = useEditor();
  // ponytail: a Spec Kit feature opens its spec.md in the editor, which works in every framework; the feature view if asked.
  const open = !name ? null : framework === 'speckit' ? () => editor?.open(`specs/${name}/spec.md`) : onOpenIntent && (() => onOpenIntent(name));
  return (
    <Pill tone="quiet" onClick={open || undefined} disabled={!open} data-testid={testId}>
      {label}
    </Pill>
  );
}

/** US-1506 FR3.2: "Promoted to <name>". */
function PromotedLink({ to, onOpenIntent }) {
  const { t } = useTranslation();
  const label = t('freeFlight.promote.promotedTo', { name: to.name });
  return <FrameworkLink framework={to.framework} name={to.name} label={label} testId="free-promoted-link" onOpenIntent={onOpenIntent} />;
}

/** US-1506 FR4.1, FR4.3–FR4.5: the free share of agent time and cost per ISO week, newest first; informs, never warns. */
function FreeShare({ share }) {
  const { t } = useTranslation();
  if (share == null) return null;
  const weeks = Array.isArray(share) ? share : (share.weeks ?? []);
  const pct = new Intl.NumberFormat(locale(), { style: 'percent' });
  const shareOf = (v) => (v == null ? '–' : pct.format(v));
  return (
    <section className="free-share" data-testid="free-share" aria-label={t('freeFlight.share.title')}>
      {weeks.length ? (
        <ReadoutTable
          caption={t('freeFlight.share.title')}
          columns={[
            { label: t('freeFlight.share.week') },
            { label: t('freeFlight.share.time'), align: 'right', value: true },
            { label: t('freeFlight.share.cost'), align: 'right', value: true }
          ]}
          rows={weeks.map((w) => ({ id: w.week, attrs: { 'data-testid': 'free-share-week' }, cells: [w.week, shareOf(w.timeShare), shareOf(w.costShare)] }))}
        />
      ) : (
        <p className="muted" data-testid="free-share-empty">
          {t('freeFlight.share.empty')}
        </p>
      )}
      {share.partial && (
        <p className="muted" data-testid="free-share-partial">
          {t('freeFlight.share.partial', { days: share.days })}
        </p>
      )}
    </section>
  );
}

/**
 * US-0099 FR2.1: one session as the intent list's own row (IntentRow), with its title, tool, branch, files, commits and
 * cost; memoised by value like the intents list's rows (US-0428), so a reload re-renders only the rows that changed.
 */
const SessionRow = memoByValue(function SessionRow({ s, n, live, selected, onSelect, projectId, frameworks }) {
  const { t } = useTranslation();
  const turns = s.turns.length;
  const when = dateTimeOf(s.startMs);
  const costTip = s.cost === null ? t('freeFlight.costNone') : t('cost.label');
  const meta = [
    timeOf(s.startMs),
    harnessLabel(s.harness),
    s.branch,
    t('freeFlight.rowFiles', { n: (s.changedFiles ?? []).length }),
    t('freeFlight.rowCommits', { n: (s.commits ?? []).length })
  ];
  return (
    <IntentRow
      id={s.key}
      n={n}
      title={rowTitle(s)}
      status={live ? 'live' : 'done'}
      isSelected={selected}
      onSelect={onSelect}
      tip={when}
      focusTip={[when, costTip, t('freeFlight.turnCount', { n: turns })].join('\n')}
      badges={
        <>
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
          {s.promotedTo && (
            <span className="intent-badge" data-testid="free-flight-promoted-badge">
              {t('freeFlight.promote.promotedTo', { name: s.promotedTo.name })}
            </span>
          )}
        </>
      }
      cost={
        <Tooltip text={costTip}>
          <span className="intent-cost">{formatUsd(s.cost)}</span>
        </Tooltip>
      }
      meta={meta.filter(Boolean).join(' · ')}
      steps={
        <>
          <Dots states={progressStates(turns, turns, live)} small />
          <span>{t('freeFlight.turnCount', { n: turns })}</span>
        </>
      }
      // US-1506 FR1.1: below the row, where the intents list keeps Resume (.intent-rows .resume)
      below={<PromoteMenu projectId={projectId} session={s} frameworks={frameworks} className="resume" testId="free-row-promote" />}
    />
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
 * US-1505 FR4, FR4.4, FR4.5: the session's journal (freeflight:timeline) as one `part`; US-0099 FR2.2: each its own
 * tab, as in the intents detail: `waterfall`, `replay`, or `timeline` (the subagent graph). It reads again whenever the
 * list loads (`loaded`, the list's answer), so it follows
 * the session's activity at the list's pace (at most once a second). An empty journal and a failed read say so apart.
 * ponytail: any session's activity reloads the list and so this timeline; a per-session trigger if that reads too often.
 */
function FreeTimeline({ projectId, session: s, live, loaded, part }) {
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
      {part === 'waterfall' && <Waterfall spans={res.spans} cost={null} finished={!live} />}
      {part === 'timeline' && <AgentTree spans={res.spans} />}
      {part === 'replay' && <Replay spans={res.spans} commits={res.commits} live={live} />}
    </div>
  );
}

/** US-0099 FR2.2: a free session's tabs, in the intents detail's order and tones; the last four only Free flight has. */
const FREE_TABS = [
  { id: 'waterfall', tone: 'steel', key: 'intents.tabs.waterfall' },
  { id: 'replay', tone: 'dark', key: 'intents.tabs.replay' },
  { id: 'cost', key: 'intents.tabs.cost' },
  { id: 'timeline', tone: 'dark', key: 'freeFlight.tabs.timeline' },
  { id: 'turns', key: 'freeFlight.tabs.turns' },
  { id: 'files', tone: 'steel', key: 'freeFlight.tabs.files' },
  { id: 'commits', tone: 'dark', key: 'freeFlight.tabs.commits' }
];

/** US-0099 FR2.3: the session's token log, the bucket its readings are kept in (as main names it for the turn costs). */
const bucketOf = (s) => `${s.sub ?? 'free'}-${s.key}`;

/**
 * US-0099 FR2.3: the session's tokens and cost in the shape `project:cost` gives an intent (`perIntent[bucket]`), so the
 * token arm and the token detail read a session as they read an intent; null without a cost reading.
 */
function sessionCostOf(s) {
  if (s.cost == null) return null;
  const tokens = s.tokens ?? null;
  const totalTokens = tokens ? tokens.input + tokens.output + tokens.cacheWrite + tokens.cacheRead : null;
  const entry = { complete: true, total: { usd: s.cost, tokens, totalTokens }, byStage: [], byAgent: [], byModel: [] };
  return { available: true, perIntent: { [bucketOf(s)]: entry } };
}

/** US-0099 FR2.2: the Cost tab of a session: its total and its tokens, laid out as the intents Cost tab's total. */
function FreeCost({ session: s }) {
  const { t } = useTranslation();
  if (s.cost == null)
    return (
      <p className="muted" data-testid="free-cost-none">
        {t('freeFlight.costNone')}
      </p>
    );
  return (
    <div className="cost-tab" data-testid="cost-tab">
      <div className="cost-total">
        <CostLabel />
        <span className="cost-total-usd" data-testid="cost-tab-total">
          {formatUsd(s.cost)}
        </span>
        {s.tokens && <span className="muted">{tokenBreakdown(s.tokens)}</span>}
      </div>
    </div>
  );
}

/**
 * US-1509 FR1.3, FR6; US-0099 FR2.2, FR2.3: the chosen session on the intents detail's own shell (DetailShell): its
 * header, the token arm and the tab bar, with the tabs Waterfall, Replay, Cost, Timeline, Turns, Files and Commits.
 * No pipeline, units or velocity tab and no resume, park or archive action: a session has none of them.
 */
function FreeDetail({ projectId, session: s, live, loaded, onRenamed, frameworks, onOpenIntent }) {
  const { t } = useTranslation();
  const editor = useEditor();
  const entering = useEntrance(`freeflight:${s.key}`);
  const [tab, setTab] = useState('turns');
  const [showTokens, setShowTokens] = useState(false);
  const tokensRef = useRef(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!showTokens && wasOpen.current) tokensRef.current?.focus(); // US-0208 FR1: focus goes back to the Activity button
    wasOpen.current = showTokens;
  }, [showTokens]);
  // FR6.6: a rebuilt session has no files, branch or commits on record, so it says so instead of showing empty tiles.
  const tabs = FREE_TABS.filter((x) => !(s.rebuilt && (x.id === 'files' || x.id === 'commits'))).map((x) => ({ ...x, label: t(x.key) }));
  const shown = tabs.some((x) => x.id === tab) ? tab : 'turns';
  const save = (name) => window.bridge.freeFlight.rename(projectId, s.key, name).then(() => (onRenamed(), { ok: true }));
  const head = detailTitleOf(s);
  const anyPrompt = (s.turnList ?? []).some((x) => shortPrompt(x.prompt ?? ''));
  const links = s.frameworkLinks ?? [];
  const linkOf = (i) => links.find((l) => l.turns.includes(s.turns[i]?.turn ?? i + 1));
  const cost = sessionCostOf(s);
  const openTokens = () => setShowTokens(true);

  if (showTokens)
    return (
      <article className="intent-detail" data-testid="free-flight-detail">
        <TokenDetail
          projectId={projectId}
          dirName={bucketOf(s)}
          intent={{ slug: head.title }}
          cost={cost}
          live={live}
          refreshKey={loaded}
          onBack={() => setShowTokens(false)}
        />
      </article>
    );

  // The token arm as the intents detail has it: the live meters while the session works, else the way into Activity.
  const arm = live ? (
    <TokenView cost={cost} dirName={bucketOf(s)} live onOpen={openTokens} />
  ) : (
    cost && (
      <Block as="button" tone="dark" size="sm" onClick={openTokens} data-testid="token-view-open">
        {t('tokenDetail.openShort')}
      </Block>
    )
  );

  const body = (
    <>
      {(shown === 'waterfall' || shown === 'replay' || shown === 'timeline') && (
        <FreeTimeline key={shown} projectId={projectId} session={s} live={live} loaded={loaded} part={shown} />
      )}
      {shown === 'cost' && <FreeCost session={s} />}
      {shown === 'turns' && (
        <ReadoutTable
          caption={t('freeFlight.tabs.turns')}
          // FR6.4: a hook-recorded session has no prompt text, so its Prompt column is left out rather than all "–".
          columns={[
            { label: t('freeFlight.col.time') },
            anyPrompt && { label: t('freeFlight.col.prompt') },
            links.length > 0 && { label: t('freeFlight.col.framework') },
            { label: t('freeFlight.col.cost'), align: 'right', value: true }
          ].filter(Boolean)}
          rows={(s.turnList ?? []).map((x, i) => {
            const link = linkOf(i);
            return {
              id: i,
              attrs: { 'data-testid': 'free-flight-turn' },
              cells: [
                timeOf(x.at),
                ...(anyPrompt ? [shortPrompt(x.prompt ?? '') ?? '–'] : []),
                // US-0099 FR2.2 (US-0098 FR1.2): a framework turn links its intent or feature
                ...(links.length > 0
                  ? [
                      link ? (
                        <FrameworkLink
                          key="f"
                          framework={link.kind}
                          name={link.ref}
                          label={t(`freeFlight.frameworkLink.${link.kind}`, { name: link.ref ?? '–' })}
                          testId="free-flight-framework-link"
                          onOpenIntent={onOpenIntent}
                        />
                      ) : (
                        '–'
                      )
                    ]
                  : []),
                formatUsd(x.costUsd)
              ]
            };
          })}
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
    </>
  );

  return (
    <DetailShell
      testId="free-flight-detail"
      entering={entering}
      frame={{
        className: 'intent-df lcars-df--plain-title',
        title: head.title,
        sub: head.sub ?? harnessLabel(s.harness),
        tag: s.sessionId.slice(0, 8),
        corner: { label: t('freeFlight.readout.turns'), value: String(s.turns.length) },
        footer: <span>{t('freeFlight.turnCount', { n: s.turns.length })}</span>,
        readouts: readoutsOf(t, s)
      }}
      arm={arm}
      chips={
        <>
          <span className="lcars-chip">{harnessLabel(s.harness)}</span>
          {s.branch && <span className="lcars-chip">{s.branch}</span>}
          {s.rebuilt && (
            <Tooltip text={t('freeFlight.rebuiltTitle')} focusable>
              <span className="lcars-chip" data-testid="free-flight-rebuilt-badge">
                {t('freeFlight.rebuilt')}
              </span>
            </Tooltip>
          )}
          {s.promotedTo && <PromotedLink to={s.promotedTo} onOpenIntent={onOpenIntent} />}
        </>
      }
      actions={
        <div className="intent-head-actions">
          <PromoteMenu projectId={projectId} session={s} frameworks={frameworks} className="intent-park" testId="free-detail-promote" />
          <RenameControl
            key={`rename:${s.key}`}
            projectId={projectId}
            intent={{ dirName: s.key, slug: s.title ?? '' }}
            onSave={save}
            hint={t('freeFlight.renameHint')}
            maxLength={200}
          />
        </div>
      }
      tokensRef={tokensRef}
      onTokens={openTokens}
      tabs={tabs}
      tab={shown}
      onTab={setTab}
      tabsLabel={t('freeFlight.title')}
      tabTestId="free-flight-tab"
      body={body}
    >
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
    </DetailShell>
  );
}

/**
 * US-1509 FR1–FR8: the overhauled Free flight view, mounted like the intents view (.project-mode > .project-body) and
 * kept mounted (`hidden` while another view shows), so its state survives a switch. It reports the session count and
 * whether one is live to the arm through `onMeta` (FR5.4). NFR4: while hidden it only follows the live state; the list
 * is not reloaded until it shows again.
 */
export default function FreeFlightView({ projectId, hidden = false, onMeta, onOpenIntent }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [frameworks, setFrameworks] = useState([]); // US-1506 FR2
  const [share, setShare] = useState(null); // US-1506 FR4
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

  // US-1506 FR4, NFR2: the share is read apart from the list (not on every activity reload), so it never holds the list up.
  const loadShare = useCallback(
    () =>
      window.bridge.freeFlight.share?.(projectId)?.then(
        (d) => setShare(d ?? []),
        () => setShare(null)
      ),
    [projectId]
  );

  // US-0094: the frameworks and the share are read once per showing, never while hidden (main summarises every intent for them).
  useEffect(() => {
    if (hidden) return;
    load();
    loadShare();
    window.bridge.freeFlight.frameworks?.(projectId)?.then(
      (list) => setFrameworks(Array.isArray(list) ? list : []),
      () => setFrameworks([])
    );
  }, [hidden, projectId, load, loadShare]);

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
      if (p?.projectId !== projectId || hiddenRef.current) return;
      load(); // US-1504 FR2.2; US-1506 FR3.1: also a resolved promotion
      loadShare();
    });
    return () => {
      off?.();
      offRebuilt?.();
      clearTimeout(timer.current);
      timer.current = null;
    };
  }, [projectId, load, loadShare]);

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
              <FreeShare share={share} />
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
                  <SessionRow
                    key={s.key}
                    s={s}
                    n={n}
                    live={live.has(s.key)}
                    selected={s.key === chosen?.key}
                    onSelect={select}
                    projectId={projectId}
                    frameworks={frameworks}
                  />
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
            <FreeDetail
              key={chosen.key}
              projectId={projectId}
              session={chosen}
              live={live.has(chosen.key)}
              loaded={data}
              onRenamed={load}
              frameworks={frameworks}
              onOpenIntent={onOpenIntent}
            />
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
