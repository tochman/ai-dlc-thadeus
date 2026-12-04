// A project's settings in its Configuration view (EPIC-06 FR3, US-0012): one section at a time, chosen in the left arm
// like the Settings tabs, in the same LCARS frames. Saved in the app's own settings, never in the project.
import { Fragment, useEffect, useEffectEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isValidFeaturesPath } from '../main/parsers/features.js';
import { isValidRatesPath } from '../main/reprice.js';
import { HARNESSES, defaultAgentCommand, harnessResumeCommand, selectableHarness } from '../shared/harnesses.js';
import { useTerminal } from './TerminalContext.jsx';
import AgentHooksSection from './AgentHooksSection.jsx'; // US-0506 u4
import { DELIVERY, DELIVERY_DEFAULT, PLANNING_BRANCH_DEFAULT, isValidBranchName } from '../main/parsers/releases.js';
import { RadioBlocks, Section } from './SettingsView.jsx';
import { HANDOFF_DEFAULTS, THRESHOLD_MAX, THRESHOLD_MIN } from '../main/sessionHandoff.js';

const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const MODES = ['auto', 'show', 'hide'];
/**
 * The sections in the arm (US-0012); `aidlc` is the AI-DLC configuration, shown by ConfigView; `costRules` is the
 * cost rule pack (US-0212), shown by CostRulesSection; `modelProfiles` is the model profile switch (US-0210), shown by
 * ModelProfilesSection. All three only in AI-DLC projects (AIDLC_SECTIONS). The lists live in the shared views table (US-1401).
 */
export { AIDLC_SECTIONS, PROJECT_SECTIONS } from '../shared/frameworkViews.js';

/** The "Agent-terminal" options (US-0801 FR2.1): every harness, all six selectable (US-0806 FR1.4), with its CLI version. */
function harnessOptions(detected, t) {
  const byId = Object.fromEntries((detected ?? []).map((d) => [d.id, d]));
  return HARNESSES.filter((h) => h.selectable).map((h) => {
    const cli = byId[h.id]?.cli;
    const note = cli?.found ? cli.version : cli ? t('settings.project.harnessNotFound') : null;
    return { id: h.id, text: note ? `${h.label} (${note})` : h.label };
  });
}

/**
 * US-0806 FR1.1, FR1.2: the agent command fields, keyed by harness id, prefilled with the saved command or the default.
 * What a field saves: its trimmed text, or null (the default applies) when it is empty or the default.
 */
const commandsOf = (ids, saved) => Object.fromEntries(ids.map((id) => [id, saved?.[id] ?? defaultAgentCommand(id)]));
function changedCommands(form, saved) {
  const changed = Object.entries(form)
    .map(([id, text]) => [id, text.trim() && text.trim() !== defaultAgentCommand(id) ? text.trim() : null])
    .filter(([id, want]) => want !== (saved?.[id] ?? null));
  return changed.length ? Object.fromEntries(changed) : null;
}
const resumeCommandsOf = (ids, saved) => Object.fromEntries(ids.map((id) => [id, saved?.[id] ?? harnessResumeCommand(id) ?? '']));
function changedResumeCommands(form, saved) {
  const changed = Object.entries(form)
    .map(([id, text]) => [id, text.trim() && text.trim() !== (harnessResumeCommand(id) ?? '') ? text.trim() : null])
    .filter(([id, want]) => want !== (saved?.[id] ?? null));
  return changed.length ? Object.fromEntries(changed) : null;
}

/**
 * Switching the agent tab closes its session: true at once while it is free or ended, else the person is
 * asked first (US-0801 FR6.1). Shared with the switch offer after setup (US-0802 FR4.2).
 */
export function confirmHarnessSwitch(terminal, from, to, t) {
  if (terminal?.state('agent') !== 'busy') return true;
  return window.confirm(t('settings.project.harnessSwitchConfirm', { from: selectableHarness(from)?.label ?? from, to: selectableHarness(to)?.label ?? to }));
}

/** One section's form: Save sends `partial()`, Reset goes back to the saved values; the result shows below. */
function useSectionSave(projectId) {
  const [status, setStatus] = useState(null); // {ok: boolean, text: string}
  const [saving, setSaving] = useState(false);
  async function save(partial) {
    setSaving(true);
    setStatus(null);
    try {
      await window.bridge.setProjectSettings(projectId, partial);
      setStatus({ ok: true });
    } catch (err) {
      setStatus({ ok: false, text: errorText(err) });
    } finally {
      setSaving(false);
    }
  }
  return { save, saving, status, clear: () => setStatus(null) };
}

function Actions({ canSave, saving, status, onReset }) {
  const { t } = useTranslation();
  return (
    <>
      {status && !status.ok && (
        <p className="refresh-error" role="alert">
          {status.text}
        </p>
      )}
      <div className="settings-actions">
        <button type="submit" className="btn btn-accent" disabled={!canSave || saving} data-testid="project-settings-save">
          {t('common.save')}
        </button>
        <button type="button" className="btn" onClick={onReset} data-testid="project-settings-cancel">
          {t('settings.project.reset')}
        </button>
        {status?.ok && (
          <span className="muted" role="status" data-testid="project-settings-saved">
            {t('settings.project.saved')}
          </span>
        )}
      </div>
    </>
  );
}

/** Feature docs: when the view shows, how the project ships (US-0603 FR1.1) and where the overview is. */
function DocsSection({ projectId, settings, onSetup, motion }) {
  const { t } = useTranslation();
  const savedDelivery = settings.delivery ?? DELIVERY_DEFAULT;
  const savedBranch = settings.planningBranch ?? PLANNING_BRANCH_DEFAULT;
  const [mode, setMode] = useState(settings.featureDocs);
  const savedRates = settings.ratesPath ?? ''; // US-0211 FR1.2: empty = no project rate table
  const [path, setPath] = useState(settings.featuresPath);
  const [delivery, setDelivery] = useState(savedDelivery);
  const [branch, setBranch] = useState(savedBranch);
  const [rates, setRates] = useState(savedRates);
  const savedAiShare = settings.aiShare === true; // US-1306 FR1.1: off until turned on
  const [aiShare, setAiShare] = useState(savedAiShare);
  const savedPerPerson = settings.teamPerPerson === true; // US-1307 FR2: off until turned on
  const [perPerson, setPerPerson] = useState(savedPerPerson);
  const { save, saving, status, clear } = useSectionSave(projectId);
  const load = () => {
    setMode(settings.featureDocs);
    setPath(settings.featuresPath);
    setDelivery(savedDelivery);
    setBranch(savedBranch);
    setRates(savedRates);
    setAiShare(savedAiShare);
    setPerPerson(savedPerPerson);
  };
  const reset = () => {
    load();
    clear();
  };
  useEffect(load, [settings.featureDocs, settings.featuresPath, savedDelivery, savedBranch, savedRates, savedAiShare, savedPerPerson]); // the saved values, also after our own save
  const validPath = isValidFeaturesPath(path);
  const validBranch = isValidBranchName(branch);
  const validRates = isValidRatesPath(rates);
  const canSave = validPath && validBranch && validRates;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // Like the harness, an unchanged delivery or docs branch is not saved, so the default is not pinned.
        if (canSave) {
          save({
            featureDocs: mode,
            featuresPath: path,
            ...(delivery !== savedDelivery ? { delivery } : {}),
            ...(branch !== savedBranch ? { planningBranch: branch } : {}),
            ...(rates !== savedRates ? { ratesPath: rates } : {}),
            ...(aiShare !== savedAiShare ? { aiShare } : {}),
            ...(perPerson !== savedPerPerson ? { teamPerPerson: perPerson } : {})
          });
        }
      }}
    >
      <Section id="project-docs" motion={motion} title={t('settings.project.sections.docs')}>
        <div className="field">
          <span className="field-label">{t('settings.project.featureDocsLegend')}</span>
          <RadioBlocks
            name={`feature-docs-${projectId}`}
            ids={MODES}
            labelKey="settings.project.mode"
            value={mode}
            onPick={setMode}
            testIdPrefix="project-settings-mode"
          />
          <span className="muted">{t(`settings.project.modeHelp.${mode}`)}</span>
        </div>
        <div className="field">
          <span className="field-label">{t('settings.project.deliveryLegend')}</span>
          <RadioBlocks
            name={`delivery-${projectId}`}
            ids={DELIVERY}
            labelKey="features.delivery"
            value={delivery}
            onPick={setDelivery}
            testIdPrefix="project-settings-delivery"
          />
          <span className="muted">{t(`settings.project.deliveryHelp.${delivery}`)}</span>
        </div>
        {delivery === 'releases' && (
          <label className="field">
            <span className="field-label">{t('settings.project.planningBranchLabel')}</span>
            <input
              type="text"
              className="lcars-input"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              aria-invalid={!validBranch}
              data-testid="project-settings-planning-branch"
            />
            <span className="muted">{t('settings.project.planningBranchHelp')}</span>
            {!validBranch && (
              <span className="refresh-error" role="alert">
                {t('settings.project.planningBranchInvalid')}
              </span>
            )}
          </label>
        )}
        <label className="field">
          <span className="field-label">{t('settings.project.pathLabel')}</span>
          <input
            type="text"
            className="lcars-input"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            aria-invalid={!validPath}
            aria-describedby={validPath ? undefined : `project-settings-path-error-${projectId}`}
            data-testid="project-settings-path"
          />
        </label>
        {!validPath && (
          <p className="refresh-error" id={`project-settings-path-error-${projectId}`} role="alert">
            {t('settings.project.pathInvalid')}
          </p>
        )}
        <label className="field">
          <span className="field-label">{t('settings.project.ratesPathLabel')}</span>
          <input
            type="text"
            className="lcars-input"
            value={rates}
            onChange={(e) => setRates(e.target.value)}
            aria-invalid={!validRates}
            aria-describedby={validRates ? undefined : `project-settings-rates-path-error-${projectId}`}
            data-testid="project-settings-rates-path"
          />
          <span className="muted">{t('settings.project.ratesPathHelp')}</span>
        </label>
        {!validRates && (
          <p className="refresh-error" id={`project-settings-rates-path-error-${projectId}`} role="alert">
            {t('settings.project.ratesPathInvalid')}
          </p>
        )}
        <div className="field">
          <label className="check">
            <input type="checkbox" checked={aiShare} onChange={(e) => setAiShare(e.target.checked)} data-testid="project-settings-ai-share" />
            {t('settings.project.aiShareLabel')}
          </label>
          <span className="muted">{t('settings.project.aiShareHelp')}</span>
        </div>
        <div className="field">
          <label className="check">
            <input type="checkbox" checked={perPerson} onChange={(e) => setPerPerson(e.target.checked)} data-testid="project-settings-team-per-person" />
            {t('settings.project.teamPerPersonLabel')}
          </label>
          <span className="muted">{t('settings.project.teamPerPersonHelp')}</span>
        </div>
        {onSetup && (
          <p className="settings-setup">
            <span className="muted">{t('settings.project.noDocs')}</span>
            <button type="button" className="btn" onClick={onSetup} data-testid="project-settings-setup">
              {t('features.setup')}
            </button>
          </p>
        )}
        <Actions canSave={canSave} saving={saving} status={status} onReset={reset} />
      </Section>
    </form>
  );
}

/**
 * Agent: the harness the agent tab runs (US-0801), the tabs side by side (US-0803), each one's agent command (US-0806 FR1.1)
 * and the app's hooks (US-0506 u4).
 */
function AgentSection({ projectId, settings, harness, harnesses, onAddHarness, agentHooksFocus, motion }) {
  const { t } = useTranslation();
  const terminal = useTerminal();
  // The agent tabs side by side (US-0803), offered only when two selectable harnesses are installed here.
  const runnable = HARNESSES.filter((h) => h.selectable && (harnesses ?? []).some((d) => d.id === h.id && d.installed)).map((h) => h.id);
  const savedTabs = settings.harnessTabs ?? (harness ? [harness] : []);
  const [chosen, setChosen] = useState(harness);
  const [tabs, setTabs] = useState(savedTabs);
  const [commands, setCommands] = useState({}); // US-0806: only the fields typed in; the rest show the saved value
  const [resumeCommands, setResumeCommands] = useState({}); // US-0807: resume invocations are distinct from launch commands
  const { save, saving, status, clear } = useSectionSave(projectId);
  const load = () => {
    setChosen(harness);
    setTabs(savedTabs);
    setCommands({});
    setResumeCommands({});
  };
  const reset = () => {
    load();
    clear();
  };
  // Detection finished, or the saved values after a save: compared by content, as the list is new on every render.
  const loadSaved = useEffectEvent(load);
  const savedKey = savedTabs.join();
  const savedCommands = settings.agentCommands;
  const savedResumeCommands = settings.resumeCommands;
  const commandsKey = JSON.stringify(savedCommands ?? {});
  const resumeCommandsKey = JSON.stringify(savedResumeCommands ?? {});
  useEffect(() => loadSaved(), [harness, savedKey, commandsKey, resumeCommandsKey]);
  // A field for the harness being chosen and for each tab, in table order (FR1.1).
  const commandIds = HARNESSES.map((h) => h.id).filter((id) => id === chosen || (runnable.length > 1 ? tabs : []).includes(id));
  const form = { ...commandsOf(commandIds, savedCommands), ...Object.fromEntries(Object.entries(commands).filter(([id]) => commandIds.includes(id))) };
  const resumeForm = {
    ...resumeCommandsOf(commandIds, savedResumeCommands),
    ...Object.fromEntries(Object.entries(resumeCommands).filter(([id]) => commandIds.includes(id)))
  };

  function submit(e) {
    e.preventDefault();
    // Only a changed harness or tab list is saved, so the detected default is not pinned.
    const switching = chosen && chosen !== harness;
    if (switching && !confirmHarnessSwitch(terminal, harness, chosen, t)) return;
    const tabsChanged = runnable.length > 1 && tabs.length > 0 && tabs.join() !== savedTabs.join();
    const agentCommands = changedCommands(form, savedCommands); // main checks them and names a refused one (FR3.2)
    const customResumeCommands = changedResumeCommands(resumeForm, savedResumeCommands);
    save({
      ...(switching ? { harness: chosen } : {}),
      ...(tabsChanged ? { harnessTabs: tabs } : {}),
      ...(agentCommands ? { agentCommands } : {}),
      ...(customResumeCommands ? { resumeCommands: customResumeCommands } : {})
    });
  }

  return (
    <>
      <form onSubmit={submit}>
        <Section id="project-agent" motion={motion} title={t('settings.project.sections.agent')}>
          <label className="field">
            <span className="field-label">{t('settings.project.harnessLabel')}</span>
            <select
              className="lcars-select"
              value={chosen ?? ''}
              onChange={(e) => setChosen(e.target.value)}
              disabled={!harness}
              data-testid="project-settings-harness"
            >
              {!harness && <option value="">{t('terminal.checking')}</option>}
              {harnessOptions(harnesses, t).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.text}
                </option>
              ))}
            </select>
          </label>
          {runnable.length > 1 && (
            <fieldset className="settings-group" data-testid="project-settings-tabs">
              <legend className="field-label">{t('settings.project.tabsLegend')}</legend>
              {runnable.map((id) => (
                <label key={id} className="check">
                  <input
                    type="checkbox"
                    checked={tabs.includes(id)}
                    // At least one tab stays open; the order follows the harness table.
                    disabled={tabs.length === 1 && tabs.includes(id)}
                    onChange={(e) => setTabs((cur) => runnable.filter((h) => (h === id ? e.target.checked : cur.includes(h))))}
                    data-testid={`project-settings-tab-${id}`}
                  />
                  {selectableHarness(id).label}
                </label>
              ))}
              <span className="muted">{t('settings.project.tabsHelp')}</span>
            </fieldset>
          )}
          {harness &&
            commandIds.map((id) => (
              <Fragment key={id}>
                <label className="field">
                  <span className="field-label">{t('settings.project.agentCommandLabel', { harness: selectableHarness(id).label })}</span>
                  <input
                    type="text"
                    className="lcars-input"
                    value={form[id]}
                    onChange={(e) => setCommands((cur) => ({ ...cur, [id]: e.target.value }))}
                    spellCheck={false}
                    data-testid={`project-settings-agent-command-${id}`}
                  />
                  <span className="muted">{t('settings.project.agentCommandHelp')}</span>
                </label>
                <label className="field">
                  <span className="field-label">{t('settings.project.resumeCommandLabel', { harness: selectableHarness(id).label })}</span>
                  <input
                    type="text"
                    className="lcars-input"
                    value={resumeForm[id]}
                    onChange={(e) => setResumeCommands((cur) => ({ ...cur, [id]: e.target.value }))}
                    spellCheck={false}
                    data-testid={`project-settings-resume-command-${id}`}
                  />
                  <span className="muted">{t('settings.project.resumeCommandHelp')}</span>
                </label>
              </Fragment>
            ))}
          {onAddHarness && (
            <p className="settings-setup">
              <span className="muted" data-testid="project-settings-installed-harnesses">
                {t('settings.project.installedHarnesses', {
                  list:
                    (harnesses ?? [])
                      .filter((d) => d.installed)
                      .map((d) => d.label)
                      .join(', ') || '–'
                })}
              </span>
              <button type="button" className="btn" onClick={onAddHarness} data-testid="project-settings-add-harness">
                {t('settings.project.addHarness')}
              </button>
            </p>
          )}
          <Actions canSave={!!harness} saving={saving} status={status} onReset={reset} />
        </Section>
      </form>
      <Section id="project-hooks" motion={motion} title={t('agentHooks.section.title')}>
        <AgentHooksSection projectId={projectId} focus={agentHooksFocus} />
      </Section>
      <HandoffSection projectId={projectId} settings={settings} motion={motion} />
      <JournalSection projectId={projectId} motion={motion} />
    </>
  );
}

const JOURNAL_DAYS_MAX = 3650;

/**
 * US-1501 FR8, FR7.2: share the session journal and keep it so many days, saved in `.thadeus/project.json`. A save that
 * adds or removes the nested `.gitignore` shows that change first; only a confirm applies it.
 */
export function JournalSection({ projectId, motion }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({ share: false, retentionDays: '90' });
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const days = Number(form.retentionDays);
  const valid = form.retentionDays !== '' && Number.isInteger(days) && days >= 1 && days <= JOURNAL_DAYS_MAX;

  useEffect(() => {
    let live = true;
    window.bridge.journal
      .getSetting(projectId)
      .then((s) => live && setForm({ share: s.share, retentionDays: String(s.retentionDays) }))
      .catch((err) => live && setStatus({ ok: false, text: errorText(err) }));
    return () => {
      live = false;
    };
  }, [projectId]);

  const edit = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setPreview(null);
    setStatus(null);
  };
  async function apply() {
    setPreview(null);
    setSaving(true);
    try {
      const res = await window.bridge.journal.setSetting(projectId, { share: form.share, retentionDays: days });
      setStatus(res.ok ? { ok: true, text: t('settings.project.journal.saved') } : { ok: false, text: res.error.message });
    } catch (err) {
      setStatus({ ok: false, text: errorText(err) });
    } finally {
      setSaving(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (!valid) return;
    setStatus(null);
    try {
      const change = await window.bridge.journal.preview(projectId, form.share);
      if (change.change) setPreview(change);
      else await apply();
    } catch (err) {
      setStatus({ ok: false, text: errorText(err) });
    }
  }
  return (
    <form onSubmit={submit}>
      <Section id="project-journal" motion={motion} title={t('settings.project.journal.title')}>
        <label className="check">
          <input type="checkbox" checked={form.share} onChange={(e) => edit({ share: e.target.checked })} data-testid="project-journal-share" />
          {t('settings.project.journal.share')}
        </label>
        <span className="muted">{t('settings.project.journal.shareHelp')}</span>
        <label className="field">
          <span className="field-label">{t('settings.project.journal.retention')}</span>
          <input
            type="number"
            className="lcars-input"
            min={1}
            max={JOURNAL_DAYS_MAX}
            step={1}
            value={form.retentionDays}
            onChange={(e) => edit({ retentionDays: e.target.value })}
            data-testid="project-journal-retention"
          />
        </label>
        {!valid && (
          <p className="refresh-error" role="alert" data-testid="project-journal-invalid">
            {t('settings.project.journal.invalid', { max: JOURNAL_DAYS_MAX })}
          </p>
        )}
        {preview && (
          <div className="settings-setup" data-testid="project-journal-preview">
            <p>{t(preview.change === 'remove' ? 'settings.project.journal.previewRemove' : 'settings.project.journal.previewAdd', { file: preview.file })}</p>
            <div className="settings-actions">
              <button type="button" className="btn btn-accent" onClick={apply} disabled={saving} data-testid="project-journal-confirm">
                {t('settings.project.journal.confirm')}
              </button>
              <button type="button" className="btn" onClick={() => setPreview(null)} data-testid="project-journal-cancel">
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}
        <div className="settings-actions">
          <button type="submit" className="btn btn-accent" disabled={!valid || saving || !!preview} data-testid="project-journal-save">
            {t('common.save')}
          </button>
          {status && (
            <span className={status.ok ? 'muted' : 'refresh-error'} role={status.ok ? undefined : 'alert'} data-testid="project-journal-status">
              {status.text}
            </span>
          )}
        </div>
      </Section>
    </form>
  );
}

const HANDOFF_FLAGS = ['onThreshold', 'onStage', 'onGate', 'autoCompactWindow'];

/** US-0213 FR6.1, FR6.3: when the session handoff page shows, per project; saved whole, so the defaults get pinned once. */
function HandoffSection({ projectId, settings, motion }) {
  const { t } = useTranslation();
  const saved = { ...HANDOFF_DEFAULTS, ...settings.handoff };
  const [form, setForm] = useState({ ...saved, threshold: String(saved.threshold) });
  const { save, saving, status, clear } = useSectionSave(projectId);
  const threshold = Number(form.threshold);
  const valid = Number.isInteger(threshold) && threshold >= THRESHOLD_MIN && threshold <= THRESHOLD_MAX;
  const reset = () => {
    setForm({ ...saved, threshold: String(saved.threshold) });
    clear();
  };
  function submit(e) {
    e.preventDefault();
    if (valid) save({ handoff: { threshold, ...Object.fromEntries(HANDOFF_FLAGS.map((k) => [k, form[k]])) } });
  }
  return (
    <form onSubmit={submit}>
      <Section id="project-handoff" motion={motion} title={t('settings.project.handoff.title')}>
        <label className="field">
          <span className="field-label">{t('settings.project.handoff.threshold')}</span>
          <input
            type="number"
            className="lcars-input"
            min={THRESHOLD_MIN}
            max={THRESHOLD_MAX}
            step={1000}
            value={form.threshold}
            onChange={(e) => setForm((f) => ({ ...f, threshold: e.target.value }))}
            data-testid="project-settings-handoff-threshold"
          />
        </label>
        {!valid && (
          <p className="refresh-error" role="alert" data-testid="project-settings-handoff-invalid">
            {t('settings.project.handoff.invalid', { min: THRESHOLD_MIN, max: THRESHOLD_MAX })}
          </p>
        )}
        <fieldset className="settings-group">
          {HANDOFF_FLAGS.map((k) => (
            <label key={k} className="check">
              <input
                type="checkbox"
                checked={form[k]}
                onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.checked }))}
                data-testid={`project-settings-handoff-${k}`}
              />
              {t(`settings.project.handoff.${k}`)}
            </label>
          ))}
        </fieldset>
        {status && !status.ok && (
          <p className="refresh-error" role="alert">
            {status.text}
          </p>
        )}
        <div className="settings-actions">
          <button type="submit" className="btn btn-accent" disabled={!valid || saving} data-testid="project-settings-handoff-save">
            {t('common.save')}
          </button>
          <button type="button" className="btn" onClick={reset} data-testid="project-settings-handoff-cancel">
            {t('settings.project.reset')}
          </button>
          {status?.ok && <span className="muted">{t('settings.project.handoff.saved')}</span>}
        </div>
      </Section>
    </form>
  );
}

/**
 * @param {{section: 'docs'|'agent', projectId: string, settings: {featureDocs: string, featuresPath: string},
 *          onSetup?: () => void, harness?: string|null, harnesses?: Array<object>|null, onAddHarness?: () => void,
 *          agentHooksFocus?: boolean, motion?: string}} props
 *   onSetup: given when the project uses AI-DLC but has no feature docs (FR3.6, FR4.5)
 *   harness: the harness the agent tab runs now; harnesses: the detection, null while it runs (US-0801)
 *   onAddHarness: given in an AI-DLC project; opens setup in add mode (US-0802 FR3.1)
 *   agentHooksFocus: opened from the agent hooks strip's Details; the Agent dialogs section takes focus (US-0506 u4 BR7.15)
 */
export default function ProjectSettingsView({ section = 'docs', ...props }) {
  return (
    <div className="project-settings" data-testid="project-settings-view">
      {section === 'agent' ? <AgentSection {...props} /> : <DocsSection {...props} />}
    </div>
  );
}
