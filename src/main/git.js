// Read-only git for "Uppdatera från GitHub" (US-0502). Only fetch, rev-parse, rev-list, diff, status,
// show, tag --list (US-0603), log -1 (US-0507) and log -p over the epic files (US-0303 FR2.4) run here, with fixed arguments and no shell (FR3.1, NFR1). Anything that changes the
// working tree is typed into the visible shell tab by the renderer instead.
// US-1201 AC-2, AC-3 add remote get-url, for-each-ref and merge-tree --write-tree, which writes objects but never the
// working tree, the index or a ref.
// US-0606/US-0607 add the release planning helpers at the end (worktree, push), which never touch the person's checkout.
// US-1306 adds `log main --first-parent --numstat` and `cat-file --batch`, which only read.
// US-1503 adds `log --format=%H%x09%s a..b` for a free session's commits; US-1505 FR4.3 adds the commit time (`%ct`).
import { runFixed } from './exec.js';
import { readJsonSafe } from './projectAccess.js';
import { t } from '../shared/i18n.js';

const FETCH_TIMEOUT_MS = 30000;
const FALLBACK_REF = 'origin/main';
const AIDLC_PREFIX = 'aidlc/';

/** An argument built from a value (ref, path, space) must not be read as an option. */
function safeArg(value, what) {
  if (typeof value !== 'string' || value === '' || value.startsWith('-') || /[\0\n\r]/.test(value)) {
    throw new Error(t('errors.invalidValue', { what, value: String(value) }));
  }
  return value;
}

const git = (root, args, exec, timeout) => runFixed('git', args, { cwd: root, timeout, exec });

async function gitOrNull(root, args, exec) {
  try {
    return (await git(root, args, exec)).trim();
  } catch {
    return null; // e.g. no upstream configured, or the ref does not exist
  }
}

export function parseRevCount(stdout) {
  const n = Number.parseInt(String(stdout).trim(), 10);
  return Number.isFinite(n) ? n : 0;
}

/** `git status --porcelain` lines, split into aidlc/ and the rest. A rename counts by its new path. */
export function splitPorcelain(stdout) {
  const files = String(stdout)
    .split('\n')
    .filter((l) => l.length > 3)
    .map((l) => l.slice(3).split(' -> ').pop().replace(/^"|"$/g, ''));
  return splitPaths(files);
}

/** { aidlc: paths under aidlc/, other: the rest } */
function splitPaths(files) {
  const underAidlc = files.filter((f) => f.startsWith(AIDLC_PREFIX));
  return { aidlc: underAidlc, other: files.filter((f) => !f.startsWith(AIDLC_PREFIX)) };
}

const lines = (stdout) =>
  String(stdout)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** Remote intents.json entries whose dirName is not in the local index. */
export function diffIntents(local, remote) {
  const known = new Set((Array.isArray(local) ? local : []).map((e) => e?.dirName));
  return (Array.isArray(remote) ? remote : []).filter((e) => e && typeof e.dirName === 'string' && !known.has(e.dirName));
}

export async function isGitRepo(root, { exec } = {}) {
  return (await gitOrNull(root, ['rev-parse', '--is-inside-work-tree'], exec)) === 'true';
}

/** The branch's upstream, else origin/main when it exists, else null. */
async function compareRef(root, exec) {
  const upstream = await gitOrNull(root, ['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], exec);
  if (upstream) return { ref: upstream, tracking: true };
  const main = await gitOrNull(root, ['rev-parse', '--verify', '--quiet', `refs/remotes/${FALLBACK_REF}`], exec);
  return { ref: main ? FALLBACK_REF : null, tracking: false };
}

async function assertCompareRef(root, ref, exec) {
  safeArg(ref, 'ref');
  if ((await compareRef(root, exec)).ref !== ref) throw new Error(t('errors.onlyUpstream', { fallback: FALLBACK_REF, ref }));
}

/**
 * Local status before a fetch (FR3.5). `upstream` is the branch's upstream or the origin/main fallback;
 * `tracking` says which. dirty* are counts of uncommitted paths.
 */
export async function getGitStatus(root, { exec } = {}) {
  if (!(await isGitRepo(root, { exec }))) return { isRepo: false };
  const branch = await gitOrNull(root, ['rev-parse', '--abbrev-ref', 'HEAD'], exec);
  const { ref, tracking } = await compareRef(root, exec);
  let ahead = 0;
  let behind = 0;
  if (ref) {
    const [a, b] = (await git(root, ['rev-list', '--left-right', '--count', `HEAD...${ref}`], exec)).trim().split(/\s+/);
    ahead = parseRevCount(a);
    behind = parseRevCount(b);
  }
  // ponytail: porcelain paths are repo-root relative; a project root below the repo root counts everything as "other".
  const dirty = splitPorcelain(await git(root, ['status', '--porcelain'], exec));
  return { isRepo: true, branch, upstream: ref, tracking, ahead, behind, dirtyAidlc: dirty.aidlc.length, dirtyOther: dirty.other.length };
}

export async function fetchRemote(root, { exec } = {}) {
  await git(root, ['fetch', '--quiet'], exec, FETCH_TIMEOUT_MS);
}

/** Sums added lines in audit shards from `git diff --numstat` output ("added\tremoved\tpath"). */
function countAuditLines(stdout) {
  return lines(stdout)
    .map((l) => l.split('\t'))
    .filter(([, , file]) => file && /\/audit\/[^/]+\.md$/.test(file))
    .reduce((sum, [added]) => sum + parseRevCount(added), 0);
}

/** What is on `ref` and not here, under aidlc/ and elsewhere (FR3.3, FR3.4). */
export async function getRemoteChanges(root, ref, { space = 'default', exec } = {}) {
  await assertCompareRef(root, ref, exec);
  safeArg(space, 'space');
  if (space.includes('/') || space.includes('..')) throw new Error(t('errors.invalidSpace', { space }));
  const range = `HEAD...${ref}`;
  const commits = parseRevCount(await git(root, ['rev-list', '--count', `HEAD..${ref}`, '--', AIDLC_PREFIX], exec));
  const files = splitPaths(lines(await git(root, ['diff', '--name-only', '--relative', range], exec)));
  const auditLines = countAuditLines(await git(root, ['diff', '--numstat', '--relative', range, '--', AIDLC_PREFIX], exec));

  const indexPath = `aidlc/spaces/${space}/intents/intents.json`;
  let newIntents = [];
  const remoteIndex = await gitOrNull(root, ['show', `${ref}:./${indexPath}`], exec);
  if (remoteIndex) {
    try {
      const local = await readJsonSafe(root, indexPath);
      newIntents = diffIntents(local.ok ? local.value : [], JSON.parse(remoteIndex));
    } catch (err) {
      console.warn(`Fjärrens ${indexPath} kunde inte tolkas:`, err.message);
    }
  }
  return { ref, aidlcCommits: commits, aidlcFiles: files.aidlc, otherFiles: files.other, auditLines, newIntents };
}

/** A file under aidlc/ as it is on `ref`, read from git objects without touching the working tree (FR3.4). */
export async function showRemoteFile(root, ref, rel, { exec } = {}) {
  safeArg(rel, t('errors.pathWord'));
  if (!rel.startsWith(AIDLC_PREFIX) || rel.split('/').includes('..')) throw new Error(t('errors.onlyAidlcFiles', { rel }));
  await assertCompareRef(root, ref, exec);
  return git(root, ['show', `${ref}:./${rel}`], exec);
}

/**
 * US-0603 FR3.2, NFR2: the project's `v*` tags with their dates, from one local git command (no network).
 * No git, no repository or no tags gives [].
 * @returns {Promise<{name: string, date: string|null}[]>}
 */
export async function listReleaseTags(root, { exec } = {}) {
  try {
    const out = await git(root, ['tag', '--list', 'v*', '--format=%(refname:short)%09%(creatordate:short)'], exec);
    return lines(out).map((l) => {
      const [name, date] = l.split('\t');
      return { name, date: date || null };
    });
  } catch (err) {
    console.info('git tag gick inte, releaser visas utan taggar:', err.message);
    return [];
  }
}

// ponytail: the whole `log -p` is read into memory (about 0.5 MB today); stream it if the epic history passes 32 MB.
const HISTORY_MAX_BUFFER = 32 * 1024 * 1024;

/**
 * US-0303 FR2.4, NFR4: the history of the epic files in `featuresDir` on the checked-out branch's first-parent line,
 * oldest first, as `git log -p --unified=0` text for parseMarkerHistory. One fixed git command, no shell; the folder is a
 * root-relative path through safeArg. Git missing or failing gives null, so the view can name it as a missing source.
 * @returns {Promise<string|null>}
 */
export async function storyMarkerHistory(root, featuresDir, { exec } = {}) {
  safeArg(featuresDir, t('errors.pathWord'));
  if (featuresDir.startsWith('/') || featuresDir.split(/[\\/]/).includes('..')) throw new Error(t('errors.invalidValue', { what: 'path', value: featuresDir }));
  const args = ['log', '--first-parent', '--reverse', '--format=%x00%H%x09%cI', '-p', '--unified=0', '--', featuresDir];
  try {
    return await runFixed('git', args, { cwd: root, exec, maxBuffer: HISTORY_MAX_BUFFER });
  } catch (err) {
    console.info('git log gick inte, storyhistoriken saknas:', err.message);
    return null;
  }
}

/**
 * US-1306 FR2: the first-parent history of local `main` with numstat, one commit per NUL-led block, for parseMergedPrs.
 * US-1307 FR1.2: each head carries the author's e-mail and name before the subject.
 * One fixed git command, no shell, no network. Failing git gives null and a log line.
 * @returns {Promise<string|null>}
 */
export async function mergedPrLog(root, { exec } = {}) {
  try {
    const args = ['log', 'main', '--first-parent', '--numstat', '--format=%x00%H%x09%cI%x09%ae%x09%an%x09%s'];
    return await runFixed('git', args, { cwd: root, exec, maxBuffer: HISTORY_MAX_BUFFER });
  } catch (err) {
    console.info('git log över main gick inte, AI-andelen saknar PR:er:', err.message);
    return null;
  }
}

/**
 * US-1503 FR3, FR3.2: the commits made between two HEADs, `[{hash, subject, time}]`. No git runs when the HEAD did not
 * change or a side is missing; failing git or a head that looks like an option gives [] and a log line.
 * US-1505 FR4.3: `time` is the commit time (`%ct`) in ms, or null when git gives no number.
 */
export async function commitsBetween(root, from, to, { exec } = {}) {
  if (!from || !to || from === to) return [];
  try {
    const out = await git(root, ['log', '--format=%H%x09%ct%x09%s', `${safeArg(from, 'ref')}..${safeArg(to, 'ref')}`], exec);
    return String(out)
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        const [hash, ct, ...subject] = l.split('\t');
        return { hash, subject: subject.join('\t'), time: /^\d+$/.test(ct ?? '') ? Number(ct) * 1000 : null };
      });
  } catch (err) {
    console.info(`[free flight] no commits for ${from}..${to}: ${err.message}`);
    return [];
  }
}

/** US-1307 FR2.1: this clone's `git config user.email` for "Me"; none set, or failing git, gives null. */
export async function userEmail(root, { exec } = {}) {
  try {
    return (await runFixed('git', ['config', 'user.email'], { cwd: root, exec })).trim() || null;
  } catch {
    return null;
  }
}

/**
 * US-1306 FR4, NFR3: the `<sha>:<path>` blobs in one `git cat-file --batch` process, names on stdin. A name with a line
 * break would split into two requests, so it is refused. No names gives '' without git; failing git gives null.
 * @returns {Promise<string|null>}
 */
export async function catFileBatch(root, specs, { exec } = {}) {
  if (specs.some((s) => typeof s !== 'string' || /[\0\n\r]/.test(s))) throw new Error(t('errors.invalidValue', { what: 'blob', value: String(specs) }));
  if (!specs.length) return '';
  try {
    return await runFixed('git', ['cat-file', '--batch'], { cwd: root, exec, input: `${specs.join('\n')}\n`, maxBuffer: HISTORY_MAX_BUFFER });
  } catch (err) {
    console.info('git cat-file gick inte, AI-andelen saknar filinnehåll:', err.message);
    return null;
  }
}

/** US-0507 FR2.2, NFR2: the subject of the last commit on the branch checked out in `cwd`; null when git cannot say. */
export async function lastCommitSubject(cwd, { exec } = {}) {
  return (await gitOrNull(cwd, ['log', '-1', '--format=%s'], exec)) || null;
}

/** US-1201 AC-1: the address of the `origin` remote, or null without one. */
export async function originUrl(root, { exec } = {}) {
  return (await gitOrNull(root, ['remote', 'get-url', 'origin'], exec)) || null;
}

/** US-1201 AC-2: how many commits HEAD is behind `base`; null when `base` is not here (not fetched, or no remote). */
export async function behindCount(root, base = FALLBACK_REF, { exec } = {}) {
  safeArg(base, 'ref');
  const out = await gitOrNull(root, ['rev-list', '--count', `HEAD..${base}`], exec);
  return out === null ? null : parseRevCount(out);
}

/** US-1201 AC-2: the repository-relative files `ref` changes since it left `base`, as a pull request shows them. */
export async function changedFiles(root, ref = 'HEAD', base = FALLBACK_REF, { exec } = {}) {
  safeArg(ref, 'ref');
  safeArg(base, 'ref');
  return lines(await git(root, ['diff', '--name-only', `${base}...${ref}`], exec));
}

/**
 * US-1201 AC-2: the files that would conflict if `theirs` were merged into `ours`, from `git merge-tree --write-tree`
 * (git 2.38+). It writes tree objects only: the working tree, the index and every ref stay as they are.
 * Exit 1 is git's "conflicts" answer; any other failure (a missing ref, an old git) throws.
 */
export async function predictConflicts(root, ours, theirs, { exec } = {}) {
  const args = ['merge-tree', '--write-tree', '--name-only', '--no-messages', safeArg(ours, 'ref'), safeArg(theirs, 'ref')];
  try {
    await git(root, args, exec);
    return [];
  } catch (err) {
    if (err.code !== 1 || !err.stdout) throw err;
    return [...new Set(lines(err.stdout).slice(1))]; // the first line is the merged tree's id
  }
}

const STORY = /US-\d{4}/i;

/** US-1201 AC-3: origin's story branches (a story id in the name) with commits that are not in `base`. */
export async function remoteStoryBranches(root, base = FALLBACK_REF, { exec } = {}) {
  safeArg(base, 'ref');
  const refs = lines(await git(root, ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin'], exec));
  const rows = await Promise.all(
    refs
      .filter((ref) => ref !== base && !ref.startsWith('-') && STORY.test(ref))
      .map(async (branch) => ({
        branch,
        story: branch.match(STORY)[0].toUpperCase(),
        ahead: parseRevCount(await gitOrNull(root, ['rev-list', '--count', `${base}..${branch}`], exec))
      }))
  );
  return rows.filter((r) => r.ahead > 0);
}

// US-0606 FR2, US-0607 FR3: the release planning commits. These change refs and worktrees, never the person's
// checkout: a worktree is added under the app's own data folder and removed again.

/** US-0606 FR2.1: the branch checked out in `cwd`, or null on a detached HEAD or without a repository. */
export async function currentBranch(cwd, { exec } = {}) {
  return gitOrNull(cwd, ['symbolic-ref', '--quiet', '--short', 'HEAD'], exec);
}

/** US-0606 FR2.1: a worktree at `dir`, on `branch` (created at `base` when given), or detached at `base`. */
export async function worktreeAdd(root, dir, { branch, base, detach = false }, { exec } = {}) {
  const args = ['worktree', 'add', '--quiet'];
  if (detach) args.push('--detach', safeArg(dir, 'path'), safeArg(base, 'ref'));
  else if (base) args.push('--no-track', '-b', safeArg(branch, 'ref'), safeArg(dir, 'path'), safeArg(base, 'ref'));
  else args.push(safeArg(dir, 'path'), safeArg(branch, 'ref'));
  await git(root, args, exec);
}

/** US-0606 FR2.1: removes the worktree at `dir`, with whatever it holds; its commits stay on their branch. */
export async function worktreeRemove(root, dir, { exec } = {}) {
  await git(root, ['worktree', 'remove', '--force', safeArg(dir, 'path')], exec);
}

/** US-0607 FR3.2, FR3.3: pushes `ref` in `cwd` to origin's branch `target`. */
export async function pushRef(cwd, ref, target, { exec } = {}) {
  await git(cwd, ['push', '--quiet', 'origin', `${safeArg(ref, 'ref')}:refs/heads/${safeArg(target, 'ref')}`], exec, FETCH_TIMEOUT_MS);
}

/** Files with unresolved conflicts after a pull, rebase or merge (FR3.8). */
export async function listConflicts(root, { exec } = {}) {
  return lines(await git(root, ['diff', '--name-only', '--relative', '--diff-filter=U'], exec));
}
