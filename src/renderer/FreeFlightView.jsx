// US-1503 FR1, FR2, FR3, FR5, FR6, FR8: the Free flight view. One LCARS card per session with free turns: its title
// (default start and branch, renamable), branch, free-turn count and cost, and the project total. The detail shows every
// turn's kind with the rule that decided it, the files (opened in the app's editor) and the commits with their pull request.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatUsd } from './format.js';
import { stagger } from './Lcars.jsx';
import Tooltip from './Tooltip.jsx';
import { useEditor } from './editor/EditorContext.jsx';

const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const RELOAD_MS = 1000;

function SessionDetail({ session, onRename }) {
  const { t } = useTranslation();
  const editor = useEditor();
  const [title, setTitle] = useState(session.title);
  return (
    <div className="free-flight-detail">
      <div className="setup-actions">
        <input aria-label={t('freeFlight.titleLabel')} value={title} onChange={(e) => setTitle(e.target.value)} data-testid="free-flight-title-input" />
        <button className="btn" disabled={!title.trim()} onClick={() => onRename(session.key, title.trim())} data-testid="free-flight-rename">
          {t('freeFlight.rename')}
        </button>
      </div>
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

function SessionCard({ session, n, onRename }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const free = session.turns.filter((turn) => turn.kind === 'free').length;
  return (
    <div className="lcars-card lcars-e-rise" style={stagger(n)} data-testid="free-flight-session">
      <div className="lcars-card-head">
        <h3>{session.title}</h3>
        {session.branch && <span className="lcars-chip">{session.branch}</span>}
        <span className="lcars-chip">{t('freeFlight.freeTurns', { n: free })}</span>
        <span className="lcars-chip">{formatUsd(session.cost)}</span>
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-testid="free-flight-open">
          {t('freeFlight.open')}
        </button>
      </div>
      {open && (
        <div className="lcars-card-body">
          <SessionDetail session={session} onRename={onRename} />
        </div>
      )}
    </div>
  );
}

/** US-1503 FR1, FR6: the sessions of `projectId`, reloaded (throttled) when the project's activity push arrives. */
export default function FreeFlightView({ projectId }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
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
    return () => {
      off?.();
      clearTimeout(timer.current);
      timer.current = null;
    };
  }, [projectId, load]);

  const rename = (key, title) =>
    window.bridge.freeFlight.rename(projectId, key, title).then(load, (err) => setError(t('freeFlight.loadFailed', { reason: errorText(err) })));

  return (
    <section className="free-flight-view" data-testid="free-flight-view">
      <div className="lcars-heading lcars-e-rise">
        <span className="section-title">{t('freeFlight.title')}</span>
        <span className="lcars-heading-line" aria-hidden="true" />
        {data && (
          <span className="lcars-heading-meta" data-testid="free-flight-total">
            {t('freeFlight.total', { usd: formatUsd(data.total.usd) })}
          </span>
        )}
      </div>
      {error && (
        <p className="refresh-error" role="alert">
          {error}
        </p>
      )}
      {data?.sessions.length === 0 && <p className="muted">{t('freeFlight.empty')}</p>}
      {data?.sessions.map((s, n) => (
        <SessionCard key={s.key} n={n + 1} session={s} onRename={rename} />
      ))}
    </section>
  );
}
