// US-0511 Go back here: the dialog that builds the jump line for a stage (FR3, FR3.1, FR3.2, FR5), and the reading of
// the STAGE_JUMPED that follows (FR6). The app only types the line; AI-DLC does the jump and decides what it redoes.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import LcarsDialog from './LcarsDialog.jsx';
import { Pill } from './Lcars.jsx';
import { quoted } from '../shared/quoted.js';
import { stageRuns } from '../shared/planChange.js';

const NOTICE_MS = 10 * 60_000; // FR6: a jump this long after the confirm is the person's own, not ours

/** US-0511 FR3, FR3.1, FR5: `/aidlc --stage <slug> [--unit <unit>] "<instruction>"` (the spike's form, FR1). */
export const goBackLine = (command, slug, unit, instruction) =>
  [command, '--stage', slug, unit && `--unit ${unit}`, quoted(instruction)].filter(Boolean).join(' ');

const unitDir = (dir, slug) => dir.match(new RegExp(`^construction/([^/]+)/${slug}$`))?.[1] ?? null;

/** US-0511 FR3.1: the units of a stage, from its folders `construction/<unit>/<slug>`. */
export const unitsOf = (files, slug) => files.map((g) => unitDir(g.dir, slug)).filter(Boolean);

/**
 * US-0511 FR3, FR3.1: the files of the stages after `slug` that run, in pipeline order; with a unit, only that unit's.
 * ponytail: a guess from the folders, labelled as such (FR3.2); AI-DLC's STAGE_JUMPED names the real list (FR6).
 */
export function laterFiles(pipeline, files, slug, unit) {
  const stages = pipeline.phases.flatMap((p) => p.stages);
  const later = stages.slice(stages.findIndex((s) => s.slug === slug) + 1).filter(stageRuns);
  return later.flatMap((s) =>
    files
      .filter((g) => g.dir === s.slug || g.dir.endsWith(`/${s.slug}`))
      .filter((g) => !unit || g.dir.startsWith(`construction/${unit}/`))
      .flatMap((g) => g.files.map((f) => f.rel))
  );
}

/** US-0511 FR6: the invalidated artifacts of a STAGE_JUMPED to `slug` within 10 minutes after `sinceMs`, or null. */
export function jumpNotice(events, slug, sinceMs) {
  const jump = events.findLast((e) => e.event === 'STAGE_JUMPED' && e.fields?.Target === slug && e.timeMs >= sinceMs && e.timeMs <= sinceMs + NOTICE_MS);
  let list;
  try {
    list = JSON.parse(jump?.fields['Invalidated Downstream Artifacts'] ?? '[]');
  } catch {
    return null;
  }
  return Array.isArray(list) && list.length ? list : null;
}

/**
 * @param {{open: boolean, stage: object, pipeline: object, files: object[], command: string, onClose: () => void,
 *          onConfirm?: (line: string) => void}} props
 */
export default function GoBackDialog({ open, stage, pipeline, files, command, onClose, onConfirm }) {
  const { t } = useTranslation();
  const [instruction, setInstruction] = useState('');
  const [unit, setUnit] = useState('');
  const units = unitsOf(files, stage.slug);
  const preview = laterFiles(pipeline, files, stage.slug, unit);
  const line = goBackLine(command, stage.slug, unit, instruction);
  const empty = !instruction.trim();

  return (
    <LcarsDialog open={open} onClose={onClose} title={t('pipeline.goBack.title', { stage: stage.slug })} testId="go-back-dialog">
      <div className="archive-form">
        {units.length > 0 && (
          <label className="field">
            <span className="field-label">{t('pipeline.goBack.unit')}</span>
            <select className="lcars-select" value={unit} onChange={(e) => setUnit(e.target.value)} data-testid="go-back-unit">
              <option value="">{t('pipeline.goBack.everyUnit')}</option>
              {units.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span className="field-label">{t('pipeline.goBack.instruction')}</span>
          {/* A textarea: pasted line breaks become spaces in the line (quoted(), FR5). */}
          <textarea className="lcars-input" rows={3} value={instruction} onChange={(e) => setInstruction(e.target.value)} data-testid="go-back-instruction" />
        </label>
        <p className="field-label">{t('pipeline.goBack.previewTitle')}</p>
        <p className="muted" data-testid="go-back-expectation">
          {t('pipeline.goBack.expectation')}
        </p>
        {preview.length === 0 ? (
          <p className="muted">{t('pipeline.goBack.previewNone')}</p>
        ) : (
          <ul className="archive-names">
            {preview.map((rel) => (
              <li key={rel} data-testid="go-back-preview-file">
                {rel}
              </li>
            ))}
          </ul>
        )}
        <p className="field-label">{t('pipeline.goBack.line')}</p>
        <code data-testid="go-back-line">{line}</code>
        <div className="setup-actions">
          <Pill tone="primary" disabled={empty} onClick={() => !empty && onConfirm?.(line)} data-testid="go-back-confirm">
            {t('pipeline.goBack.confirm')}
          </Pill>
          <Pill tone="quiet" onClick={onClose} data-testid="go-back-cancel">
            {t('common.cancel')}
          </Pill>
        </div>
      </div>
    </LcarsDialog>
  );
}
