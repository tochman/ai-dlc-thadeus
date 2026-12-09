// Release planning is committed and pushed without disturbing the work (EPIC-06 US-0606 FR2, US-0607 FR1.3, FR3,
// US-0608). Every planning change is in the local record (planningRecord.js) before it is in a file, and stays there
// until it is on the target (`origin/main`, or origin's docs branch when `main` is protected): release-list actions,
// editor saves and writes the docs watcher sees. When the checkout is on the target branch the files are written and
// committed there; on any other branch the checkout keeps only the story's own blocks, and every other change is
// committed in a temporary worktree on the app's own branch `dash/planning`. A cycle records what is new, applies lost
// changes again (a conflict keeps both versions), commits once 30 seconds after the last change, rebases the app's
// commits onto origin and pushes them; on a protected `main` it opens and squash-merges the pull request with `gh`. Git
// and gh run without a shell (US-0607 NFR3, US-0608 NFR2).
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { runFixed } from './exec.js';
import { openRoot, readText, resolveInRoot } from './projectAccess.js';
import { writeAtomic } from './fileWrite.js';
import { loadFeatures, plansDir } from './features.js';
import { applyChange, splitChange, storyBlocks, storyIdsIn } from './parsers/features.js';
import { createRelease, deleteRelease, setStoryRelease } from './releases.js';
import { currentBranch, listReleaseTags, originUrl, pushRef, worktreeAdd, worktreeRemove } from './git.js';
import {
  addAction,
  addContent,
  markCommitted,
  markConflict,
  markPushed,
  markWaiting,
  readRecord,
  removeActions,
  resolveEntry,
  setProtectedMain,
  validDocFile
} from './planningRecord.js';
import { t } from '../shared/i18n.js';

const posix = path.posix;
// ponytail: a fixed branch name and a fixed `main`; make both settings if a project's trunk is named otherwise.
const BRANCH = 'dash/planning';
export const MAIN = 'main';
const AGENT_SUBJECT = 'docs: update the feature docs';
const GIT_TIMEOUT_MS = 30000;
const WINDOW_MS = 30000; // US-0608 FR6.1: one commit per burst, this long after its last change

const git = (cwd, args, ctx) => runFixed('git', args, { cwd, exec: ctx.exec, timeout: GIT_TIMEOUT_MS });
async function gitOk(cwd, args, ctx) {
  try {
    await git(cwd, args, ctx);
    return true;
  } catch {
    return false; // a ref that does not exist, or a step that may fail
  }
}
const lines = (out) =>
  String(out)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
/** git's own words: execFile's message is "Command failed: <command>" and then stderr. */
const reasonOf = (err) => {
  const message = String(err?.message ?? err);
  return message.split('\n').slice(1).join('\n').trim() || message;
};
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const hashOf = (text) => (text === null ? null : sha256(text));
const windowOf = (ctx) => ctx.windowMs ?? WINDOW_MS;

/** US-0606 FR2.5: the feature-doc paths the app commits, beside the overview: it, the epic folder and the plans folder. */
const docPaths = (featuresPath) => [featuresPath, posix.join(posix.dirname(featuresPath), 'features'), plansDir(featuresPath)];
const underDocs = (featuresPath, file) => validDocFile(file) && docPaths(featuresPath).some((p) => file === p || file.startsWith(`${p}/`));

async function readOrNull(root, rel) {
  try {
    return await readText(root, rel);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

/** A checked doc path written atomically, its folder made when missing; the folder is resolved so a symlink out is refused. */
async function writeDoc(root, rel, text) {
  await fs.mkdir(path.join(root, posix.dirname(rel)), { recursive: true }); // rel is checked: relative, no `..`
  await writeAtomic(path.join(await resolveInRoot(root, posix.dirname(rel)), posix.basename(rel)), Buffer.from(text, 'utf8'));
}

/** A file as it is on `ref`, or null when it is not there (or there is no ref). */
export async function showAt(ctx, ref, file) {
  if (!ref) return null;
  try {
    return await git(ctx.root, ['show', `${ref}:./${file}`], ctx);
  } catch {
    return null;
  }
}

/** US-0036 FR2.1: a folder's entries on `ref` as `{name, isDir}` (as listDir gives them); [] when it is not there. */
export async function listAt(ctx, ref, dir) {
  const out = await git(ctx.root, ['ls-tree', ref, '--', `${dir}/`], ctx).catch(() => '');
  return lines(out).map((l) => {
    const [meta, file] = l.split('\t');
    return { name: posix.basename(file), isDir: meta.split(' ')[1] === 'tree' };
  });
}

// US-0608 D2, D3: per file, the hashes the app's own writes went through, newest last.
// ponytail: in memory only; after a restart the app's uncommitted writes are recorded once more as content, which
// replays as no change.
const trails = new Map();
const trailOf = (root, file) => trails.get(`${root}\0${file}`);

/** US-0608 FR2.1 (D2): the app wrote `file` from `from` to `to` (hashes; null: no file). */
export function noteAppWrite(root, file, from, to) {
  if (from === to) return;
  const trail = trailOf(root, file);
  trails.set(`${root}\0${file}`, [...(trail?.at(-1) === from ? trail : [from]), to].slice(-20));
}
/** US-0608 FR1.1 (D3): `given` was read before the app's own writes brought the file to `now`. */
const replacedByApp = (root, file, given, now) => trailOf(root, file)?.at(-1) === now && trailOf(root, file).includes(given);

/** The feature docs' hashes by file, to tell what an operation changed. */
async function docHashes(root, featuresPath) {
  const f = await loadFeatures(root, featuresPath);
  const map = new Map();
  if (!f.available) return map;
  map.set(featuresPath, f.overviewHash);
  for (const e of f.epics) if (e.file) map.set(e.file, e.hash);
  for (const p of f.plans) map.set(p.file, p.hash);
  return map;
}

async function freshHashes(root, featuresPath, storyId) {
  const f = await loadFeatures(root, featuresPath);
  const epic = f.available ? f.epics.find((e) => e.parsed?.stories.some((s) => s.id === storyId)) : null;
  return { epicHash: epic?.hash, overviewHash: f.overviewHash, epicFile: epic?.file };
}

/** US-0608 FR1.1: a hash the renderer read before one of the app's own writes counts as read now (the cause of US-0608 AC1). */
const ownHashes = (root, featuresPath, given, fresh) => ({
  epicHash: fresh.epicFile && replacedByApp(root, fresh.epicFile, given.epicHash, fresh.epicHash) ? fresh.epicHash : given.epicHash,
  overviewHash: replacedByApp(root, featuresPath, given.overviewHash, fresh.overviewHash) ? fresh.overviewHash : given.overviewHash
});

async function runAction(root, action, { featuresPath, tags, hashes }) {
  if (action.kind === 'setRelease') {
    for (const [i, storyId] of action.storyIds.entries()) {
      const fresh = await freshHashes(root, featuresPath, storyId);
      const given = i === 0 && hashes ? ownHashes(root, featuresPath, hashes, fresh) : fresh;
      const res = await setStoryRelease(root, featuresPath, { storyId, version: action.version, epicHash: given.epicHash, overviewHash: given.overviewHash });
      if (res.conflict) return { conflict: res.conflict };
    }
    return {};
  }
  const plan = (await loadFeatures(root, featuresPath)).plans?.find((p) => p.version === action.version);
  if (action.kind === 'createRelease' && !plan) await createRelease(root, featuresPath, action.version, tags);
  if (action.kind === 'deleteRelease' && plan) {
    const hash = !hashes?.hash || replacedByApp(root, plan.file, hashes.hash, plan.hash) ? plan.hash : hashes.hash;
    const res = await deleteRelease(root, featuresPath, { version: action.version, hash }, tags);
    if (res.conflict) return { conflict: res.conflict };
  }
  return {};
}

/**
 * US-0607 FR1.3: runs one recorded action's operation in `root` (the checkout or a worktree). An operation that is
 * already applied changes nothing, so it is safe to run again. `hashes` (as the renderer read them) guard the first
 * story against a file changed outside the app; the app's own writes since then do not count (US-0608 FR1.1).
 * @returns {Promise<{changed: boolean} | {conflict: string}>}
 */
export async function applyAction(root, action, { featuresPath, tags = [], hashes = null }) {
  const before = await docHashes(root, featuresPath);
  const res = await runAction(root, action, { featuresPath, tags, hashes });
  const after = await docHashes(root, featuresPath);
  const files = [...new Set([...before.keys(), ...after.keys()])].filter((f) => before.get(f) !== after.get(f));
  for (const f of files) noteAppWrite(root, f, before.get(f) ?? null, after.get(f) ?? null); // a partial write too
  return res.conflict ? res : { changed: files.length > 0, files };
}

// US-0610 FR1.2: an entry is open (shown over the base, until the base holds it) while pending, committed or pushed.
const OPEN = ['pending', 'committed', 'pushed'];
const openEntries = (record) => record.actions.filter((a) => OPEN.includes(a.state) && a.kind !== 'thadeus');

// US-0610 FR1.2, FR1.5: per project, the record layer last built: the key (base commit and open entries) it was built
// for, and the doc files the open entries change on that base (text, or null: removed). The record is on disk, so the
// layer is the same after a restart; this map only saves rebuilding it on every read.
const layers = new Map();

/** The feature docs on `ref`, by root-relative path: the overview and the Markdown files in the epic and plans folders. */
async function docsAt(ctx, ref) {
  const [overview, ...dirs] = docPaths(ctx.featuresPath);
  const docs = new Map([[overview, await showAt(ctx, ref, overview)]]);
  for (const dir of dirs) {
    for (const e of await listAt(ctx, ref, dir))
      if (!e.isDir && e.name.endsWith('.md')) docs.set(`${dir}/${e.name}`, await showAt(ctx, ref, `${dir}/${e.name}`));
  }
  return docs;
}

/**
 * US-0610 FR1.2: the files the open entries change on `ref`. The docs on `ref` are written to a scratch folder and every
 * open entry is applied there, as the replay applies it (replayIn): a content entry made on another base, or an action
 * that clashes, is left out. Built again only when the base commit or the open entries change.
 * ponytail: one scratch folder per project and a git show per doc file per rebuild; read the docs with one `git archive` if
 * that shows in perf:check.
 */
async function layerOf(ctx, ref) {
  const open = openEntries(await readRecord(ctx.userData, ctx.root));
  if (!open.length || !ref) return new Map();
  const commit = (await git(ctx.root, ['rev-parse', '--verify', '--quiet', ref], ctx).catch(() => '')).trim();
  const key = `${commit}\0${JSON.stringify(open)}`;
  const known = () => (layers.get(ctx.root)?.key === key ? layers.get(ctx.root).files : null);
  return (
    known() ??
    serial(`layer\0${ctx.root}`, async () => {
      if (known()) return known();
      const dir = path.join(ctx.userData, 'planning', `read-${createHash('sha1').update(String(ctx.root)).digest('hex').slice(0, 12)}`);
      await fs.rm(dir, { recursive: true, force: true });
      await fs.mkdir(dir, { recursive: true });
      try {
        const root = await openRoot(dir);
        const base = await docsAt(ctx, ref);
        for (const [file, text] of base) if (text !== null) await writeDoc(root, file, text);
        await replayIn(root, ctx, open, await listReleaseTags(ctx.root, { exec: ctx.exec }));
        const files = new Map();
        for (const file of new Set([...base.keys(), ...(await docsIn(root, ctx.featuresPath))])) {
          const now = await readOrNull(root, file);
          if (now !== (base.get(file) ?? null)) files.set(file, now);
        }
        layers.set(ctx.root, { key, files });
        return files;
      } finally {
        await fs.rm(dir, { recursive: true, force: true });
      }
    })
  );
}

/** The Markdown files in the epic and plans folders of a scratch folder. */
async function docsIn(root, featuresPath) {
  const [, ...dirs] = docPaths(featuresPath);
  const files = [];
  for (const d of dirs) {
    const names = await fs.readdir(path.join(root, d)).catch(() => []);
    files.push(...names.filter((n) => n.endsWith('.md')).map((n) => `${d}/${n}`));
  }
  return files;
}

/** US-0610 FR1.2: `file` as the open record entries leave it on `ref` (null: removed), else `baseText`. */
export async function recordText(ctx, ref, file, baseText) {
  const layer = await layerOf(ctx, ref);
  return layer.has(file) ? layer.get(file) : baseText;
}

/** US-0610 FR1.2: `dir`'s entries on `ref` with the files the open record entries add, and without those they remove. */
export async function recordList(ctx, ref, dir, entries) {
  const own = [...(await layerOf(ctx, ref))].filter(([f]) => posix.dirname(f) === dir);
  const gone = new Set(own.filter(([, text]) => text === null).map(([f]) => posix.basename(f)));
  const added = own.filter(([f, text]) => text !== null && !entries.some((e) => e.name === posix.basename(f)));
  return [...entries.filter((e) => !gone.has(e.name)), ...added.map(([f]) => ({ name: posix.basename(f), isDir: false }))];
}

/** US-0608 FR4.1, FR5.2: a content entry written again where its file has a base it knows; another text is a conflict. */
async function applyContent(cwd, ctx, entry) {
  if (!underDocs(ctx.featuresPath, entry.file)) return { changed: false };
  const now = await readOrNull(cwd, entry.file);
  if (now === entry.content) return { changed: false };
  if (![entry.baseHash, ...(entry.earlier ?? [])].includes(hashOf(now))) return { conflict: true };
  await writeDoc(cwd, entry.file, entry.content);
  noteAppWrite(cwd, entry.file, hashOf(now), sha256(entry.content));
  return { changed: true };
}

/**
 * Every entry again in `cwd`: file contents first (they hold the actions' writes made before them), then actions.
 * US-0055 FR1: `failed` holds `{id, reason}` for an action that threw (its message) or clashed (the file it clashed in).
 */
async function replayIn(cwd, ctx, entries, tags) {
  const changed = [];
  const conflicts = [];
  const failed = [];
  const ordered = [...entries.filter((e) => e.kind === 'content'), ...entries.filter((e) => e.kind !== 'content')];
  for (const e of ordered) {
    let res;
    try {
      res = e.kind === 'content' ? await applyContent(cwd, ctx, e) : await applyAction(cwd, e, { featuresPath: ctx.featuresPath, tags });
    } catch (err) {
      console.warn(`Planeringsändringen ${e.kind} ${e.version ?? e.file} kunde inte göras igen:`, err.message);
      failed.push({ id: e.id, reason: err.message });
      continue;
    }
    if (res.conflict && e.kind === 'content') conflicts.push(e.id);
    else if (res.conflict) {
      console.warn(`Planeringsåtgärden ${e.kind} ${e.version} krockar med ${res.conflict}; den görs vid nästa cykel.`);
      failed.push({ id: e.id, reason: res.conflict });
    } else if (res.changed) changed.push(e);
  }
  return { changed, conflicts, failed };
}

/** US-0033 AC4: ids joined by ", ", cut after five with "and N more". */
const idList = (ids) => (ids.length > 5 ? `${ids.slice(0, 5).join(', ')} and ${ids.length - 5} more` : ids.join(', '));

/**
 * US-0606 FR2.3, US-0608 FR6.2: `docs: plan US-XXXX[, …] for vX.Y.Z` per release and `update US-XXXX[, …]` for edits, joined
 * by "; ". US-0033 AC2, AC4: edits name the stories their changes are about (`named`), and each list stops after five.
 */
export function subjectOf(entries) {
  const planned = new Map(); // US-0059 FR2.1: a Set per release (and one for take-outs), so a story is named once
  const OUT = '';
  const parts = [];
  for (const a of entries.filter((e) => e.kind !== 'content')) {
    if (a.kind === 'setRelease') {
      const key = a.version || OUT;
      if (!planned.has(key)) {
        parts.push(key);
        planned.set(key, new Set());
      }
      a.storyIds.forEach((id) => planned.get(key).add(id));
    } else parts.push(a.kind === 'createRelease' ? `plan ${a.version}` : `remove the plan for ${a.version}`);
  }
  const edits = entries.filter((e) => e.kind === 'content');
  const edited = [...new Set(edits.flatMap((e) => e.storyIds))];
  if (edited.length) parts.push(`update ${idList(edited)}`);
  else if (edits.length) parts.push('update the feature docs');
  if (!parts.length) return AGENT_SUBJECT;
  const named = (p) => (p === OUT ? `take ${idList([...planned.get(p)])} out of their release` : `plan ${idList([...planned.get(p)])} for ${p}`);
  return `docs: ${parts.map((p) => (planned.has(p) ? named(p) : p)).join('; ')}`;
}

/** `git status --porcelain -z` paths; the second path of a rename or copy is skipped. */
function porcelainFiles(out) {
  const entries = String(out).split('\0');
  const files = [];
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].length < 4) continue;
    files.push(entries[i].slice(3));
    if (entries[i][0] === 'R' || entries[i][0] === 'C') i++;
  }
  return files;
}

/** The changed feature-doc files in `cwd`; `--no-optional-locks` so a look never rewrites the index (US-0606 NFR1). */
const changedDocs = async (cwd, ctx) =>
  porcelainFiles(await git(cwd, ['--no-optional-locks', 'status', '--porcelain', '-z', '--untracked-files=all', '--', ...docPaths(ctx.featuresPath)], ctx));

/**
 * US-0056 FR1: a merge, rebase, cherry-pick or revert is in progress in `cwd` (git's own state files; `--git-path`
 * finds them in a linked worktree too).
 */
async function inMerge(cwd, ctx) {
  const names = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply'];
  const paths = lines(await git(cwd, ['rev-parse', ...names.flatMap((n) => ['--git-path', n])], ctx));
  for (const p of paths) if (await fs.stat(path.resolve(cwd, p)).catch(() => null)) return true;
  return false;
}

/**
 * US-0056 FR2: a line git writes around a conflict: starting with `<<<<<<<` or `>>>>>>>`, or exactly `=======`.
 * ponytail: a setext heading underlined with exactly seven `=` counts too; read the index's unmerged entries if that bites.
 */
const hasMarkers = (text) => /^(?:<{7}|>{7}|={7}\r?$)/m.test(text);

/** US-0606 FR2.2, FR2.5, FR4.2: commits every changed feature-doc file in `cwd`, and nothing else; US-0056 FR2: none with conflict markers. */
async function commitIn(cwd, ctx, subject) {
  const files = await changedDocs(cwd, ctx);
  const marked = [];
  for (const f of files) if (hasMarkers((await readOrNull(cwd, f)) ?? '')) marked.push(f);
  if (marked.length) return { committed: false, error: { kind: 'markers', files: marked } };
  return files.length ? commitFiles(cwd, ctx, files, subject) : { committed: false };
}

/**
 * US-0606 FR4.2, US-0513 FR5.1, FR5.5: commits exactly `files` (relative to `cwd`); other staged work stays staged. A
 * refused commit (a hook) gives the reason and the files, and unstages them again, so the change stays as it was in the
 * working tree.
 */
export async function commitFiles(cwd, ctx, files, subject) {
  try {
    await git(cwd, ['add', '-A', '--', ...files], ctx);
    await git(cwd, ['commit', '--quiet', '-m', subject, '--', ...files], ctx);
    return { committed: true };
  } catch (err) {
    await gitOk(cwd, ['reset', '--quiet', '--', ...files], ctx);
    return { committed: false, error: { kind: 'commit', reason: reasonOf(err), files } };
  }
}

const refExists = (ctx, ref) => gitOk(ctx.root, ['rev-parse', '--verify', '--quiet', ref], ctx);

async function firstRef(ctx, refs) {
  for (const [full, short] of refs) if (await refExists(ctx, full)) return short;
  return null;
}

/** US-0607 FR3.2: origin's target branch, else origin's main (a docs branch not pushed yet), else null. */
export const remoteBase = (ctx, target) =>
  firstRef(ctx, [
    [`refs/remotes/origin/${target}`, `origin/${target}`],
    [`refs/remotes/origin/${MAIN}`, `origin/${MAIN}`]
  ]);

/** The target as the app knows it: origin's, else the local target or main (without a remote). */
const targetRef = async (ctx, target) =>
  (await remoteBase(ctx, target)) ??
  (await firstRef(ctx, [
    [`refs/heads/${target}`, target],
    [`refs/heads/${MAIN}`, MAIN]
  ]));

/** US-0606 FR2.1, US-0607 FR3.3: `main`, or the docs branch (checked against git's ref rules, NFR3) once `main` is protected. */
export async function targetOf(ctx, record) {
  if (!record.protectedMain) return MAIN;
  const branch = ctx.planningBranch || 'docs/planning';
  if (branch === MAIN || branch.startsWith('-') || !(await gitOk(ctx.root, ['check-ref-format', '--branch', branch], ctx))) {
    throw new Error(t('errors.invalidValue', { what: 'branch', value: branch }));
  }
  return branch;
}

/** Where changes go now: the target, and whether it is checked out here. */
async function placeOf(ctx, record) {
  const target = await targetOf(ctx, record);
  const branch = await currentBranch(ctx.root, { exec: ctx.exec });
  return { target, branch, inPlace: branch === target };
}

/**
 * US-0036 FR2.1, FR2.5: where the planning views read from. On the target the checkout (`inPlace`); elsewhere `ref`:
 * origin's target, else origin's main, else the local target or main, and `remote` says whether it is origin's.
 * @returns {Promise<{inPlace: boolean, branch: string|null, ref: string|null, remote: boolean}>}
 */
export async function planningSource(ctx) {
  const place = await placeOf(ctx, await readRecord(ctx.userData, ctx.root));
  const ref = await targetRef(ctx, place.target);
  return { inPlace: place.inPlace, branch: place.branch, ref, remote: Boolean(ref?.startsWith('origin/')) };
}

/** US-0606 FR2.1: runs `fn` in a temporary worktree under the app's data folder, removed again whatever happens. */
export async function withWorktree(ctx, spec, fn) {
  const dir = path.join(ctx.userData, 'planning', `wt-${createHash('sha1').update(String(ctx.root)).digest('hex').slice(0, 12)}`);
  await fs.rm(dir, { recursive: true, force: true }); // left over from a crash
  await git(ctx.root, ['worktree', 'prune'], ctx);
  await fs.mkdir(path.dirname(dir), { recursive: true });
  await worktreeAdd(ctx.root, dir, spec, { exec: ctx.exec });
  try {
    return await fn(await openRoot(dir));
  } finally {
    await worktreeRemove(ctx.root, dir, { exec: ctx.exec }).catch((err) => console.warn('Planeringens worktree kunde inte tas bort:', err.message));
  }
}

/** The app's branch as it is, or new at the target. */
async function planningSpec(ctx, target) {
  if (await refExists(ctx, `refs/heads/${BRANCH}`)) return { branch: BRANCH };
  const base = await targetRef(ctx, target);
  if (!base) throw new Error(t('errors.invalidValue', { what: 'ref', value: MAIN }));
  return { branch: BRANCH, base };
}

// ponytail: one operation at a time per project, in this process; a second app instance could interleave.
const chains = new Map();
export function serial(key, fn) {
  const run = (chains.get(key) ?? Promise.resolve()).then(fn);
  chains.set(
    key,
    run.catch(() => {})
  ); // a failure reaches its caller and does not block the next operation
  return run;
}

// US-0608 FR6.1 (D6): per project, the commit waits until 30 s after the last change; the push still follows the scheduler.
const commitTimers = new Map();
function scheduleCommit(ctx) {
  if (!windowOf(ctx)) return; // 0: the next cycle commits at once
  clearTimeout(commitTimers.get(ctx.root));
  const timer = setTimeout(() => {
    commitTimers.delete(ctx.root);
    serial(ctx.root, () => replayStep(ctx))
      .then((res) => ctx.onCommitted?.(res))
      .catch((err) => console.warn('Planeringens commit misslyckades:', err.message));
  }, windowOf(ctx));
  timer.unref?.();
  commitTimers.set(ctx.root, timer);
}

/** US-0608 FR3.1: the story branch's own stories: the id in its name, and every id the active intent's description names. */
export const ownStories = (ctx, branch) => [...new Set([...storyIdsIn(branch), ...(ctx.ownStoryIds ?? [])])];
const contentOf = (record, file) => record.actions.find((a) => a.kind === 'content' && a.file === file);

/** US-0608 FR2.1: on the target, a changed file not yet in the record is kept whole, against HEAD (and the app's last write). */
async function recordOnTarget(ctx, record, file, work, { base, by }) {
  const hash = sha256(work);
  const known = contentOf(record, file);
  if (trailOf(ctx.root, file)?.at(-1) === hash || (known && sha256(known.content) === hash)) return null; // the app's own write (D2)
  const head = await showAt(ctx, 'HEAD', file);
  const storyIds = [...new Set(splitChange(head ?? '', work, []).changes.flatMap((c) => c.named))]; // US-0033
  const baseHash = base === undefined ? hashOf(head) : base;
  return addContent(ctx.userData, ctx.root, { file, baseHash, content: work, storyIds, by, earlier: [hashOf(head), trailOf(ctx.root, file)?.at(-1) ?? null] });
}

/**
 * US-0608 FR3.2, FR3.3: on a story branch, the blocks of other stories (and any release file) are recorded as the
 * target's text with them applied; with `restore` the story's tree and index then keep only its own blocks.
 */
async function recordOnStory(ctx, record, place, file, work, { by, restore }) {
  const head = await showAt(ctx, 'HEAD', file);
  const own = file.startsWith(`${plansDir(ctx.featuresPath)}/`) ? [] : ownStories(ctx, place.branch);
  const { keep, changes } = splitChange(head ?? '', work, own);
  if (!changes.length) return null;
  const known = contentOf(record, file);
  const onto = known ? known.content : await showAt(ctx, await targetRef(ctx, place.target), file);
  const { text, conflicts } = applyChange(onto, changes);
  let entry = null;
  if (known?.content !== text) {
    const state = conflicts.length || known?.state === 'conflict' ? 'conflict' : 'pending';
    const storyIds = [...new Set(changes.flatMap((c) => c.named))]; // US-0033
    entry = await addContent(ctx.userData, ctx.root, { file, baseHash: known ? known.baseHash : hashOf(onto), content: text, storyIds, by, state });
  }
  if (restore && keep !== work) await restoreKeep(ctx, file, head, keep, work);
  return entry;
}

/**
 * US-0608 FR3.3: the story's file back to its own blocks; a file only other changes made is removed. A staged file is
 * unstaged, so its index entry is HEAD's again.
 * ponytail: the person's staged own blocks in that file are unstaged too; they stay in the working tree.
 */
async function restoreKeep(ctx, file, head, keep, work) {
  const staged = !(await gitOk(ctx.root, ['diff', '--cached', '--quiet', '--', file], ctx));
  const gone = head === null && keep === '';
  if (gone) await fs.rm(await resolveInRoot(ctx.root, file));
  else await writeDoc(ctx.root, file, keep);
  noteAppWrite(ctx.root, file, sha256(work), gone ? null : sha256(keep));
  if (staged) await gitOk(ctx.root, ['reset', '--quiet', '--', file], ctx);
}

/**
 * US-0608 FR2.1, FR3: every changed feature doc in the checkout that the record does not hold yet. US-0056 FR1: nothing
 * while a merge is in progress; FR2: a file with conflict markers is skipped and named. US-0067 FR1: on a branch with no
 * story of its own (`docs/…`, `chore/…`), nothing is recorded: the branch's own pull request carries its doc changes.
 */
async function recordStep(ctx) {
  if (await inMerge(ctx.root, ctx)) return { recorded: 0, error: { kind: 'merge' } };
  const record = await readRecord(ctx.userData, ctx.root);
  const place = await placeOf(ctx, record);
  if (!place.branch) return { recorded: 0 }; // a detached HEAD: nothing is the story's or the target's
  if (!place.inPlace && ownStories(ctx, place.branch).length === 0) return { recorded: 0 };
  let recorded = 0;
  const marked = [];
  for (const file of (await changedDocs(ctx.root, ctx)).filter((f) => underDocs(ctx.featuresPath, f))) {
    const work = await readOrNull(ctx.root, file);
    if (work === null) continue; // ponytail: a removed feature doc is not recorded; git shows it as removed
    if (hasMarkers(work)) {
      marked.push(file);
      continue;
    }
    const entry = place.inPlace
      ? await recordOnTarget(ctx, record, file, work, { by: 'watcher' })
      : await recordOnStory(ctx, record, place, file, work, { by: 'watcher', restore: true });
    if (entry) recorded++;
  }
  if (recorded) scheduleCommit(ctx);
  return { recorded, ...(marked.length ? { error: { kind: 'markers', files: marked } } : {}) };
}

/** US-0608 FR2.1, FR3: records what the docs watcher saw (and splits it on a story branch). */
export const recordTree = (ctx) => serial(ctx.root, () => recordStep(ctx));

/**
 * US-0608 FR2.2, AC1.2.1: an editor save of a feature doc, recorded before the file is written; null when it is not a
 * feature doc, or the file no longer has `expectHash` (the write is then refused). On a story branch the split follows
 * the write, through the watcher.
 */
export function recordContent(ctx, file, content, { expectHash } = {}) {
  return serial(ctx.root, async () => {
    if (!underDocs(ctx.featuresPath, file) || typeof content !== 'string') return null;
    const disk = await readOrNull(ctx.root, file);
    if (hashOf(disk) !== (expectHash ?? null)) return null;
    const record = await readRecord(ctx.userData, ctx.root);
    const place = await placeOf(ctx, record);
    if (!place.branch) return null;
    const entry = place.inPlace
      ? await recordOnTarget(ctx, record, file, content, { base: hashOf(disk), by: 'editor' })
      : await recordOnStory(ctx, record, place, file, content, { by: 'editor', restore: false });
    if (entry) scheduleCommit(ctx);
    return entry;
  });
}

/**
 * US-0607 FR1.1, US-0606 FR2, US-0608 FR1.3, FR6: records the action and applies it at once, in place on the target,
 * else as a trial in a worktree (the commit waits for the window). An operation that throws (an unknown or released
 * story) leaves no record; a file changed outside the app is named and the action keeps waiting in the record.
 * @param {{root: string, userData: string, featuresPath: string, planningBranch?: string, exec?: Function, windowMs?: number}} ctx
 * @returns {Promise<{ok: true, inPlace: boolean, changed: boolean} | {conflict: string, kept: true}>}
 */
export function planAction(ctx, { kind, storyIds = [], version = null }, hashes = null) {
  return serial(ctx.root, async () => {
    const action = await addAction(ctx.userData, ctx.root, { kind, storyIds, version });
    let res;
    let inPlace;
    try {
      const place = await placeOf(ctx, await readRecord(ctx.userData, ctx.root));
      inPlace = place.inPlace;
      const tags = await listReleaseTags(ctx.root, { exec: ctx.exec });
      const opts = { featuresPath: ctx.featuresPath, tags };
      res = inPlace
        ? await applyAction(ctx.root, action, { ...opts, hashes })
        : await withWorktree(ctx, await planningSpec(ctx, place.target), (wt) => applyAction(wt, action, opts)); // US-0610 FR1.2: the views show it from the record
    } catch (err) {
      await removeActions(ctx.userData, ctx.root, [action.id]);
      throw err;
    }
    scheduleCommit(ctx);
    // `changed`: the view keeps its lock until the reload with the new hashes, which only a change in place sends (FR1.2).
    return res.conflict ? { conflict: res.conflict, kept: true } : { ok: true, inPlace, changed: res.changed };
  });
}

/**
 * US-0036 FR2.3, US-0068: an entry is stale, nothing newer, when every story block it changes against the read ref's
 * file is blank, is that block as the file had it at an earlier commit, or was changed on the ref after the entry was
 * queued (the target has moved past it).
 * ponytail: only the last 20 commits of the file are compared; an older copy than that still becomes a conflict.
 */
async function olderCopy(ctx, ref, entry) {
  if (!ref) return false;
  const log = lines(await git(ctx.root, ['log', '-n', '20', '--format=%H %ct', ref, '--', entry.file], ctx).catch(() => ''));
  if (!log.length) return false;
  const history = [];
  for (const row of log) {
    const [commit, ct] = row.split(' ');
    const text = await showAt(ctx, commit, entry.file);
    history.push({ at: Number(ct) * 1000, blocks: new Map(storyBlocks(text ?? '').map((b) => [b.key, b.text])) });
  }
  const now = await showAt(ctx, ref, entry.file);
  const queued = Date.parse(entry.at);
  const blank = (text) => !text?.trim();
  return splitChange(now ?? '', entry.content, []).changes.every((c) => {
    if (blank(c.before) && blank(c.after)) return true;
    if (c.after !== null && history.some((h) => h.blocks.get(c.key) === c.after)) return true;
    // The commit the ref's block arrived in: the oldest of the newest run that has it. The oldest commit looked at is
    // no arrival, since the block may be older still.
    let i = 0;
    while (i < history.length && history[i].blocks.get(c.key) === (c.before ?? undefined)) i++;
    return i > 0 && i < history.length && history[i - 1].at > queued;
  });
}

/** US-0038 FR1.2: a release counts as tagged when its tag `vX.Y.Z` exists. */
const isTagged = (tags, version) => tags.some((tag) => tag.name === version);
/** US-0038 FR1.2: `docs/releases/X.Y.Z.md` of a tagged release. */
const taggedPlan = (ctx, tags, file) => posix.dirname(file) === plansDir(ctx.featuresPath) && isTagged(tags, `v${posix.basename(file, '.md')}`);

/**
 * US-0038 FR1.2: a waiting entry for a tagged release's plan (its file, or creating or deleting it) is dropped and
 * logged, never offered as Use mine. A committed one is in an app commit, which pushFrom handles.
 */
async function dropTagged(ctx, record, tags) {
  const old = record.actions.filter(
    (a) =>
      a.state !== 'committed' &&
      (a.kind === 'content' ? taggedPlan(ctx, tags, a.file) : ['createRelease', 'deleteRelease'].includes(a.kind) && isTagged(tags, a.version))
  );
  if (!old.length) return record;
  for (const a of old) console.info(`Planeringsändringen ${a.kind} ${a.file ?? a.version} släpps: releasen är redan taggad.`);
  await removeActions(
    ctx.userData,
    ctx.root,
    old.map((a) => a.id)
  );
  return { ...record, actions: record.actions.filter((a) => !old.includes(a)) };
}

/**
 * US-0607 FR1.3, US-0608 FR4, FR5.2, FR6: every waiting change again, where it belongs; once the window has passed since
 * the last change, one commit. A content entry whose file moved on is marked a conflict and left alone, unless it only
 * holds an older copy of the file, which is dropped (US-0036 FR2.3). A change already at HEAD is marked committed, not
 * named in the commit (US-0053 FR1). A conflict the target has since moved past is dropped (US-0068).
 */
async function replayStep(ctx) {
  if (await inMerge(ctx.root, ctx)) return { reapplied: 0, error: { kind: 'merge' } }; // US-0056 FR1
  const tags = await listReleaseTags(ctx.root, { exec: ctx.exec });
  const record = await dropTagged(ctx, await readRecord(ctx.userData, ctx.root), tags);
  // US-0609: thadeusSync commits `thadeus` entries; US-0610 FR2.1: a pushed one is on origin already.
  const live = record.actions.filter((a) => !['conflict', 'pushed'].includes(a.state) && a.kind !== 'thadeus');
  const pending = live.filter((a) => a.state === 'pending');
  const quiet = pending.every((a) => Date.now() - Date.parse(a.at) >= windowOf(ctx));
  const place = await placeOf(ctx, record);
  const readRef = await targetRef(ctx, place.target);
  const passed = [];
  for (const a of record.actions) if (a.state === 'conflict' && a.kind === 'content' && (await olderCopy(ctx, readRef, a))) passed.push(a.id);
  if (passed.length) await removeActions(ctx.userData, ctx.root, passed);
  if (!place.inPlace && !(quiet && pending.length)) return { reapplied: 0 };
  const work = async (cwd) => {
    // US-0053 FR1: a waiting change whose text is already at HEAD was committed outside the app; it is not replayed or named.
    const done = [];
    for (const a of live) {
      if (a.kind === 'content' && a.state === 'pending' && (await git(cwd, ['show', `HEAD:./${a.file}`], ctx).catch(() => null)) === a.content) done.push(a);
    }
    const rest = live.filter((a) => !done.includes(a));
    const { changed, conflicts: clashes, failed } = await replayIn(cwd, ctx, rest, tags);
    const entryOf = (id) => live.find((a) => a.id === id);
    const stale = [];
    for (const id of clashes) if (await olderCopy(ctx, readRef, entryOf(id))) stale.push(id);
    const conflicts = clashes.filter((id) => !stale.includes(id));
    if (stale.length) await removeActions(ctx.userData, ctx.root, stale);
    if (conflicts.length) await markConflict(ctx.userData, ctx.root, conflicts);
    // US-0055 FR1: a change that could not be done again is left out of the commit and waits with its reason.
    const notDone = [...clashes, ...failed.map((f) => f.id)];
    if (failed.length)
      await markWaiting(
        ctx.userData,
        ctx.root,
        failed.map((f) => f.id),
        Object.fromEntries(failed.map((f) => [f.id, f.reason]))
      );
    const going = rest.filter((a) => !notDone.includes(a.id) && (a.state === 'pending' || changed.includes(a)));
    const commit = quiet ? await commitIn(cwd, ctx, subjectOf(going)) : { committed: false };
    // US-0053 FR1: nothing to commit means every replayed change is already at HEAD (an action applied outside the app).
    const already = quiet && !commit.committed && !commit.error ? going.filter((a) => a.state === 'pending') : [];
    const committed = [...done, ...(commit.committed ? going : already)];
    if (committed.length)
      await markCommitted(
        ctx.userData,
        ctx.root,
        committed.map((a) => a.id)
      );
    // In a worktree a waiting change is always new there; only a committed one was lost.
    const reapplied = place.inPlace ? changed.length : changed.filter((a) => a.state === 'committed').length;
    return { reapplied, ...(commit.error ? { error: commit.error } : {}) };
  };
  return place.inPlace ? work(ctx.root) : withWorktree(ctx, await planningSpec(ctx, place.target), work);
}

/** US-0607 FR1.3: at app start and when the release list opens. */
export const reapplyLost = (ctx) =>
  serial(ctx.root, async () => {
    await recordStep(ctx);
    return replayStep(ctx);
  });

/**
 * US-0608 FR5.3: "Use mine" (`mine`) takes the file as it is where the entry goes as its new base, so the next replay
 * writes the record's text; "Keep theirs" (`theirs`) drops the entry.
 */
export function resolvePlanning(ctx, id, choice) {
  return serial(ctx.root, async () => {
    const record = await readRecord(ctx.userData, ctx.root);
    const entry = record.actions.find((a) => a.id === id && a.kind === 'content');
    if (!entry || !['mine', 'theirs'].includes(choice)) throw new Error(t('errors.invalidValue', { what: 'choice', value: String(choice) }));
    if (choice === 'theirs') {
      await removeActions(ctx.userData, ctx.root, [id]);
      return { ok: true };
    }
    const place = await placeOf(ctx, record);
    const ref = (await refExists(ctx, `refs/heads/${BRANCH}`)) ? BRANCH : await targetRef(ctx, place.target);
    const now = place.inPlace ? await readOrNull(ctx.root, entry.file) : await showAt(ctx, ref, entry.file);
    await resolveEntry(ctx.userData, ctx.root, id, { baseHash: hashOf(now) });
    return { ok: true, ...(place.inPlace ? await replayStep(ctx) : {}) };
  });
}

/**
 * US-0608 FR7.1: what waits, each with its stories and where it goes; a conflict carries the app's text ("Open both").
 * US-0055 FR1: a change that could not be done again carries its `reason`.
 */
export async function waitingList(ctx) {
  const record = await readRecord(ctx.userData, ctx.root);
  const target = await targetOf(ctx, record).catch(() => MAIN);
  // US-0610 FR2.1: a pushed entry waits for nothing; its row shows it as pushed (loadPlanningFeatures' `sync`).
  const entries = record.actions
    .filter((a) => a.state !== 'pushed')
    .map((a) => ({
      id: a.id,
      kind: a.kind,
      storyIds: a.storyIds,
      version: a.version ?? null,
      file: a.file ?? null,
      state: a.state,
      ...(a.state === 'conflict' ? { content: a.content } : {}),
      ...(a.reason ? { reason: a.reason } : {}), // US-0055 FR1: why it could not be done again
      ...(a.from ? { from: a.from } : {}) // US-0038 FR1.4: the app commit it was set aside from
    }));
  return { target: `origin/${target}`, entries };
}

const aheadOf = async (ctx, ref, base) => !base || Number(await git(ctx.root, ['rev-list', '--count', `${base}..${ref}`], ctx)) > 0;

/**
 * The app's branch, and the local target, each when it has commits origin lacks. US-0053 FR2: the local target counts
 * whether or not it is checked out here, so an app commit on `main` is pushed after a switch to a story branch too.
 */
async function sourcesOf(ctx, target) {
  const base = await remoteBase(ctx, target);
  const list = [];
  if ((await refExists(ctx, `refs/heads/${BRANCH}`)) && (await aheadOf(ctx, BRANCH, base))) list.push({ branch: BRANCH });
  if ((await refExists(ctx, `refs/heads/${target}`)) && (await aheadOf(ctx, target, base))) {
    list.push({ base: target, detach: true, checkedOut: (await currentBranch(ctx.root, { exec: ctx.exec })) === target });
  }
  return list;
}

/**
 * US-0053 FR2: the local target follows its pushed commit: a checked-out one fast-forwards, one that is not moves its
 * ref only when it is an ancestor of the push. After a rebase it keeps its own copy of the commits.
 * ponytail: a rebased local target stays apart from origin until the person pulls with --rebase (git drops the copies then).
 */
async function followPush(ctx, source, target, head) {
  const moved = source.checkedOut
    ? await gitOk(ctx.root, ['merge', '--ff-only', '--quiet', head], ctx)
    : (await gitOk(ctx.root, ['merge-base', '--is-ancestor', target, head], ctx)) &&
      (await gitOk(ctx.root, ['update-ref', `refs/heads/${target}`, head, (await git(ctx.root, ['rev-parse', target], ctx)).trim()], ctx));
  if (!moved) console.info(`${target} här är inte i fas med origin efter planeringens push; en pull --rebase rättar det.`);
}

/**
 * US-0038 FR1.1, FR1.2: an app commit stopped the rebase in `wt` on files the target changed since. Each such file keeps
 * the target's text and the rebase goes on; the commit's text of it waits as a conflict entry naming the commit (Use
 * mine / Keep theirs, FR1.4), or, for a tagged release's plan, is dropped with a log line. A file the record still holds
 * an uncommitted change of keeps that entry: it is newer, and the replay marks it a conflict by itself.
 * @returns {Promise<{} | {error: {kind: 'conflict', files: string[], commit: string}}>} the error once the rebase is aborted
 */
async function setAside(ctx, wt) {
  const tags = await listReleaseTags(ctx.root, { exec: ctx.exec });
  const aside = [];
  let files = [];
  let commit = '';
  // ponytail: at most 50 stops in one rebase; a branch with more conflicting app commits stays blocked and says so.
  for (let stop = 0; stop < 50; stop++) {
    files = lines(await git(wt, ['diff', '--name-only', '--diff-filter=U'], ctx).catch(() => ''));
    commit = (await git(wt, ['log', '-1', '--format=%h %s', 'REBASE_HEAD'], ctx).catch(() => '')).trim();
    if (!files.length || !commit) break; // not a content conflict: nothing to set aside
    for (const file of files) {
      const mine = await git(wt, ['show', `REBASE_HEAD:./${file}`], ctx).catch(() => null);
      if (taggedPlan(ctx, tags, file)) console.info(`Appens commit ${commit} släpper ${file}: releasen är redan taggad.`);
      else if (mine === null) console.info(`Appens commit ${commit} tog bort ${file}, som målet har ändrat; målets fil behålls.`);
      else aside.push({ file, content: mine, from: commit });
      if (!(await gitOk(wt, ['checkout', '--ours', '--', file], ctx))) await gitOk(wt, ['rm', '--quiet', '--', file], ctx); // ours: the target
    }
    await gitOk(wt, ['add', '--', ...files], ctx);
    const empty = await gitOk(wt, ['diff', '--cached', '--quiet'], ctx);
    if (await gitOk(wt, ['-c', 'core.editor=true', 'rebase', empty ? '--skip' : '--continue'], ctx)) {
      const { actions } = await readRecord(ctx.userData, ctx.root);
      const held = new Set(actions.filter((a) => a.kind === 'content' && ['pending', 'conflict'].includes(a.state)).map((a) => a.file));
      for (const e of aside) {
        if (held.has(e.file)) continue; // a later stop of the same file replaces this entry (addContent), so the newest text wins
        await addContent(ctx.userData, ctx.root, { ...e, baseHash: null, storyIds: [], by: 'watcher', state: 'conflict' });
      }
      return {};
    }
  }
  await gitOk(wt, ['rebase', '--abort'], ctx);
  return { error: { kind: 'conflict', files, ...(commit ? { commit } : {}) } };
}

/**
 * US-0607 FR3.2, FR3.5, US-0038 FR1.1: in a worktree, rebases onto origin and pushes. A conflicting app commit's files
 * are set aside (setAside); a rebase that still fails is aborted and names the commit and the files.
 */
export async function pushFrom(ctx, wt, target) {
  const base = await remoteBase(ctx, target);
  if (base && !(await gitOk(wt, ['rebase', '--quiet', base], ctx))) {
    const res = await setAside(ctx, wt);
    if (res.error) return res;
  }
  const subjects = lines(await git(wt, ['log', '--format=%s', base ? `${base}..HEAD` : 'HEAD'], ctx));
  try {
    await pushRef(wt, 'HEAD', target, { exec: ctx.exec });
  } catch (err) {
    const reason = reasonOf(err);
    if (target === MAIN && /protected branch/i.test(reason)) return { protected: true }; // FR3.3: learned from the refusal
    return { error: { kind: 'push', reason } };
  }
  return { subjects, head: (await git(wt, ['rev-parse', 'HEAD'], ctx)).trim() };
}

async function pushAll(ctx, target) {
  const subjects = [];
  const sources = await sourcesOf(ctx, target);
  for (const source of sources) {
    const res = await withWorktree(ctx, source, (wt) => pushFrom(ctx, wt, target));
    if (res.error || res.protected) return res;
    subjects.push(...res.subjects);
    if (source.detach) await followPush(ctx, source, target, res.head);
  }
  return { pushed: sources.length > 0, subjects };
}

/** US-0607 FR3.3: true for a protected `main`, false for an unprotected one, undefined when gh cannot say. */
export async function detectProtection(ctx) {
  try {
    await ctx.gh(['api', `repos/{owner}/{repo}/branches/${MAIN}/protection`], { cwd: ctx.root });
    return true;
  } catch (err) {
    return /HTTP 404|not protected/i.test(String(err?.message)) ? false : undefined;
  }
}

/**
 * US-0607 FR3.3: opens the pull request from the docs branch and squash-merges it; without gh, or when gh fails, the
 * release list offers it by hand.
 * ponytail: the docs branch is not deleted after the merge, so a later pull request can show earlier, already merged
 * changes again; delete it after each merge if that confuses anyone.
 */
export async function openPull(ctx, target, subjects) {
  if (!ctx.gh) return { prOffer: { branch: target } };
  const title = subjects.length === 1 ? subjects[0] : 'docs: release planning';
  let pr;
  try {
    const created = await ctx
      .gh(['pr', 'create', '--base', MAIN, '--head', target, '--title', title, '--body', subjects.join('\n') || title], { cwd: ctx.root })
      .catch((err) => {
        if (!/already exists/i.test(reasonOf(err))) throw err;
        return '';
      });
    pr = await pullOf(ctx, target, created);
    await ctx.gh(['pr', 'merge', target, '--squash'], { cwd: ctx.root });
    return { merged: true, ...(pr ? { pr } : {}) };
  } catch (err) {
    return { prOffer: { branch: target, reason: reasonOf(err) }, ...(pr ? { pr } : {}) };
  }
}

/**
 * US-0610 FR2.1: the pull request of `target`: the URL `gh pr create` printed, the number (and a missing URL) from
 * `gh pr view`. A failed view is logged and leaves the pull request unset.
 */
async function pullOf(ctx, target, created) {
  const printed = String(created ?? '').match(/https:\/\/\S+\/pull\/\d+/)?.[0];
  try {
    const view = JSON.parse(await ctx.gh(['pr', 'view', target, '--json', 'number,url'], { cwd: ctx.root }));
    const url = printed ?? view.url;
    return Number.isInteger(view.number) && typeof url === 'string' ? { number: view.number, url } : undefined;
  } catch (err) {
    console.warn('Planeringens pull request kunde inte läsas:', reasonOf(err));
    return undefined;
  }
}

// US-0610 FR4.1: per project, the entries dropHeld removed since the views last read them: their rows read "on main" once.
// ponytail: in memory, lost on restart, which only costs one chip.
const landed = new Map();
const RANK = ['conflict', 'pending', 'committed', 'pushed', 'onMain']; // the first wins when a row has several entries
const PLAN_NAME = /^(\d+\.\d+\.\d+)\.md$/;

/**
 * US-0610 FR4.1, FR5.1: each changed story and release with its sync state (`{state, id?, pr?}`): the open and conflicting
 * record entries, and once the rows whose entries the base came to hold (`onMain`). A release action names its version, a
 * content entry its stories and, for a plan file, its version.
 */
export async function syncOf(ctx) {
  const { actions } = await readRecord(ctx.userData, ctx.root);
  const sync = { stories: {}, releases: {} };
  const put = (map, key, value) => {
    if (key && (!map[key] || RANK.indexOf(value.state) < RANK.indexOf(map[key].state))) map[key] = value;
  };
  const rows = (a, value) => {
    for (const id of a.storyIds ?? []) put(sync.stories, id, value);
    const plan = a.kind === 'content' && posix.dirname(a.file) === plansDir(ctx.featuresPath) ? posix.basename(a.file).match(PLAN_NAME) : null;
    put(sync.releases, a.kind === 'content' ? (plan ? `v${plan[1]}` : null) : a.version, value);
  };
  for (const a of landed.get(ctx.root) ?? []) rows(a, { state: 'onMain' });
  landed.delete(ctx.root);
  for (const a of actions) if (a.kind !== 'thadeus') rows(a, { state: a.state, id: a.id, ...(a.pr ? { pr: a.pr } : {}) });
  return sync;
}

/**
 * US-0610 FR1.2, FR2.2: removes every pending, committed or pushed entry the base (`origin/<target>`) already holds: a
 * content entry whose text is the base's, and the open actions as one group when, applied in record order to a worktree
 * of the base (the replay's apply), together they change nothing; otherwise none of them. Conflicts stay. Returns the
 * removed entries.
 */
export async function dropHeld(ctx) {
  const record = await readRecord(ctx.userData, ctx.root);
  const base = await remoteBase(ctx, await targetOf(ctx, record).catch(() => MAIN));
  const open = openEntries(record);
  if (!base || !open.length) return [];
  const held = [];
  for (const a of open) if (a.kind === 'content' && (await showAt(ctx, base, a.file)) === a.content) held.push(a);
  const actions = open.filter((a) => a.kind !== 'content');
  if (actions.length) {
    const tags = await listReleaseTags(ctx.root, { exec: ctx.exec });
    await withWorktree(ctx, { base, detach: true }, async (wt) => {
      for (const a of actions) {
        const res = await applyAction(wt, a, { featuresPath: ctx.featuresPath, tags }).catch(() => ({ conflict: true })); // an unknown story: not held
        if (res.conflict) return;
      }
      if (!(await git(wt, ['status', '--porcelain'], ctx)).trim()) held.push(...actions); // a set, then a take-out, lands together
    });
  }
  if (held.length) {
    await removeActions(
      ctx.userData,
      ctx.root,
      held.map((a) => a.id)
    );
    landed.set(ctx.root, [...(landed.get(ctx.root) ?? []), ...held]); // FR4.1: "on main" until the next read
  }
  return held;
}

/** US-0610 FR2.1: the committed entries, once their commits are pushed; they stay until the base holds them (FR2.2). */
const markPushedNow = (ctx, record, pr) =>
  markPushed(
    ctx.userData,
    ctx.root,
    record.actions.filter((a) => a.state === 'committed').map((a) => a.id),
    pr
  );

/**
 * One `git fetch --quiet --prune origin` (30 s timeout), then dropHeld (US-0610 FR2.2: after every fetch). True when the
 * read ref moved. A failed fetch throws.
 */
async function fetchOrigin(ctx, record) {
  const readRef = await targetRef(ctx, await targetOf(ctx, record));
  const commitOf = async () => (readRef ? (await git(ctx.root, ['rev-parse', '--verify', '--quiet', readRef], ctx).catch(() => '')).trim() : '');
  const before = await commitOf();
  await git(ctx.root, ['fetch', '--quiet', '--prune', 'origin'], ctx);
  const moved = before !== (await commitOf());
  await dropHeld(ctx);
  return moved;
}

/**
 * US-0610 FR3.2, FR3.3: the background fetch, whether or not anything waits to push: `fetchedAt` and whether the read
 * ref moved; offline, without a remote or with a failing fetch no `fetchedAt`, so the views keep the last read.
 * @returns {Promise<{fetchedAt: number, moved: boolean} | {noRemote: true} | {error: {kind: 'offline'|'fetch', reason?: string}}>}
 */
export function fetchCycle(ctx) {
  return serial(ctx.root, async () => {
    if (!(await originUrl(ctx.root, { exec: ctx.exec }))) return { noRemote: true };
    if (!ctx.online()) return { error: { kind: 'offline' } };
    try {
      const moved = await fetchOrigin(ctx, await readRecord(ctx.userData, ctx.root));
      return { fetchedAt: Date.now(), moved };
    } catch (err) {
      return { error: { kind: 'fetch', reason: reasonOf(err) } };
    }
  });
}

async function pushStep(ctx) {
  if (!(await originUrl(ctx.root, { exec: ctx.exec }))) return { noRemote: true }; // FR3.4: the commits stay local
  let record = await readRecord(ctx.userData, ctx.root);
  if (!(await sourcesOf(ctx, await targetOf(ctx, record))).length) {
    await markPushedNow(ctx, record); // nothing is ahead of origin, so every committed change is there
    await dropHeld(ctx); // US-0610 FR2.2
    return {};
  }
  if (!ctx.online()) return { error: { kind: 'offline' } };
  let moved;
  try {
    moved = (await fetchOrigin(ctx, record)) ? { moved: true } : {}; // US-0036 FR2.2: the views reload
  } catch (err) {
    return { error: { kind: 'push', reason: reasonOf(err) } };
  }
  if (record.protectedMain === undefined && ctx.gh) {
    const known = await detectProtection(ctx);
    if (known !== undefined) record = await setProtectedMain(ctx.userData, ctx.root, known);
  }
  let target = await targetOf(ctx, record);
  let out = await pushAll(ctx, target);
  if (out.protected) {
    record = await setProtectedMain(ctx.userData, ctx.root, true);
    target = await targetOf(ctx, record);
    out = await pushAll(ctx, target);
  }
  if (out.error) return { error: out.error, ...moved };
  if (!out.pushed) return moved;
  await gitOk(ctx.root, ['branch', '-D', BRANCH], ctx); // the next action starts again from origin
  const { pr, ...pull } = target === MAIN ? {} : await openPull(ctx, target, out.subjects);
  await markPushedNow(ctx, record, pr);
  return { pushed: true, ...moved, ...pull };
}

/**
 * US-0607 FR1.3, FR2.5, FR3, US-0608: one cycle for one project: records what is new in the checkout, applies lost
 * changes again (and commits after the window), then pushes. Offline, a refused push or a conflict keeps everything and
 * answers the same way each time (FR3.5).
 * @param {{root: string, userData: string, featuresPath: string, planningBranch?: string, exec?: Function, windowMs?: number,
 *   ownStoryIds?: string[], onCommitted?: (res: object) => void,
 *   gh: ((args: string[], opts: {cwd: string}) => Promise<string>) | null, online: () => boolean}} ctx
 * @returns {Promise<{reapplied: number, pending: number, conflicts: number, pushed?: boolean, noRemote?: boolean, merged?: boolean,
 *   prOffer?: {branch: string, reason?: string}, error?: {kind: string, reason?: string, files?: string[]}}>}
 */
export function runCycle(ctx) {
  return serial(ctx.root, async () => {
    const rec = await recordStep(ctx);
    const re = await replayStep(ctx);
    const error = re.error ?? rec.error; // US-0056: a merge in progress, or a file with conflict markers, holds the push
    const out = error ? { error } : await pushStep(ctx);
    // The record is read again, so `pending` counts what is left to push (US-0610 FR2.1: not what is pushed).
    const { actions } = await readRecord(ctx.userData, ctx.root);
    const left = actions.filter((a) => a.state !== 'pushed');
    return { reapplied: re.reapplied, ...out, pending: left.length, conflicts: left.filter((a) => a.state === 'conflict').length };
  });
}

/**
 * US-0607 FR3.1, FR4.1: when to run a project's cycle. `kick` right after an action, only when idle; `tick` (each
 * minute) runs a project that is idle, never ran, or waited the interval; `pushNow` ignores idle and asks `run` to commit
 * at once (`{force: true}`, US-0608 FR7.1). A failing cycle becomes an error result, never a throw. `status` is the last result.
 */
export function createScheduler({ run, idle, intervalMs, now = Date.now }) {
  const last = new Map();
  const go = async (key, opts) => {
    let result;
    try {
      result = await run(key, opts);
    } catch (err) {
      result = { error: { kind: 'git', reason: reasonOf(err) } };
    }
    last.set(key, { at: now(), result });
    return result;
  };
  const due = (key) => idle() || !last.has(key) || now() - last.get(key).at >= intervalMs();
  return {
    status: (key) => last.get(key)?.result ?? null,
    pushNow: (key) => go(key, { force: true }),
    kick: async (key) => (idle() ? go(key) : null),
    tick: (keys) => Promise.all(keys.filter(due).map((k) => go(k)))
  };
}
