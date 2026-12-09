// Loads AI-DLC data for one project root. All reads go through projectAccess.
// A broken file only affects its own intent; the last good result is returned instead (NFR2, FR7.4).
import { promises as fs } from 'node:fs';
import { exists, listDir, newestMtime, readJsonSafe, readText, resolveInRoot } from './projectAccess.js';
import { mergeIntents } from './parsers/intents.js';
import { readIntentNames } from './intentNames.js';
import { parseState } from './parsers/state.js';
import { parseRuntimeGraph } from './parsers/runtimeGraph.js';
import { categoryOf, mergeParsed, parseAudit, parseAuditFrom, splitFinished } from './parsers/audit.js';
import { buildSpans } from './parsers/spans.js';
import { mergePipeline } from './parsers/pipeline.js';
import { unitDetails, unitStatuses } from './parsers/units.js';
import { pendingQuestions } from './questions.js';
import { agentName, summarizeLedger } from './parsers/ledger.js';
import { addTree, mergeIntentCosts, shardCosts } from './parsers/auditCost.js';
import { opencodeNodes } from './parsers/opencodeUsage.js';
import { localClone, readSnapshots } from './usageSnapshot.js';
import { intentMetrics, parseMarkerHistory, projectMetrics, storyMetrics } from './parsers/velocity.js';
import { latestHarnessSwitch, parkedFromAudit } from './intentPark.js';
import { t } from '../shared/i18n.js';
import { isArchived, isFinished } from '../shared/intentArchive.js';
import { viewFields } from '../shared/frameworkViews.js';
import { PROJECT_FILE, readProjectFile } from './projectFile.js';
import { readReadings, tokenTotals } from './tokenReadings.js';
import { overviewRework } from './rework.js'; // US-1301
import { qualityOf } from './parsers/quality.js'; // US-1305

const PHASE_DIRS = ['initialization', 'ideation', 'inception', 'construction', 'operation', 'verification'];
// ponytail: unbounded per-process cache keyed by root/space/intent; fine for a handful of projects.
const listCache = new Map();
const detailCache = new Map();
const costCache = new Map();

export const LEDGER_PATH = 'aidlc/.aidlc-sessions/usage-ledger.json';
/** Has an entry per agent running now (`{entries: [...]}`), written by AI-DLC's hooks. */
export const INFLIGHT_PATH = 'aidlc/.aidlc-subagent-inflight';

const spacesDir = (space) => `aidlc/spaces/${space}`;
export const intentsDir = (space) => `${spacesDir(space)}/intents`;

export function assertName(name, what) {
  if (typeof name !== 'string' || !/^[^/\\]+$/.test(name) || name.startsWith('.')) {
    throw new Error(t('errors.invalidName', { what, name: String(name) }));
  }
}

async function readTextOrNull(root, rel) {
  try {
    return await readText(root, rel);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export async function listSpaces(root) {
  return (await listDir(root, 'aidlc/spaces')).filter((e) => e.isDir && !e.name.startsWith('.')).map((e) => e.name);
}

/**
 * US-1401 FR1.3, US-1406 FR4.1 (BR4.1): which frameworks the folders show. Reads only (`stat`/`readdir`), shared by
 * detection and the choice screen's scan (NFR3.1).
 * @returns {Promise<{aidlc: boolean, speckit: boolean}>}
 */
export async function foundFrameworks(root) {
  const spaces = (await exists(root, 'aidlc/spaces')) ? await listSpaces(root) : [];
  const speckit = (await listDir(root, '.')).some((e) => e.name === '.specify' && e.isDir);
  return { aidlc: spaces.length > 0, speckit };
}

/** US-1401 FR1.3, US-1406 BR4.1: which framework the project file's read and the folders found give (BR1.1–BR1.4). */
function pickFramework(found, read) {
  if (!read.ok && read.reason === 'missing') return { framework: null, source: 'ask' }; // no saved choice: the choice screen
  const saved = read.ok ? read.value.framework : null;
  if (saved === 'none') return { framework: 'none', source: 'file' }; // US-1503 FR7: Neither needs no folder
  if (found[saved] === true) return { framework: saved, source: 'file' };
  if (found.aidlc) return { framework: 'aidlc', source: 'detected' };
  if (found.speckit) return { framework: 'speckit', source: 'detected' };
  return { framework: null, source: 'detected' };
}

/** US-1408 FR2.3 (BR1.3, BR1.4): why the saved framework was not followed, or null when there was none to follow. */
function savedReason(read, source) {
  if (!read.ok) return read.reason === 'missing' ? null : t('projectFile.unusable', { file: PROJECT_FILE, reason: t(`projectFile.reason.${read.reason}`) });
  return source === 'file' ? null : t('projectFile.savedNotFound', { file: PROJECT_FILE });
}

/**
 * US-1401 FR1.3, FR1.5, US-1408 FR2.2, FR2.3 (contract C1): the project's Detection. The framework kept in
 * `.thadeus/project.json` is followed when its folder is there (BR1.5); otherwise detection falls back and says why
 * (BR1.3, BR1.4). US-1406 BR4.1: with no file at all it asks (`source: 'ask'`). Active-space resolution is unchanged.
 */
export async function detectProject(root) {
  const found = await foundFrameworks(root);
  const read = await readProjectFile(root);
  const { framework, source } = pickFramework(found, read);
  const folderReason = framework === null && source === 'detected' ? t((await exists(root, 'aidlc/spaces')) ? 'errors.noSpace' : 'errors.notAidlc') : null;
  const reason = [savedReason(read, source), folderReason].filter(Boolean).join(' ') || null;
  const detection = { framework, source, found, reason, ...viewFields(framework), activeSpace: null, spaces: [] };
  if (framework !== 'aidlc') return detection;
  const spaces = await listSpaces(root);
  return { ...detection, activeSpace: await readActiveSpace(root, spaces), spaces };
}

/** The space AI-DLC works in now; US-0513 Constraints: it archives only there, so main reads it again before a run. */
export async function readActiveSpace(root, spaces) {
  const known = spaces ?? (await listSpaces(root));
  const named = (await readTextOrNull(root, 'aidlc/active-space'))?.trim();
  return known.includes(named) ? named : known.includes('default') ? 'default' : known[0];
}

async function loadDescription(root, base) {
  const res = await readJsonSafe(root, `${base}/project-description.json`);
  return res.ok && typeof res.value === 'string' ? res.value : null;
}

/** Per-intent fields read from the intent's own files (state + description). */
async function summarizeIntent(root, space, dirName) {
  const base = `${intentsDir(space)}/${dirName}`;
  const stateText = await readTextOrNull(root, `${base}/aidlc-state.md`);
  const state = stateText ? parseState(stateText) : null;
  const pipeline = mergePipeline(state, null);
  // US-0510 FR4.1, FR4.6: the parked mark follows the audit, which the intents watcher reloads on every write.
  const events = await auditEventsOrEmpty(root, base);
  const parked = parkedFromAudit(events);
  return {
    parked: parked.parked,
    parkedStage: state?.parkedStage ?? parked.stage, // US-0087 AC3: the state file's own field first
    parkedAt: parked.at,
    latestHarnessSwitch: latestHarnessSwitch(events), // US-0807 FR5: latest audit record is also the one-line status.
    stateScope: state?.scope ?? null,
    plan: state?.plan ?? null,
    request: await loadDescription(root, base),
    currentStage: state?.currentStage ?? null,
    stateStatus: state?.currentStatus ?? null,
    archivedFrom: state?.archivedFrom ?? null, // US-0513 FR6.2
    done: pipeline.done,
    executed: pipeline.executed,
    // When AI-DLC last wrote the intent's audit log: an agent outside the app is working on it (US-0009).
    activityAt: (await newestMtime(root, `${base}/audit`)) || null
  };
}

/**
 * @param {string[]} [onlyDirs] when given, only these intents are re-read; the rest reuse the cache (FR7.2)
 */
export async function loadIntentList(root, space, onlyDirs) {
  assertName(space, 'space');
  const key = `${root}|${space}`;
  const prev = listCache.get(key);
  const dir = intentsDir(space);

  const indexRes = await readJsonSafe(root, `${dir}/intents.json`);
  // Half-written intents.json: keep the previous index instead of dropping every intent.
  const index = indexRes.ok ? indexRes.value : indexRes.missing ? [] : (prev?.index ?? []);
  const diskDirs = (await listDir(root, dir)).filter((e) => e.isDir && !e.name.startsWith('.')).map((e) => e.name);
  const active = (await readTextOrNull(root, `${dir}/active-intent`))?.trim() ?? null;
  const names = await readIntentNames(root); // US-0508 FR1.6: read on every load, so a rename shows on the next reload

  // US-0060 FR3.1: a folder with no row and no state file holds only git-ignored files; one stat per such folder.
  const indexed = new Set(Array.isArray(index) ? index.map((e) => e?.dirName) : []);
  const unindexed = diskDirs.filter((d) => !indexed.has(d));
  const stated = await Promise.all(unindexed.map((d) => exists(root, `${dir}/${d}/aidlc-state.md`)));
  const withState = new Set(unindexed.filter((_, i) => stated[i]));

  const summaries = new Map(prev?.summaries ?? []);
  const intents = await Promise.all(
    mergeIntents(index, diskDirs, active, names, withState).map(async (intent) => {
      let extra = summaries.get(intent.dirName);
      const reread = !extra || !Array.isArray(onlyDirs) || onlyDirs.includes(intent.dirName);
      if (reread && !intent.missingOnDisk) {
        try {
          extra = await summarizeIntent(root, space, intent.dirName);
          summaries.set(intent.dirName, extra);
        } catch (err) {
          extra = { ...extra, error: err.message, stale: !!extra };
        }
      }
      // US-0509 FR4.2: AI-DLC runs on the state file's scope and writes it first, so it is the plan shown.
      const row = { ...intent, ...extra, scope: extra?.stateScope ?? intent.scope ?? null };
      // US-0513 FR1.6, FR3.1: the one place that says archived, so every reader of `status` and `active` follows. An
      // archived intent is never active (also when active-intent still names it) and not parked while it is archived.
      // US-0087 AC4: a finished intent (also by its state file alone) is never parked; a leftover mark is dropped.
      if (isArchived(row)) return { ...row, status: 'archived', active: false, parked: false };
      return isFinished(row) ? { ...row, parked: false } : row;
    })
  );
  listCache.set(key, { index, summaries });
  return { intents, warning: indexRes.ok || indexRes.missing ? null : indexRes.error };
}

async function walkFiles(root, rel, depth, out) {
  for (const e of await listDir(root, rel)) {
    if (e.name.startsWith('.')) continue;
    const child = `${rel}/${e.name}`;
    if (e.isDir && depth > 0) await walkFiles(root, child, depth - 1, out);
    else if (!e.isDir) out.push(child);
  }
  return out;
}

/** Artifact files grouped by their folder relative to the intent, e.g. "inception/requirements-analysis". */
async function listArtifacts(root, base) {
  const groups = new Map();
  for (const phase of PHASE_DIRS) {
    for (const file of await walkFiles(root, `${base}/${phase}`, 3, [])) {
      const dir = file.slice(base.length + 1, file.lastIndexOf('/'));
      if (!groups.has(dir)) groups.set(dir, []);
      groups.get(dir).push({ name: file.slice(file.lastIndexOf('/') + 1), rel: file });
    }
  }
  return [...groups].map(([dir, files]) => ({ dir, files }));
}

// US-0428: parsed audit shards per project root, intent folder and file name, so a cost refresh parses only what was
// appended since the last one. One entry per shard; dropped when the shard disappears or the project closes.
// ponytail: "only grew" is judged by size; a shard rewritten to a larger size with a changed start would be misread
// until it changes again. AI-DLC only appends, and a shrink or same-size change re-parses fully.
const auditCache = new Map();

/** US-0428: drops a project's parsed audit shards (on project close). */
export function clearAuditCache(root) {
  auditCache.delete(root);
}

async function readRange(abs, from, to) {
  const fh = await fs.open(abs, 'r');
  try {
    const buf = Buffer.alloc(to - from);
    const { bytesRead } = await fh.read(buf, 0, buf.length, from);
    return buf.toString('utf8', 0, bytesRead);
  } finally {
    await fh.close();
  }
}

/** One shard's parsed events (parseAudit's shape), from the cache when it did not change, its tail when it grew. */
async function cachedShard(root, base, name, files) {
  const rel = `${base}/audit/${name}`;
  try {
    const abs = await resolveInRoot(root, rel);
    const { mtimeMs, size } = await fs.stat(abs);
    const old = files.get(name);
    if (old && old.mtimeMs === mtimeMs && old.size === size) return old.events;
    let done, cutByte, tail;
    if (old && size > old.size) {
      tail = await readRange(abs, old.cutByte, size);
      ({ done, cutByte } = old);
    } else {
      tail = await fs.readFile(abs, 'utf8');
      done = [];
      cutByte = 0;
    }
    const parts = splitFinished(tail);
    done = done.concat(parseAuditFrom(parts.head, name, done.length));
    cutByte += Buffer.byteLength(parts.head);
    const events = done.concat(parseAuditFrom(parts.tail, name, done.length));
    files.set(name, { mtimeMs, size, done, cutByte, events });
    return events;
  } catch (err) {
    files.delete(name);
    console.warn(`[audit cache] ${rel}: ${err.message}; parsed in full`);
    return parseAudit(await readText(root, rel), name);
  }
}

/** An intent's audit events in time order with their category; a missing audit folder gives []. */
export async function loadAuditEvents(root, base) {
  const names = (await listDir(root, `${base}/audit`)).filter((e) => !e.isDir && e.name.endsWith('.md')).map((e) => e.name);
  if (!auditCache.has(root)) auditCache.set(root, new Map());
  const intents = auditCache.get(root);
  if (!intents.has(base)) intents.set(base, new Map());
  const files = intents.get(base);
  for (const name of files.keys()) if (!names.includes(name)) files.delete(name);
  if (!names.length) intents.delete(base);
  const lists = await Promise.all(names.map((name) => cachedShard(root, base, name, files)));
  // US-0430 FR3.2 (Step 1 profile: mergeParsed took most of a Cost switch): while every shard's list is the cached one,
  // the merged timeline is too. ponytail: callers share that array and must not change it (none do).
  const memo = MERGED.get(files);
  if (memo && memo.lists.length === lists.length && memo.lists.every((l, i) => l === lists[i])) return memo.events;
  const events = mergeParsed(lists).map((e) => ({ ...e, category: categoryOf(e.event, e.title) }));
  MERGED.set(files, { lists, events });
  return events;
}
const MERGED = new WeakMap();

/**
 * The agents working now (US-0901 "Arbetar nu", US-0025): per agent type, the dispatches no later completion closed,
 * newest first. Read from the audit log alone: AI-DLC's inflight file is emptied by Claude Code's own helper agents
 * (their SUBAGENT_COMPLETED says `Agent Type: unknown`), so those are skipped and the file is not consulted.
 * A refused or interrupted dispatch leaves a ghost: a later dispatch of the same agent type in the same stage
 * replaces it, and a completed stage closes its own. Pure; `events` come from loadAuditEvents in time order.
 * @returns {Array<{agent: string, name: string, startedMs: number, stage: string|null}>}
 */
export function workingAgents(events) {
  // Rewritten on top of buildSpans (US-0304 FR2): open agent spans, newest first.
  const spans = buildSpans(events);
  return spans
    .filter((s) => s.kind === 'agent' && s.open)
    .map((s) => ({ agent: s.agent, name: agentName(s.agent), startedMs: s.startMs, stage: s.stage }))
    .sort((a, b) => b.startedMs - a.startedMs);
}

/** How many agents run now: the entries of AI-DLC's inflight file, 0 when it is missing or broken. */
export async function inflightCount(root) {
  const res = await readJsonSafe(root, INFLIGHT_PATH);
  return res.ok && Array.isArray(res.value?.entries) ? res.value.entries.length : 0;
}

/** The agents working now in one intent; a missing audit folder gives none. */
export async function loadWorkingAgents(root, space, dirName) {
  assertName(space, 'space');
  assertName(dirName, 'intent');
  return workingAgents(await loadAuditEvents(root, `${intentsDir(space)}/${dirName}`));
}

/**
 * US-0213 FR2.2, FR2.3: the active intent's state text and audit events (the space's `active-intent` cursor), as a
 * one-item list; [] when there is no cursor or its intent is finished or archived (US-0513 FR1.6). Read only.
 */
export async function loadHandoffInputs(root, space) {
  const cursor = (await readTextOrNull(root, `${intentsDir(space)}/active-intent`))?.trim();
  if (!cursor || !/^[\w.-]+$/.test(cursor)) return [];
  const base = `${intentsDir(space)}/${cursor}`;
  const stateText = await readTextOrNull(root, `${base}/aidlc-state.md`);
  if (!stateText || /\*\*Status\*\*:\s*complete/i.test(stateText)) return [];
  const index = await readJsonSafe(root, `${intentsDir(space)}/intents.json`);
  const row = Array.isArray(index.value) ? index.value.find((e) => e?.dirName === cursor) : null;
  if (isArchived({ status: row?.status, stateStatus: parseState(stateText).currentStatus })) return [];
  return [{ dirName: cursor, stateText, events: await loadAuditEvents(root, base) }];
}

/** An intent is in progress unless intents.json or aidlc-state.md says it is finished (US-0505 FR1.1). */
export function inProgress(intent) {
  if (intent.missingOnDisk || isArchived(intent) || isFinished(intent)) return false;
  return !(intent.executed > 0 && intent.done >= intent.executed);
}

const questionCache = new Map(); // `${root}|${space}|${dirName}` -> pending questions of that intent

/**
 * The questions and gates AI-DLC waits on in every in-progress intent of one space (US-0505 FR1.1, NFR3).
 * Only the audit logs of in-progress intents are read, and with `onlyDirs` only those intents are re-read.
 * A broken audit log keeps that intent's last result.
 * @param {{root: string, space: string, projectId: string, name: string}} project
 * @param {string[]} [onlyDirs]
 */
export async function loadPendingQuestions(project, onlyDirs) {
  const { root, space } = project;
  const { intents } = await loadIntentList(root, space, onlyDirs);
  const lists = await Promise.all(
    intents.filter(inProgress).map(async ({ dirName }) => {
      const key = `${root}|${space}|${dirName}`;
      if (questionCache.has(key) && Array.isArray(onlyDirs) && !onlyDirs.includes(dirName)) return questionCache.get(key);
      try {
        const events = await loadAuditEvents(root, `${intentsDir(space)}/${dirName}`);
        const pending = pendingQuestions(events, { project, intent: dirName });
        questionCache.set(key, pending);
        return pending;
      } catch (err) {
        console.warn(`Väntande frågor kunde inte läsas för ${dirName}:`, err.message);
        return questionCache.get(key) ?? [];
      }
    })
  );
  return lists.flat();
}

async function buildDetail(root, space, dirName, prev) {
  const base = `${intentsDir(space)}/${dirName}`;
  const warnings = [];
  const stateText = await readTextOrNull(root, `${base}/aidlc-state.md`);
  const state = stateText ? parseState(stateText) : null;

  const graphRes = await readJsonSafe(root, `${base}/runtime-graph.json`);
  let graph = graphRes.ok ? parseRuntimeGraph(graphRes.value) : null;
  if (!graphRes.ok && !graphRes.missing) {
    warnings.push(graphRes.error);
    graph = prev?.graph ?? null; // keep the last good graph while the file is mid-write
  }
  const directiveRes = await readJsonSafe(root, `${base}/.aidlc-engine/active-directive.json`);
  const events = await loadAuditEvents(root, base);
  const files = await listArtifacts(root, base);
  const spans = buildSpans(events);
  // US-0306 FR1, FR3, FR4: per-unit details for the live unit graph; no readings means no cost, never an error.
  const unitInfo = graph?.boltDag ? unitDetails(graph.boltDag, events, spans, files, await readReadings(root, dirName).catch(() => [])) : null;

  return {
    dirName,
    base,
    request: await loadDescription(root, base),
    state,
    graph,
    pipeline: mergePipeline(state, graph),
    events,
    units: graph?.boltDag ? unitStatuses(graph.boltDag, events) : null,
    unitInfo,
    directive: directiveRes.ok ? directiveRes.value : (prev?.directive ?? null),
    files,
    warnings,
    spans
  };
}

/**
 * Reads AI-DLC's usage ledger (read-only, root-confined). Never throws: a missing or broken
 * ledger only hides the cost views (FR1.5, NFR3); a half-written one keeps the last good value (FR5.3).
 * US-1503 FR4.2: `tokens` adds the token logs' totals (`tokenTotals`), the free sessions' among them.
 * ponytail: reads every token log on each call; cache by folder mtime if a project keeps hundreds.
 * @returns {Promise<({available: true, ledger: object, stale?: boolean, warning?: string} | {available: false, reason: string}) & {tokens: object}>}
 */
export async function loadCost(root) {
  return { ...(await loadLedger(root)), tokens: await tokenTotals(root) };
}

async function loadLedger(root) {
  const res = await readJsonSafe(root, LEDGER_PATH);
  const valid = res.ok && res.value && typeof res.value === 'object' && !Array.isArray(res.value);
  if (valid) {
    const cost = { available: true, ledger: res.value };
    costCache.set(root, cost);
    return cost;
  }
  if (res.missing) {
    costCache.delete(root);
    return { available: false, reason: t('errors.ledgerMissing', { path: LEDGER_PATH }) };
  }
  const error = res.ok ? t('errors.ledgerShape', { path: LEDGER_PATH }) : res.error;
  const prev = costCache.get(root);
  if (prev) return { ...prev, stale: true, warning: error };
  console.warn(`Kunde inte läsa ${LEDGER_PATH}:`, error);
  return { available: false, reason: t('cost.loadFailed', { error }) };
}

/** An intent's audit events, or [] with a warning when a shard cannot be read (US-0209 NFR3: the cost view never blanks). */
async function auditEventsOrEmpty(root, base) {
  try {
    return await loadAuditEvents(root, base);
  } catch (err) {
    console.warn(`Kunde inte läsa ${base}/audit:`, err.message);
    return [];
  }
}

/** The project's machines: this one first (when it has a ledger or a part), then the others by host (US-0209 FR4.1). */
function projectMachines(parts, hasLedger, local) {
  const seen = new Map();
  if (hasLedger) seen.set('', { host: local?.host ?? null, local: true });
  for (const x of parts) if (!seen.has(x.local ? '' : x.host)) seen.set(x.local ? '' : x.host, { host: x.host, local: x.local });
  return [...seen.values()].sort((a, b) => b.local - a.local || String(a.host).localeCompare(String(b.host)));
}

/**
 * US-0209 FR1.4, FR2, FR3.4, FR4.1, FR4.2: the cost summary (summarizeLedger's shape) counting every machine: this
 * machine's ledger, every intent's audit shard rows and the committed snapshots in .thadeus/usage/. Each perIntent entry
 * and the project get `machines` and `partial`. An intent without a uuid is matched by its folder (shard rows only).
 * @param {object|null} ledger this machine's parsed usage-ledger.json, or null when it has none
 * @param {Record<string, object>|null} [rates] US-0211 FR2: the current rate table; every figure also gets `currentUsd`
 * @param {object[]} [opencodeMessages] US-0058 FR1: this machine's opencode messages (readOpencodeMessages), added per intent
 * @returns {Promise<{summary: object|null, local: {host: string, cloneId: string}|null, opencode: Record<string, object>}>} summary
 *   null: no cost anywhere; `opencode` the opencode nodes by ledger key ("intent:<uuid>")
 */
export async function loadCrossMachineCost(root, space, intents, ledger, rates = null, opencodeMessages = []) {
  assertName(space, 'space');
  const events = await Promise.all(intents.map((i) => auditEventsOrEmpty(root, `${intentsDir(space)}/${i.dirName}`)));
  const shards = events.map(shardCosts);
  const local = await localClone(
    root,
    shards.flat().map((s) => s.source)
  );
  const snaps = await readSnapshots(root);
  const keyed = intents.map((i) => ({ ...i, uuid: i.uuid ?? `dir:${i.dirName}` }));
  const opencode = opencodeNodes(
    opencodeMessages,
    keyed.map((i, n) => ({ key: `intent:${i.uuid}`, events: events[n] })),
    rates
  );
  const workflows = { ...ledger?.workflows };
  const merged = {};
  let extra = null;
  keyed.forEach((intent, n) => {
    const key = `intent:${intent.uuid}`;
    const snapshots = snaps.filter((s) => s.intents[intent.uuid]).map((s) => ({ host: s.host, cloneId: s.cloneId, node: s.intents[intent.uuid] }));
    const m = mergeIntentCosts({ ledgerNode: ledger?.workflows?.[key] ?? null, local, shards: shards[n], snapshots, rates, opencode: opencode[key] ?? null });
    if (!m) return;
    workflows[key] = m.node;
    extra = addTree(extra, m.extra);
    merged[intent.dirName] = m;
  });
  if (!ledger && !extra) return { summary: null, local, opencode };

  const all = { ...ledger, workflows };
  for (const k of ['totals', 'byModel', 'byAgent']) all[k] = addTree(ledger?.[k], extra?.[k]);
  const summary = summarizeLedger(all, keyed, rates);
  for (const [dir, m] of Object.entries(merged)) Object.assign(summary.perIntent[dir], { machines: m.machines, partial: m.partial, harnesses: m.harnesses });
  const parts = Object.values(merged);
  summary.project.machines = projectMachines(
    parts.flatMap((m) => m.machines),
    !!ledger,
    local
  );
  summary.project.partial = parts.some((m) => m.partial);
  // US-0211 FR2.2, AC1.2.3: audit rows have no 5m/1h split, so their cache writes are priced as 5m; the view says so.
  summary.project.auditFiveMinute = parts.some((m) => m.machines.some((x) => x.source === 'audit'));
  const readings = await Promise.all(intents.map((i) => readReadings(root, i.dirName).catch(() => [])));
  addRework(summary, intents, events, readings);
  await addQuality(root, space, summary, intents, events);
  return { summary, local, opencode };
}

/** US-1305 FR1.7, NFR2: a file that cannot be read is named in the log and counts as missing; it never breaks the view. */
async function readOrMissing(root, rel) {
  try {
    return await readTextOrNull(root, rel);
  } catch (err) {
    console.warn(`Kunde inte läsa ${rel}:`, err.message);
    return null;
  }
}

/** US-1305 FR1.3: the intent's review files (any `reviews/review-NN.md`), dot folders (`.aidlc-engine/`) and `audit/` left out. */
async function reviewFiles(root, dir) {
  let entries;
  try {
    entries = await listDir(root, dir);
  } catch (err) {
    console.warn(`Kunde inte läsa ${dir}:`, err.message);
    return [];
  }
  const inReviews = dir.endsWith('/reviews');
  const found = entries.filter((e) => !e.isDir && inReviews && /^review-.*\.md$/.test(e.name)).map((e) => `${dir}/${e.name}`);
  const subs = entries.filter((e) => e.isDir && !e.name.startsWith('.') && e.name !== 'audit');
  return found.concat(...(await Promise.all(subs.map((e) => reviewFiles(root, `${dir}/${e.name}`)))));
}

/** US-1305 FR1, FR2: each intent with a cost gets `quality` (qualityOf's shape) from the audit events already read. */
async function addQuality(root, space, summary, intents, events) {
  await Promise.all(
    intents.map(async (i, n) => {
      const cost = summary.perIntent[i.dirName];
      if (!cost) return;
      const base = `${intentsDir(space)}/${i.dirName}`;
      const testResults = await readOrMissing(root, `${base}/construction/build-and-test/test-results.md`);
      const reviews = (await Promise.all((await reviewFiles(root, base)).map((rel) => readOrMissing(root, rel)))).filter((t) => t != null);
      cost.quality = qualityOf({ events: events[n], testResults, reviews });
    })
  );
}

/**
 * US-1301 FR5, NFR4: each intent's rework from its stored readings only (the ledger split when it has none), the
 * project's rework and its share of the total, and each timeline bar's rework part (`reworkUsd`).
 */
function addRework(summary, intents, events, readings) {
  const project = { usd: 0, tokens: 0, share: 0, estimate: false };
  intents.forEach((i, n) => {
    const cost = summary.perIntent[i.dirName];
    const r = overviewRework({ events: events[n], readings: readings[n], archived: isArchived(i), finished: isFinished(i), cost });
    if (!r) return;
    cost.rework = { total: r.total, share: r.share, estimate: r.estimate, byStage: r.byStage, unknown: r.unknown }; // US-1303 FR4: byStage, unknown
    project.usd += r.total.usd;
    project.tokens += r.total.tokens;
    project.estimate ||= r.estimate;
  });
  const all = summary.project.total.usd;
  project.share = all > 0 ? Math.min(1, project.usd / all) : 0;
  summary.project.rework = project;
  for (const x of summary.timeline) x.reworkUsd = summary.perIntent[x.dirName]?.rework?.total.usd ?? 0;
}

/**
 * US-0303 FR1–FR4, NFR4: the project's velocity. Every intent's audit is read, archived ones included (FR3.4), each on
 * its own: no `audit/` folder is "missing", a read error is "unreadable", and an audit without events is a row marked
 * `empty`, never a zero (FR4.2). `sources` names what was read and what was not, with paths (FR4.3).
 * @param {object} features loadFeatures' result
 * @param {{tags?: {name: string, date: string|null}[], history?: string|null, featuresDir?: string|null}} git
 *   the release tags, storyMarkerHistory's text (null: git failed) and the folder it read
 */
export async function loadVelocity(root, space, intents, features, { tags = [], history = null, featuresDir = null } = {}) {
  assertName(space, 'space');
  const read = await Promise.all(
    intents.map(async (intent) => {
      const base = `${intentsDir(space)}/${intent.dirName}`;
      const rel = `${base}/audit`;
      if (intent.missingOnDisk || !(await exists(root, rel))) return { intent, missing: { kind: 'missing', path: rel } };
      try {
        return { intent, events: await loadAuditEvents(root, base) };
      } catch (err) {
        console.warn(`Kunde inte läsa ${rel}:`, err.message);
        return { intent, missing: { kind: 'unreadable', path: rel, error: err.message } };
      }
    })
  );
  const missing = read.filter((r) => r.missing).map((r) => r.missing);
  const ok = read.filter((r) => r.events);
  const rows = ok.map(({ intent, events }) => ({
    dirName: intent.dirName,
    slug: intent.slug ?? intent.dirName,
    scope: intent.scope ?? null,
    status: intent.status ?? null,
    archived: isArchived(intent),
    empty: events.length === 0,
    // US-0303 FR4.1: finished by its audit (WORKFLOW_COMPLETED, in intentMetrics) or by intents.json / aidlc-state.md;
    // US-0513 FR6.2: an archived intent that was complete is finished.
    ...intentMetrics(events, { finished: isFinished(intent) })
  }));

  const epics = features?.available ? features.epics : [];
  if (features && !features.available) missing.push({ kind: 'features', path: features.overviewPath });
  for (const e of epics) if (e.file && !e.parsed) missing.push({ kind: 'epic', path: e.file });
  const parsed = history === null ? null : parseMarkerHistory(history);
  if (!parsed && featuresDir) missing.push({ kind: 'git', path: featuresDir });

  const named = ok.map(({ intent }, n) => ({ dirName: intent.dirName, request: intent.request ?? null, startMs: rows[n].startMs }));
  const { stories, releases } = storyMetrics({ features, intents: named, history: parsed?.stories ?? {}, tags });
  return {
    intents: rows,
    stories,
    releases,
    project: projectMetrics(rows, stories),
    sources: {
      intents: rows.length,
      shards: ok.reduce((n, r) => n + new Set(r.events.map((e) => e.source)).size, 0),
      epicFiles: epics.filter((e) => e.file && e.parsed).map((e) => e.file),
      git: parsed && { commits: parsed.commits, fromMs: parsed.fromMs, toMs: parsed.toMs, dir: featuresDir },
      missing
    }
  };
}

export async function loadIntentDetail(root, space, dirName) {
  assertName(space, 'space');
  assertName(dirName, 'intent');
  const key = `${root}|${space}|${dirName}`;
  const prev = detailCache.get(key);
  try {
    const detail = await buildDetail(root, space, dirName, prev);
    detailCache.set(key, detail);
    return detail;
  } catch (err) {
    if (!prev) throw err;
    return { ...prev, stale: true, warnings: [...prev.warnings, err.message] };
  }
}
