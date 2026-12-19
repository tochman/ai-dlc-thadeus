// US-1510 FR1.1, FR1.2, FR2.1–FR2.5: whether a free session was meaningful project work. Free flight keeps a session only
// when it changed a project file or made a commit; incidental activity (a question, a read-only look, a rename refused)
// does not. Pure (NFR1): it reads the session summary it is handed and nothing else — no fs, no clock, no prompt text and
// no tool input (NFR2) — and the rule is binary, with no threshold and no setting (FR2.5).
// US-0098 FR1.1, FR1.2: the facts are per turn now, and a mixed session shows when most of its changes are free work.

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

const projectPaths = (turn) => (Array.isArray(turn?.paths) ? turn.paths.filter(isProjectFilePath) : []);
const commitCount = (turn) => (Array.isArray(turn?.commits) ? turn.commits.length : 0);

/**
 * US-0098 FR1.1, US-1510 FR2.1–FR2.4: whether one turn did project work: it changed a project file, made a commit, or
 * ran a shell command on the known write list (`writesProject`). Questions, reads and read-only commands do not count.
 * @param {{paths?: string[], commits?: unknown[], writesProject?: boolean}} turn
 */
export function turnDidProjectWork(turn) {
  return projectPaths(turn).length > 0 || commitCount(turn) > 0 || turn?.writesProject === true;
}

/**
 * US-0098 FR1.1, FR1.2, US-1510 FR2.1–FR2.5: whether a session shows in Free flight. Its free turns must have done
 * project work, and more than half of its changed files and commits must come from free turns; framework turns no longer
 * refuse it on their own. A session whose changes are all `writesProject` (no file, no commit) shows on that alone.
 * ponytail: a file changed in a free and a framework turn counts once for each; per-file ownership if that ever skews it.
 * @param {{turns?: {kind: string, paths?: string[], commits?: unknown[], writesProject?: boolean}[]}} session
 * @returns {boolean}
 */
export function qualifiesFreeSession(session) {
  const turns = Array.isArray(session?.turns) ? session.turns : [];
  const free = turns.filter((t) => t?.kind === 'free');
  if (!free.some(turnDidProjectWork)) return false;
  const units = (list) => list.reduce((n, t) => n + projectPaths(t).length + commitCount(t), 0);
  const all = units(turns);
  return all === 0 || units(free) * 2 > all;
}
