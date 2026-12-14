// US-1510 FR1.1, FR1.2, FR2.1–FR2.5: whether a free session was meaningful project work. Free flight keeps a session only
// when it changed a project file or made a commit; incidental activity (a question, a read-only look, a rename refused)
// does not. Pure (NFR1): it reads the session summary it is handed and nothing else — no fs, no clock, no prompt text and
// no tool input (NFR2) — and the rule is binary, with no threshold and no setting (FR2.5).

// US-1510 FR2.2: never project work: the app's own record and log folders, and build or dependency output.
const NOT_PROJECT = new Set(['aidlc', '.thadeus', 'node_modules', 'out', 'dist', 'coverage']);

/**
 * US-1510 FR2.2, FR2.3: whether `relativePath` is a project file — a path relative to the project root that does not leave
 * it, and that is not under one of NOT_PROJECT's folders.
 */
export function isProjectFilePath(relativePath) {
  if (typeof relativePath !== 'string') return false;
  const p = relativePath.trim().replace(/\\/g, '/'); // a Windows journal line may carry backslashes
  if (!p || p.startsWith('/') || /^[A-Za-z]:\//.test(p)) return false; // FR2.3: absolute, so outside the root
  const parts = p.split('/').filter((x) => x !== '' && x !== '.');
  if (parts.includes('..')) return false; // FR2.3: a step up leaves the root
  // ponytail: the first folder decides, so a nested node_modules/ is not looked for; a deeper check waits until one occurs.
  return parts.length > 0 && !NOT_PROJECT.has(parts[0]);
}

/** US-1510 FR1.1, FR1.2: a session with any AI-DLC or Spec Kit turn belongs to the framework, as a whole. */
const hasFrameworkTurn = (turns) => turns.some((t) => t?.kind === 'aidlc' || t?.kind === 'speckit');

/** US-1510 FR2.1: at least one commit is project work, whatever the journal wrote down. */
const madeCommit = (session) => (session?.commits?.length ?? 0) > 0;

/** US-1510 FR2.1: the paths the session wrote, from its summary; `changed` is the journal summary's own name for them. */
const changedPathsOf = (session) => [session?.changedFiles, session?.changed].find(Array.isArray) ?? [];

/**
 * US-1510 FR1.1, FR1.2, FR2.1–FR2.5: whether a session stays in the list. Every turn must be free (exclusion is per
 * session, never per turn), and it must have changed at least one project file or made at least one commit. Tool calls
 * alone never qualify (FR2.4). Reads only what the summary already holds (NFR3): turn kinds, changed paths and commits.
 * @param {{turns?: {kind: string}[], changedFiles?: string[], changed?: string[], commits?: unknown[]}} session
 * @returns {boolean}
 */
export function qualifiesFreeSession(session) {
  const turns = Array.isArray(session?.turns) ? session.turns : [];
  if (hasFrameworkTurn(turns)) return false; // FR1.1, FR1.2
  if (madeCommit(session)) return true; // FR2.1
  return changedPathsOf(session).some(isProjectFilePath); // FR2.1–FR2.4
}
