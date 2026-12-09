// Watches one space's intents/ folder and reports which intents changed, debounced.
import chokidar from 'chokidar';
import fsSync from 'node:fs';
import { execFile, spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { promisify } from 'node:util';
import { isOwnSnapshotWrite } from './usageSnapshot.js';

const ENGINE_DIR = '.aidlc-engine';
const KEEP_IN_ENGINE = 'active-directive.json';

/** Ignore everything under .aidlc-engine/ except active-directive.json (the folder itself is kept so it is descended). */
function isIgnored(p) {
  const parts = p.split(path.sep);
  const i = parts.indexOf(ENGINE_DIR);
  return i !== -1 && i < parts.length - 1 && parts[parts.length - 1] !== KEEP_IN_ENGINE;
}

/**
 * US-0041 AC2: whether a change at `<intent>/<top>/…` is stage work. The audit shards (a HUMAN_TURN on every message
 * typed to the agent), runtime-graph.json and the dot-named engine files (.aidlc-engine/ and the like) are not.
 */
const isStageWork = (top) => top !== 'audit' && top !== 'runtime-graph.json' && !top.startsWith('.');

/** Debounce, but never hold a change longer than maxWaitMs while an agent writes continuously (NFR1). */
function debounce(flush, debounceMs, maxWaitMs) {
  let timer = null;
  let firstAt = 0;
  return {
    schedule() {
      if (!timer) firstAt = Date.now();
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          timer = null;
          flush();
        },
        Math.min(debounceMs, Math.max(0, firstAt + maxWaitMs - Date.now()))
      );
    },
    cancel: () => clearTimeout(timer)
  };
}

/**
 * US-0430 FR4.2: a chokidar-shaped watcher on `base` (`on('all' | 'add' | 'change' | 'unlink' | 'addDir', ...)`,
 * `once('ready')`, `close()`) that sees the paths `keep(absPath)` takes, at most `depth` folders below `base`. On macOS
 * it is one recursive fs.watch, one FSEvents stream, where chokidar held one handle per folder (4,500 on this
 * repository); FSEvents cannot exclude paths, so `keep` and `depth` filter each event and only a kept path is stat'ed.
 * An event is `addDir` for a folder, `unlink` for a missing path and `change` for a file (FSEvents does not tell an
 * added file from a changed one). Linux, polling, and a `base` fs.watch cannot open keep chokidar.
 * ponytail: `keep` sees only the changed path, not each folder on the way down as chokidar's `ignored` does, so it must
 * take a kept file on its own; every caller's does.
 */
export function watchRecursive(base, { keep = () => true, depth = Infinity, ignoreInitial = true } = {}) {
  const chokidarWatch = () => chokidar.watch(base, { ignoreInitial, ...(Number.isFinite(depth) ? { depth } : {}), ignored: (p) => !keep(path.resolve(p)) });
  if (process.platform !== 'darwin' || !ignoreInitial) return chokidarWatch();
  const root = path.resolve(base);
  let fsw;
  try {
    fsw = fsSync.watch(root, { recursive: true });
  } catch {
    return chokidarWatch(); // a missing base: chokidar waits for it
  }
  const emitter = new EventEmitter();
  let closed = false;
  fsw.on('change', (_event, name) => {
    if (!name) return;
    const abs = path.join(root, name);
    if (name.split(path.sep).length > depth + 1 || !keep(abs)) return;
    fsSync.stat(abs, (err, st) => {
      if (closed) return;
      const event = err ? 'unlink' : st.isDirectory() ? 'addDir' : 'change';
      emitter.emit(event, abs);
      emitter.emit('all', event, abs);
    });
  });
  fsw.on('error', (err) => emitter.emit('error', err));
  setImmediate(() => emitter.emit('ready'));
  emitter.close = async () => {
    closed = true;
    fsw.close();
  };
  return emitter;
}

/**
 * A watched target is a file when it ends in .md, .json, .sh or .js (US-0506 u4 PD32: dialog.sh and the opencode plugin),
 * .yml or .yaml (US-1404 BR7.8: Spec Kit's extensions.yml), or is dot-named such as aidlc/.aidlc-subagent-inflight;
 * any other target is a folder.
 */
export const isWatchedFile = (t) => /\.(md|json|sh|js|ya?ml)$/i.test(t) || path.posix.basename(t).startsWith('.');

// US-1402 BR6.7: how far below a `<folder>/**` target files and folders are seen (specs/<feature>/<sub>/<file>).
// ponytail: chokidar holds one handle per watched folder; move to one recursive fs.watch if a large specs/ is ever measured slow.
const TREE_DEPTH = 3;
const TREE = '/**';

/**
 * Watches a few root-relative paths: files (see isWatchedFile), folders (their direct .md files), and trees
 * (`<folder>/**`: any file or folder up to 3 levels below it, US-1402 BR6.7), and calls `onChange(changed)` debounced
 * with the burst's changed root-relative paths, sorted (EPIC-06 FR2.7, US-0901 FR6.1). The root itself is watched with everything else ignored, so paths
 * whose folder does not exist yet are still seen once they appear (chokidar v4 misses those otherwise, F-01).
 * @param {{root: string, paths: string[], onChange: (changed: string[]) => void, onError?: (err: Error) => void, debounceMs?: number, maxWaitMs?: number}} opts
 */
export function watchFiles({ root, paths, onChange, onError = console.error, debounceMs = 300, maxWaitMs = 800 }) {
  const base = path.resolve(root);
  const all = paths.map((p) => p.split(path.sep).join('/'));
  const trees = all.filter((p) => p.endsWith(TREE)).map((p) => path.posix.normalize(p.slice(0, -TREE.length)));
  const targets = all.filter((p) => !p.endsWith(TREE)).map((p) => path.posix.normalize(p));
  const relOf = (p) => path.relative(base, path.resolve(p)).split(path.sep).join('/');
  const isFile = isWatchedFile;
  const inTree = (rel) => trees.some((t) => rel.startsWith(`${t}/`) && rel.split('/').length - t.split('/').length <= TREE_DEPTH);
  const matches = (rel) => inTree(rel) || targets.some((t) => (isFile(t) ? rel === t : path.posix.dirname(rel) === t && rel.toLowerCase().endsWith('.md')));
  const keep = (rel) => rel === '' || [...targets, ...trees].some((t) => t === rel || t.startsWith(`${rel}/`)) || matches(rel);
  const changed = new Set();
  const { schedule, cancel } = debounce(
    () => {
      const list = [...changed].sort();
      changed.clear();
      onChange(list);
    },
    debounceMs,
    maxWaitMs
  );

  const depth = Math.max(...targets.map((t) => t.split('/').length + (isFile(t) ? 0 : 1)), ...trees.map((t) => t.split('/').length + TREE_DEPTH));
  const watcher = watchRecursive(base, { depth, keep: (p) => keep(relOf(p)) }); // US-0430 FR4.2
  watcher.on('all', (_event, p) => {
    const rel = relOf(p);
    if (!matches(rel)) return;
    changed.add(rel);
    schedule();
  });
  watcher.on('error', onError);
  const ready = new Promise((resolve) => watcher.once('ready', resolve));
  return {
    ready,
    close: async () => {
      cancel();
      await watcher.close();
    }
  };
}

const execFileP = promisify(execFile);
const PULSE_KINDS = { add: 'write', change: 'write', unlink: 'delete' };

/** US-0418 FR4.1: the project's git-ignored paths, relative, a folder with a trailing slash; empty when git fails. */
async function gitIgnored(root) {
  try {
    const { stdout } = await execFileP('git', ['ls-files', '-oi', '--exclude-standard', '--directory'], { cwd: root, maxBuffer: 8 * 1024 * 1024 });
    return new Set(stdout.split('\n').filter(Boolean));
  } catch {
    return new Set();
  }
}

/** US-0418 FR4.1: whether git ignores a file, one git process per call (exit 0 ignored, 1 not, else no repo). */
const gitIgnores = (root, rel) =>
  execFileP('git', ['check-ignore', '-q', '--', rel], { cwd: root }).then(
    () => true,
    () => false
  );

const CHECK_CACHE_MAX = 5000;
const RESTART_GAP_MS = 10000;

/**
 * US-0428: whether git ignores a path, asked of one long-running `git check-ignore --stdin -z --non-matching -v` per
 * project; answers are cached per path. A git process that dies is restarted at most once per 10 s; until then, and for
 * the questions it left unanswered, each path falls back to its own git process (gitIgnores), so a check never throws.
 * ponytail: the cache is cleared whole at 5,000 paths, and like the start list it ignores a .gitignore edited later.
 */
export function createIgnoreChecker(root) {
  const cache = new Map();
  const waiting = []; // {rel, resolve} in the order written to git
  let proc = null;
  let startedAt = 0;
  let closed = false;
  let rest = '';
  let fields = [];

  const failWaiting = () => {
    for (const w of waiting.splice(0)) gitIgnores(root, w.rel).then(w.resolve);
  };
  const start = () => {
    startedAt = Date.now();
    rest = '';
    fields = [];
    const child = spawn('git', ['check-ignore', '--stdin', '-z', '--non-matching', '-v'], { cwd: root, env: { ...process.env, GIT_FLUSH: '1' } });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      const parts = (rest + chunk).split('\0');
      rest = parts.pop();
      fields.push(...parts);
      while (fields.length >= 4) {
        const [, , pattern, rel] = fields.splice(0, 4); // source, line, pattern, path; a non-match has an empty pattern
        const ignored = pattern !== '' && !pattern.startsWith('!');
        if (cache.size >= CHECK_CACHE_MAX) cache.clear();
        cache.set(rel, ignored);
        waiting.shift()?.resolve(ignored);
      }
    });
    child.stdin.on('error', () => {}); // a dead process is handled on 'close'
    child.on('error', (err) => console.warn(`[pulse] git check-ignore failed for ${root}:`, err.message));
    child.on('close', (code) => {
      if (proc === child) proc = null;
      if (!closed) console.warn(`[pulse] git check-ignore stopped for ${root} (${code}); checking per file`);
      failWaiting();
    });
    proc = child;
  };

  return {
    ignores(rel) {
      if (cache.has(rel)) return Promise.resolve(cache.get(rel));
      if (closed) return Promise.resolve(false);
      if (!proc && Date.now() - startedAt >= RESTART_GAP_MS) start();
      if (!proc) return gitIgnores(root, rel);
      return new Promise((resolve) => {
        waiting.push({ rel, resolve });
        proc.stdin.write(`${rel}\0`);
      });
    },
    close() {
      closed = true;
      proc?.kill();
      proc = null;
      for (const w of waiting.splice(0)) w.resolve(false);
    }
  };
}

const ALWAYS_SKIP = new Set(['.git', 'node_modules']); // at any depth
const TOP_SKIP = new Set(['out', 'dist', '.traces']); // build output and traces at the project root

/**
 * US-0418 FR4.1, NFR6: every project file written (`write`) or deleted (`delete`), as `onChange({path, kind})` with a
 * root-relative path. `.git`, `node_modules`, `out`, `dist`, `.traces` and what git ignores are skipped and never descended.
 * ponytail: the git-ignored list is read once at start; a .gitignore edited while it runs takes effect on the next start.
 * US-0429 FR2.2, NFR5: macOS uses one recursive fs.watch; Linux keeps chokidar, which holds one handle per folder.
 * US-0077 FR2, NFR2: `usePolling` stats the files every second instead (Linux, where inotify is not recursive and runs
 * out of watches); off by default so macOS keeps FSEvents (NFR1).
 * ponytail: polling stats every non-ignored file each second; narrow what is watched if a large repo is measured slow.
 * US-0428: the skip test walks the path once against a prefix set (chokidar calls it for every entry of every rescan),
 * and new files are checked by one long-running git process (createIgnoreChecker) instead of one per file.
 */
export function watchProjectFiles(root, onChange, onError = console.error, { usePolling = false } = {}) {
  const base = path.resolve(root);
  const head = base + path.sep;
  const relOf = (p) => {
    if (p === base) return '';
    const rel = p.startsWith(head) ? p.slice(head.length) : path.relative(base, path.resolve(p));
    return path.sep === '/' ? rel : rel.split(path.sep).join('/');
  };
  let watcher = null;
  let closed = false;
  const checker = createIgnoreChecker(base);
  const ready = gitIgnored(base).then((list) => {
    if (closed) return;
    const ignored = new Set([...list].map((p) => (p.endsWith('/') ? p.slice(0, -1) : p)));
    const skip = (rel) => {
      if (!rel) return false;
      for (let from = 0; ;) {
        const end = rel.indexOf('/', from);
        const name = end === -1 ? rel.slice(from) : rel.slice(from, end);
        if (ALWAYS_SKIP.has(name) || (from === 0 && TOP_SKIP.has(name)) || ignored.has(end === -1 ? rel : rel.slice(0, end))) return true;
        if (end === -1) return false;
        from = end + 1;
      }
    };
    const report = async (rel, kind) => {
      if (!(await checker.ignores(rel)) && !closed) onChange({ path: rel, kind });
    };
    if (process.platform === 'darwin' && !usePolling) {
      // US-0429 FR2.2: one recursive fs.watch is one FSEvents stream for the whole tree; chokidar held one handle per
      // folder (6,125 on this repository). Skipped paths are filtered per event, as FSEvents cannot exclude them.
      // ponytail: a removed folder is reported as a deleted path (FSEvents does not say it was a folder); the hub
      // shows it as one deleted file until it ages out.
      try {
        watcher = fsSync.watch(base, { recursive: true });
        watcher.on('change', (_event, name) => {
          if (!name) return;
          const rel = path.sep === '/' ? name : name.split(path.sep).join('/');
          if (skip(rel)) return;
          fsSync.stat(path.join(base, name), (err, st) => {
            if (closed) return;
            if (err) report(rel, 'delete');
            else if (st.isFile()) report(rel, 'write');
          });
        });
        watcher.on('error', onError);
      } catch (err) {
        onError(err);
      }
      return undefined;
    }
    const polling = usePolling ? { usePolling: true, interval: 1000, binaryInterval: 1000 } : {};
    watcher = chokidar.watch(base, { ignoreInitial: true, ignored: (p) => skip(relOf(p)), ...polling });
    watcher.on('all', (event, p) => {
      const kind = PULSE_KINDS[event];
      if (kind) report(relOf(p), kind);
    });
    watcher.on('error', onError);
    return new Promise((resolve) => watcher.once('ready', () => resolve()));
  });
  return {
    ready,
    close: async () => {
      closed = true;
      checker.close();
      await ready;
      await watcher?.close();
    }
  };
}

/** The files open in the editor (EPIC-10 US-1001): `onChange(absPath)` for every change, add or removal of one. */
export function watchOpenFiles({ files, onChange, onError = console.error }) {
  const watcher = chokidar.watch(files, { ignoreInitial: true });
  watcher.on('all', (_event, p) => onChange(p));
  watcher.on('error', onError);
  return { close: () => watcher.close() };
}

/**
 * US-0507 FR5.1: a watcher on the project root that lets through only `.aidlc/worktrees/bolt-*` and, inside each, the
 * intents' Unit plans (`<intents>/<dir>/construction/<unit>/code-generation/code-generation-plan.md`), and calls
 * `onPlan(dir)` for a change of one. The root is watched so worktrees created later are seen (F-01).
 */
function watchWorktreePlans(worktreesDir, intentsDir, onPlan) {
  const trees = path.resolve(worktreesDir);
  const root = path.dirname(path.dirname(trees));
  const any = (p) => !p.startsWith('.');
  const steps = [
    ...path.relative(root, trees).split(path.sep),
    (p) => p.startsWith('bolt-'),
    ...path.relative(root, path.resolve(intentsDir)).split(path.sep),
    any,
    'construction',
    any,
    'code-generation',
    'code-generation-plan.md'
  ];
  const fits = (parts) => parts.length <= steps.length && parts.every((p, i) => (typeof steps[i] === 'string' ? p === steps[i] : steps[i](p)));
  const partsOf = (p) => path.relative(root, path.resolve(p)).split(path.sep).filter(Boolean);
  const dirAt = steps.length - 5;
  const watcher = watchRecursive(root, { depth: steps.length, keep: (p) => fits(partsOf(p)) }); // US-0430 FR4.2
  watcher.on('all', (_event, p) => {
    const parts = partsOf(p);
    if (parts.length === steps.length && fits(parts)) onPlan(parts[dirAt]);
  });
  return watcher;
}

/**
 * Calls `onHit` for a file directly in `dir` that `accept` takes (absolute path). chokidar v4 misses a file whose folder
 * is absent at start (F-01), and `.thadeus/usage` can lack both levels, so this watches `dir`'s grandparent and lets
 * through only the folders on the way down and the accepted files. `onHit(absPath)`.
 */
function watchFilesIn(dir, accept, onHit) {
  const inner = path.resolve(dir);
  const chain = new Set([inner, path.dirname(inner), path.dirname(path.dirname(inner))]);
  const hit = (p) => path.dirname(p) === inner && accept(p);
  const w = watchRecursive(path.dirname(path.dirname(inner)), { depth: 2, keep: (abs) => chain.has(abs) || hit(abs) }); // US-0430 FR4.2
  w.on('all', (_event, p) => {
    const abs = path.resolve(p);
    if (hit(abs)) onHit(abs);
  });
  return w;
}

/**
 * @param {{intentsDir: string, ledgerFile?: string, usageDir?: string, worktreesDir?: string,
 *          onChange: (c: {dirNames: string[], workDirNames: string[], indexChanged: boolean, costChanged: boolean}) => void,
 *          onError?: (err: Error) => void, debounceMs?: number, maxWaitMs?: number}} opts
 *   ledgerFile: absolute path to usage-ledger.json; a change there sets costChanged (FR5.1)
 *   usageDir: absolute path to `<root>/.thadeus/usage`; a snapshot change there sets costChanged (US-0209 FR5.1),
 *   as does a change to an intent's audit/*.md shard
 *   worktreesDir: absolute path to `<root>/.aidlc/worktrees`; a Unit plan written there reports its intent (US-0507 FR5.1)
 *   workDirNames: the changed intents with stage work, see isStageWork (US-0041 AC2)
 */
export function watchIntents({ intentsDir, ledgerFile, usageDir, worktreesDir, onChange, onError = console.error, debounceMs = 300, maxWaitMs = 800 }) {
  const pending = new Set();
  const work = new Set(); // US-0041 AC2: the intents in `pending` with stage work, not only audit or runtime files
  let indexChanged = false;
  let costChanged = false;
  let timer = null;
  let firstAt = 0;

  const flush = () => {
    timer = null;
    const change = { dirNames: [...pending], workDirNames: [...work], indexChanged, costChanged };
    pending.clear();
    work.clear();
    indexChanged = false;
    costChanged = false;
    onChange(change);
  };

  const schedule = () => {
    // Debounce, but never hold a change longer than maxWaitMs while an agent writes continuously (NFR1).
    if (!timer) firstAt = Date.now();
    clearTimeout(timer);
    timer = setTimeout(flush, Math.min(debounceMs, Math.max(0, firstAt + maxWaitMs - Date.now())));
  };

  const onCost = () => {
    costChanged = true;
    schedule();
  };
  const watchers = [watchRecursive(intentsDir, { keep: (p) => !isIgnored(p) })]; // US-0430 FR4.2: one stream, not a handle per folder
  if (ledgerFile) {
    const ledger = path.resolve(ledgerFile);
    watchers.push(watchFilesIn(path.dirname(ledger), (p) => p === ledger, onCost));
  }
  // US-0209 FR5.1: a snapshot written here, or pulled from another machine, reloads the cost.
  // US-0428: the app's own snapshot write is skipped, or every cost refresh would start the next one.
  if (usageDir)
    watchers.push(
      watchFilesIn(
        usageDir,
        (p) => p.endsWith('.json'),
        (abs) => isOwnSnapshotWrite(abs) || onCost()
      )
    );
  if (worktreesDir) {
    watchers.push(
      watchWorktreePlans(worktreesDir, intentsDir, (dir) => {
        pending.add(dir);
        work.add(dir);
        schedule();
      })
    );
  }

  const [watcher] = watchers;
  watcher.on('all', (_event, p) => {
    const parts = path.relative(intentsDir, p).split(path.sep);
    if (parts[0] === '' || parts[parts.length - 1] === ENGINE_DIR) {
      return;
    } else if (parts.length === 1) {
      // intents.json, active-intent, or a whole intent folder added/removed.
      if (parts[0].startsWith('.')) return;
      indexChanged = true;
    } else if (!parts[0].startsWith('.')) {
      pending.add(parts[0]);
      if (parts.length === 3 && parts[1] === 'audit' && parts[2].endsWith('.md')) costChanged = true; // US-0209 FR5.1
      if (isStageWork(parts[1])) work.add(parts[0]);
    } else {
      return;
    }
    schedule();
  });
  for (const w of watchers) w.on('error', onError);

  const ready = Promise.all(watchers.map((w) => new Promise((resolve) => w.once('ready', resolve)))).then(() => {});
  return {
    ready,
    close: async () => {
      clearTimeout(timer);
      await Promise.all(watchers.map((w) => w.close()));
    }
  };
}

/**
 * Watches a folder that has no framework yet and calls `onFound` once, when the first space folder appears
 * under aidlc/spaces/ or `.specify/` appears (that is when detectProject finds one, FR4.6, US-1401 BR1.9). Only
 * root, aidlc/, aidlc/spaces/, its direct children and .specify/ are let through, so a large project is not scanned.
 */
export function watchForAidlc({ root, onFound, onError = console.error }) {
  const base = path.resolve(root);
  const spaces = path.join(base, 'aidlc', 'spaces');
  const specify = path.join(base, '.specify'); // US-1401 BR1.9: Spec Kit appearing counts too
  const keep = (p) => {
    const abs = path.resolve(p);
    return abs === base || abs === path.dirname(spaces) || abs === spaces || path.dirname(abs) === spaces || abs === specify;
  };
  let found = false;
  // ignoreInitial is off so a space created between detectProject and this watcher still counts.
  const watcher = chokidar.watch(base, { depth: 2, ignored: (p) => !keep(p) });
  watcher.on('addDir', (p) => {
    const abs = path.resolve(p);
    const isSpace = path.dirname(abs) === spaces && !path.basename(abs).startsWith('.');
    if (found || !(isSpace || abs === specify)) return;
    found = true;
    onFound();
  });
  watcher.on('error', onError);
  const ready = new Promise((resolve) => watcher.once('ready', resolve));
  return { ready, close: () => watcher.close() };
}
