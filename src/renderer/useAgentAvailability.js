// US-0511 FR0: whether the agent tab can take a typed line, and why not. Resume, Go back here and Fix this ask the same
// rule, so their words cannot drift apart. The helpers moved here from ResumeButton.jsx, which re-exports them.
import { useTerminal } from './TerminalContext.jsx';
import { t as translate } from '../shared/i18n.js';
import { harnessCommand } from '../shared/harnesses.js';
import { workBlock } from '../shared/intentArchive.js';

/** The last agent tab's harness, as the texts name it. */
export const harnessNameOf = (terminal) => terminal.harness?.name ?? translate('terminal.agent');

/** Why nothing can be typed: the harness table lacks the AI-DLC command, or detection runs (US-0801 FR4.2, US-0509 FR1.5). */
export function missingCommandReason(terminal) {
  if (harnessCommand(terminal.harness)) return null;
  return terminal.harness ? translate('terminal.noCommand', { harness: harnessNameOf(terminal) }) : translate('terminal.checking');
}

/** The text for a block of the shared rule on the active intent's work (US-0501 FR2.4, US-0509 FR1.3, FR1.4). */
export const blockReason = (terminal, block, activeIntent) =>
  block && translate(`intents.resume.${block}`, { harness: harnessNameOf(terminal), intent: activeIntent?.slug ?? activeIntent?.dirName ?? '' });

/** US-0513 FR1.4: the rule Resume and Archive share, asked of the project's agent tabs as they are now. */
export const workBlockOf = (terminal, activeIntent) =>
  workBlock({
    busy: terminal?.anyBusy?.() ?? terminal?.state('agent') === 'busy',
    asking: terminal?.asking?.() ?? false,
    running: terminal?.running?.() ?? false,
    activeIntent,
    now: Date.now()
  });

/**
 * US-0511 FR0, FR4. `ownSession`: the line goes into the session that runs this intent, so an idle open session is no
 * block (as in PlanChange, US-0509 FR1.3). `working()` asks again at click time, since the tabs change between renders.
 * @returns {{terminal: object|null, command: string|null, missing: string|null, working: () => string|null, reason: string|null}}
 */
export function useAgentAvailability(activeIntent, { ownSession = false } = {}) {
  const terminal = useTerminal();
  if (!terminal) return { terminal: null, command: null, missing: null, working: () => null, reason: null };
  const missing = missingCommandReason(terminal);
  const working = () => {
    const block = workBlockOf(terminal, activeIntent);
    return ownSession && block === 'running' ? null : blockReason(terminal, block, activeIntent);
  };
  return { terminal, command: harnessCommand(terminal.harness), missing, working, reason: missing ?? working() };
}
