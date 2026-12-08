// "Fortsätt" for an in-flight intent (US-0501, FR2), shown for the selected intent only and enabled only while the
// agent tab is idle. Types into the agent tab; only the intent switch is submitted, `/aidlc` itself waits for the
// person's Enter (Q1: C).
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { agentTab } from './TerminalContext.jsx';
import { t as translate } from '../shared/i18n.js';
import { harnessResumeCommand, selectableHarness } from '../shared/harnesses.js';
import { ELSEWHERE_MS, isFinished } from '../shared/intentArchive.js';
import Tooltip from './Tooltip.jsx';
import { stageTitle } from './format.js';
import { harnessNameOf, useAgentAvailability } from './useAgentAvailability.js';

const SAFE_DIR_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export { ELSEWHERE_MS };
export { blockReason, missingCommandReason, workBlockOf } from './useAgentAvailability.js'; // US-0511 FR0: moved, same names

/** The intent switch is submitted with Enter, so the folder name must not carry anything a terminal would act on. US-0509 FR3.2. */
export const unsafeNameReason = (dirName) => (SAFE_DIR_NAME.test(dirName) ? null : translate('intents.resume.invalidName', { name: dirName }));

/**
 * "Fortsätt vid <stage>", or "Fortsätt" without pipeline data (FR2.5). US-0037 FR3.2, FR3.4: a parked intent reads
 * "Avparkera och fortsätt vid <stage>" (its parked stage when there is no position); the step shows in the progress row only.
 */
export function resumeLabel(position, intent) {
  // US-0087 AC3: a parked intent picks up where it was parked, so its parked stage comes first.
  const parkedAt = intent?.parked && intent.parkedStage ? stageTitle(intent.parkedStage) : null;
  const stage = parkedAt ?? position?.stage ?? null;
  if (intent?.parked) return stage ? translate('intents.resume.unparkAtStage', { stage }) : translate('intents.resume.unpark');
  return stage ? translate('intents.resume.atStage', { stage }) : translate('intents.resume.label');
}

/**
 * @param {{intent: {dirName: string, status: string|null}, activeDirName: string|null,
 *          activeIntent?: {dirName: string, slug?: string, status: string|null}|null,
 *          position?: {stage: string|null, step?: number, total?: number}}} props activeIntent is the project's
 *   active intent (the one an agent session runs). US-0087 AC5: `parkBusy` while a Park or Unpark runs (shared with
 *   ParkControls), `onBusy(on)` reports this button's own Unpark run.
 */
export default function ResumeButton({ projectId, intent, activeDirName, activeIntent = null, position, parkBusy = false, onBusy }) {
  const { t } = useTranslation();
  const running = useRef(false); // US-0087 AC5: a second click before the first unpark answers does nothing
  const [busy, setBusy] = useState(false);
  const { terminal, command, missing, working: workingReason } = useAgentAvailability(activeIntent); // US-0511 FR0
  const [message, setMessage] = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [destination, setDestination] = useState(terminal?.harness?.id ?? '');
  const [destinationLoading, setDestinationLoading] = useState(false);
  useEffect(() => {
    if (!intent?.parked || !projectId || !window.bridge?.detectHarnesses) return;
    let current = true;
    setDestinationLoading(true);
    Promise.all([window.bridge.detectHarnesses(projectId), window.bridge.getProjectSettings?.(projectId) ?? Promise.resolve({})])
      .then(([rows, settings]) => {
        if (!current) return;
        const configured = (rows ?? [])
          .filter((row) => row.installed && selectableHarness(row.id))
          .map((row) => ({
            id: row.id,
            label: selectableHarness(row.id).label,
            command: harnessResumeCommand(row.id, settings?.resumeCommands?.[row.id])
          }));
        setDestinations(configured);
        setDestination((previous) => (configured.some((row) => row.id === previous) ? previous : (configured[0]?.id ?? '')));
        setDestinationLoading(false);
      })
      .catch(() => {
        if (current) {
          setDestinations([]);
          setDestinationLoading(false);
        }
      });
    return () => {
      current = false;
    };
  }, [intent?.parked, projectId]);
  if (!terminal || intent?.status !== 'in-flight' || isFinished(intent)) return null; // US-0087 AC4: nor a finished one
  const harnessName = harnessNameOf(terminal);
  // Only an idle agent can pick up the work. While any agent tab works ("Arbetar"), or one waits on the person's answer,
  // the work is already running: the button waits, with the reason (FR2.4, EPIC-00 US-0005).
  // US-0510 FR4.4: a parked intent is unparked through main first, which needs the project.
  const noProject = intent.parked && !projectId ? t('intents.parked', { stage: intent.parkedStage ? stageTitle(intent.parkedStage) : '–' }) : null;
  const unavailable = missing ?? noProject ?? (parkBusy || busy ? t('intents.resume.parkRunning') : null) ?? workingReason();
  const chosenDestination = destinations.find((row) => row.id === destination);
  const hasDestinationDetection = Boolean(projectId && window.bridge?.detectHarnesses);
  const resumeCommand = chosenDestination?.command ?? (!hasDestinationDetection ? harnessResumeCommand(terminal.harness?.id) : null);
  const parkedUnavailable = intent.parked
    ? !projectId
      ? noProject
      : destinationLoading
        ? t('terminal.checking')
        : !resumeCommand
          ? t('intents.resume.noCommand')
          : null
    : null;

  // A live agent session with the active intent in flight is running the work, even while it is quiet (waiting on a
  // subagent, between steps). Every Resume in the project waits: a switch typed into it is wrong too (US-0007).
  // workingReason() comes from useAgentAvailability without ownSession, for exactly that reason.

  function resume(e) {
    e.stopPropagation();
    if (unavailable || parkedUnavailable) return undefined; // aria-disabled keeps focus and tooltip (US-0414 FR2.4)
    const reason = workingReason();
    if (reason) return setMessage(reason); // FR2.4
    setMessage(null);
    if (intent.parked) return unparkThenResume();
    if (intent.dirName === activeDirName) return terminal.type('agent', command, { submit: false });
    const unsafe = unsafeNameReason(intent.dirName);
    if (unsafe) return setMessage(unsafe);
    return terminal.sequence('agent', [
      { text: `${command} intent ${intent.dirName}`, submit: true },
      { text: command, submit: false }
    ]);
  }

  /** US-0510 FR4.4, FR4.5: unpark (switching to the intent when needed), then type the command; a failure types nothing. */
  async function unparkThenResume() {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    onBusy?.(true);
    let res;
    try {
      res = await window.bridge.unparkIntent(projectId, intent.dirName, destination || terminal.harness?.id, terminal.harness?.id);
    } catch (err) {
      res = { ok: false, error: String(err?.message ?? err) };
    } finally {
      running.current = false;
      setBusy(false);
      onBusy?.(false);
    }
    if (!res?.ok) return setMessage(res?.error || t('intents.unpark.failed')); // US-0087 AC6: never an empty message
    if (terminal.setAgent && destination) {
      const selected = selectableHarness(destination);
      const extras = (terminal.agentTabs ?? []).map((tab) => terminal.harnessOf?.(tab)).filter((harness) => harness && harness.id !== destination);
      terminal.setAgent({ harness: selected, extras });
    }
    return terminal.type(destination ? agentTab({ id: destination }) : 'agent', resumeCommand, { submit: false });
  }

  const label = resumeLabel(position, intent);
  // With two agent tabs open it goes to the last one used, and says which ("Fortsätt i opencode", US-0803).
  const main = terminal.agentTabs?.length > 1 ? t('intents.resume.inHarness', { label, harness: harnessName }) : label;
  return (
    <span className="resume">
      {intent.parked && destinations.length > 0 && (
        <label className="resume-harness">
          <span>{t('intents.resume.destination')}</span>
          <select
            className="lcars-select"
            aria-label={t('intents.resume.destination')}
            data-testid="intent-resume-harness"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
          >
            {destinations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
                {item.command ? '' : ` — ${t('intents.resume.noCommand')}`}
              </option>
            ))}
          </select>
        </label>
      )}
      <Tooltip text={parkedUnavailable ?? unavailable}>
        {/* US-0417 (Shape rule): Resume is an action, so a pill. */}
        <button
          className="resume-button lcars-pill lcars-pill--primary"
          onClick={resume}
          aria-disabled={!!unavailable || !!parkedUnavailable}
          aria-busy={parkBusy || busy}
          data-testid="intent-resume"
        >
          <span className="resume-main">{main}</span>
        </button>
      </Tooltip>
      {message && (
        <span className="resume-message" role="status">
          {message}
        </span>
      )}
    </span>
  );
}
