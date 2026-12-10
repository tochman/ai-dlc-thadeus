// US-1506 FR1.2–FR1.5, FR2, NFR1: the request a promoted free session places in the agent tab, and the frameworks offered.
// Pure: plain values in, a string or a list out. Only the title, paths and commit subjects go in, never prompt text (NFR1).
import { oneLine, quoted } from './quoted.js';
import { speckitCommand } from './speckitCommands.js';

const MAX_PATHS = 20;
const MAX_COMMITS = 10;

/** US-1506 FR1.4, FR1.5: the first `max` items quoted, then "and N more" for the rest. */
function listOf(items, max) {
  const shown = items.slice(0, max).map(quoted).join(', ');
  return items.length > max ? `${shown} and ${items.length - max} more` : shown;
}

/**
 * US-1506 FR1.2–FR1.5: `/aidlc` (or the harness's `command`) or the harness's Spec Kit specify command, followed by the
 * quoted title, up to 20 changed paths and up to 10 commits (short hash and subject). Null for an unknown framework or a
 * harness without Spec Kit commands.
 * ponytail: speckitCommand keeps its arguments to 1000 characters, so a very long path list can be cut there.
 */
export function promoteText({ framework, harnessId, command = '/aidlc', title, paths = [], commits = [] }) {
  const parts = [`Promote this free session to a structured workflow: ${quoted(title)}.`];
  if (paths.length) parts.push(`Changed files: ${listOf(paths, MAX_PATHS)}.`);
  const lines = commits.map((c) => `${String(c.hash ?? '').slice(0, 7)} ${oneLine(c.subject)}`);
  if (lines.length) parts.push(`Commits: ${listOf(lines, MAX_COMMITS)}.`);
  const body = parts.join(' ');
  if (framework === 'aidlc') return `${command} ${body}`;
  if (framework === 'speckit') return speckitCommand(harnessId, 'specify', body);
  return null;
}

/**
 * US-1506 FR2.1, FR2.2: the installed frameworks, the project's chosen one first, otherwise the one with the newest
 * intent or feature (times in ms, null when there is none). Neither installed gives [].
 */
export function orderFrameworks({ found = {}, chosen = null, newestAidlc = null, newestSpeckit = null } = {}) {
  const list = ['aidlc', 'speckit'].filter((f) => found[f] === true);
  if (list.includes(chosen)) return [chosen, ...list.filter((f) => f !== chosen)];
  const newest = { aidlc: newestAidlc ?? -Infinity, speckit: newestSpeckit ?? -Infinity };
  return list.sort((a, b) => newest[b] - newest[a]);
}
