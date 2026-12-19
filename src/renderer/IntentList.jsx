import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { currentTip, formatCost, isInFlight, stagePosition, stageTitle } from './format.js';
import ArchiveDialog, { ArchiveOutcome, useArchiveRun } from './ArchiveDialog.jsx'; // US-0513
import ResumeButton from './ResumeButton.jsx';
import { Changed, Dots, ListDrawer, Pill, progressStates, stagger } from './Lcars.jsx';
import Tooltip from './Tooltip.jsx';
import { isArchived } from '../shared/intentArchive.js';
import { memoByValue } from './memoByValue.js';

const ALL = '';
const ARCHIVED = 'archived';
const SORTS = ['date', 'cost', 'name'];

const usdOf = (costs, i) => costs?.[i.dirName]?.total.usd ?? null;

/** The active intent first, then open work (in flight, parked or not), then the rest (US-0040 FR4.1). */
const openRank = (i) => (i.active ? 0 : isInFlight(i.status) ? 1 : 2);

/**
 * Date (open work first, each group newest first in the order intents arrive in; US-0040 FR4.1), cost (highest
 * first, no entry last) or name (FR1.6, US-0040 FR4.4).
 */
export function sortIntents(intents, sort, costs) {
  const list = [...intents];
  if (sort === 'name') return list.sort((a, b) => a.slug.localeCompare(b.slug));
  if (sort === 'cost') return list.sort((a, b) => (usdOf(costs, b) ?? -1) - (usdOf(costs, a) ?? -1));
  return list.sort((a, b) => openRank(a) - openRank(b));
}

/** A custom plan's own name, else its scope: what the row and the filter show. */
export const planName = (i) => i.plan ?? i.scope ?? null;

/** US-0513 FR3.2: archived intents show under their own status choice only; "all statuses" leaves them out too. */
export function filterIntents(intents, { status, scope, query }) {
  const q = query.trim().toLowerCase();
  return intents.filter(
    (i) =>
      (status === ARCHIVED ? isArchived(i) : !isArchived(i) && (status === ALL || i.status === status)) &&
      (scope === ALL || planName(i) === scope) &&
      (q === '' || i.slug.toLowerCase().includes(q) || (i.request ?? '').toLowerCase().includes(q))
  );
}

/**
 * The explanation of a row's cost: "no entry", the label, or the label marked incomplete (FR1.4, FR5.2); the
 * current-price figure on its own line when it differs from the recorded one (US-0211 AC1.4.3).
 */
function costTip(t, c) {
  const label = t('cost.label');
  if (!c) return t('cost.noEntry');
  return [c.complete ? label : t('intents.costIncomplete', { label }), currentTip(c.total)].filter(Boolean).join('\n');
}

/** Running cost next to the live dot; "–" with an explanation when the ledger has no entry (FR1.2, FR1.4, FR5.2). */
const RowCost = memoByValue(function RowCost({ c }) {
  const { t } = useTranslation();
  return (
    <Tooltip text={costTip(t, c)}>
      <span className="intent-cost" data-testid="intent-list-row-cost">
        {c ? `${formatCost(c.total)}${c.complete ? '' : '*'}` : '–'}
      </span>
    </Tooltip>
  );
});

/** The row's tooltips joined, shown when the row button gets keyboard focus; its parts are not focusable (US-0414 FR2.3). */
function rowTips(t, i, hasCosts, c) {
  return [i.date, hasCosts && costTip(t, c), i.plan && t('intents.basedOn', { scope: i.scope ?? '–' }), t('intents.doneOfExecuted'), i.error]
    .filter(Boolean)
    .join('\n');
}

/** US-0510 FR4.1: the LCARS "Parked at <stage>" mark of a parked intent, in its row and its detail. */
export function ParkedMark({ stage }) {
  const { t } = useTranslation();
  return (
    <span className="intent-parked" data-testid="intent-parked">
      {t('intents.parked', { stage: stage ? stageTitle(stage) : '–' })}
    </span>
  );
}

/** US-0513 FR2.1: the "Archived" mark of an intent's detail, as text like the parked one. */
export function ArchivedMark() {
  const { t } = useTranslation();
  return (
    <span className="intent-parked" data-testid="intent-archived">
      {t('intents.archive.mark')}
    </span>
  );
}

const unique = (values) => [...new Set(values.filter(Boolean))].sort();

/** US-0513 FR4.1: only a complete intent can be archived with others. */
const canChoose = (i) => i.status === 'complete' && !i.missingOnDisk && !i.missingInIndex;

/**
 * US-0513 FR4: Select mode and the run it starts. The choice is a set of dir names, so it outlives a search or a filter;
 * `chosen` is what is still complete of it, in the list's own order. The run lives here, so a closed dialog does not stop it.
 */
function useSelection(projectId, sorted) {
  const [on, setOn] = useState(false);
  const [names, setNames] = useState(() => new Set());
  const [open, setOpen] = useState(false); // the confirmation
  const set = (value) => {
    setOn(value);
    setNames(new Set());
  };
  const run = useArchiveRun(projectId, () => set(false));
  // US-0428: stable, so the memoised rows keep their props between renders
  const choose = useCallback(
    (i, yes) =>
      setNames((cur) => {
        const next = new Set(cur);
        if (yes) next.add(i.dirName);
        else next.delete(i.dirName);
        return next;
      }),
    []
  );
  return {
    on,
    toggle: () => set(!on),
    chosen: sorted.filter((i) => names.has(i.dirName) && canChoose(i)),
    has: (i) => names.has(i.dirName),
    choose,
    chooseAll: (list) => setNames((cur) => new Set([...cur, ...list.filter(canChoose).map((i) => i.dirName)])),
    run,
    open,
    ask: () => {
      run.reset();
      setOpen(true);
    },
    close: () => setOpen(false)
  };
}

/**
 * US-0513 FR4.1–FR4.4: Select, Select all, how many are chosen and "Archive N"; the run's progress and result once the
 * dialog is closed. Always mounted, so a run and its dialog outlive the last complete intent; `offered` shows Select.
 */
function SelectBar({ selection, offered, visible, rowsRef }) {
  const { t } = useTranslation();
  const { run, chosen } = selection;
  const closedRun = !selection.open && (run.busy || run.result !== null || run.error !== null);
  return (
    <>
      {(offered || selection.on) && (
        <div className="intent-select">
          <Pill tone="quiet" aria-pressed={selection.on} onClick={selection.toggle} data-testid="intent-list-select">
            {selection.on ? t('intents.archive.selectEnd') : t('intents.archive.select')}
          </Pill>
          {selection.on && (
            <>
              <Pill tone="quiet" onClick={() => selection.chooseAll(visible)} data-testid="intent-list-select-all">
                {t('intents.archive.selectAll')}
              </Pill>
              <span className="muted" role="status" data-testid="intent-list-chosen">
                {t('intents.archive.chosen', { n: chosen.length })}
              </span>
              <Pill tone="primary" disabled={chosen.length === 0 || run.busy} onClick={selection.ask} data-testid="intent-list-archive">
                {t('intents.archive.confirm', { n: chosen.length })}
              </Pill>
            </>
          )}
        </div>
      )}
      {closedRun && (
        <div className="intent-select">
          <ArchiveOutcome run={run} />
          {!run.busy && (
            <Pill tone="quiet" onClick={run.reset} data-testid="intent-list-archive-close">
              {t('common.close')}
            </Pill>
          )}
        </div>
      )}
      <ArchiveDialog open={selection.open} intents={chosen} run={run} onClose={selection.close} fallbackFocus={() => rowsRef.current} />
    </>
  );
}

/**
 * US-0099 FR2.1: the list row itself, shared with Free flight: the status strip, the name with its badges and cost on
 * top, the meta line with the steps on the right, the flags, and what sits below the row (Resume, Promote). `onSelect`
 * gets `id`; the parts are passed in, so each list fills them with its own data and words.
 */
export function IntentRow({ id, n, title, status, isSelected, onSelect, disabled, tip, focusTip, check, badges, cost, meta, steps, flags, below }) {
  return (
    <li className={`lcars-e-rise${check ? ' has-check' : ''}`} style={stagger(n)}>
      {check}
      <Tooltip text={tip} focusText={focusTip}>
        <button
          role="option"
          aria-selected={isSelected}
          className={`intent-row status-${status ?? 'unknown'} ${isSelected ? 'is-selected' : ''}`}
          onClick={() => onSelect(id)}
          disabled={disabled}
          data-testid="intent-list-row"
        >
          <span className="intent-row-top">
            <span className="intent-slug">{title}</span>
            {badges}
            {cost}
          </span>
          <span className="intent-row-meta">
            <span>{meta}</span>
            <span className="intent-steps">{steps}</span>
          </span>
          {flags}
        </button>
      </Tooltip>
      {below}
    </li>
  );
}

/**
 * One intent row (US-0428, the 2026-12-08 trace: every watcher refresh re-rendered the whole list with its dots, costs
 * and tooltips): memoised, so a refresh re-renders only the rows whose intent, cost or selection changed.
 */
const IntentListRow = memoByValue(function IntentListRow({
  i,
  n,
  isSelected,
  c,
  hasCosts,
  checkable,
  checked,
  onCheck,
  onSelect,
  projectId,
  activeDirName,
  activeIntent
}) {
  const { t } = useTranslation();
  return (
    <IntentRow
      id={i.dirName}
      n={n}
      title={i.slug}
      status={i.status}
      isSelected={isSelected}
      onSelect={onSelect}
      disabled={i.missingOnDisk}
      tip={i.date}
      focusTip={rowTips(t, i, hasCosts, c)}
      check={
        checkable && (
          <input
            type="checkbox"
            checked={checked}
            aria-label={t('intents.archive.selectOne', { name: i.slug })}
            onChange={(e) => onCheck(i, e.target.checked)}
            data-testid="intent-list-check"
          />
        )
      }
      badges={
        <>
          {/* active-intent is only the selection cursor; a finished intent stays selected but is not active */}
          {i.active && i.status !== 'complete' && <span className="intent-badge">{t('intents.active')}</span>}
          {i.parked && <ParkedMark stage={i.parkedStage} />}
        </>
      }
      cost={hasCosts && <RowCost c={c} />}
      meta={
        <>
          <Tooltip text={i.plan && t('intents.basedOn', { scope: i.scope ?? '–' })}>
            <span>{planName(i) ?? '–'}</span>
          </Tooltip>{' '}
          · {/* US-0050 item 8: a new status glows once on its own row. */}
          <Changed value={i.status} className="status-text" data-testid="intent-list-row-status">
            {i.status ?? t('intents.unknownStatus')}
          </Changed>
        </>
      }
      steps={
        <>
          <Dots states={progressStates(i.done ?? 0, i.executed ?? 0, isInFlight(i.status))} small />
          <Tooltip text={t('intents.doneOfExecuted')}>
            <span>
              {i.done ?? 0}/{i.executed ?? 0}
            </span>
          </Tooltip>
        </>
      }
      flags={
        (i.missingInIndex || i.missingOnDisk || i.error) && (
          <span className="intent-row-flags">
            {i.missingInIndex && <span className="tag tag-warn">{t('intents.missingInIndex')}</span>}
            {i.missingOnDisk && <span className="tag tag-warn">{t('intents.missingOnDisk')}</span>}
            {i.error && (
              <Tooltip text={i.error}>
                <span className="tag tag-error">{t('intents.readError')}</span>
              </Tooltip>
            )}
          </span>
        )
      }
      below={
        isSelected && (
          <ResumeButton
            projectId={projectId}
            intent={i}
            activeDirName={activeDirName}
            activeIntent={activeIntent}
            position={stagePosition(i.currentStage, i.done, i.executed)}
          />
        )
      }
    />
  );
});

/**
 * @param {{cost?: {available: boolean, perIntent?: object}|null, projectId?: string, space?: string, activeSpace?: string|null}} props
 *   cost hidden entirely when unavailable (FR1.5); projectId lets Resume unpark a parked intent (US-0510 FR4.4);
 *   archiving is offered in AI-DLC's active space only (US-0513); children sit above the filters
 */
export default function IntentList({ intents, selected, onSelect, cost, projectId, space, activeSpace, children }) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(ALL);
  const [scope, setScope] = useState(ALL);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('date');
  const statuses = useMemo(() => unique(intents.filter((i) => !isArchived(i)).map((i) => i.status)), [intents]);
  const scopes = useMemo(() => unique(intents.map(planName)), [intents]);
  const costs = cost?.available ? cost.perIntent : null;
  const archivedCount = intents.filter(isArchived).length;
  const count = intents.length - archivedCount; // US-0513 FR3.1
  // US-0513 FR3.3: a status nothing has any more (the last archived intent came back, or the last complete one went) is
  // no choice, so the filter itself goes back to all statuses.
  if (status !== ALL && !(status === ARCHIVED ? archivedCount > 0 : statuses.includes(status))) setStatus(ALL);
  const sorted = sortIntents(intents, sort, costs);
  const visible = filterIntents(sorted, { status, scope, query });
  const rowsRef = useRef(null);
  const selection = useSelection(projectId, sorted);
  const activeIntent = intents.find((i) => i.active) ?? null;
  const activeDirName = activeIntent?.dirName ?? null;

  const sortSelect = (
    <select className="lcars-select" aria-label={t('intents.sortLabel')} value={sort} onChange={(e) => setSort(e.target.value)} data-testid="intent-list-sort">
      {SORTS.map((id) => (
        <option key={id} value={id}>
          {t('intents.sortBy', { label: t(`intents.sort.${id}`) })}
        </option>
      ))}
    </select>
  );

  // US-0417 with US-0415: the list column is the shared drawer; the sort sits in its heading row, before the toggle.
  return (
    <ListDrawer
      viewId="intents"
      title={t('intents.title')}
      count={count}
      live={intents.some((i) => isInFlight(i.status))}
      controls={sortSelect}
      className="intent-drawer"
    >
      <div className="intent-list" data-testid="intent-list">
        {children}
        <div className="filters">
          <input
            type="search"
            placeholder={t('intents.searchPlaceholder')}
            aria-label={t('intents.searchLabel')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="intent-list-search"
          />
          <select
            className="lcars-select"
            aria-label={t('intents.statusLabel')}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            data-testid="intent-list-status-filter"
          >
            <option value={ALL}>{t('intents.allStatuses')}</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            {archivedCount > 0 && <option value={ARCHIVED}>{t('intents.archive.filter', { n: archivedCount })}</option>}
          </select>
          <select
            className="lcars-select"
            aria-label={t('intents.scopeLabel')}
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            data-testid="intent-list-scope-filter"
          >
            <option value={ALL}>{t('intents.allScopes')}</option>
            {scopes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <SelectBar selection={selection} offered={(!activeSpace || activeSpace === space) && intents.some(canChoose)} visible={visible} rowsRef={rowsRef} />

        <ul ref={rowsRef} className="intent-rows" role="listbox" aria-label={t('intents.title')} tabIndex={-1} data-testid="intent-list-rows">
          {/* US-0050 item 1: the rows rise with the view's entrance, staggered; a row that arrives later just appears. */}
          {visible.map((i, n) => (
            <IntentListRow
              key={i.dirName}
              i={i}
              n={n}
              isSelected={i.dirName === selected}
              c={costs?.[i.dirName]}
              hasCosts={Boolean(costs)}
              checkable={selection.on && canChoose(i)}
              checked={selection.has(i)}
              onCheck={selection.choose}
              onSelect={onSelect}
              projectId={projectId}
              activeDirName={activeDirName}
              activeIntent={activeIntent}
            />
          ))}
        </ul>
        {visible.length === 0 && (
          <p className="muted" data-testid="intent-list-empty">
            {count === 0 && archivedCount > 0 && status !== ARCHIVED ? t('intents.archive.allArchived', { n: archivedCount }) : t('intents.noMatch')}
          </p>
        )}
      </div>
    </ListDrawer>
  );
}
