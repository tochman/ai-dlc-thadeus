// US-1503 FR1, FR2, FR3, FR5, FR6, FR8: the Free flight view. US-1507 FR1–FR6: laid out like the intents view, a
// ListDrawer of LCARS rows (the intents list's row classes) with the chosen session's detail beside it. A row shows the
// saved title or the start time to the second, the cost ("–" with the intents tooltip when none) and a meta line of date,
// coding tool, branch, turn count and first file. The detail shows every turn's kind with the rule that decided it, the
// files (opened in the app's editor) and the commits with their pull request. US-1504 FR6.2, FR5.2, FR7.2, FR2.2: a
// session rebuilt from its transcript carries a "rebuilt" chip in its row and detail, a failed rebuild its error, a coding
// tool whose sessions cannot be rebuilt a line with the reason, and the list reloads when a session was rebuilt.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { locale } from '../shared/i18n.js';
import { formatUsd } from './format.js';
import { ListDrawer, stagger } from './Lcars.jsx';
import Tooltip from './Tooltip.jsx';
import { harnessLabel } from './AgentHooksPreview.jsx';
import { useEditor } from './editor/EditorContext.jsx';

const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const RELOAD_MS = 1000;

/** US-1507 FR4: the saved title, else the start time to the second (local), else the session key. */
const titleOf = (s) =>
  s.title ??
  (s.startMs === null ? s.key : new Date(s.startMs).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }));

/** US-1507 FR3, FR4: date, coding tool, branch (its only place in the row), turn count and first changed file. */
const metaOf = (t, s) =>
  [
    s.startMs !== null && new Date(s.startMs).toLocaleDateString(locale(), { dateStyle: 'short' }),
    harnessLabel(s.harness),
    s.branch,
    t('freeFlight.freeTurns', { n: s.turns.length }),
    s.files[0]
  ]
    .filter(Boolean)
    .join(' · ');

const newestFirst = (sessions) => [...sessions].sort((a, b) => (b.startMs ?? 0) - (a.startMs ?? 0));

/** US-1504 FR6.2: the "rebuilt" mark, an LCARS chip with its explanation on hover. */
function RebuiltBadge() {
  const { t } = useTranslation();
  return (
    <Tooltip text={t('freeFlight.rebuiltTitle')}>
      <span className="lcars-chip" data-testid="free-flight-rebuilt-badge">
        {t('freeFlight.rebuilt')}
      </span>
    </Tooltip>
  );
}

function SessionDetail({ session, onRename }) {
  const { t } = useTranslation();
  const editor = useEditor();
  const [title, setTitle] = useState(session.title ?? '');
  return (
    <div className="free-flight-detail" data-testid="free-flight-detail">
      <div className="setup-actions">
        <input aria-label={t('freeFlight.titleLabel')} value={title} onChange={(e) => setTitle(e.target.value)} data-testid="free-flight-title-input" />
        <button className="btn" disabled={!title.trim()} onClick={() => onRename(session.key, title.trim())} data-testid="free-flight-rename">
          {t('freeFlight.rename')}
        </button>
        {session.rebuilt && <RebuiltBadge />}
      </div>
      {session.error && (
        <p className="refresh-error" role="alert" data-testid="free-flight-rebuild-error">
          {t('freeFlight.rebuildError', { reason: session.error })}
        </p>
      )}
      <h4 className="section-title">{t('freeFlight.turns')}</h4>
      <ul className="refresh-list">
        {session.turns.map((turn) => (
          <li key={turn.turn}>
            <Tooltip text={t(`turnKind.rule.${turn.rule}`, { command: turn.kind === 'speckit' ? '/speckit-' : '/aidlc' })} focusable>
              <span data-testid="free-flight-turn">
                <span className="lcars-chip">{t(`freeFlight.kind.${turn.kind}`)}</span>
                {turn.ref && <code>{turn.ref}</code>}
              </span>
            </Tooltip>
          </li>
        ))}
      </ul>
      <h4 className="section-title">{t('freeFlight.files')}</h4>
      <ul className="refresh-list">
        {session.files.map((path) => (
          <li key={path}>
            <button type="button" className="btn btn-link" onClick={() => editor?.open(path)} data-testid="free-flight-file">
              {path}
            </button>
          </li>
        ))}
      </ul>
      <h4 className="section-title">{t('freeFlight.commits')}</h4>
      <ul className="refresh-list">
        {session.commits.map((c) => (
          <li key={c.hash} data-testid="free-flight-commit">
            <code>{c.hash.slice(0, 7)}</code> {c.subject}
            {c.pull && (
              <a href={c.pull.url} target="_blank" rel="noreferrer">
                #{c.pull.number}
              </a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** US-1507 FR1, FR5, FR6: one session as an intents-list row; clicking it opens its detail beside the drawer. */
function SessionRow({ session, n, selected, onSelect }) {
  const { t } = useTranslation();
  return (
    <li className="lcars-e-rise" style={stagger(n)} data-testid="free-flight-session">
      <button
        role="option"
        aria-selected={selected}
        className={`intent-row ${selected ? 'is-selected' : ''}`}
        onClick={onSelect}
        data-testid="free-flight-open"
      >
        <span className="intent-row-top">
          <span className="intent-slug">{titleOf(session)}</span>
          {session.rebuilt && <RebuiltBadge />}
          <Tooltip text={session.cost === null ? t('cost.noEntry') : t('cost.label')}>
            <span className="intent-cost">{formatUsd(session.cost)}</span>
          </Tooltip>
        </span>
        <span className="intent-row-meta">
          <span>{metaOf(t, session)}</span>
        </span>
      </button>
    </li>
  );
}

/** US-1503 FR1, FR6: the sessions of `projectId`, reloaded (throttled) when the project's activity push arrives. */
export default function FreeFlightView({ projectId }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const timer = useRef(null);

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
    load();
    // ponytail: one reload per second at most while a session writes; a per-session reload if the list grows large.
    const off = window.bridge.agentActivity.onChanged((p) => {
      if (p?.projectId !== projectId || timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        load();
      }, RELOAD_MS);
    });
    // US-1504 FR2.2: a session rebuilt from its transcript shows without a restart.
    const offRebuilt = window.bridge.freeFlight.onChanged?.((p) => {
      if (p?.projectId === projectId) load();
    });
    return () => {
      off?.();
      offRebuilt?.();
      clearTimeout(timer.current);
      timer.current = null;
    };
  }, [projectId, load]);

  const rename = (key, title) =>
    window.bridge.freeFlight.rename(projectId, key, title).then(load, (err) => setError(t('freeFlight.loadFailed', { reason: errorText(err) })));

  const sessions = newestFirst(data?.sessions ?? []);
  // US-1507 FR1: the first session is chosen until another is clicked, and again when the chosen one leaves the list.
  const chosen = sessions.find((s) => s.key === selected) ?? sessions[0] ?? null;
  const total = sessions.reduce((sum, s) => sum + (s.cost ?? 0), 0); // US-1507 FR8: listed sessions only

  return (
    <section className="free-flight-view" data-testid="free-flight-view">
      <aside className="intents-col" aria-label={t('freeFlight.title')}>
        <ListDrawer
          viewId="freeflight"
          title={t('freeFlight.title')}
          count={sessions.length}
          className="intent-drawer"
          controls={
            data && (
              <span className="lcars-sect-meta" data-testid="free-flight-total">
                {t('freeFlight.total', { usd: formatUsd(total) })}
              </span>
            )
          }
        >
          <div className="intent-list">
            {error && (
              <p className="refresh-error" role="alert">
                {error}
              </p>
            )}
            {data && sessions.length === 0 && <p className="muted">{t('freeFlight.empty')}</p>}
            {(data?.sources ?? []).map((s) => (
              <p key={s.harness} className="muted" data-testid="free-flight-source-unavailable">
                {t('freeFlight.sourceUnavailable', { harness: harnessLabel(s.harness), reason: s.reason })}
              </p>
            ))}
            <ul className="intent-rows" role="listbox" aria-label={t('freeFlight.title')} tabIndex={-1}>
              {sessions.map((s, n) => (
                <SessionRow key={s.key} n={n} session={s} selected={s.key === chosen?.key} onSelect={() => setSelected(s.key)} />
              ))}
            </ul>
          </div>
        </ListDrawer>
      </aside>
      <section className="content">{chosen && <SessionDetail key={chosen.key} session={chosen} onRename={rename} />}</section>
    </section>
  );
}
