// US-0420 FR1: intent details no longer own the project-wide Astrometrics entry point.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Pipeline, { pipelineSteps } from './Pipeline.jsx';
import Timeline from './Timeline.jsx';
import BoltDag from './BoltDag.jsx';
import CostTab from './CostTab.jsx';
import ResumeButton from './ResumeButton.jsx';
import ArchiveControls from './ArchiveControls.jsx'; // US-0513
import PlanChange from './PlanChange.jsx'; // US-0509
import { ArchivedMark, ParkedMark } from './IntentList.jsx';
import StoryComments from './StoryComments.jsx';
import { Block, DiagonalFrame, Dots, Pill, TabIn, useEntrance } from './Lcars.jsx';
import Tooltip from './Tooltip.jsx';
import { formatCostPair, isInFlight, shortModel, stagePosition, stageStatusLabel, stageTitle } from './format.js';
import { isArchived, isFinished } from '../shared/intentArchive.js';
import { selectableHarness } from '../shared/harnesses.js';
import { lazyView } from './LazyView.jsx'; // US-0082
const Waterfall = lazyView(() => import('./Waterfall.jsx')); // US-0082 FR1.1
const Replay = lazyView(() => import('./Replay.jsx')); // US-0308, US-0082 FR1.1
const ArtifactReader = lazyView(() => import('./ArtifactReader.jsx')); // US-0082 FR1.1
const TokenView = lazyView(() => import('./TokenView.jsx')); // US-0082 FR1.1
const TokenDetail = lazyView(() => import('./TokenDetail.jsx')); // US-0082 FR1.1
const IntentVelocity = lazyView(() => import('./VelocityView.jsx'), 'IntentVelocity'); // US-0082 FR1.1

// US-0417: the tiles' tones vary as in the mockup (Block tones; none is the plain slate block).
const TABS = [
  { id: 'pipeline' },
  { id: 'timeline', tone: 'dark' },
  { id: 'units', tone: 'steel' },
  { id: 'waterfall', tone: 'steel' },
  { id: 'replay', tone: 'dark' }, // US-0308 FR1
  { id: 'cost' },
  { id: 'velocity', tone: 'dark' }, // US-0303 FR1.5
  { id: 'comments' }, // US-1201 AC-4
  { id: 'files', tone: 'steel' }
];
const MODE_KEY = { 'in-flight': 'live', complete: 'complete', archived: 'archived' };

/** "Pågår · Reverse Engineering", or the current stage's own status when it is not in progress (FR3.3). */
function currentText(pipeline, slug) {
  const stage = pipeline.phases.flatMap((p) => p.stages).find((s) => s.slug === slug);
  const status = stage?.status ?? 'in-progress';
  return { text: `${stageStatusLabel(status) ?? status} · ${stageTitle(slug)}`, needsYou: status === 'awaiting-approval' };
}

/** The request clamped to two lines; "Visa mer" only when it is actually longer than that (F-01). */
export function RequestText({ text }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return undefined;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className="request">
      {/* US-0050 item 7: the whole request opens with the shared fold. */}
      <p ref={ref} className={`request-text ${expanded ? 'lcars-reveal' : 'is-clamped'}`} data-testid="intent-detail-description">
        {text}
      </p>
      {(overflows || expanded) && (
        <button className="request-toggle" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)} data-testid="intent-detail-description-toggle">
          {expanded ? t('intents.showLess') : t('intents.showMore')}
        </button>
      )}
    </div>
  );
}

/**
 * US-0417: the readouts that drop out of the diagonal frame's arm: Kostnad, Modell, Läge and the directive (FR3.5).
 * The done stages are the corner's figure and the foot bar's text (US-0037 FR3.4).
 */
function headReadouts(t, { intentCost, intent, directive }) {
  const parked = isInFlight(intent?.status) && intent.parked; // US-0087 AC2, AC6: parked is no live work
  const live = isInFlight(intent?.status) && !parked;
  const topModel = [...(intentCost?.byModel ?? [])].sort((a, b) => b.usd - a.usd)[0]?.name;
  const mode = MODE_KEY[intent?.status];
  const modeValue = parked ? (
    <span data-testid="intent-mode-parked">{t('intents.mode.parked')}</span>
  ) : live ? (
    <span className="readout-live">
      <span className="lcars-live-dot" aria-hidden="true" />
      {t('intents.mode.live')}
    </span>
  ) : mode ? (
    t(`intents.mode.${mode}`)
  ) : (
    (intent?.status ?? '–')
  );
  return [
    // US-0211 FR3.2: recorded, with the current-price figure beside it when they differ. US-0037 FR3.5: at the compact size.
    intentCost && {
      k: t('intents.readoutCost'),
      v: (
        <span className="readout-value--cost" data-testid="intent-detail-cost">
          {formatCostPair(intentCost.total)}
        </span>
      ),
      tone: 'steel',
      strip: 'live'
    },
    topModel && { k: t('intents.readoutModel'), v: shortModel(topModel), strip: 'quiet' },
    { k: t('intents.readoutMode'), v: modeValue, tone: 'deep', strip: live ? 'live' : undefined },
    directive?.stage && {
      k: t('intents.readoutDirective'),
      v: <span className="lcars-dblk-small">{[directive.kind, directive.stage, directive.delivery].join(' · ')}</span>,
      tone: 'deep'
    }
  ].filter(Boolean);
}

/**
 * US-0510 FR4.2, FR4.5: Park, on the active intent while in flight and not parked. A refusal shows AI-DLC's reason;
 * the list follows on project:changed. US-0037 FR3.2: a parked intent has no Unpark here; Resume unparks
 * ("Avparkera och fortsätt vid …") and the parked mark sits in the progress row.
 */
/**
 * US-0087 AC5: `parkBusy` is the head's one in-flight flag, shared with Resume; Park sets it through `onBusy(true)` and
 * clears it only on a failure. On success the head clears it once the intent shows parked.
 * ponytail: a park whose parked mark never reaches the list keeps Park waiting until another intent is shown.
 */
export function ParkControls({ projectId, intent, activeDirName, parkBusy = false, onBusy }) {
  const { t } = useTranslation();
  const [error, setError] = useState(null);
  // US-0087 AC4: a finished intent (also by its state file alone) is never parked.
  if (intent.dirName !== activeDirName || !isInFlight(intent.status) || intent.parked || isFinished(intent)) return null;

  async function park() {
    if (parkBusy) return;
    onBusy?.(true);
    setError(null);
    let res;
    try {
      res = await window.bridge.parkIntent(projectId);
    } catch (err) {
      res = { ok: false, error: String(err?.message ?? err) };
    }
    if (res?.ok) return;
    setError(res?.error || t('intents.parkFailed')); // US-0087 AC6: never an empty alert
    onBusy?.(false);
  }

  return (
    <div className="intent-park">
      {/* US-0417 (Shape rule): Park is an action, so a pill. */}
      <Pill tone="quiet" disabled={parkBusy} aria-busy={parkBusy} onClick={park} data-testid="intent-park">
        {t('intents.park')}
      </Pill>
      {error !== null && (
        <p className="refresh-error" role="alert" data-testid="intent-park-error">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * US-0508 FR1.2–FR1.5: the intent's display name, edited in place. Save sends the trimmed name (empty resets it to
 * the folder name); a refusal shows its reason next to the field. Offered in every state, also while work runs.
 * The list follows on project:changed. US-1509 FR6.5: Free flight reuses it with its own `onSave(name)` (resolving to
 * `{ok}` like renameIntent), `hint` and `maxLength`.
 */
export function RenameControl({ projectId, intent, onSave, hint, maxLength = 60 }) {
  const { t } = useTranslation();
  const [value, setValue] = useState(null); // null: not editing
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const close = () => {
    setValue(null);
    setError(null);
  };
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const name = value.trim();
      const res = await (onSave ? onSave(name) : window.bridge.renameIntent(projectId, intent.dirName, name));
      if (res?.ok) setValue(null);
      else setError(res?.error ?? '');
    } catch (err) {
      setError(String(err?.message ?? err));
    } finally {
      setBusy(false);
    }
  }

  if (value === null) {
    return (
      <Pill tone="quiet" onClick={() => setValue(intent.slug ?? '')} data-testid="intent-rename">
        {t('intents.rename.open')}
      </Pill>
    );
  }
  return (
    <form className="intent-rename" onSubmit={save} onKeyDown={(e) => e.key === 'Escape' && close()} data-testid="intent-rename-form">
      <label className="field">
        <span className="field-label">{t('intents.rename.label')}</span>
        <input
          type="text"
          className="lcars-input"
          value={value}
          maxLength={maxLength}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error !== null}
          autoFocus
          data-testid="intent-rename-input"
        />
      </label>
      <span className="muted">{hint ?? t('intents.rename.hint')}</span>
      <div className="intent-rename-actions">
        <Pill type="submit" disabled={busy} data-testid="intent-rename-save">
          {t('intents.rename.save')}
        </Pill>
        <Pill tone="quiet" onClick={close} data-testid="intent-rename-cancel">
          {t('intents.rename.cancel')}
        </Pill>
      </div>
      {error !== null && (
        <p className="refresh-error" role="alert" data-testid="intent-rename-error">
          {error}
        </p>
      )}
    </form>
  );
}

/**
 * US-0099 FR2.2: the detail's shell, shared by an intent and a Free flight session (ADR-004): the article with its
 * entrance, the diagonal frame (`frame`: title, sub, tag, corner, footer, readouts) with its `arm`, the head (the
 * `chips` row, the `actions`, the Activity button when `onTokens` is given), what sits between the head and the tabs
 * (`children`), the tab tiles (`tabs`: `{id, tone, label}`, testids `<tabTestId>-<id>`) and the shown tab's `body`.
 */
export function DetailShell({
  testId,
  entering,
  frame,
  arm,
  chips,
  actions,
  tokensRef,
  onTokens,
  tabs,
  tab,
  onTab,
  tabsLabel,
  tabTestId,
  bodyTestId,
  body,
  children
}) {
  const { t } = useTranslation();
  return (
    <article className={`intent-detail${entering ? ' is-entering' : ''}`} data-testid={testId}>
      <DiagonalFrame {...frame} arm={arm}>
        <header className="intent-head">
          <div className="intent-head-main">
            <div className="lcars-chips">{chips}</div>
          </div>
          {actions}
          {/* US-0022: the way into Activity where the frame's arm is hidden (narrow windows). */}
          {onTokens && (
            <Block as="button" ref={tokensRef} tone="dark" size="sm" className="intent-tokens-open" onClick={onTokens} data-testid="intent-detail-tokens">
              {t('tokenDetail.activity')}
            </Block>
          )}
        </header>

        {children}

        <div className="detail-tabs" role="tablist" aria-label={tabsLabel}>
          {/* US-0417: the tabs are tiles, their state in a strip on top; selection is brightness. */}
          {tabs.map((x, i) => (
            <Block
              key={x.id}
              as="button"
              role="tab"
              aria-selected={tab === x.id}
              selected={tab === x.id}
              strip={tab === x.id ? 'live' : undefined}
              tone={x.tone}
              index={i}
              className="lcars-tile"
              onClick={() => onTab(x.id)}
              data-testid={`${tabTestId}-${x.id}`}
            >
              {x.label}
            </Block>
          ))}
        </div>

        {/* US-0050 item 2: the tab's content slides in on a switch (TabIn, keyed by the tab). */}
        <TabIn tab={tab} className="detail-body" role="tabpanel" data-testid={bodyTestId}>
          {body}
        </TabIn>
      </DiagonalFrame>
    </article>
  );
}

export default function IntentDetail({
  projectId,
  space = 'default',
  activeSpace = null,
  detail,
  intent,
  activeDirName,
  activeIntent = null,
  newKeys,
  cost,
  models,
  stories = [],
  onOpenStory,
  onView // US-1302 FR2.5, FR4: the savings hints' links open a Configuration section
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState('pipeline');
  const [focusKey, setFocusKey] = useState(null); // US-0310 FR5: the event a Waterfall bar opens in the timeline
  const [openFile, setOpenFile] = useState(null);
  // US-0087 AC5: one in-flight flag for Park and Resume; it clears when the parked mark flips or another intent shows.
  const [parkBusy, setParkBusy] = useState(false);
  useEffect(() => setParkBusy(false), [intent?.dirName, intent?.parked]);
  const { state, pipeline } = detail;
  const finished = isFinished({ status: intent?.status, stateStatus: state?.currentStatus, archivedFrom: state?.archivedFrom });
  const intentCost = cost?.available ? (cost.perIntent[detail.dirName] ?? null) : null;
  const position = stagePosition(state?.currentStage, pipeline.done, pipeline.executed);
  const steps = pipelineSteps(pipeline);
  const now = state?.currentStage ? currentText(pipeline, state.currentStage) : null;
  const archived = isArchived(intent); // US-0513 FR2.1
  // The token detail replaces the main panel; closing it gives focus back to the small view (US-0208 FR1).
  // US-0022: the header has its own Tokens button for windows where the readout column is hidden; focus goes back to
  // whichever button opened the view.
  // US-1301 FR4: the intent's rework, asked for while the cost tab shows; kept with its folder so another intent's never shows.
  const [rework, setRework] = useState({ dirName: null, value: null });
  useEffect(() => {
    if (tab !== 'cost' || !window.bridge?.getRework) return undefined;
    let current = true;
    const dirName = detail.dirName;
    window.bridge.getRework(projectId, dirName, space).then(
      (value) => current && setRework({ dirName, value: value ?? null }),
      (err) => console.error('intent:rework', err?.message ?? err) // the tab keeps its other figures
    );
    return () => {
      current = false;
    };
  }, [tab, projectId, space, detail.dirName, cost]);
  const [showTokens, setShowTokens] = useState(false);
  const tokensRef = useRef(null);
  const headTokensRef = useRef(null);
  const openedFrom = useRef(null);
  useEffect(() => {
    if (showTokens || !openedFrom.current) return;
    (openedFrom.current === 'head' ? headTokensRef : tokensRef).current?.focus();
    openedFrom.current = null;
  }, [showTokens]);
  // US-0428: stable callbacks (refs and setters only), so the memoised Pipeline and TokenView keep their props
  const openTokens = useCallback(
    (from) => () => {
      openedFrom.current = from;
      setShowTokens(true);
    },
    []
  );
  const openSideTokens = useMemo(() => openTokens('side'), [openTokens]);
  const showFile = useCallback((rel) => {
    setOpenFile(rel);
    setTab('files');
  }, []);

  const entering = useEntrance(`intent:${detail.dirName}`); // US-0417: the shared entrance, each time an intent is shown
  const live = isInFlight(intent?.status) && !intent?.parked; // US-0087 AC2: a parked intent has no live work
  // US-0511, US-0512 FR10: Go back here and Fix this only on the active intent in flight, not parked
  const agentIntent = intent?.dirName === activeDirName && live ? (activeIntent ?? intent) : null;

  // A re-read detail (a change on disk) is the token detail's refreshKey: it asks for the agent progress again (US-0507 FR5.1).
  if (showTokens) {
    return (
      <article className="intent-detail" data-testid="intent-detail">
        <TokenDetail
          projectId={projectId}
          space={space}
          dirName={detail.dirName}
          intent={intent}
          cost={cost}
          live={live}
          stageOrder={pipeline.phases.flatMap((p) => p.stages.map((s) => s.slug))}
          refreshKey={detail}
          onBack={() => setShowTokens(false)}
        />
      </article>
    );
  }

  // US-0509 FR4.2: the state file's scope first; AI-DLC runs on it and writes it before intents.json.
  const scope = state?.scope ?? intent?.scope ?? '–';
  const plan = state?.plan ?? scope;
  // Live tokens under the readouts while the work runs (EPIC-02 US-0207); a finished intent opens Activity from a block (US-0208 FR5).
  // US-0418 step 13: the Pulse view opens from the intent's arm, below the tokens.
  const arm = (
    <>
      {live ? (
        <TokenView cost={cost} dirName={detail.dirName} live onOpen={openSideTokens} ref={tokensRef} />
      ) : (
        intentCost && (
          <Block as="button" ref={tokensRef} tone="dark" size="sm" onClick={openTokens('side')} data-testid="token-view-open">
            {t('tokenDetail.openShort')}
          </Block>
        )
      )}
    </>
  );

  const tabBody = (
    <>
      {/* US-0412 FR2.2: keyed by intent, so another intent's pipeline mounts fresh and powers up without a sweep. */}
      {tab === 'pipeline' && (
        <Pipeline
          key={detail.dirName}
          pipeline={pipeline}
          files={detail.files}
          hasGraph={!!detail.graph}
          onOpenFile={showFile}
          cost={intentCost}
          goBackIntent={agentIntent}
          events={detail.events}
        />
      )}
      {tab === 'cost' && (
        <CostTab
          cost={cost}
          intentCost={intentCost}
          pipeline={pipeline}
          models={models}
          rework={rework.dirName === detail.dirName ? rework.value : null}
          projectId={projectId}
          space={space}
          dirName={detail.dirName}
          onView={onView}
        />
      )}
      {tab === 'velocity' && <IntentVelocity events={detail.events} finished={finished} />}
      {tab === 'timeline' && <Timeline events={detail.events} newKeys={newKeys} agentIntent={agentIntent} focusKey={focusKey} />}
      {tab === 'units' && <BoltDag dag={detail.graph?.boltDag ?? null} statuses={detail.units} info={detail.unitInfo} live={live} onOpenFile={showFile} />}
      {tab === 'waterfall' && (
        <Waterfall
          spans={detail.spans}
          cost={intentCost}
          finished={finished}
          onEventClick={(key) => {
            setFocusKey(key);
            setTab('timeline');
          }}
        />
      )}
      {tab === 'replay' && <Replay events={detail.events} spans={detail.spans} pipeline={detail.pipeline} live={live} />}
      {tab === 'comments' && (
        <StoryComments projectId={projectId} space={space} dirName={detail.dirName} files={detail.files} onOpenFile={showFile} agentIntent={agentIntent} />
      )}
      {tab === 'files' && <ArtifactReader projectId={projectId} groups={detail.files} selected={openFile} onSelect={setOpenFile} />}
    </>
  );

  return (
    <DetailShell
      testId="intent-detail"
      entering={entering}
      frame={{
        className: 'intent-df',
        title: intent?.slug ?? detail.dirName,
        sub: plan /* the step stays once, in the progress row (US-0037 FR3.4) */,
        tag: detail.dirName,
        corner: { label: t('intents.readoutStages'), value: `${pipeline.done} / ${pipeline.executed}` },
        footer: <span data-testid="intent-detail-stages">{`${t('intents.readoutStages')} ${pipeline.done}/${pipeline.executed}`}</span>,
        readouts: headReadouts(t, { intentCost, intent, directive: detail.directive })
      }}
      arm={arm}
      chips={
        <>
          <Tooltip text={state?.plan ? t('intents.basedOn', { scope }) : t('intents.scopeLabel')} focusable>
            <span className="lcars-chip">{plan}</span>
          </Tooltip>
          <span className="lcars-chip">{t('intents.depth', { depth: state?.depth ?? '–' })}</span>
          <span className="lcars-chip">{t('intents.test', { strategy: state?.testStrategy ?? '–' })}</span>
          {/* Stories in the feature docs that this intent mentions (EPIC-06 FR2.6). */}
          {onOpenStory &&
            stories.map((id) => (
              <Tooltip key={id} text={t('intents.openStory', { id })}>
                <button className="lcars-chip lcars-chip--active" onClick={() => onOpenStory(id)} data-testid="intent-detail-story-link">
                  {id}
                </button>
              </Tooltip>
            ))}
          {detail.stale && <span className="lcars-chip lcars-chip--warn">{t('intents.stale')}</span>}
        </>
      }
      tokensRef={headTokensRef}
      onTokens={openTokens('head')}
      tabs={TABS.map((x) => ({ ...x, label: t(`intents.tabs.${x.id}`) }))}
      tab={tab}
      onTab={setTab}
      tabsLabel={t('intents.tabsLabel')}
      tabTestId="intent-detail-tab"
      bodyTestId="intent-detail-tab-content"
      body={tabBody}
      /* US-0513: the actions wrap in a narrow frame. US-0037 FR3.1, FR3.6: Park and Resume as one group, the same
         height, wrapping together. */
      actions={
        intent && (
          <div className="intent-head-actions" data-testid="intent-head-actions">
            <RenameControl key={`rename:${intent.dirName}`} projectId={projectId} intent={intent} />
            <ArchiveControls key={`archive:${intent.dirName}`} projectId={projectId} intent={intent} space={space} activeSpace={activeSpace} />
            <PlanChange
              key={`plan:${intent.dirName}`}
              projectId={projectId}
              intent={intent}
              detail={detail}
              space={space}
              activeSpace={activeSpace}
              activeIntent={activeIntent}
            />
            <div className="intent-head-work">
              <ParkControls key={intent.dirName} projectId={projectId} intent={intent} activeDirName={activeDirName} parkBusy={parkBusy} onBusy={setParkBusy} />
              <ResumeButton
                projectId={projectId}
                intent={intent}
                activeDirName={activeDirName}
                activeIntent={activeIntent}
                position={position}
                parkBusy={parkBusy}
                onBusy={setParkBusy}
              />
            </div>
          </div>
        )
      }
    >
      {(steps.length > 0 || archived) && (
        <div className="intent-progress" data-testid="intent-progress">
          {position && <span className="intent-progress-step">{t('intents.step', { step: position.step, total: position.total })}</span>}
          <Dots states={steps} />
          {/* US-0037 FR3.2, FR3.3: a parked intent shows its parked mark here, once, in place of "Pågår · <stage>"; an
                archived one its archived mark (US-0513 FR2.1). */}
          {archived ? (
            <ArchivedMark />
          ) : intent?.parked ? (
            <ParkedMark stage={intent.parkedStage} />
          ) : (
            now && <span className={`intent-progress-now ${now.needsYou ? 'is-you' : ''}`}>{now.text}</span>
          )}
        </div>
      )}

      {intent?.latestHarnessSwitch && (
        <p className="intent-harness-switch muted" role="status" data-testid="intent-harness-switch">
          {t('intents.resume.handoffStatus', {
            source: selectableHarness(intent.latestHarnessSwitch.source)?.label ?? intent.latestHarnessSwitch.source,
            destination: selectableHarness(intent.latestHarnessSwitch.destination)?.label ?? intent.latestHarnessSwitch.destination
          })}
        </p>
      )}

      {detail.request && <RequestText text={detail.request} />}
      {detail.warnings.map((w) => (
        <p key={w} className="banner banner-warn" role="status">
          {w}
        </p>
      ))}
    </DetailShell>
  );
}
