// The intent's pipeline: phases of stages, each stage an LCARS card with a unit level bar (US-0411 FR1–FR5).
// US-0028: the note about runtime-graph.json shows only when stages are done and the file is not on this machine.
// US-0509 FR4.1: after a plan switch a done stage stays done, and one the work has passed is "not run".
// US-0412 FR1–FR3, FR5: the elbow card with its number, the power-up order, and the sweep, flash and level fill on a change.
// US-0511 FR2, FR4, FR6: Go back here in the opened stage's panel, and the notice after AI-DLC's jump.
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCost, formatDuration, formatTime, shortModel, stageStatusLabel, tokenBreakdown } from './format.js';
import { t as translate } from '../shared/i18n.js';
import { stageRuns } from '../shared/planChange.js';
import Tooltip from './Tooltip.jsx';
import GoBackDialog, { jumpNotice } from './GoBackDialog.jsx';
import { memoByValue } from './memoByValue.js';
import { useAgentAvailability } from './useAgentAvailability.js';

const filesForStage = (groups, slug) => groups.filter((g) => g.dir === slug || g.dir.endsWith(`/${slug}`));
/** Not a stage of the work: not in the plan, skipped, or passed without starting (the counts' rule, US-0509 FR4.1). */
export const isSkipped = (s) => !stageRuns(s);

/** US-0509 FR4.1: a stage's status as text. A done one is done whatever the plan says; one the work has passed is not run. */
function statusTextOf(t, s) {
  if (s.status !== 'done' && s.mode === 'SKIP') return t('pipeline.notIncluded');
  if (s.status === 'not-started' && s.behind) return t('pipeline.notRun');
  return stageStatusLabel(s.status) ?? s.status;
}

const DOT_OF = { done: 'done', 'in-progress': 'current', revising: 'current', 'awaiting-approval': 'attn' };
// In progress breathes, "needs you" pulses coral (FR3.4, FR4.1).
const EFFECT = { 'in-progress': 'is-breathing', revising: 'is-breathing', 'awaiting-approval': 'is-attn' };
/** US-0513 FR1.6: begun, but nothing runs or waits in it: mergePipeline gives an archived intent no current stage. */
const atRest = (s) => s.current === false && s.status in EFFECT;

/** One dot per executed stage, in pipeline order, for the intent's dot indicator (FR3.3). */
export function pipelineSteps(pipeline) {
  return pipeline.phases
    .flatMap((p) => p.stages)
    .filter((s) => !isSkipped(s))
    .map((s) => (atRest(s) ? 'todo' : (DOT_OF[s.status] ?? (s.current ? 'current' : 'todo'))));
}

const MAX_SEGMENTS = 8;

/**
 * US-0411 FR2: the card's level bar from the records. One segment per unit up to 8, approved lit;
 * above 8, 8 segments lit in proportion (rounded down); a stage without units has one segment, lit when done.
 */
export function levelBar(stage) {
  const u = stage.units;
  if (!u) {
    const done = stage.status === 'done';
    return { segments: [done], label: translate(done ? 'pipeline.levelDone' : 'pipeline.levelTodo') };
  }
  const count = Math.min(u.total, MAX_SEGMENTS);
  const on = u.total > MAX_SEGMENTS ? Math.floor((u.approved / u.total) * MAX_SEGMENTS) : u.approved;
  return { segments: Array.from({ length: count }, (_, i) => i < on), label: translate('pipeline.levelUnits', { approved: u.approved, total: u.total }) };
}

const litCount = (stage) => levelBar(stage).segments.filter(Boolean).length;

/**
 * US-0412 FR3.1–FR3.3: what changed in each stage since the previous render, by slug. A status change to done flashes,
 * any other status change sweeps, and more lit level segments fill from the old count. No previous render, or a stage
 * new to the list, gives nothing, so a first render plays only the power-up.
 */
export function stageChanges(prev, stages) {
  if (!prev) return {};
  const before = new Map(prev.map((s) => [s.slug, s]));
  const changes = {};
  for (const s of stages) {
    const old = before.get(s.slug);
    if (!old) continue;
    const change = {};
    const wasLit = litCount(old);
    if (old.status !== s.status) change.effect = s.status === 'done' ? 'flash' : 'sweep';
    if (litCount(s) > wasLit) change.litFrom = wasLit;
    if (Object.keys(change).length) changes[s.slug] = change;
  }
  return changes;
}

function stageDetails(stage, stageModels, fileCount) {
  return [
    [stage.agent, stageModels?.length ? stageModels.map(shortModel).join(', ') : null].filter(Boolean).join(' · ') || null,
    `${formatTime(stage.startedAt)} → ${stage.completedAt ? formatTime(stage.completedAt) : '…'}`,
    formatDuration(stage.durationMs),
    fileCount ? translate('pipeline.files', { n: fileCount }) : translate('pipeline.noFiles')
  ]
    .filter(Boolean)
    .join(' · ');
}

/** "aidlc-product-agent" -> "product" (US-0411 FR1.3). */
const agentShort = (agent) =>
  String(agent)
    .replace(/^aidlc-/, '')
    .replace(/-agent$/, '');

/** US-0411 FR2.4: the level bar's segments, read out by its label. US-0412 FR3.3: segments lit since `litFrom` fill in. */
function LevelBar({ stage, litFrom }) {
  const bar = levelBar(stage);
  return (
    <Tooltip text={bar.label}>
      <span className="stage-level" role="img" aria-label={bar.label}>
        {bar.segments.map((on, i) => (
          <span key={i} className={['stage-level-seg', on && 'is-lit', on && litFrom != null && i >= litFrom && 'is-new'].filter(Boolean).join(' ')} />
        ))}
      </span>
    </Tooltip>
  );
}

/**
 * US-0411 FR1, FR3, FR5: a stage as an LCARS card. Name in the head; status, flags, model and cost in the body;
 * agent, duration and the level bar in the foot. The card's colour comes from its state classes on the <li>.
 * US-0412 FR1.2: the number sits in the elbow, first in the text. FR2.1: `order` staggers the power-up.
 * FR3: `change` (from stageChanges) adds the sweep band, the flash or the level fill; `run` restarts a repeated sweep.
 */
function StageBlock({ stage, index, order, change, run, open, onToggle, stageCost, stageModels, details }) {
  const { t } = useTranslation();
  const statusText = statusTextOf(t, stage);
  const extra = stage.current && stage.status !== 'in-progress' ? ` · ${t('pipeline.current')}` : '';
  const models = stage.current && stageModels?.length ? `${stageModels.map(shortModel).join(', ')} · ` : '';
  const code = [stage.agent ? agentShort(stage.agent) : null, stage.durationMs != null ? formatDuration(stage.durationMs) : null].filter(Boolean).join(' · ');
  const states = [
    `status-${stage.status}`,
    isSkipped(stage) && 'is-muted',
    stage.current && 'is-current',
    stage.mismatch && 'is-mismatch',
    stage.failed && 'is-failed'
  ];
  const mismatchTip = stage.mismatch ? t('pipeline.mismatchTitle', { status: String(stage.graphStatus) }) : null;
  const costTip = stageCost ? `${t('cost.label')} · ${tokenBreakdown(stageCost.tokens)}` : null;
  // US-0414 FR2.3: the parts' tooltips are hover-only; keyboard focus on the card shows them all.
  const focusText = [details, mismatchTip, costTip, levelBar(stage).label].filter(Boolean).join('\n');
  return (
    <li className={['stage', ...states].filter(Boolean).join(' ')} style={{ '--i': order }}>
      <Tooltip text={details} focusText={focusText}>
        <button
          className={[
            'lcars-card stage-card',
            !atRest(stage) && (EFFECT[stage.status] ?? (stage.current && 'is-breathing')),
            change?.effect === 'flash' && 'is-flashing'
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={onToggle}
          aria-expanded={open}
          data-testid="pipeline-stage"
        >
          <span className="stage-num">{index ?? '—'}</span>
          <span className="lcars-card-head">
            <span className="stage-name">{stage.slug}</span>
          </span>
          <span className="lcars-card-body stage-top">
            <span>
              {statusText}
              {extra}
              {stage.mismatch && (
                <Tooltip text={mismatchTip}>
                  <span className="stage-flag"> · {t('pipeline.mismatch')}</span>
                </Tooltip>
              )}
              {stage.failed && <span className="stage-flag"> · {t('pipeline.failed', { outcome: String(stage.outcome) })}</span>}
            </span>
            <Tooltip text={costTip}>
              <span className="stage-cost" data-testid="pipeline-stage-cost">
                {stageCost ? `${models}${formatCost(stageCost)}` : ''}
              </span>
            </Tooltip>
          </span>
          <span className="lcars-card-foot">
            <span className="stage-code">{code}</span>
            <LevelBar stage={stage} litFrom={change?.litFrom} />
          </span>
          {change?.effect === 'sweep' && <span key={run} className="stage-sweep" aria-hidden="true" />}
        </button>
      </Tooltip>
    </li>
  );
}

/** US-0511 FR2: a stage that is done, waiting or running can be gone back to; a skipped or unstarted one cannot. */
export const canGoBack = (s) => stageRuns(s) && ['done', 'in-progress', 'revising', 'awaiting-approval'].includes(s.status);

/** Details and files of the opened stage, under its phase row. US-0511 FR2, FR4: `goBack` adds Go back here. */
function StageFiles({ files, details, onOpenFile, goBack }) {
  const { t } = useTranslation();
  const list = files.flatMap((g) => g.files.map((f) => ({ ...f, dir: g.dir })));
  return (
    <div className="stage-files">
      <p className="stage-files-meta">{details}</p>
      {goBack && (
        <Tooltip text={goBack.reason}>
          <button
            className="lcars-pill lcars-pill--primary"
            onClick={() => !goBack.reason && goBack.open()}
            aria-disabled={!!goBack.reason}
            data-testid="pipeline-go-back"
          >
            {t('pipeline.goBack.label')}
          </button>
        </Tooltip>
      )}
      {list.length === 0 ? (
        <p className="muted">{t('pipeline.noStageFiles')}</p>
      ) : (
        <ul className="stage-file-list">
          {list.map((f) => (
            <li key={f.rel}>
              <button className="link" onClick={() => onOpenFile(f.rel)} data-testid="pipeline-stage-file">
                {f.dir}/{f.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const EFFECT_MS = 900; // US-0412: longer than the longest effect (the 800 ms flash)

/**
 * US-0412 FR3: the changes since the previous pipeline, kept for EFFECT_MS. The first render has no previous one, and
 * IntentDetail keys the pipeline by intent, so another intent starts fresh and plays only the power-up (FR2.2).
 */
function useStageEffects(pipeline) {
  const prev = useRef(null);
  const [fx, setFx] = useState({ changes: {}, run: 0 });
  useEffect(() => {
    const stages = pipeline.phases.flatMap((p) => p.stages);
    const changes = stageChanges(prev.current, stages);
    prev.current = stages;
    if (Object.keys(changes).length) setFx((f) => ({ changes, run: f.run + 1 }));
  }, [pipeline]);
  useEffect(() => {
    if (!fx.run) return undefined;
    const timer = setTimeout(() => setFx((f) => ({ ...f, changes: {} })), EFFECT_MS);
    return () => clearTimeout(timer);
  }, [fx.run]);
  return fx;
}

/**
 * US-0511: `goBackIntent` is the project's active intent when this pipeline is it, in flight and not parked; else null.
 * ponytail: another intent offers no Go back here, since the line would jump the active one; Resume switches first.
 */
function Pipeline({ pipeline, files, hasGraph, onOpenFile, cost, goBackIntent = null, events = [] }) {
  const { t } = useTranslation();
  const [openSlug, setOpenSlug] = useState(null);
  const [showSkipped, setShowSkipped] = useState(false);
  const [goBackSlug, setGoBackSlug] = useState(null);
  const [jumped, setJumped] = useState(null);
  const fx = useStageEffects(pipeline);
  const agent = useAgentAvailability(goBackIntent, { ownSession: true }); // US-0511 FR0, FR4
  const stageCost = new Map((cost?.byStage ?? []).map((r) => [r.name, r]));
  if (pipeline.phases.length === 0) return <p className="muted">{t('pipeline.noStages')}</p>;

  // Executed stages are numbered across phases; those not included get "—" and hide behind "Visa".
  const numbers = new Map();
  pipeline.phases
    .flatMap((p) => p.stages)
    .filter((s) => !isSkipped(s))
    .forEach((s, i) => numbers.set(s.slug, String(i + 1).padStart(2, '0')));
  const shown = (phase) => (showSkipped ? phase.stages : phase.stages.filter((s) => !isSkipped(s)));
  // US-0412 FR2.1: each shown card's place across phases staggers its power-up.
  const order = new Map(pipeline.phases.flatMap(shown).map((s, i) => [s.slug, i]));
  const skipped = pipeline.phases.map((p) => [p.name, p.stages.filter(isSkipped).length]).filter(([, n]) => n > 0);
  const skippedTotal = skipped.reduce((sum, [, n]) => sum + n, 0);
  const fileCount = (slug) => filesForStage(files, slug).reduce((n, g) => n + g.files.length, 0);
  const detailsOf = (s) => stageDetails(s, cost?.stageModels[s.slug], fileCount(s.slug));
  // US-0028 FR1, FR2: a missing runtime-graph.json is normal on a new intent; say so only once stages are done without it.
  const timingsElsewhere = !hasGraph && pipeline.phases.some((p) => p.stages.some((s) => s.status === 'done'));
  const goBackOf = (s) => agent.terminal && goBackIntent && canGoBack(s) && { reason: agent.reason, open: () => setGoBackSlug(s.slug) };
  const goBackStage = pipeline.phases.flatMap((p) => p.stages).find((s) => s.slug === goBackSlug);
  const invalidated = jumped && jumpNotice(events, jumped.slug, jumped.at);

  /** US-0511 FR3, FR4: asked again at confirm time; the line waits for the person's Enter. */
  function confirmGoBack(line) {
    if (agent.missing ?? agent.working()) return;
    agent.terminal.type('agent', line, { submit: false });
    setJumped({ slug: goBackSlug, at: Date.now() });
    setGoBackSlug(null);
  }

  return (
    <div className="pipeline" data-testid="pipeline">
      {invalidated && (
        <div className="banner banner-warn" role="status" data-testid="pipeline-jump-notice">
          <p>{t('pipeline.goBack.notice', { stage: jumped.slug })}</p>
          <ul>
            {invalidated.map((rel) => (
              <li key={rel}>{rel}</li>
            ))}
          </ul>
        </div>
      )}
      {timingsElsewhere && (
        <p className="muted" data-testid="pipeline-timings-note">
          {t('pipeline.noGraph')}
        </p>
      )}
      {pipeline.phases.map((phase) => {
        const stages = shown(phase);
        if (stages.length === 0) return null;
        const opened = stages.find((s) => s.slug === openSlug);
        return (
          <section key={phase.name} aria-label={phase.name}>
            <div className="phase-row">
              <h3 className="phase-block">{phase.name}</h3>
              <ol className="stage-grid">
                {stages.map((s) => (
                  <StageBlock
                    key={s.slug}
                    stage={s}
                    index={numbers.get(s.slug)}
                    order={order.get(s.slug)}
                    change={fx.changes[s.slug]}
                    run={fx.run}
                    open={openSlug === s.slug}
                    onToggle={() => setOpenSlug((cur) => (cur === s.slug ? null : s.slug))}
                    stageCost={stageCost.get(s.slug)}
                    stageModels={cost?.stageModels[s.slug]}
                    details={detailsOf(s)}
                  />
                ))}
              </ol>
            </div>
            {opened && <StageFiles files={filesForStage(files, opened.slug)} details={detailsOf(opened)} onOpenFile={onOpenFile} goBack={goBackOf(opened)} />}
          </section>
        );
      })}
      {skippedTotal > 0 && (
        <div className="pipeline-skipped">
          <span>{t('pipeline.skipped', { list: skipped.map(([name, n]) => `${name} · ${n}`).join(', '), n: skippedTotal })}</span>
          <button className="lcars-chip" onClick={() => setShowSkipped((v) => !v)} aria-expanded={showSkipped}>
            {showSkipped ? t('common.hide') : t('common.show')}
          </button>
        </div>
      )}
      {goBackStage && (
        <GoBackDialog
          open
          stage={goBackStage}
          pipeline={pipeline}
          files={files}
          command={agent.command}
          onClose={() => setGoBackSlug(null)}
          onConfirm={confirmGoBack}
        />
      )}
    </div>
  );
}

/** US-0428: re-rendered only when its data changes, not on every list or cost refresh. */
export default memoByValue(Pipeline);
