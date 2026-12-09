// Features view (EPIC-06 US-0602): epics and user stories from the project's feature docs. Read-only, except a
// story's release, which main writes as a "for vX.Y.Z" marker (US-0603 FR2). With the Releases delivery setting
// the view also lists releases (US-0603 FR3), where releases are made, filled and deleted by hand (US-0605); with
// Continuous deployment all of it is hidden (FR4.1, US-0605 FR5).
// US-1305 FR3: each release's fix stories and prerelease mark beside its cost.
// US-1306 FR6.1, FR1.3: the AI share in the story, epic and release views, or the off line linking to the setting.
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileContent } from './ArtifactReader.jsx';
import { useEditor } from './editor/EditorContext.jsx';
import { Block, Changed, Frame, ListDrawer, Pill, SectionHeading, useEntrance } from './Lcars.jsx';
import Tooltip from './Tooltip.jsx';
import { withSlots } from './format.js';
import { STATUS_MARKER } from '../main/parsers/features.js';
import { DELIVERY_DEFAULT, buildReleases, canDelete, newReleaseError, nextVersions, releaseOf, releaseOptions } from '../main/parsers/releases.js';
import { EMPTY_FILTERS, NO_RELEASE, filterOptions, isActive, matches, storyRows } from './storyFilter.js';
import { rollUp } from '../main/parsers/storyCost.js'; // US-1303
import { AiShareDetail, AiShareOff, CostBadge, CostDetail, sharePercent, useAiShare } from './StoryCost.jsx';
import { rollUp as rollUpAiShare } from '../main/parsers/aiShare.js'; // US-1306

const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
// Pågår is steel (active), Klar and Driftsatt a light slate block, Planerad an outline (FR1.3, US-0603 FR6).
const STATUS_CLASS = { planned: 'tag', progress: 'tag tag-live', done: 'tag tag-done', deployed: 'tag tag-done' };
// US-0417 (Shape rule): a list row's state as the strip at its left edge: steel live, outline planned, grey done.
const STATUS_STRIP = { planned: 'parked', progress: 'live', done: 'done', deployed: 'done' };
const stripOf = (status) => STATUS_STRIP[status] ?? 'quiet';

/**
 * Status as marker and text, never colour alone (NFR3), with the docs' own status text as its tooltip (US-0414 FR2.2).
 * `focusable` only where the badge stands alone; inside a row button a tab stop of its own would nest one in the button.
 */
export function StatusBadge({ status, text, focusable = false }) {
  const { t } = useTranslation();
  return (
    <Tooltip text={text || undefined} focusable={focusable}>
      {/* US-0050 item 8: a story's new status glows once on its badge. */}
      <Changed value={status} className={STATUS_CLASS[status] ?? 'tag'}>
        {status ? `${STATUS_MARKER[status]} ${t(`features.status.${status}`)}` : text || t('features.unknownStatus')}
      </Changed>
    </Tooltip>
  );
}

const storiesDone = (epic) => (epic.parsed?.stories ?? []).filter((s) => s.status === 'done').length;

function FormatHelp({ path, reason, onSetup }) {
  const { t } = useTranslation();
  return (
    <div className="panel features-empty" data-testid="features-view-empty">
      <h2>{t('features.emptyTitle')}</h2>
      {reason ? <p className="refresh-error">{reason}</p> : <p>{withSlots('features.noOverview', { path: <code>{path}</code> })}</p>}
      <p>
        {withSlots('features.formatHelp', {
          folder: <code>docs/features/</code>,
          example: <code>{t('features.exampleStory')}</code>
        })}
      </p>
      {onSetup && (
        <button className="btn btn-accent" onClick={onSetup} data-testid="features-view-setup">
          {t('features.setup')}
        </button>
      )}
    </div>
  );
}

function FileActions({ projectId, rel }) {
  const { t } = useTranslation();
  const editor = useEditor(); // the epic file opens in the app's editor (EPIC-10 US-1001)
  const [error, setError] = useState(null);
  const bridge = window.bridge;
  async function act(fn) {
    try {
      setError(null);
      await fn(projectId, rel);
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <div className="file-actions">
      <code className="file-path">{rel}</code>
      {editor && (
        <button className="btn btn-accent" onClick={() => editor.open(rel)} data-testid="features-view-edit">
          {t('common.edit')}
        </button>
      )}
      <button className="btn" onClick={() => act(bridge.revealInFinder)} data-testid="features-view-reveal">
        {bridge.platform === 'darwin' ? t('common.revealFinder') : t('common.revealFiles')}
      </button>
      <button className="btn btn-quiet" onClick={() => act(bridge.openInEditor)} data-testid="features-view-open-editor">
        {t('common.openInEditor')}
      </button>
      {error && (
        <p className="refresh-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const isTagged = (tags, version) => (tags ?? []).some((tag) => tag.name === version);

/** US-0603 FR7: a story still marked "for vX.Y.Z" when tag vX.Y.Z exists. */
function StaleFlag({ version }) {
  const { t } = useTranslation();
  return (
    <span className="tag-warn" role="note" data-testid="features-view-release-stale">
      {t('features.release.stale', { version })}
    </span>
  );
}

/**
 * US-0603 FR2.1–FR2.4: the story's release, as a picker of the planned and next versions and None. A released story
 * shows its release and no picker. A refused or failed write is shown under it. US-0608 FR1.2: `locked` and `write`
 * are the view's, so the picker and the release list share one lock.
 */
function ReleasePicker({ projectId, features, epic, story, locked, write }) {
  const { t } = useTranslation();
  const [error, setError] = useState(null);
  const { planned, released } = releaseOf(story.statusText);
  if (released) return <p className="features-release">{t('features.release.releasedIn', { version: released })}</p>;
  const options = releaseOptions(features.epics, features.tags, features.plans); // plan files too (US-0605 FR2.1)
  if (planned && !options.includes(planned)) options.unshift(planned); // a stale marker still shows as chosen

  async function pick(value) {
    setError(null);
    try {
      const res = await write(() =>
        window.bridge.setStoryRelease(projectId, {
          storyId: story.id,
          version: value || null,
          epicHash: epic.hash,
          overviewHash: features.overviewHash
        })
      );
      if (res?.conflict) setError(t('features.release.conflict', { file: res.conflict }));
      else if (res?.error) setError(planningErrorText(t, res.error));
    } catch (err) {
      setError(t('features.release.failed', { error: errorText(err) }));
    }
  }

  return (
    <div className="features-release">
      <label className="field">
        <span className="field-label">{t('features.release.label')}</span>
        <select
          className="lcars-select"
          value={planned ?? ''}
          disabled={locked}
          onChange={(e) => pick(e.target.value)}
          data-testid="features-view-release-picker"
        >
          {options.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
          <option value="">{t('features.release.none')}</option>
        </select>
      </label>
      {planned && isTagged(features.tags, planned) && <StaleFlag version={planned} />}
      {error && (
        <p className="refresh-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** US-0605 FR1, FR1.1: the New release form, with the next patch, minor and major as suggestions that fill the input. */
function NewRelease({ tags, locked, onCreate }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(null); // null while closed
  const suggestions = nextVersions(tags);
  async function submit(e) {
    e.preventDefault();
    if (await onCreate(draft.trim())) setDraft(null);
  }
  return (
    <>
      <div className="features-release">
        <Pill tone="primary" disabled={locked} onClick={() => setDraft(draft === null ? '' : null)} data-testid="releases-new">
          {t('features.release.new.button')}
        </Pill>
      </div>
      {draft !== null && (
        <form className="features-release" onSubmit={submit}>
          <label className="field">
            <span className="field-label">{t('features.release.new.label')}</span>
            <input type="text" value={draft} placeholder="vX.Y.Z" onChange={(e) => setDraft(e.target.value)} autoFocus data-testid="releases-new-version" />
          </label>
          {suggestions.length > 0 && <span className="muted">{t('features.release.new.suggestions')}</span>}
          {suggestions.map((v) => (
            <Pill key={v} tone="quiet" onClick={() => setDraft(v)} data-testid="releases-new-suggestion">
              {v}
            </Pill>
          ))}
          <Pill type="submit" tone="primary" disabled={locked} data-testid="releases-new-create">
            {t('features.release.new.create')}
          </Pill>
        </form>
      )}
    </>
  );
}

/** US-0608 FR1.2: the docs' hashes as one key, to tell the reload that belongs to a write from one that does not. */
const hashesOf = (f) => JSON.stringify([f?.overviewHash ?? null, (f?.epics ?? []).map((e) => e.hash ?? null), (f?.plans ?? []).map((p) => p.hash ?? null)]);

/**
 * US-0607 FR3.5, US-0606 FR4.2: one sentence for a planning error from main ({kind, reason?, files?, commit?}). US-0038
 * FR1.4: a conflict that names its app commit says which one blocks and what to do. US-0056 FR1, FR2: a merge in
 * progress, and a file with conflict markers by its name.
 */
function planningErrorText(t, error) {
  const kind = ['offline', 'conflict', 'push', 'commit', 'merge', 'markers'].includes(error?.kind) ? error.kind : 'git';
  const key = kind === 'conflict' && error.commit ? 'conflictCommit' : kind;
  return t(`features.planning.error.${key}`, { reason: error?.reason ?? '', files: (error?.files ?? []).join(', '), commit: error?.commit ?? '' });
}

/** US-0608 FR7.1: one line for a waiting change: what it does, then its stories (and, US-0038 FR1.4, the app commit it came from). */
function entryText(t, e) {
  // US-0609 FR3.8: a waiting app file (`.thadeus/`, a harness file) by its name.
  if (e.kind === 'thadeus') return t('features.planning.thadeus', { file: e.file });
  const what =
    e.kind === 'content' ? t('features.planning.entry.content', { file: e.file }) : t(`features.planning.entry.${e.kind}`, { version: e.version ?? 'none' });
  const parts = [what, ...(e.storyIds?.length ? [t('features.planning.entry.stories', { ids: e.storyIds.join(', ') })] : [])];
  if (e.from) parts.push(t('features.planning.entry.from', { commit: e.from }));
  if (e.reason) parts.push(t('features.planning.entry.failed', { reason: e.reason })); // US-0055 FR1
  return parts.join(' · ');
}

// US-0610 FR5.2: the conflict a flagged row asked to open. A PlanningSync already shown hears the event; one that mounts
// after it (a story detail opened by the same click) reads `wantedEntry`.
let wantedEntry = null;
const OPEN_ENTRY = 'planning-open-entry';
function openPlanningEntry(id) {
  wantedEntry = id;
  window.dispatchEvent(new CustomEvent(OPEN_ENTRY, { detail: id }));
}

const SYNC_STATES = ['pending', 'committed', 'pushed', 'onMain'];

/**
 * US-0610 FR4.1, FR5.1: one LCARS chip for a changed row: saved here, committed, pushed (the pull request's number,
 * linked, when there is one), on main, or a conflict, which opens its panel in the planning block (`onConflict` first).
 */
function SyncChip({ sync, onConflict }) {
  const { t } = useTranslation();
  if (!sync || ![...SYNC_STATES, 'conflict'].includes(sync.state)) return null;
  const className = `lcars-chip lcars-chip--sync-${sync.state}`;
  if (sync.state === 'pushed' && sync.pr) {
    return (
      <a className={className} href={sync.pr.url} target="_blank" rel="noreferrer" data-testid="features-sync-chip">
        {t('features.sync.pr', { n: sync.pr.number })}
      </a>
    );
  }
  if (sync.state === 'conflict') {
    const open = () => {
      onConflict?.();
      openPlanningEntry(sync.id);
    };
    return (
      <button type="button" className={className} onClick={open} data-testid="features-sync-chip">
        {t('features.sync.conflict')}
      </button>
    );
  }
  return (
    <span className={className} data-testid="features-sync-chip">
      {t(`features.sync.${sync.state}`)}
    </span>
  );
}

/**
 * US-0608 FR5.3: a conflicting change names its file and offers Use mine, Keep theirs and Open both: the file in the
 * editor and the app's text read-only here. US-0610 FR5.2: `open` (its row's chip was clicked) shows the app's text and
 * scrolls the panel into view.
 */
function PlanningConflict({ entry, busy, onResolve, open = false }) {
  const { t } = useTranslation();
  const editor = useEditor();
  const [both, setBoth] = useState(open);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    setBoth(true);
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);
  return (
    <span ref={ref} className="planning-conflict" data-testid={`planning-conflict-${entry.id}`}>
      <span className="tag-warn" role="note">
        {t('features.planning.conflict', { file: entry.file })}
      </span>{' '}
      <span className="muted" data-testid="planning-choose">
        {t('features.planning.choose')}
      </span>{' '}
      <button className="btn btn-quiet" disabled={busy} onClick={() => onResolve(entry.id, 'mine')} data-testid="planning-use-mine">
        {t('features.planning.useMine')}
      </button>
      <button className="btn btn-quiet" disabled={busy} onClick={() => onResolve(entry.id, 'theirs')} data-testid="planning-keep-theirs">
        {t('features.planning.keepTheirs')}
      </button>
      <button
        className="btn btn-quiet"
        onClick={() => {
          editor?.open(entry.file);
          setBoth(true);
        }}
        data-testid="planning-open-both"
      >
        {t('features.planning.openBoth')}
      </button>
      {both && (
        <pre className="code-block" aria-label={t('features.planning.mine')} data-testid="planning-mine">
          {entry.content}
        </pre>
      )}
    </span>
  );
}

/** US-0610 FR4.2, FR3.3: the four chips explained, and when origin was last fetched. */
function SyncLegend({ fetchedAt }) {
  const { t } = useTranslation();
  return (
    <>
      <p className="planning-sync-legend" aria-label={t('features.sync.legend')} data-testid="planning-sync-legend">
        {SYNC_STATES.map((s) => (
          <span key={s} className={`lcars-chip lcars-chip--sync-${s}`} data-testid="features-sync-legend-chip">
            {t(`features.sync.${s}`)}
          </span>
        ))}
      </p>
      {fetchedAt && (
        <p className="muted" data-testid="planning-fetched-at">
          {t('features.sync.fetchedAt', { time: new Date(fetchedAt).toLocaleTimeString() })}
        </p>
      )}
    </>
  );
}

/**
 * US-0607 FR4.1, FR1.3, FR3.3–FR3.5, US-0608 FR7: the planning sub-block: each change still waiting, with its stories
 * and its target, Push now, and the last cycle's outcome. Nothing shows while nothing waits. The first read, as the
 * list opens, asks main to apply lost actions again (not from a story detail, `reapply` false); later reads follow
 * each reload of the docs, and every cycle main sends replaces the list (FR7.2).
 */
function PlanningSync({ projectId, features, reapply = true }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const opened = useRef(reapply);
  useEffect(() => {
    let live = true;
    const first = opened.current;
    opened.current = false;
    window.bridge
      .getPlanningStatus(projectId, first)
      .then((s) => live && setStatus(s))
      .catch((err) => live && setStatus({ pending: 0, error: { kind: 'git', reason: errorText(err) } }));
    return () => {
      live = false;
    };
  }, [projectId, features]);
  useEffect(() => window.bridge.onPlanningChanged?.((msg) => msg?.projectId === projectId && msg.status && setStatus(msg.status)), [projectId]);
  // US-0610 FR5.2: the conflict a flagged row opened, asked for before this block mounted or while it is shown.
  const [openEntryId, setOpenEntryId] = useState(() => wantedEntry);
  useEffect(() => {
    wantedEntry = null;
    const hear = (e) => setOpenEntryId(e.detail);
    window.addEventListener(OPEN_ENTRY, hear);
    return () => window.removeEventListener(OPEN_ENTRY, hear);
  }, []);

  async function run(call) {
    setBusy(true);
    try {
      setStatus(await call());
    } catch (err) {
      setStatus((s) => ({ ...s, error: { kind: 'git', reason: errorText(err) } }));
    } finally {
      setBusy(false);
    }
  }
  const pushNow = () => run(() => window.bridge.pushPlanning(projectId));
  const resolve = (id, choice) => run(() => window.bridge.resolvePlanning(projectId, id, choice));

  const entries = status?.entries ?? [];
  // US-0610 FR4.2: rows with a chip (a pushed or on-main row waits for nothing) show the block too, for its legend.
  const chips = Object.keys(features?.sync?.stories ?? {}).length + Object.keys(features?.sync?.releases ?? {}).length > 0;
  if (!status || !(status.pending > 0 || entries.length > 0 || status.reapplied > 0 || status.prOffer || status.error || chips)) return null;
  return (
    <div className="features-release features-planning" data-testid="planning-sync">
      <SectionHeading as="h3" title={t('features.planning.title')} />
      <SyncLegend fetchedAt={status.fetchedAt} />
      {status.pending > 0 && <p data-testid="planning-pending">{t('features.planning.pending', { n: status.pending })}</p>}
      {entries.length > 0 && (
        <>
          {status.target && (
            <p className="muted" data-testid="planning-target">
              {t('features.planning.target', { target: status.target })}
            </p>
          )}
          <ul className="features-release-stories" aria-label={t('features.planning.title')}>
            {entries.map((e) => (
              <li key={e.id} data-testid="planning-entry">
                {entryText(t, e)} {e.state === 'conflict' && <PlanningConflict entry={e} busy={busy} onResolve={resolve} open={openEntryId === e.id} />}
              </li>
            ))}
          </ul>
        </>
      )}
      {status.reapplied > 0 && (
        <p role="status" data-testid="planning-reapplied">
          {t('features.planning.reapplied', { n: status.reapplied })}
        </p>
      )}
      {status.noRemote && status.pending > 0 && (
        <p className="muted" data-testid="planning-no-remote">
          {t('features.planning.noRemote')}
        </p>
      )}
      {status.error && (
        <p className="refresh-error" role="alert" data-testid="planning-error">
          {planningErrorText(t, status.error)}
        </p>
      )}
      {status.prOffer && <p data-testid="planning-pr-offer">{t('features.planning.prOffer', { branch: status.prOffer.branch })}</p>}
      {status.pending > 0 && !status.noRemote && (
        <Pill tone="primary" disabled={busy} onClick={pushNow} data-testid="planning-push-now">
          {t('features.planning.pushNow')}
        </Pill>
      )}
    </div>
  );
}

/** US-0605 FR3: the stories with no planned or released version, for a release's Add story picker. */
const storiesWithoutRelease = (epics) =>
  (epics ?? []).flatMap((e) =>
    (e.parsed?.stories ?? [])
      .filter((s) => {
        const { planned, released } = releaseOf(s.statusText);
        return !planned && !released;
      })
      .map((story) => ({ epicId: e.id, story }))
  );

/**
 * US-0603 FR3: every release from the markers, the tags and the plan files, newest first; a story opens its detail
 * (FR3.3). US-0605: New release, Add story and Remove under a planned release, and Delete for a deletable one. Writes
 * go through the view's shared lock (`locked`, `lockedWrite`, US-0608 FR1.2); a refusal or failure is said in one
 * sentence (NFR3).
 */
function ReleasesView({ projectId, space, features, onOpenStory, locked, lockedWrite, costs, shares }) {
  const { t } = useTranslation();
  const [error, setError] = useState(null);
  const delivery = useDelivery(projectId, space);
  const releases = buildReleases(features.epics, features.tags, features.plans);
  const unassigned = storiesWithoutRelease(features.epics);
  const bridge = window.bridge;

  async function write(call, failedKey) {
    setError(null);
    try {
      const res = await lockedWrite(call);
      if (res?.ok) return true;
      // US-0606 FR4.2: a refused commit names its reason and files; the change itself was kept.
      setError(res?.error ? planningErrorText(t, res.error) : t('features.release.conflict', { file: res?.conflict }));
    } catch (err) {
      setError(t(failedKey, { error: errorText(err) }));
    }
    return false;
  }
  function setStory(epicId, storyId, version) {
    const epicHash = features.epics.find((e) => e.id === epicId)?.hash;
    return write(() => bridge.setStoryRelease(projectId, { storyId, version, epicHash, overviewHash: features.overviewHash }), 'features.release.failed');
  }
  async function create(version) {
    const refused = newReleaseError(version, releases);
    if (refused) {
      setError(t(`features.release.new.${refused}`, { version }));
      return false;
    }
    return write(() => bridge.createRelease(projectId, version), 'features.release.new.failed');
  }

  // US-0417: the release list is a list column with its own drawer (RELEASES), its fold kept as the Releases view's.
  return (
    <aside className="features-list features-releases" aria-label={t('features.releases.title')}>
      <ListDrawer
        viewId="releases"
        title={t('features.releases.title')}
        count={releases.length}
        controls={<span className="lcars-sect-meta">{t('features.count', { n: releases.length })}</span>}
      >
        <PlanningSync projectId={projectId} features={features} />
        <NewRelease tags={features.tags} locked={locked} onCreate={create} />
        {error && (
          <p className="refresh-error" role="alert">
            {error}
          </p>
        )}
        {releases.length === 0 ? (
          <p className="muted">{t('features.releases.empty')}</p>
        ) : (
          <ReleaseRows {...{ releases, unassigned, locked, setStory, write, projectId, onOpenStory, costs, shares, delivery, sync: features.sync }} />
        )}
      </ListDrawer>
    </aside>
  );
}

/**
 * US-1305 FR3: US-1304's delivery figures, read once when the Releases view opens (`space` null: not an AI-DLC project,
 * nothing is read). A failed read is logged and the rows show no quality line; the view itself keeps working.
 */
function useDelivery(projectId, space) {
  const [delivery, setDelivery] = useState(null);
  useEffect(() => {
    if (!projectId || !space || !window.bridge?.getVelocity) return undefined;
    let live = true;
    window.bridge.getVelocity(projectId, space).then(
      (v) => live && setDelivery(v?.delivery ?? null),
      (err) => console.error('project:velocity', err?.message ?? err)
    );
    return () => {
      live = false;
    };
  }, [projectId, space]);
  return delivery;
}

/**
 * US-1305 FR3.1, FR3.2, NFR3: beside a release's cost, the fix stories that name it (count and IDs) and "prerelease"
 * when GitHub marks it; without the platform's release list the prerelease part is named missing.
 */
function ReleaseQuality({ delivery, version }) {
  const { t } = useTranslation();
  const row = delivery?.releases?.find((r) => r.release === version);
  if (!row) return null;
  const noReleases = delivery.missing?.some((m) => m.kind === 'releases');
  if (!row.fixes.length && !row.prerelease && !noReleases) return null;
  return (
    <span className="features-release-quality" data-testid="features-view-release-quality">
      {row.fixes.length > 0 && <span>{t('features.releases.fixes', { n: row.fixes.length, list: row.fixes.join(', ') })}</span>}
      {row.prerelease && <span className="lcars-chip lcars-chip--warn">{t('features.releases.prerelease')}</span>}
      {noReleases && <span className="lcars-chip lcars-chip--warn">{t('velocity.missing.releases')}</span>}
    </span>
  );
}

/**
 * US-0603 FR3, US-0605: the release rows, square blocks whose strip carries the state (planned live, released done).
 * US-0610 FR4.1: a changed release and a changed story each carry their sync chip.
 */
function ReleaseRows({ releases, unassigned, locked, setStory, write, projectId, onOpenStory, costs, shares, delivery, sync }) {
  const { t } = useTranslation();
  const bridge = window.bridge;
  return (
    <ul className="intent-rows" aria-label={t('features.releases.title')}>
      {releases.map((r) => (
        <li key={r.version} className={`features-rel-row lcars-strip--${r.released ? 'done' : 'live'}`} data-testid="features-view-release">
          <span className="intent-row-top">
            <span className="intent-slug">{r.version}</span>
            <span className={r.released ? 'tag tag-done' : 'tag'}>
              {!r.released ? t('features.releases.planned') : r.date ? t('features.releases.releasedOn', { date: r.date }) : t('features.releases.released')}
            </span>
            <SyncChip sync={sync?.releases?.[r.version]} />
            <CostBadge figure={costs?.releases[r.version]} />
            {shares?.releases[r.version]?.share != null && (
              <span className="tag" data-testid="features-view-release-ai-share">
                {t('aiShare.badge', { share: sharePercent(shares.releases[r.version].share) })}
              </span>
            )}
          </span>
          <span className="muted">{t('features.releases.storyCount', { n: r.stories.length })}</span>
          <CostDetail figure={costs?.releases[r.version]} testId="features-view-release-cost" />
          <ReleaseQuality delivery={delivery} version={r.version} />
          {r.stories.length > 0 && (
            <ul className="features-release-stories">
              {r.stories.map(({ epicId, story, stale }) => (
                <li key={story.id}>
                  <button className="btn btn-quiet" onClick={() => onOpenStory(epicId, story.id)}>
                    {story.id}: {story.title}
                  </button>{' '}
                  <StatusBadge status={story.status} text={story.statusText} focusable />
                  <SyncChip sync={sync?.stories?.[story.id]} />
                  {stale && <StaleFlag version={r.version} />}
                  {!r.released && (
                    <Pill
                      tone="quiet"
                      disabled={locked}
                      aria-label={t('features.release.removeLabel', { version: r.version })}
                      onClick={() => setStory(epicId, story.id, null)}
                      data-testid="releases-remove-story"
                    >
                      {t('features.release.remove')}
                    </Pill>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!r.released && (
            <span className="features-release">
              {unassigned.length > 0 && (
                <select
                  className="lcars-select"
                  value=""
                  disabled={locked}
                  aria-label={t('features.release.add')}
                  onChange={(e) => {
                    const pick = unassigned.find(({ story }) => story.id === e.target.value);
                    if (pick) setStory(pick.epicId, pick.story.id, r.version);
                  }}
                  data-testid="releases-add-story"
                >
                  <option value="">{t('features.release.add')}</option>
                  {unassigned.map(({ story }) => (
                    <option key={story.id} value={story.id}>
                      {story.id}: {story.title}
                    </option>
                  ))}
                </select>
              )}
              {canDelete(r) && (
                <Pill
                  tone="quiet"
                  disabled={locked}
                  onClick={() => write(() => bridge.deleteRelease(projectId, { version: r.version, hash: r.plan.hash }), 'features.release.delete.failed')}
                  data-testid="releases-delete"
                >
                  {t('features.release.delete.button')}
                </Pill>
              )}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function StoryDetail({ id, story, links, onOpenIntent, release, figure, share, ai }) {
  const { t } = useTranslation();
  return (
    <div id={id} className="file-view features-story" role="region" aria-label={story.id} data-testid="features-view-story-detail">
      <CostDetail figure={figure} />
      {ai?.off ? <AiShareOff onOpenSettings={ai.onAiShareSettings} /> : <AiShareDetail figure={share} list />}
      {release && <ReleasePicker {...release} story={story} />}
      {release && <PlanningSync projectId={release.projectId} features={release.features} reapply={false} />}
      {links.length > 0 && (
        <p className="features-links">
          <span className="field-label">{t('features.intents')}</span>
          {links.map((dir) => (
            <button key={dir} className="btn btn-quiet" onClick={() => onOpenIntent?.(dir)} data-testid="features-view-intent-link">
              {dir}
            </button>
          ))}
        </p>
      )}
      <FileContent rel="story.md" content={story.raw} />
    </div>
  );
}

/**
 * US-0604 FR3, NFR2: labelled filters for state, release (when `options.releases`), epic (when `options.epics`),
 * priority, complexity and text, the polite count of matches, and Clear filters while any is set. Test ids are
 * `<prefix>-<field>`, so the Epics tab and the epic page each keep their own.
 */
function StoryFilters({ prefix, filters, setFilters, options, count }) {
  const { t } = useTranslation();
  const epicTitle = (id) => `${id}: ${options.epics.find((e) => e.id === id).title}`;
  const select = (key, testKey, label, values, name = (v) => v) => (
    <label className="field">
      <span className="field-label">{label}</span>
      <select
        className="lcars-select"
        value={filters[key]}
        onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
        data-testid={`${prefix}-${testKey}`}
      >
        <option value="">{t('features.all')}</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {name(v)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="filters" data-testid={`${prefix}s`}>
      {select('state', 'status', t('features.statusLabel'), options.states, (k) => t(`features.status.${k}`))}
      {options.releases &&
        select('release', 'release', t('features.release.label'), options.releases, (v) => (v === NO_RELEASE ? t('features.filter.noRelease') : v))}
      {options.epics &&
        select(
          'epic',
          'epic',
          t('features.filter.epic'),
          options.epics.map((e) => e.id),
          epicTitle
        )}
      {select('priority', 'priority', t('features.priority'), options.priorities)}
      {select('complexity', 'complexity', t('features.filter.complexity'), options.complexities)}
      <label className="field">
        <span className="field-label">{t('features.filter.text')}</span>
        <input type="search" value={filters.text} onChange={(e) => setFilters({ ...filters, text: e.target.value })} data-testid={`${prefix}-text`} />
      </label>
      <span className="filters-count" aria-live="polite" data-testid={`${prefix}-count`}>
        {t('features.filter.count', { n: count })}
      </span>
      {isActive(filters) && (
        <Pill tone="quiet" onClick={() => setFilters(EMPTY_FILTERS)} data-testid={`${prefix}-clear`}>
          {t('features.filter.clear')}
        </Pill>
      )}
    </div>
  );
}

/**
 * `features`: given with the Releases delivery setting, so each story gets its release picker (US-0603 FR2).
 * `releases`: the release filter's values, or null to hide it (US-0604 FR2, FR4.2).
 */
function EpicDetail({ projectId, epic, links, storyId, setStoryId, onOpenIntent, features, releases, lock, costs, ai }) {
  const { t } = useTranslation();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const stories = epic.parsed?.stories ?? [];
  const { states, priorities, complexities } = filterOptions([epic]);
  const shown = storyRows([epic])
    .filter((row) => matches(row, filters))
    .map((row) => row.story);
  const openRef = useRef(null);
  // The opened story, from a click or an intent's story link, is scrolled into view (FR2.6).
  useEffect(() => {
    openRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [storyId]);

  return (
    <div className="features-epic">
      <header className="features-epic-head">
        <h2>
          {epic.id}: {epic.parsed?.title || epic.title}
        </h2>
        {epic.parsed?.intro && stories.length > 0 && (
          <div className="features-epic-intro" data-testid="features-view-epic-intro">
            <FileContent rel="intro.md" content={epic.parsed.intro} />
          </div>
        )}
        <CostDetail figure={costs?.epics[epic.id]} testId="features-view-epic-cost" />
        <AiShareDetail figure={ai?.shares?.epics[epic.id]} testId="features-view-epic-ai-share" />
        {epic.file && <FileActions projectId={projectId} rel={epic.file} />}
        {(epic.parsed?.warnings ?? []).map((w) => (
          <p key={w} className="tag-warn" role="note">
            {w}
          </p>
        ))}
      </header>
      {!epic.parsed && <p className="muted">{t('features.epicUnreadable')}</p>}
      {epic.parsed && stories.length === 0 && (
        <div className="file-view" data-testid="features-view-fallback">
          <FileContent rel={epic.file} content={epic.parsed.raw} />
        </div>
      )}
      {stories.length > 0 && (
        <>
          <StoryFilters
            prefix="features-view-filter"
            filters={filters}
            setFilters={setFilters}
            options={{ states, priorities, complexities, releases }}
            count={shown.length}
          />
          <ul className="intent-rows">
            {shown.map((s) => {
              const open = s.id === storyId;
              return (
                <li key={s.id} ref={open ? openRef : undefined}>
                  <button
                    className={`intent-row features-story-row ${open ? 'is-selected' : ''}`}
                    aria-expanded={open}
                    aria-controls={open ? `story-${s.id}` : undefined}
                    onClick={() => setStoryId(open ? null : s.id)}
                    data-testid="features-view-story"
                  >
                    <span className="intent-row-top">
                      <span className="intent-slug">
                        {s.id}: {s.title}
                      </span>
                      <StatusBadge status={s.status} text={s.statusText} />
                      <CostBadge figure={costs?.stories[s.id]} />
                    </span>
                    <span className="intent-row-meta">
                      {s.priority && <span>{t('features.priorityValue', { value: s.priority })}</span>}
                      {s.complexity && <span>{t('features.complexityValue', { value: s.complexity })}</span>}
                      <span>{t('features.criteria', { done: s.done, total: s.total })}</span>
                      {links[s.id] && <span>{t('features.intentCount', { n: links[s.id].length })}</span>}
                    </span>
                  </button>
                  {/* US-0610 FR4.1, FR5.2: beside the row button, not in it; a conflict opens the story, where its panel is. */}
                  <SyncChip sync={features?.sync?.stories?.[s.id]} onConflict={() => setStoryId(s.id)} />
                  {open && (
                    <div className="features-story-reveal">
                      <StoryDetail
                        id={`story-${s.id}`}
                        story={s}
                        links={links[s.id] ?? []}
                        onOpenIntent={onOpenIntent}
                        release={features ? { projectId, features, epic, ...lock } : null}
                        figure={costs?.stories[s.id]}
                        share={ai?.shares?.stories[s.id]}
                        ai={ai}
                      />
                    </div>
                  )}
                </li>
              );
            })}
            {shown.length === 0 && <li className="muted">{t('features.noMatch')}</li>}
          </ul>
        </>
      )}
    </div>
  );
}

/**
 * @param {{projectId: string, features: object|null, links: Record<string, string[]>, focusStory?: {id: string}|null,
 *          delivery?: 'releases'|'continuous', onOpenIntent?: (dirName: string) => void, onSetup?: () => void,
 *          tab?: 'epics'|'releases', onTab?: (id: string) => void}} props
 *   tab, onTab: Epics | Releases, chosen in the left arm like every other section (US-0012)
 *   cost, delivered: US-1303 the project:cost result and the stories each intent delivered; without them no figures
 */
export default function FeaturesView({
  projectId,
  features,
  links = {},
  focusStory = null,
  delivery = DELIVERY_DEFAULT,
  onOpenIntent,
  onSetup,
  tab = 'epics',
  onTab,
  cost = null,
  delivered = null,
  space = null, // US-1305 FR3: the AI-DLC space whose delivery figures the Releases view reads
  onAiShareSettings // US-1306 FR1.3: opens the project setting from the off line
}) {
  const { t } = useTranslation();
  const epics = features?.available ? features.epics : [];
  const [epicId, setEpicId] = useState(null);
  const [storyId, setStoryId] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS); // never saved: empty each time the view opens (US-0604 FR5)
  const entering = useEntrance(`${projectId}:${tab}`); // US-0417: the entrance runs on entering Epics or Releases
  const setTab = (id) => id !== tab && onTab?.(id); // Epics | Releases (US-0603 FR3.1)
  const releases = delivery === 'releases';
  const showReleases = releases && tab === 'releases';
  // US-1303 FR2–FR4, NFR4: rolled up from the cost already loaded for the cost panel; no read of its own.
  // ponytail: recomputed on every render (a few hundred intents and stories at most); memoise if it ever shows.
  const built = buildReleases(epics, features?.tags, features?.plans);
  const costs = cost?.available && delivered ? rollUp({ delivered: delivered.stories, perIntent: cost.perIntent, epics, releases: built }) : null;
  // US-1306 FR6.1, FR1.3: the AI share rolled up the same way, or the off line linking to the setting.
  const aiShare = useAiShare(projectId, space);
  const ai = { shares: aiShare?.prs ? rollUpAiShare({ prs: aiShare.prs, epics, releases: built }) : null, off: aiShare?.off === true, onAiShareSettings };

  // US-0608 FR1.2: one lock for the release list and the story picker. A write that changed the docs here keeps it
  // until a load whose hashes differ from those it went out with; any other answer unlocks at once.
  // ponytail: a lost features:changed keeps the lock until the next reload; a timeout if that is ever seen.
  const hashes = hashesOf(features);
  const [sentWith, setSentWith] = useState(null);
  const locked = sentWith === hashes;
  useEffect(() => {
    if (sentWith !== null && sentWith !== hashes) setSentWith(null);
  }, [hashes, sentWith]);
  async function lockedWrite(call) {
    setSentWith(hashes);
    try {
      const res = await call();
      if (!(res?.ok && res.inPlace && res.changed)) setSentWith(null);
      return res;
    } catch (err) {
      setSentWith(null);
      throw err;
    }
  }

  // A story link from an intent opens that story (FR2.6): on a new link, or once the docs it points into load.
  const openFocusStory = useEffectEvent(() => {
    const epic = focusStory && epics.find((e) => e.parsed?.stories.some((s) => s.id === focusStory.id));
    if (!epic) return;
    setTab('epics');
    setEpicId(epic.id);
    setStoryId(focusStory.id);
  });
  useEffect(() => openFocusStory(), [focusStory, features]);

  /** A story in the Releases view opens under its epic, as in the epic view (US-0603 FR3.3). */
  function openStory(epic, story) {
    setTab('epics');
    setEpicId(epic);
    setStoryId(story);
  }

  if (!features)
    return (
      <p className="muted" data-testid="features-view">
        {t('features.reading')}
      </p>
    );

  let body;
  if (!features.available) {
    body = <FormatHelp path={features.overviewPath} reason={features.reason} onSetup={onSetup} />;
  } else if (epics.length === 0) {
    // Nothing could be read as epics: show the overview as Markdown instead of an empty view (FR1.4).
    body = (
      <div className="file-view" data-testid="features-view-fallback">
        <FileContent rel={features.overviewPath} content={features.overviewText} />
      </div>
    );
  } else {
    const epic = epics.find((e) => e.id === epicId) ?? epics[0];
    const options = filterOptions(epics, features.tags, features.plans);
    if (!releases) options.releases = null; // hidden with Continuous deployment (US-0604 FR4.2)
    const found = storyRows(epics).filter((row) => matches(row, filters));
    body = (
      <div className="project-body">
        <aside className="features-list" aria-label={t('features.epics')}>
          <ListDrawer
            viewId="features"
            title={t('features.epics')}
            count={epics.length}
            controls={<span className="lcars-sect-meta">{t('features.count', { n: epics.length })}</span>}
          >
            {features.intro && <p className="muted features-intro">{features.intro}</p>}
            <StoryFilters prefix="features-view-all-filter" filters={filters} setFilters={setFilters} options={options} count={found.length} />
            {isActive(filters) ? (
              // US-0604 FR1.1: the matches of every epic replace the epic list; a row opens the story on its epic's page.
              <ul className="intent-rows" aria-label={t('features.filter.matches')} data-testid="features-view-matches">
                {found.map(({ epicId: id, story }, i) => (
                  <li key={story.id}>
                    <Block
                      as="button"
                      strip={stripOf(story.status)}
                      index={i}
                      className="features-row"
                      onClick={() => openStory(id, story.id)}
                      data-testid="features-view-match"
                    >
                      <span className="intent-row-top">
                        <span className="intent-slug">
                          {story.id}: {story.title}
                        </span>
                        <StatusBadge status={story.status} text={story.statusText} />
                      </span>
                      <span className="intent-row-meta">{id}</span>
                    </Block>
                  </li>
                ))}
                {found.length === 0 && <li className="muted">{t('features.noMatch')}</li>}
              </ul>
            ) : (
              <ul className="intent-rows" aria-label={t('features.epics')}>
                {epics.map((e, i) => {
                  const total = e.parsed?.stories.length ?? 0;
                  return (
                    <li key={e.id}>
                      <Block
                        as="button"
                        strip={stripOf(e.statusKind)}
                        selected={e.id === epic.id}
                        index={i}
                        className="features-row"
                        aria-current={e.id === epic.id}
                        onClick={() => {
                          setEpicId(e.id);
                          setStoryId(null);
                        }}
                        data-testid="features-view-epic"
                      >
                        <span className="intent-row-top">
                          <span className="intent-slug">
                            {e.id}: {e.title}
                          </span>
                        </span>
                        <span className="muted">{e.topic}</span>
                        <span className="intent-row-meta">
                          <StatusBadge status={e.statusKind} text={e.status} />
                          <CostBadge figure={costs?.epics[e.id]} />
                          <span>{e.parsed ? t('features.storiesDone', { done: storiesDone(e), total }) : t('features.unreadable')}</span>
                        </span>
                      </Block>
                    </li>
                  );
                })}
              </ul>
            )}
          </ListDrawer>
        </aside>
        <section className="content">
          <Frame>
            <EpicDetail
              key={epic.id}
              projectId={projectId}
              epic={epic}
              links={links}
              storyId={storyId}
              setStoryId={setStoryId}
              onOpenIntent={onOpenIntent}
              features={releases ? features : null}
              releases={options.releases}
              lock={{ locked, write: lockedWrite }}
              costs={costs}
              ai={ai}
            />
          </Frame>
        </section>
      </div>
    );
    if (showReleases) {
      body = (
        <Frame>
          <ReleasesView
            projectId={projectId}
            space={space}
            features={features}
            onOpenStory={openStory}
            locked={locked}
            lockedWrite={lockedWrite}
            costs={costs}
            shares={ai.shares}
          />
        </Frame>
      );
    }
  }

  // US-0036 FR2.4, FR2.5: where the planning comes from: the remote ref, the local branch without one, or this checkout.
  const source = features.source;
  const sourceText = !source
    ? null
    : source.inPlace
      ? t('features.source.here', { branch: source.branch })
      : t(source.remote ? 'features.source.remote' : 'features.source.local', { ref: source.ref });

  return (
    <div className={`features-view${entering ? ' is-entering' : ''}`} data-testid="features-view">
      {sourceText && (
        <p className="muted" data-testid="features-source">
          {sourceText}
        </p>
      )}
      {(features.warnings ?? []).map((w) => (
        <p key={w} className="banner banner-warn" role="status">
          {w}
        </p>
      ))}
      {body}
    </div>
  );
}
