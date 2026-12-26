// US-0420 FR2: validate the selected intent and pass its stable ID into agent-session creation. IPC surface for the renderer. Every handler validates its projectId and routes
// file paths through projectAccess, so nothing outside an opened root is reachable.
import { BrowserWindow, app, dialog, ipcMain, net, shell } from 'electron';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { listDir, openRoot, readText, resolveInRoot } from './projectAccess.js';
import {
  INFLIGHT_PATH,
  LEDGER_PATH,
  assertName,
  detectProject,
  foundFrameworks,
  inProgress,
  clearAuditCache,
  intentsDir,
  listSpaces,
  loadAuditEvents,
  loadCost,
  loadCrossMachineCost,
  loadVelocity,
  loadIntentDetail,
  loadIntentList,
  loadHandoffInputs,
  loadPendingQuestions,
  loadWorkingAgents
} from './projectService.js';
import os from 'node:os';
import { readTranscriptContext } from './contextSize.js';
import { loadTokenHistory } from './tokenHistory.js';
import { loadLargeReads } from './largeReads.js';
import { loadRework } from './rework.js'; // US-1301
import { loadSavings, sessionCalls, setDismissed } from './savings.js'; // US-1302
import { HANDOFF_DEFAULTS, createHandoffController, parkRequest } from './sessionHandoff.js';
import { loadAgentProgress, loadSpeckitProgress } from './agentProgress.js';
import { notifyEvent, notifyQuestions } from './notify.js';
import { agentName, summarizeLedger } from './parsers/ledger.js';
import { addTree } from './parsers/auditCost.js';
import { readOpencodeActivityRecords, readOpencodeMessages } from './opencodeDb.js';
import { opencodeActivityEvents } from './opencodeActivity.js';
import { getConfiguredModels } from './models.js';
import { loadRates } from './modelRates.js';
import { TOKENS_DIR, readReadings, readingOf, recordReading, tokenTotals } from './tokenReadings.js';
import { lastTurnBucket, listFreeSessions, readJournals, readSessionLines, readTitles, writeTitle } from './freeSessions.js'; // US-1503
import { markPending, readPromotions, resolvePromotions } from './promotions.js'; // US-1506
import { costTurns, freeShareByWeek } from '../shared/freeShare.js'; // US-1506
import { cachedTurns } from './freeShareCache.js'; // US-1506 NFR2
import { orderFrameworks } from '../shared/promoteRequest.js'; // US-1506
import { buildJournalSpans } from './parsers/journalSpans.js'; // US-1505
import { createAuditTurns } from './auditTurns.js'; // US-1508 FR1.1
import { createSpeckitTokens } from './speckitTokens.js';
import { USAGE_DIR, localClone, snapshotOf, writeSnapshot } from './usageSnapshot.js';
import { CONFIG_WATCH_PATHS, checkHarness, getAidlcConfig } from './aidlcConfig.js';
import { applyPlanEdit, deletePlan, listPlans, planDesignGraph, planStages, previewPlanEdit, savePlan } from './plans.js';
import { apply as applyConfigChange, applyGuardLock, preview as previewConfigChange, previewGuardLock } from './aidlcWrite.js';
import { applyCostRules, costRulesStatus, previewCostRules } from './costRules.js';
import { applyModelChange, checkDrift, estimateCost, ledgerRows, modelOptions, previewModelChange, pricesFromLedger } from './modelChoice.js';
import { createProfileTracker, runProfile, savedProfileNames } from './modelProfiles.js';
import { createUpdater } from './updater.js';
import {
  behindCount,
  changedFiles,
  commitsBetween,
  fetchRemote,
  getGitStatus,
  getRemoteChanges,
  listConflicts,
  listReleaseTags,
  mergedPrLog,
  originUrl,
  predictConflicts,
  remoteStoryBranches,
  showRemoteFile,
  storyMarkerHistory,
  userEmail
} from './git.js';
import { detectPlatform } from './platforms/detect.js';
import { cachedMergedPulls, listComments, listMergedPulls, listPulls, listReleases, listReviews } from './platforms/index.js';
import { deliveryMetrics } from './parsers/delivery.js'; // US-1304
import { clearBitbucket, hasBitbucket, loadBitbucket, saveBitbucket } from './credentials.js';
import { collisions, loadMachines, loadOpenQuestions, matchPull, possibleCollisions, storyComments } from './teamActivity.js';
import { readRuleStatus } from './releases.js';
import {
  createScheduler,
  fetchCycle,
  noteAppWrite,
  planAction,
  reapplyLost,
  recordContent,
  recordTree,
  resolvePlanning,
  runCycle,
  waitingList
} from './planningSync.js';
import { addThadeus, readRecord, recordFile } from './planningRecord.js';
import { syncCycle, watchThadeus } from './thadeusSync.js';
import { storyIdsIn } from './parsers/features.js';
import { runFixed } from './exec.js';
import { park, readParkStatus, unpark, withParkStatus } from './intentPark.js';
import { archiveIntents, unarchiveIntent } from './intentArchive.js'; // US-0513
import { beforeArchive, commitArchive } from './archiveCommit.js'; // US-0513
import { ELSEWHERE_MS, isArchived, isFinished, workBlock } from '../shared/intentArchive.js';
import { NAMES_PATH, setIntentName } from './intentNames.js';
import { DELIVERY_DEFAULT } from './parsers/releases.js';
import { getSetupInfo, runSetup } from './setup.js';
import { getSpeckitSetupInfo, runSpeckitSetup } from './speckitSetup.js';
import { chooseFramework, frameworkScan } from './frameworkChoice.js';
import { detectHarnesses } from './harness.js';
import { TOOL_IDS, getTools, setToolPaths, validateTool } from './tools.js';
import { checkSignIn } from './signIn.js'; // US-0804
import { checkProgram, errorText as checkError, programCommand, projectCommand, projectPlan } from './aidlcUpdate.js';
import { harnessResumeCommand, selectableHarness, setupHarness } from '../shared/harnesses.js';
import { PLANNING_BRANCH_DEFAULT, PLANNING_PUSH_DEFAULT, getProjectSettings, getSettings, setProjectSettings, setSettings, settingsNow } from './settings.js';
import { watchFiles, watchForAidlc, watchIntents, watchOpenFiles, watchProjectFiles } from './watcher.js';
import { createPulseHub, wirePulse } from './pulse.js'; // US-0418
import { createJournal } from './journal.js'; // US-1501
import { backfillSources, createBackfill, opencodeSource } from './journalBackfill.js'; // US-1504
import { prepareJournal, previewJournalShare, readJournalSetting, readProjectFile, writeJournalSetting } from './projectFile.js'; // US-1501
import { listTree, projectFolders, readForEdit, writeFileSafe } from './fileWrite.js';
import { featureWatchPaths, loadFeatures, loadPlanningFeatures, loadStoryLinks } from './features.js';
import { loadDelivered, setHandLink } from './storyLinks.js'; // US-1303
import { loadAiShare, parseMergedPrs } from './aiShare.js'; // US-1306
import { intentRows } from './parsers/teamInsights.js'; // US-1307
import { SPECKIT_WATCH_PATHS, activeFeature, listedFeatures, loadSpeckitFeatures } from './speckitFeatures.js';
import { addMark, markFile, removeMark } from './speckitArchive.js'; // US-1411
import { loadSpeckitRules } from './speckitRules.js'; // US-1404
import { applyHookEdit, previewHookEdit } from './speckitHooksEdit.js'; // US-0906
import { switchFramework, switchPreview, switchTarget } from './frameworkSwitch.js'; // US-1407
import {
  agentCommandFound,
  hasAgentSession,
  killAllSessions,
  killProjectSessions,
  killSession,
  resizeSession,
  spawnSession,
  tapOutput,
  writeSession
} from './pty.js';
import { createAgentChannel } from './agentChannel.js';
import { createHookInstaller, hooksHandlers, statusPusher } from './agentHooks.js';
import { adapters } from './agentAdapters.js';
import { createAgentEventStore } from './agentEvents.js';
import { createAgentIpc } from './agentIpc.js';
import { createTimingLog } from './agentTiming.js';
import { auditContext, auditEvent } from './questions.js';
import { AIDLC_DOCS_URL, applyMenu, parseMenuState, setMenuState } from './menu.js';
import { currentLanguage, setLanguageFromSettings } from './i18n.js';
import { t } from '../shared/i18n.js';
import { APP_REPO_URL } from '../shared/appName.js';
import { HEALTH_IDS, installFor } from '../shared/installCommands.js';
import { coalesced } from './coalesced.js';

// US-0213 FR1.1, US-0215 FR2.1: Claude Code transcripts are read only under this folder.
const CLAUDE_PROJECTS = path.join(os.homedir(), '.claude', 'projects');
const OPEN_IN_EDITOR_EXT = new Set(['.md', '.json', '.txt', '.yaml', '.yml']);
// The Om section's links, by a fixed key: the renderer never names a URL (NFR1, US-0405 FR5.1).
const REPO_URL = APP_REPO_URL; // US-0027
const EXTERNAL_URLS = {
  repo: REPO_URL,
  features: `${REPO_URL}/tree/main/docs/features`,
  docs: AIDLC_DOCS_URL,
  ...Object.fromEntries(HEALTH_IDS.map((id) => [`install-${id}`, installFor(id, process.platform).page])) // US-0805 FR4.1
};
// projectId -> { root, framework, space, watcher, setupWatcher, speckitWatcher, featuresWatcher, featuresKey, configWatcher, sender,
//   models, setupInfo, harnesses, modelOptions, guardLock }
const projects = new Map();
const opencodeActivityTimers = new Map();

/** US-0058 FR1, FR3: refresh supported database activity without asking the shared opencode server for app env vars. */
async function refreshOpencodeActivity(projectId) {
  const p = projects.get(projectId);
  if (!p || !agentStore) return;
  const records = await readOpencodeActivityRecords(p.root);
  if (projects.get(projectId) !== p || !agentStore) return;
  agentStore.ingestActivities(projectId, opencodeActivityEvents(records, p.root)); // US-0079 FR3: only what is new
}

// The app updater (EPIC-04 US-0407); download progress reaches every window as `update:state`.
const updater = createUpdater({
  app,
  getSettings,
  setSettings,
  send: (state) => {
    for (const w of BrowserWindow.getAllWindows()) if (!w.webContents.isDestroyed()) w.webContents.send('update:state', state);
  }
});

// The AI-DLC program check (US-0504 FR3): once after the first window has loaded, again on "Check for updates".
let aidlcStatus = null;
/** US-0504 FR3, NFR2: starts the program check (or returns the one running); checkProgram never rejects. */
export function startAidlcCheck({ force = false } = {}) {
  if (!aidlcStatus || force) aidlcStatus = checkProgram();
  return aidlcStatus;
}

/** The daily check once the window has loaded (US-0407); an offered update reaches the notice as `update:state`. */
export function startUpdateCheck(win) {
  updater.check().then((state) => {
    if (state.status === 'available' && !win.webContents.isDestroyed()) win.webContents.send('update:state', state);
  });
}

const sendConfigChanged = (projectId, p) => {
  if (!p.sender.isDestroyed()) p.sender.send('config:changed', { projectId });
};

/** The model choices of one installed harness, cached per project; preview and apply check against them (NFR4). */
async function harnessModelOptions(p, harness) {
  checkHarness(harness, await p.harnesses);
  p.modelOptions ??= {};
  p.modelOptions[harness] ??= modelOptions(p.root, harness);
  const options = await p.modelOptions[harness];
  if (!options.editable) throw new Error(options.reason);
  return options;
}

/** Per agent from the ledger (US-0904): the models it ran on and its cost; null without a readable ledger. */
async function modelUsage(root) {
  try {
    const cost = await loadCost(root);
    if (!cost.available) return null;
    const { project: summary } = summarizeLedger(cost.ledger, []);
    return {
      totalUsd: summary.total.usd,
      usdByAgent: Object.fromEntries(summary.byAgent.map((r) => [agentName(r.name), r.usd])),
      agentModels: summary.agentModels
    };
  } catch (err) {
    console.warn('Modellernas kostnad kunde inte läsas:', err.message);
    return null;
  }
}

/** The cost estimate for a model change on this project's ledger, or null when it cannot be made. */
async function modelEstimate(root, change) {
  const cost = await loadCost(root);
  if (!cost.available) return null;
  const { project: summary } = summarizeLedger(cost.ledger, []);
  const agents = change.agent ? [change.agent] : null; // a preset or group changes every agent
  return estimateCost(ledgerRows(summary), pricesFromLedger(summary.byModel), { agents, model: change.model });
}

/**
 * US-0211 FR1, NFR2: the current rate table for `project:cost`, loaded once per call (cached in modelRates.js until a
 * file changes). Null when it cannot be loaded, so the recorded figures still show.
 */
async function costRates(root) {
  try {
    return await loadRates(root, { ratesPath: (await getProjectSettings(root)).ratesPath ?? '' });
  } catch (err) {
    console.error('Kunde inte läsa pristabellen:', err.message);
    return null;
  }
}

function project(projectId) {
  const p = projects.get(projectId);
  if (!p) throw new Error(t('errors.unknownProject', { id: String(projectId) }));
  return p;
}

async function closeWatcher(p) {
  const w = p.watcher;
  const s = p.setupWatcher;
  const f = p.featuresWatcher;
  const c = p.configWatcher;
  const e = p.editorWatcher;
  const h = p.headWatcher;
  const k = p.speckitWatcher;
  const th = p.thadeusWatcher;
  const r = p.refsWatcher;
  clearTimeout(p.refsTimer);
  p.refsWatcher = null;
  p.thadeusWatcher = null;
  p.watcher = null;
  p.setupWatcher = null;
  p.speckitWatcher = null;
  p.featuresWatcher = null;
  p.featuresKey = null;
  p.configWatcher = null;
  p.editorWatcher = null;
  p.headWatcher = null;
  // US-0506 u4 SCD31: the hooks watcher, previews and isCurrent keys go with the project.
  await Promise.all([
    w?.close(),
    s?.close(),
    f?.close(),
    c?.close(),
    e?.close(),
    h?.close(),
    k?.close(),
    th?.close(),
    r?.close(),
    installer?.closeProject(p.id)
  ]);
}

/**
 * US-1402 BR6.7: a Spec Kit project's specs/** and its feature and version files, pushed as `speckit:changed` (C5).
 * The paths never change, so a new feature folder is seen without a restart. A failure only stops live updates.
 */
function watchSpeckit(projectId) {
  const p = project(projectId);
  if (p.speckitWatcher) return;
  try {
    p.speckitWatcher = watchFiles({
      root: p.root,
      paths: SPECKIT_WATCH_PATHS,
      onChange: (paths) => {
        if (!p.sender.isDestroyed()) p.sender.send('speckit:changed', { projectId, paths });
        resolvePromoted(projectId); // US-1506 FR3.1, FR3.5: a new feature may be a promoted session's
      },
      onError: (err) => console.error(`Bevakning av Spec Kit-filerna misslyckades för ${p.root}:`, err)
    });
  } catch (err) {
    console.error(`Bevakning av Spec Kit-filerna kunde inte startas för ${p.root}:`, err);
  }
}

/**
 * US-1411 FR1.4, FR2.2, NFR1: archives or unarchives (`write` is addMark or removeMark) the feature folder `dir` of a Spec
 * Kit project. The name is checked against the folders listed now before it becomes a path, and the active one is not archived.
 * @returns {Promise<{ok: true} | {ok: false, error: string}>}
 */
async function writeMark(projectId, dir, write) {
  const p = project(projectId);
  const refuse = (key) => ({ ok: false, error: t(`speckit.archive.${key}`) });
  if (p.framework !== 'speckit') return refuse('notSpeckit');
  if (typeof dir !== 'string') return refuse('notListed');
  try {
    const { dirs, active } = await listedFeatures(p.root);
    if (!dirs.includes(dir)) return refuse('notListed');
    if (write === addMark && dir === active) return refuse('active');
    await write(p.root, dir);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: t('projectFile.errors.writeFailed', { file: markFile(dir), reason: err.code ?? err.message }) };
  }
}

/** Watches exactly the files open in the editor; each change sends `file:changed` with its relative path (US-1001). */
async function watchEditorFiles(projectId, rels) {
  const p = project(projectId);
  const old = p.editorWatcher;
  p.editorWatcher = null;
  await old?.close();
  const files = (
    await Promise.all(
      rels.map((rel) =>
        resolveInRoot(p.root, rel).then(
          (abs) => [abs, rel],
          () => null
        )
      )
    )
  ).filter(Boolean);
  if (!files.length) return;
  const relOf = new Map(files);
  p.editorWatcher = watchOpenFiles({
    files: [...relOf.keys()],
    onChange: (abs) => {
      if (relOf.has(abs) && !p.sender.isDestroyed()) p.sender.send('file:changed', { projectId, rel: relOf.get(abs) });
    },
    onError: (err) => console.error(`Bevakning av öppna filer misslyckades för ${p.root}:`, err)
  });
}

// Closing a window or quitting asks the renderer first while an editor has unsaved changes (US-1001).
const closeAllowed = new WeakSet();
let quitting = false;
export const noteQuitting = () => {
  quitting = true;
};
/** Every close of `win` waits for the renderer's `app:closeConfirmed`, unless its renderer is gone. */
export function guardClose(win) {
  win.on('close', (event) => {
    if (closeAllowed.has(win) || win.webContents.isDestroyed()) return;
    event.preventDefault();
    win.webContents.send('app:confirmClose');
  });
  win.webContents.on('render-process-gone', () => closeAllowed.add(win));
}

/**
 * US-0015: git rewrites `.git/HEAD` on every branch switch, also one made outside the app; each change sends
 * git:headChanged, so the header reads the branch again.
 */
function watchGitHead(projectId) {
  const p = project(projectId);
  try {
    // ponytail: a project below the repo root, or a worktree (`.git` is a file), has no `.git/HEAD` here; its label stays as read.
    p.headWatcher = watchOpenFiles({
      files: [path.join(p.root, '.git', 'HEAD')],
      onChange: () => {
        if (!p.sender.isDestroyed()) p.sender.send('git:headChanged', { projectId });
      },
      onError: (err) => console.error(`Bevakning av grenen misslyckades för ${p.root}:`, err)
    });
  } catch (err) {
    console.error(`Bevakning av grenen kunde inte startas för ${p.root}:`, err); // only the live label stops
  }
}

const REFS_DEBOUNCE_MS = 300;

/**
 * US-0610 FR3.1, FR1.4: the planning views read again when the record changes or a ref they read from moves: local
 * `main`, `dash/planning`, the docs branch, origin's refs, `packed-refs` and `FETCH_HEAD`. A burst is one
 * features:changed, 300 ms after its last change. A failure only stops this live reload.
 * ponytail: the docs branch is read once, at open; a changed planning branch setting is watched from the next open.
 */
async function watchPlanningRefs(projectId) {
  const p = project(projectId);
  try {
    const settings = await getProjectSettings(p.root);
    const git = path.join(p.root, '.git');
    const heads = ['main', 'dash/planning', settings.planningBranch ?? PLANNING_BRANCH_DEFAULT].map((b) => path.join(git, 'refs', 'heads', b));
    const record = recordFile(app.getPath('userData'), p.root);
    // NFR4: `.thadeus` entries share the record file; only a change of the planning entries reloads the views.
    const planningOf = async () => JSON.stringify((await readRecord(app.getPath('userData'), p.root)).actions.filter((a) => a.kind !== 'thadeus'));
    p.planningSeen = await planningOf();
    if (!projects.has(projectId)) return;
    p.refsWatcher = watchOpenFiles({
      files: [record, ...heads, path.join(git, 'refs', 'remotes', 'origin'), path.join(git, 'packed-refs'), path.join(git, 'FETCH_HEAD')],
      onChange: (file) => {
        p.refsMoved ||= file !== record;
        clearTimeout(p.refsTimer);
        p.refsTimer = setTimeout(async () => {
          const moved = p.refsMoved;
          p.refsMoved = false;
          if (moved) sendFeaturesChanged(projectId, p);
          const seen = await planningOf().catch(() => null);
          if (!moved && seen !== p.planningSeen) sendFeaturesChanged(projectId, p);
          p.planningSeen = seen;
        }, REFS_DEBOUNCE_MS);
      },
      onError: (err) => console.error(`Bevakning av planeringens refs misslyckades för ${p.root}:`, err)
    });
  } catch (err) {
    console.error(`Bevakning av planeringens refs kunde inte startas för ${p.root}:`, err);
  }
}

/** The settings files and plan folders behind the Configuration view; each change sends config:changed (US-0901 FR6.1). */
function watchConfig(projectId) {
  const p = project(projectId);
  try {
    p.configWatcher = watchFiles({
      root: p.root,
      paths: [...CONFIG_WATCH_PATHS, INFLIGHT_PATH], // the inflight file changes "Arbetar nu"
      onChange: (list = []) => {
        if (p.sender.isDestroyed()) return;
        p.sender.send('config:changed', { projectId });
        // US-0907 FR3, FR4.2: a changed plan file is the composed plan (or the RECOMPOSED confirmation) arriving.
        // ponytail: any plan file write counts, a hand edit too; switch to a composer event when AI-DLC emits one.
        const paths = list.filter((path) => /(^|\/)scopes\//.test(path));
        if (!paths.length) return;
        p.sender.send('plan:composed', { projectId, paths });
        p.sender.send('plan:recomposed', { projectId, paths });
      },
      onError: (err) => console.error(`Bevakning av AI-DLC-konfigurationen misslyckades för ${p.root}:`, err)
    });
  } catch (err) {
    console.error(`Bevakning av AI-DLC-konfigurationen kunde inte startas för ${p.root}:`, err); // only live reload stops
  }
}

/** The watched space's intents from the cached list; [] without a space. */
async function spaceIntents(p) {
  return p.space ? (await loadIntentList(p.root, p.space, [])).intents : [];
}

/** The active intent of the watched space from the cached list, or null (US-0901 FR3.3). Never throws. */
async function activeIntent(p) {
  if (!p.space) return null;
  try {
    return (await loadIntentList(p.root, p.space, [])).intents.find((i) => i.active) ?? null;
  } catch (err) {
    console.warn(`Aktiv intent kunde inte läsas för ${p.root}:`, err.message);
    return null;
  }
}

const sendFeaturesChanged = (projectId, p) => {
  if (!p.sender.isDestroyed()) p.sender.send('features:changed', { projectId });
};

/**
 * Watches the feature docs unless the project setting is "hide" (EPIC-06 FR2.7). Restarted when the path
 * or the linked epic folders change. Never throws: a failure only stops live updates of the Features view.
 */
async function syncFeaturesWatch(projectId) {
  const p = projects.get(projectId);
  if (!p) return;
  try {
    const settings = await getProjectSettings(p.root);
    const paths = settings.featureDocs === 'hide' ? null : featureWatchPaths(settings.featuresPath, await loadFeatures(p.root, settings.featuresPath));
    const key = paths ? paths.join('\n') : null;
    if (key === p.featuresKey || !projects.has(projectId)) return;
    const old = p.featuresWatcher;
    p.featuresWatcher = null;
    p.featuresKey = key;
    await old?.close();
    if (!paths) return;
    p.featuresWatcher = watchFiles({
      root: p.root,
      paths,
      onChange: () => {
        sendFeaturesChanged(projectId, p);
        recordSeen(projectId); // US-0608 FR2.1: a write from a terminal session is recorded as soon as it is seen
        syncFeaturesWatch(projectId); // a new epic folder in the overview is picked up
      },
      onError: (err) => console.error(`Bevakning av feature-dokument misslyckades för ${p.root}:`, err)
    });
  } catch (err) {
    console.error(`Bevakning av feature-dokument kunde inte startas för ${p.root}:`, err);
  }
}

/**
 * A folder with no framework is watched until a space or `.specify/` appears, then it is detected again (FR4.6).
 * US-1401 BR1.9: it acts when the framework changed, and only an AI-DLC project gets the space watcher.
 */
function watchForSetup(projectId) {
  const p = project(projectId);
  p.setupWatcher = watchForAidlc({
    root: p.root,
    onFound: async () => {
      try {
        await applyDetection(projectId);
      } catch (err) {
        console.error(`Omdetektering misslyckades för ${p.root}:`, err);
      }
    },
    onError: (err) => console.error(`Bevakning efter AI-DLC misslyckades för ${p.root}:`, err)
  });
}

/**
 * US-1401 BR1.9, US-1406 NFR7.1, US-1407 NFR7.4: the one owner of following a new Detection, for the setup watcher,
 * a saved first-open choice and a switch alike. With no `detection` it detects the project again and does nothing
 * while there is no framework. Only the old framework's watcher closes (and a setup watcher); the hooks, head,
 * config, editor and `.thadeus` watchers stay. The push goes out before this returns.
 */
async function applyDetection(projectId, detection = null) {
  const p = project(projectId);
  detection ??= await detectProject(p.root);
  if (detection.framework === null || !projects.has(projectId)) return;
  const setup = p.setupWatcher;
  p.setupWatcher = null;
  await setup?.close();
  p.framework = detection.framework;
  if (detection.framework === 'aidlc') {
    const kit = p.speckitWatcher;
    p.speckitWatcher = null;
    await kit?.close();
    await watchSpace(projectId, detection.activeSpace);
  } else if (detection.framework === 'speckit') {
    const intents = p.watcher;
    p.watcher = null;
    p.space = null;
    p.questions = null; // the old intents' questions leave the popup
    await intents?.close();
    watchSpeckit(projectId);
  }
  if (!p.sender.isDestroyed()) p.sender.send('project:detected', { projectId, detection });
}

/** US-1407 BR8.1, BR8.5, BR8.6: one switch; `to` is checked against the framework the project is on now. */
async function switchOnce(projectId, to) {
  const p = project(projectId);
  switchTarget(p.framework, to);
  const res = await switchFramework(p.root, to);
  if (res.ok && res.detection) await applyDetection(projectId, res.detection);
  return res;
}

// Waiting questions (US-0505). Ids seen in a project's first computation waited already when the app started
// (or the project was opened): they are listed, but give no popup or notification (FR1.4).
const startedWith = new Set();
let activeProjectId = null; // told by the renderer; main does not know which tab is shown

/** Every open project's waiting questions, newest first, each marked `early` when it waited from the start. */
function allQuestions() {
  return [...projects.values()]
    .flatMap((p) => p.questions ?? [])
    .map((q) => ({ ...q, early: startedWith.has(q.id) }))
    .sort((a, b) => b.timeMs - a.timeMs);
}

function publishQuestions() {
  const list = allQuestions();
  const senders = new Set([...projects.values()].map((p) => p.sender));
  for (const s of senders) if (!s.isDestroyed()) s.send('questions:changed', list);
}

/** Recomputes one project's questions (only `dirNames` when given), pushes the list and notifies new ones (FR1.4, FR3.1). */
async function refreshQuestions(projectId, dirNames) {
  const p = projects.get(projectId);
  if (!p?.space) return;
  const space = p.space;
  try {
    const list = await loadPendingQuestions({ root: p.root, space, projectId, name: path.basename(p.root) }, dirNames);
    if (projects.get(projectId) !== p || p.space !== space) return; // closed or switched space meanwhile
    if (!p.questions) for (const q of list) startedWith.add(q.id);
    p.questions = list;
    publishQuestions();
    agent?.publish(projectId); // the dialog lists these as audit events while no hook session runs (US-0506 BR2.7)
    handoff?.refreshBoundary(projectId).catch((err) => console.warn('[handoff] boundary failed:', err.message)); // US-0213 FR2.2
    const fresh = list.filter((q) => !startedWith.has(q.id));
    if (fresh.length) {
      const win = p.sender.isDestroyed() ? null : BrowserWindow.fromWebContents(p.sender);
      notifyQuestions(fresh, { settings: settingsNow(), win, activeProjectId }); // US-0506 u5 PD51: no await
    }
  } catch (err) {
    console.error(`Väntande frågor kunde inte räknas om för ${p.root}:`, err);
  }
}

// Agent dialogs (US-0506 u1). Built once in registerIpc, where userData is known.
// US-0506 u4 C5: an agent tab gets a channel session only when the installer finds its harness's hooks current for the
// project (isCurrent, from memory); every other tab gets no THADEUS_* variable and the dialog shows today's audit questions.
let agent = null;
let installer = null;
let handoff = null; // US-0213
let agentStore = null;
let agentChannel = null; // US-0087: to find a working agent's tab
let pulseHub = null; // US-0418

/** BR7.15: the harnesses a project uses: its folder markers, or an agent tab of it opened in this app run. */
async function usedHarnesses(projectId) {
  const p = projects.get(projectId);
  if (!p) return [];
  const detected = await Promise.resolve(p.harnesses).catch(() => []);
  return [...new Set([...(detected ?? []).filter((d) => d.installed).map((d) => d.id), ...p.agentTabs])];
}

function agentWiring() {
  if (agent) return agent;
  installer = createHookInstaller({
    log: (line) => console.warn(line),
    usedOf: usedHarnesses,
    record: (root, entry) => addThadeus(app.getPath('userData'), root, entry), // US-0609 FR3.3: the install ends in a commit
    // RD42: a harness that stops being current ends its running sessions; the push reaches every window (BR7.17).
    onStatus: statusPusher({ senders: () => new Set([...projects.values()].map((p) => p.sender)), demote: (root, harness) => agent.demote(root, harness) })
  });
  const hooksCurrent = installer.isCurrent;
  const userData = app.getPath('userData');
  const timing = createTimingLog({ dir: path.join(userData, 'logs'), on: process.env.THADEUS_TIMING === '1' });
  const channel = createAgentChannel({ root: path.join(userData, 'agent-channel') });
  agentChannel = channel;
  const questionsOf = (projectId) => projects.get(projectId)?.questions ?? [];
  const store = createAgentEventStore({
    channel,
    adapters,
    pty: { write: writeSession, tapOutput },
    timing,
    contextOf: (projectId) => auditContext(questionsOf(projectId)),
    rootOf: (projectId) => projects.get(projectId)?.root ?? null, // US-0098 FR1.6: opencode paths made project-relative
    auditEventsOf: (projectId) => questionsOf(projectId).map((q) => auditEvent({ ...q, early: startedWith.has(q.id) })),
    settings: settingsNow // US-0506 u5 D2: a reply's state at arrival
  });
  agentStore = store;
  // US-0506 u5 D5, PD50: one notification decision per accepted event, in the store's own turn.
  store.onAdded((ev) => {
    const p = projects.get(ev.projectId);
    const win = p && !p.sender.isDestroyed() ? BrowserWindow.fromWebContents(p.sender) : null;
    notifyEvent(ev, { settings: settingsNow(), win, activeProjectId, projectName: p ? path.basename(p.root) : '', timing });
  });
  agent = createAgentIpc({
    channel,
    store,
    timing,
    hooksCurrent,
    senders: () => new Set([...projects.values()].map((p) => p.sender)),
    validateIntent: async (projectId, intentId) => {
      if (intentId === null) return true;
      const p = projects.get(projectId);
      if (!p?.space) return false;
      return (await spaceIntents(p)).some((intent) => intent.dirName === intentId);
    }
  });
  // US-0213: the session handoff. Transcripts are read only under ~/.claude/projects (FR1.1); nothing is written in the
  // project, only compact.txt in the app's own session folder (NFR1).
  handoff = createHandoffController({
    store,
    readContext: (file) => readTranscriptContext(file, CLAUDE_PROJECTS),
    ratesOf: async (projectId) => (await costRates(project(projectId).root))?.rates ?? {},
    settingsOf: async (projectId) => ({ ...HANDOFF_DEFAULTS, ...(await getProjectSettings(project(projectId).root)).handoff }),
    inputsOf: async (projectId) => {
      const p = projects.get(projectId);
      return p?.space ? loadHandoffInputs(p.root, p.space) : [];
    },
    writeInstruction: (sessionId, text) => channel.writeInstruction(sessionId, text),
    expectSession: (sessionId, on) => channel.expectSession(sessionId, on) // US-0085 FR2.5
  });
  store.onSignal((note) => handoff.onSignal(note));
  // US-1409 BR1.1: a turn end of a Spec Kit project credits its feature's token log (cursor in user data, NFR3.5);
  // an AI-DLC project keeps its ledger readings untouched. US-1503 FR4.1: a free turn, in any project, credits the
  // session's own `free-<harness>-<sessionId>` bucket instead.
  const speckitTokens = createSpeckitTokens({
    userDataDir: userData,
    projectsDir: CLAUDE_PROJECTS,
    ratesOf: async (root) => (await costRates(root))?.rates ?? {}
  });
  store.onSignal(async (note) => {
    const p = projects.get(note.projectId);
    const transcriptPath = note.kind === 'reply' ? note.parsed.signals?.transcriptPath : null;
    const usage = note.kind === 'usage' ? note.parsed.usage : null;
    if (!p || !(transcriptPath || usage)) return;
    try {
      // US-1508 FR4.1: the turn end classifies with the same context as the list, audit turns included.
      await journalOf(p.root)?.flushAll();
      // US-0081 FR3.2; US-0089 AC3: a free session that wrote user stories credits `stories-<harness>-<sessionId>`.
      const free = await lastTurnBucket(p.root, note.harness, note.sessionId, { ...(await turnContext(p)), indexDir: path.join(userData, 'free-flight') });
      const bucket = free ?? (p.framework === 'speckit' ? undefined : null);
      // A null bucket only moves the transcript cursor, so a later free turn is not credited with this turn's tokens.
      await speckitTokens.onTurn({ root: p.root, harness: note.harness, sessionId: note.sessionId, transcriptPath, usage, bucket });
    } catch (err) {
      console.warn(`[free flight] turn end not credited: ${err.message}`);
    }
  });
  // US-0214 FR2.3: the activity rows of a project, pushed to every window within 2 s of a change.
  store.onActivity((change) => {
    for (const p of projects.values()) if (!p.sender.isDestroyed()) p.sender.send('agent:activity', change);
  });
  // US-0418 FR3, FR4: the Pulse view's touches per project, one batched push per 2 s to the project's window.
  pulseHub = createPulseHub({
    // US-0077 FR2, NFR1: Linux polls (inotify is not recursive and runs out of watches); macOS keeps FSEvents.
    watch: (root, onChange) =>
      watchProjectFiles(root, onChange, (err) => console.warn(`[pulse] watch failed for ${root}:`, err.code ?? err.message), {
        usePolling: process.platform === 'linux'
      }),
    push: (projectId, snapshot) => {
      const p = projects.get(projectId);
      if (p && !p.sender.isDestroyed()) p.sender.send('pulse:changed', { projectId, snapshot });
    },
    // US-0100 FR3.5, ADR-005: the free-session index Free flight reads, for the files free sessions changed
    freeOf: async (projectId) => {
      const p = projects.get(projectId);
      if (!p) return { entries: [], context: {} };
      return { entries: await readJournals(p.root, { indexDir: path.join(userData, 'free-flight') }), context: await turnContext(p) };
    }
  });
  wirePulse({ events: store, hub: pulseHub, rootOf: (projectId) => projects.get(projectId)?.root ?? null });
  // US-1501 FR1: every parsed event goes to its project's journal; an event of an unknown project is not written.
  store.onEvent((ev) => journalOf(projects.get(ev.projectId)?.root)?.record(ev));
  return agent;
}

/** US-1501 FR1, FR6: one journal per project root, made on its first event; old journals are pruned once at that point. */
const journals = new Map();
function journalOf(root) {
  if (!root) return null;
  let journal = journals.get(root);
  if (!journal) {
    journal = createJournal({ root, prepare: () => prepareJournal(root), shardSize: () => auditShardSize(root) });
    journals.set(root, journal);
    readJournalSetting(root)
      .then((setting) => journal.prune(setting))
      .catch((err) => console.warn(`[journal] prune failed for ${root}:`, err.message));
  }
  return journal;
}

/**
 * US-1504 FR2, NFR2: one transcript backfill per open project, started next to the journal. Transcripts are read only
 * under ~/.claude/projects (NFR1); `freeflight:changed` tells the project's window to reload its list. ponytail: two
 * windows on the same root each run their own backfill; they write the same files, so share one per root if that shows.
 */
const backfills = new Map();
function startBackfill(projectId, root) {
  const backfill = createBackfill({
    root,
    projectsDir: CLAUDE_PROJECTS,
    watch: watchFiles,
    sources: [opencodeSource(root)], // FR7.2: the spike found opencode's history usable
    prepare: () => prepareJournal(root),
    onUpdate: () => {
      const p = projects.get(projectId);
      if (p && !p.sender.isDestroyed()) p.sender.send('freeflight:changed', { projectId });
    }
  });
  backfills.set(projectId, backfill);
  backfill.start();
}

/**
 * US-1502 FR4, FR4.1: the byte size of this clone's audit shard in the active intent, for the journal's turn edges.
 * Null when there is no project, space, active intent or clone id, or the shard cannot be read.
 */
async function auditShardSize(root) {
  try {
    const p = [...projects.values()].find((x) => x.root === root);
    const intent = p && (await activeIntent(p));
    if (!intent) return null;
    const dir = `${intentsDir(p.space)}/${intent.dirName}/audit`;
    const clone = await localClone(
      root,
      (await listDir(root, dir)).map((e) => e.name)
    );
    if (!clone) return null;
    return (await fs.stat(await resolveInRoot(root, `${dir}/${clone.host}-${clone.cloneId}.md`))).size;
  } catch {
    return null;
  }
}

/** US-0213 NFR4: the handoff page's calls; the renderer names an event id and one fixed choice only. */
const HANDOFF_CHOICES = new Set(['compact', 'fresh', 'clear', 'clearResume']);
const handoffId = (id) => {
  if (typeof id !== 'string' || !id || id.length > 64) throw new Error(t('agentDialog.errors.unknownEvent'));
  return id;
};
const handoffChoice = (c) => {
  if (!HANDOFF_CHOICES.has(c)) throw new Error(t('errors.invalidValue', { what: 'choice', value: String(c) }));
  return c;
};
const handoffHandlers = {
  'handoff:commands': async (_event, id, choice) => handoff?.commandsFor(handoffId(id), handoffChoice(choice)) ?? null,
  'handoff:park': async (_event, id) => handoff?.park(handoffId(id)) ?? null, // US-0039 FR2.1, FR2.2
  'handoff:idle': async (_event, id) => handoff?.idle(handoffId(id)) ?? false,
  'handoff:waitReady': async (_event, id) => handoff?.waitReady(handoffId(id)) ?? false,
  'handoff:waiting': async (_event, id, on) => agentStore?.setHandoff(handoffId(id), on === true ? 'waiting' : 'shown'),
  'handoff:sent': async (_event, id, choice) => handoff?.sent(handoffId(id), handoffChoice(choice))
};

// The Journal section (US-1501 FR8, FR7.2): the renderer names a project id only; main resolves its root.
const journalHandlers = {
  'journal:get-setting': async (_event, projectId) => readJournalSetting(project(projectId).root),
  'journal:preview': async (_event, projectId, share) => previewJournalShare(project(projectId).root, share === true),
  'journal:set-setting': async (_event, projectId, setting) => writeJournalSetting(project(projectId).root, setting)
};

/** US-1506 FR3.1: the intent and Spec Kit feature folder names there now; a failed read gives []. */
async function promotionNames(p) {
  const [intents, features] = await Promise.all([
    spaceIntents(p)
      .then((list) => list.map((i) => i.dirName))
      .catch(() => []),
    listedFeatures(p.root)
      .then((f) => f.dirs)
      .catch(() => [])
  ]);
  return { intents, features };
}

/** US-1506 FR3.1, FR3.4: links pending promotions to new intents or features; a change reloads Free flight. Never throws. */
async function resolvePromoted(projectId) {
  const p = projects.get(projectId);
  if (!p) return;
  try {
    if (!Object.keys((await readPromotions(p.root)).pending).length) return; // nothing waits: no folder reads
    const { changed } = await resolvePromotions(p.root, await promotionNames(p), Date.now());
    if (changed && !p.sender.isDestroyed()) p.sender.send('freeflight:changed', { projectId });
  } catch (err) {
    console.warn(`[free flight] promotions not resolved for ${p.root}:`, err.message);
  }
}

/** US-1506 FR2.2: the newest creation time among `names` under `rel`, or null. ponytail: one stat per folder. */
async function newestMs(root, rel, names) {
  const times = await Promise.all(
    names.map((n) =>
      fs.stat(path.join(root, rel, n)).then(
        (st) => st.birthtimeMs || st.mtimeMs,
        () => null
      )
    )
  );
  const known = times.filter(Number.isFinite);
  return known.length ? Math.max(...known) : null;
}

/**
 * US-1506 FR4.1, FR4.2, NFR2: the weekly free share: every journal session's turns with their working time (from the
 * per-journal cache, loop-back 1), and every token log's readings with their dollars.
 */
async function freeShare(p) {
  const indexDir = path.join(app.getPath('userData'), 'free-flight'); // US-1506 NFR2 (loop-back 2): the saved turn index
  const turns = await cachedTurns(p.root, await readJournals(p.root), await turnContext(p), Date.now(), { indexDir });
  const names = await fs.readdir(path.join(p.root, TOKENS_DIR)).catch(() => []);
  for (const name of names.filter((n) => n.endsWith('.json'))) {
    const key = name.slice(0, -'.json'.length);
    turns.push(...costTurns(key, await readReadings(p.root, key).catch(() => [])));
  }
  return freeShareByWeek(turns);
}

// The Free flight view (US-1503 FR1, FR4, FR5): the renderer names a project id; main reads the journal under its root.
const freeFlightHandlers = {
  'freeflight:list': async (_event, projectId) => {
    const p = project(projectId);
    const [pulls, { byKey }, titles, { promoted }] = await Promise.all([
      platformOf(p).then((platform) => asValue(() => cachedMergedPulls(platform, PLATFORM_DEPS))), // US-0430 FR5.2: once a minute
      tokenTotals(p.root),
      readTitles(p.root),
      readPromotions(p.root) // US-1506 FR3.2
    ]);
    const sessions = await listFreeSessions(p.root, {
      ...(await turnContext(p)),
      pulls: pulls.ok ? pulls.value : [],
      titles,
      promoted,
      costs: byKey,
      errors: backfills.get(projectId)?.errors() ?? {}, // US-1504 FR5.2
      readingsOf: (bucket) => readReadings(p.root, bucket), // US-1509 FR6.4: per-turn costs, file reads only (NFR4)
      indexDir: path.join(app.getPath('userData'), 'free-flight') // US-0081 FR3.2
    });
    // US-1504 FR7.2, FR7.3: the project's coding tools whose sessions outside the app cannot be rebuilt, with the reason.
    const installed = (await Promise.resolve(p.harnesses).catch(() => [])).filter((h) => h.installed).map((h) => h.id);
    const sources = backfillSources(installed).filter((s) => !s.available);
    return { sessions, sources }; // US-1507 FR8: the view sums the total over these sessions only
  },
  'freeflight:rename': async (_event, projectId, key, title) => writeTitle(project(projectId).root, key, title),
  'freeflight:timeline': async (_event, projectId, key) => freeTimeline(project(projectId).root, key),
  // US-1506 FR3.1: the request was placed in the agent tab; the 2 hours start now, with the folders there now as known.
  'freeflight:promote': async (_event, projectId, key, framework) => {
    const p = project(projectId);
    const names = await promotionNames(p);
    return markPending(p.root, key, framework, Date.now(), framework === 'speckit' ? names.features : names.intents);
  },
  // US-1506 FR2: the installed frameworks, the saved choice first, else the one with the newest intent or feature.
  'freeflight:frameworks': async (_event, projectId) => {
    const p = project(projectId);
    const [found, saved, names] = await Promise.all([foundFrameworks(p.root), readProjectFile(p.root), promotionNames(p)]);
    return orderFrameworks({
      found,
      chosen: saved.ok ? saved.value.framework : null,
      newestAidlc: p.space ? await newestMs(p.root, intentsDir(p.space), names.intents) : null,
      newestSpeckit: await newestMs(p.root, 'specs', names.features)
    });
  },
  'freeflight:share': async (_event, projectId) => freeShare(project(projectId)) // US-1506 FR4
};

/**
 * US-1505 FR3, FR4.3–FR4.5: one free session's timeline, `{status, spans, commits, rebuilt}`. `status` is `ok`, `empty`
 * (no lines) or `error` (the journal could not be read); a key that is not a journal name throws. Commits are those
 * between the session's first and last HEAD, each with its commit time; a rebuilt session has none (FR4.4).
 */
async function freeTimeline(root, key) {
  const none = { spans: [], commits: [], rebuilt: false };
  let lines;
  try {
    lines = await readSessionLines(root, key);
  } catch (err) {
    if (err.message.startsWith('bad session key')) throw err;
    console.warn(`[free flight] timeline of ${key} unreadable: ${err.message}`);
    return { status: 'error', ...none };
  }
  if (!lines.length) return { status: 'empty', ...none };
  const rebuilt = lines.some((l) => l.rebuilt === true);
  const heads = lines.map((l) => l.git?.head).filter((h) => typeof h === 'string');
  const commits = rebuilt ? [] : await commitsBetween(root, heads[0], heads.at(-1), {});
  return { status: 'ok', spans: buildJournalSpans(lines, Date.now()).spans, commits, rebuilt };
}

// US-1508 FR1.2: one audit-turn reader for the app, so each shard is reread only when it changed.
const auditTurns = createAuditTurns();

/** US-1503 FR1.1, US-1508 FR1.1: the active intent, Spec Kit feature and audit turns, so turns that belong to them are not free. Never throws. */
async function turnContext(p) {
  return {
    activeIntent: (await activeIntent(p))?.dirName,
    activeFeature: await activeFeature(p.root).catch(() => null),
    auditTurns: await auditTurns.read(p.root, p.space).catch(() => [])
  };
}

// Model profile switch (US-0210). Per project a tracker over the intent list; the intents open when the space is
// first watched are its baseline and never ask (FR2.4). The renderer shows the question and answers with its harness.

/** US-0210 FR2.1, FR3.1: on an intents.json change, asks for the critical profile or for the switch back. */
async function checkProfiles(projectId) {
  const p = projects.get(projectId);
  if (!p?.profileTracker) return;
  const tracker = p.profileTracker;
  try {
    await p.profileBaseline;
    const [intents, { modelProfiles }] = await Promise.all([spaceIntents(p), getProjectSettings(p.root)]);
    if (p.profileTracker !== tracker || !modelProfiles) return; // switched space meanwhile, or nothing set up
    const next = tracker.update(intents, modelProfiles);
    if (!next || p.sender.isDestroyed()) return;
    // A switch back without "Ask before switching back" is still answered by the renderer, which holds the harness (FR5.1).
    const ask = next.ask
      ? { kind: 'critical', intent: next.ask.dirName, confirm: true }
      : { kind: 'back', intent: null, confirm: modelProfiles.askBeforeBack === true };
    p.sender.send('modelProfile:ask', { projectId, ...ask });
  } catch (err) {
    console.error(`Modellprofilen kunde inte kontrolleras för ${p.root}:`, err);
  }
}

/**
 * US-0510 FR4.1: reads `aidlc engine status` for the active intent, keeps it with its read time for project:intents,
 * and tells the renderer to reload the list (the active intent may have changed too). Never throws.
 */
async function refreshParkStatus(projectId) {
  const p = projects.get(projectId);
  if (!p) return;
  p.parkStatus = await readParkStatus(p.root);
  if (projects.get(projectId) === p) sendListChanged(projectId, p);
}

/** Tells the renderer to reload the intent list (US-0510 FR4.1, US-0508 FR1.7). */
function sendListChanged(projectId, p) {
  if (!p.sender.isDestroyed()) p.sender.send('project:changed', { projectId, space: p.space, dirNames: [], indexChanged: true, costChanged: false });
}

/** (Re)starts the watcher when the renderer looks at a different space. */
async function watchSpace(projectId, space) {
  const p = project(projectId);
  if (p.watcher && p.space === space) return;
  const w = p.watcher;
  p.watcher = null;
  await w?.close();
  p.space = space;
  p.questions = null; // a new space starts a new baseline
  refreshQuestions(projectId); // not awaited, like the feature docs
  const tracker = createProfileTracker(); // US-0210 FR2.4: a new space starts a new baseline too
  p.profileTracker = tracker;
  p.profileBaseline = spaceIntents(p)
    .then((intents) => tracker.baseline(intents))
    .catch((err) => console.error(`Modellprofilens utgångsläge kunde inte läsas för ${p.root}:`, err));
  p.watcher = watchIntents({
    intentsDir: path.join(p.root, intentsDir(space)),
    ledgerFile: path.join(p.root, LEDGER_PATH),
    usageDir: path.join(p.root, USAGE_DIR), // other machines' cost snapshots, pulled with git (US-0209 FR5.1)
    worktreesDir: path.join(p.root, '.aidlc', 'worktrees'), // Unit plans written in a build's worktree (US-0507 FR5.1)
    onChange: (change) => {
      p.intentChangedAt = Date.now(); // an AI-DLC write: the planning push waits while work runs (US-0607 FR3.1)
      if (!p.sender.isDestroyed()) p.sender.send('project:changed', { projectId, space, ...change });
      if (change.dirNames.length || change.indexChanged) refreshQuestions(projectId, change.dirNames);
      if (change.indexChanged) checkProfiles(projectId); // US-0210: not awaited, like the questions
      if (change.dirNames.length || change.indexChanged) resolvePromoted(projectId); // US-1506 FR3.1: not awaited
    },
    onError: (err) => {
      console.error(`Filbevakning misslyckades för ${p.root}:`, err);
      if (!p.sender.isDestroyed()) p.sender.send('project:watchError', { projectId, message: err.message });
    }
  });
}

// Release planning sync (US-0606, US-0607). One scheduler for the app; a minute tick runs each open project's cycle
// when it is due (FR3.1). Paths and branches come from main's own settings, never from the renderer.
const PLANNING_TICK_MS = 60 * 1000;
const WORKING_MS = 5 * 60 * 1000;
let planningTimer = null;

/** US-0607 NFR3: gh through runFixed (no shell), the chosen gh path when one is saved (US-0410 FR4.2). */
const runGh = (args, { cwd }) => runFixed(settingsNow().toolPaths?.gh ?? 'gh', args, { cwd, timeout: 30000 });

/** No release list (hidden docs or continuous deployment), so no planning sync either. */
const planningOff = (settings) => settings.featureDocs === 'hide' || settings.delivery === 'continuous';

/** US-0608 FR3.1: the story ids the active intent's description names; [] when there is none or it cannot be read. */
async function intentStoryIds(p) {
  const intent = await activeIntent(p);
  if (!intent?.dirName) return [];
  try {
    return storyIdsIn(await readText(p.root, `aidlc/spaces/${p.space}/intents/${intent.dirName}/project-description.json`));
  } catch (err) {
    console.warn(`Intentens beskrivning kunde inte läsas för ${p.root}:`, err.message);
    return [];
  }
}

async function planningCtx(projectId) {
  const p = project(projectId);
  const settings = await getProjectSettings(p.root);
  return {
    root: p.root,
    userData: app.getPath('userData'),
    featuresPath: settings.featuresPath,
    planningBranch: settings.planningBranch ?? PLANNING_BRANCH_DEFAULT,
    ownStoryIds: await intentStoryIds(p),
    gh: runGh,
    online: () => net.isOnline(),
    // US-0608 FR6.1: the grouped commit was made; the list hears of it and an idle app pushes it.
    onCommitted: async (res) => {
      sendFeaturesChanged(projectId, p);
      await sendPlanningChanged(projectId, res);
      planning.kick(projectId);
    }
  };
}

/** US-0608 FR7.2: the release list's waiting list, sent after every cycle and change; never throws. */
async function sendPlanningChanged(projectId, result) {
  try {
    const p = project(projectId);
    const status = await planningStatus(projectId, result);
    if (!p.sender.isDestroyed()) p.sender.send('features:planningChanged', { projectId, status });
    return status;
  } catch (err) {
    console.warn('Planeringens lista kunde inte skickas:', err.message);
    return null;
  }
}

/** US-0608 FR2.1, FR3: records (and on a story branch splits) what the docs watcher saw; never throws. */
async function recordSeen(projectId) {
  try {
    const p = projects.get(projectId);
    if (!p || planningOff(await getProjectSettings(p.root))) return;
    const res = await recordTree(await planningCtx(projectId));
    if (res?.recorded) await sendPlanningChanged(projectId, null);
  } catch (err) {
    console.warn('Planeringsändringen kunde inte registreras:', err.message);
  }
}

/**
 * US-0607 FR3.1: busy while a question waits or an AI-DLC file changed in the last 5 minutes.
 * ponytail: "an agent is running" is read from AI-DLC writes, as the renderer's workflowBusy does without a terminal; a
 * busy agent tab that writes nothing for 5 minutes counts as idle. Ask the renderer if that ever pushes too early.
 */
const appBusy = () => allQuestions().length > 0 || [...projects.values()].some((p) => p.intentChangedAt && Date.now() - p.intentChangedAt < WORKING_MS);

const planning = createScheduler({
  run: async (projectId, opts) => {
    const p = project(projectId);
    if (planningOff(await getProjectSettings(p.root))) return {}; // no release list here
    let res;
    try {
      // US-0608 FR7.1: Push now commits what waits at once, without the 30-second window.
      res = await runCycle({ ...(await planningCtx(projectId)), ...(opts?.force ? { windowMs: 0 } : {}) });
    } catch (err) {
      res = { error: { kind: 'git', reason: err.message } };
    }
    if (res.reapplied || res.pushed || res.moved) sendFeaturesChanged(projectId, p); // US-0036 FR2.2: a fetch moved the read ref
    await sendPlanningChanged(projectId, res); // FR7.2: after every cycle, a failed one too
    return res;
  },
  idle: () => net.isOnline() && !appBusy(),
  intervalMs: () => (settingsNow().planningPushMinutes ?? PLANNING_PUSH_DEFAULT) * 60 * 1000
});

/**
 * US-0610 FR3.2, FR3.3: one background fetch per open project every 5 minutes, whether or not anything waits to push,
 * so a teammate's pushed change shows without a restart. Never "idle", so the interval alone sets the pace (NFR4).
 * A moved read ref reloads the views; offline or failed keeps the last read and its `fetchedAt`.
 */
const FETCH_MS = 5 * 60 * 1000;
const fetcher = createScheduler({
  run: async (projectId) => {
    const p = project(projectId);
    if (planningOff(await getProjectSettings(p.root))) return {};
    const res = await fetchCycle(await planningCtx(projectId));
    if (res.fetchedAt) p.fetchedAt = res.fetchedAt;
    if (res.moved) sendFeaturesChanged(projectId, p);
    if (res.fetchedAt) await sendPlanningChanged(projectId, null); // the release list shows the new "last fetched"
    return res;
  },
  idle: () => false,
  intervalMs: () => FETCH_MS
});

// US-0609 FR3.1: the app's own files (`.thadeus/`, the harness hook files) get their own scheduler, with planning's
// push interval and idle rule; the cycle shares planning's record and per-project chain.
const thadeusCtx = async (projectId) => {
  const p = project(projectId);
  const settings = await getProjectSettings(p.root);
  const userData = app.getPath('userData');
  return { root: p.root, userData, planningBranch: settings.planningBranch ?? PLANNING_BRANCH_DEFAULT, gh: runGh, online: () => net.isOnline() };
};

const thadeusSyncer = createScheduler({
  run: async (projectId) => {
    const res = await syncCycle(await thadeusCtx(projectId));
    await sendPlanningChanged(projectId, null); // FR3.8: the waiting list shows what is left
    return res;
  },
  idle: () => net.isOnline() && !appBusy(),
  intervalMs: () => (settingsNow().planningPushMinutes ?? PLANNING_PUSH_DEFAULT) * 60 * 1000
});

/** US-0609 FR3.1, FR3.2: each changed app file waits in the record; an idle app syncs at once. Never throws. */
function watchThadeusFiles(projectId) {
  const p = project(projectId);
  try {
    p.thadeusWatcher = watchThadeus(p.root, async (files) => {
      if (files.some((f) => f.file === NAMES_PATH)) sendListChanged(projectId, p); // US-0508 FR1.7: a rename here or pulled in
      try {
        for (const entry of files) await addThadeus(app.getPath('userData'), p.root, entry);
        await sendPlanningChanged(projectId, null);
        thadeusSyncer.kick(projectId);
      } catch (err) {
        console.warn('.thadeus-ändringen kunde inte registreras:', err.message);
      }
    });
  } catch (err) {
    console.error(`Bevakning av .thadeus kunde inte startas för ${p.root}:`, err);
  }
}

/**
 * US-0607 FR4.1, US-0608 FR7.1: the release list's block: each change waiting with its stories, the target, and the
 * outcome of `result` (else the last cycle).
 */
async function planningStatus(projectId, result = null) {
  const { target, entries } = await waitingList(await planningCtx(projectId));
  const last = planning.status(projectId) ?? {};
  return {
    pending: entries.length,
    reapplied: result?.reapplied ?? last.reapplied ?? 0,
    noRemote: (result?.noRemote ?? last.noRemote) === true,
    prOffer: result?.prOffer ?? last.prOffer ?? null,
    error: result?.error ?? last.error ?? null,
    target,
    entries,
    fetchedAt: project(projectId).fetchedAt ?? null // US-0610 FR3.3: when origin was last fetched
  };
}

/** A planning action from the release list: recorded and applied; the commit follows the window, then the push. */
async function planningAction(projectId, action, hashes) {
  const p = project(projectId);
  const res = await planAction(await planningCtx(projectId), action, hashes);
  if (!res.conflict) sendFeaturesChanged(projectId, p); // the view reloads with the new hashes at once
  await sendPlanningChanged(projectId, null); // a refused action waits in the record too (US-0608 FR1.3)
  planning.kick(projectId); // not awaited: an idle app pushes right away (FR3.1)
  return res;
}

// Archive and unarchive (US-0513). One run at a time per project folder, whichever window started it (FR4.4).
const archiving = new Set(); // roots with a run going on
const WORKING_STATES = new Set(['working', 'tool', 'writing', 'thinking']); // agentActivity.js: a chat at work now
const agentBusy = (projectId) => (agentStore?.activity(projectId) ?? []).some((r) => WORKING_STATES.has(r.state));

/**
 * US-0087 AC2: a park marker alone does not stop a working agent; its tab also gets the US-0039 park request, so it
 * stops at its next step boundary. ponytail: typed into every working agent tab of the project, as one project runs one
 * AI-DLC workflow at a time; pick the tab by intent if two tabs ever work on different intents.
 */
function askWorkingAgentsToPark(projectId) {
  for (const row of agentStore?.activity(projectId) ?? []) {
    const text = WORKING_STATES.has(row.state) && parkRequest(row.harness);
    const ptyId = text && agentChannel?.ptyOf(row.sessionId);
    if (!ptyId) continue;
    try {
      writeSession(ptyId, `${text}\r`);
    } catch (err) {
      console.warn('[park] park request not typed:', err.message);
    }
  }
}

/** US-0087 AC3, AC5: every intent re-read with a fresh `aidlc engine status`, for park and unpark to decide on. */
async function freshIntents(p) {
  p.parkStatus = await readParkStatus(p.root);
  return withParkStatus(await loadIntentList(p.root, p.space), p.parkStatus).intents;
}

/**
 * US-0513 FR1.4, FR1.5: why `dirName` cannot be archived now, from what main itself sees (agent tabs, waiting
 * questions, hook activity and a fresh read of the audit's time), or null. Only the active in-flight intent is blocked.
 */
async function archiveBlock(projectId, p, space, dirName) {
  const { intents } = withParkStatus(await loadIntentList(p.root, space, [dirName]), p.parkStatus);
  const intent = intents.find((i) => i.dirName === dirName);
  if (!intent?.active || intent.status !== 'in-flight') return null;
  const running = hasAgentSession(projectId);
  const code = workBlock({
    busy: agentBusy(projectId),
    asking: running && (p.questions ?? []).some((q) => !startedWith.has(q.id)),
    running,
    activeIntent: intent,
    now: Date.now()
  });
  return code && t(`intents.archive.blocked.${code}`);
}

/**
 * US-0513 FR4.4, FR5: one archive or unarchive run and its commit. `run(space, intents)` gives AI-DLC's answer, with the
 * changed files and `done`, the dir names that came through. Root, space and the commit's context are taken before the
 * run, so a project closed or a space changed meanwhile does not break it. A failed commit never hides the run's answer.
 */
async function archiveRun(projectId, verb, dirNames, run) {
  const p = project(projectId);
  const { root, space } = p;
  if (archiving.has(root)) return { ok: false, error: t('intents.archive.running') };
  archiving.add(root);
  try {
    const { intents } = await loadIntentList(root, space, dirNames);
    const ctx = { ...(await planningCtx(projectId)), planningOff: planningOff(await getProjectSettings(root)) };
    const before = await beforeArchive(ctx, space);
    const { files = [], done = [], ...res } = await run(p, space, intents);
    sendListChanged(projectId, p); // the files say what they say, also after a refusal
    refreshParkStatus(projectId); // not awaited; never throws
    if (!res.ok) return res;
    const slugs = done.map((dirName) => intents.find((i) => i.dirName === dirName)?.aidlcSlug ?? dirName);
    const commit = await commitArchive(ctx, before, { verb, slugs, files }).catch((err) => {
      console.warn('Arkiveringens commit misslyckades:', err.message);
      return { state: 'refused', reason: err.message };
    });
    if (commit?.state === 'waiting') planning.kick(projectId); // FR5.2: the sync's own push, when the app is idle
    return { ...res, commit };
  } finally {
    archiving.delete(root);
  }
}

// Team collaboration (US-1201). The platform of the project's origin remote is read once per opened project; null is
// plain git. Bitbucket's app password is read here in main only and never crosses the bridge (AC-1).
const PLATFORM_DEPS = { credentials: loadBitbucket };
const BASE = 'origin/main';

function platformOf(p) {
  p.platform ??= originUrl(p.root).then(detectPlatform);
  return p.platform;
}

/** US-1201 AC-1: a platform call as a value, {ok: true, value} or {ok: false, error: {code, message}}; other failures throw. */
async function asValue(fn) {
  try {
    return { ok: true, value: await fn() };
  } catch (err) {
    if (err.name !== 'PlatformError') throw err;
    return { ok: false, error: { code: err.code, message: err.message } };
  }
}

/** US-1201 AC-1: the open pull requests of the project's platform, or its failure as a value. */
async function pullsOf(p) {
  const platform = await platformOf(p);
  const res = await asValue(() => listPulls(platform, PLATFORM_DEPS));
  return res.ok ? { ok: true, platform, pulls: res.value } : { ok: false, platform, error: res.error };
}

/** US-1201 AC-2: the branch's distance to main, and the open pull requests that share files with it and would conflict. */
async function teamCollisions(p) {
  const status = await getGitStatus(p.root);
  if (!status.isRepo) return { isRepo: false };
  const [behind, own, pulls] = await Promise.all([behindCount(p.root, BASE), changedFiles(p.root, 'HEAD', BASE).catch(() => null), pullsOf(p)]);
  const found = pulls.ok ? collisions(pulls.pulls, status.branch, own) : [];
  const withConflicts = await Promise.all(
    found.map(async (c) => ({ ...c, conflicts: c.branch ? await predictConflicts(p.root, 'HEAD', `origin/${c.branch}`).catch(() => null) : null }))
  );
  return { isRepo: true, branch: status.branch, base: BASE, behind, platform: pulls.platform, collisions: withConflicts, error: pulls.ok ? null : pulls.error };
}

/** US-1201 AC-3: the machines per intent, origin's story branches and the possible collisions. */
async function teamMachines(p, space) {
  assertName(space, 'space');
  const intents = (await loadIntentList(p.root, space, [])).intents.filter((i) => !i.missingOnDisk);
  const byIntent = {};
  for (const [story, dirs] of Object.entries(
    await loadStoryLinks(
      p.root,
      space,
      intents.map((i) => i.dirName)
    )
  )) {
    for (const dir of dirs) (byIntent[dir] ??= []).push(story);
  }
  const list = await loadMachines(
    p.root,
    space,
    intents.map((i) => ({ dirName: i.dirName, slug: i.slug ?? null, stories: byIntent[i.dirName] ?? [], inProgress: inProgress(i) }))
  );
  const branches = await remoteStoryBranches(p.root, BASE).catch((err) => {
    console.warn('Storygrenarna på origin kunde inte läsas:', err.message);
    return [];
  });
  return { intents: list, branches, flags: possibleCollisions(list, branches) };
}

/** US-1201 AC-4: the story's pull request comments and reviews with the intent's AI-DLC rows; a platform failure is `error`. */
async function teamComments(p, space, dirName) {
  const detail = await loadIntentDetail(p.root, space, dirName); // checks both names
  const stories = Object.keys(await loadStoryLinks(p.root, space, [detail.dirName]));
  const [questions, pulls] = await Promise.all([loadOpenQuestions(p.root, detail.files), pullsOf(p)]);
  const match = pulls.ok ? matchPull(pulls.pulls, stories) : null;
  let error = pulls.ok ? null : pulls.error;
  let matched = [];
  if (match) {
    const [c, r] = await Promise.all([
      asValue(() => listComments(pulls.platform, match.number, PLATFORM_DEPS)),
      asValue(() => listReviews(pulls.platform, match.number, PLATFORM_DEPS))
    ]);
    error = (!c.ok && c.error) || (!r.ok && r.error) || null;
    matched = [{ ...match, comments: c.ok ? c.value : [], reviews: r.ok ? r.value : [] }];
  }
  return { ...storyComments({ stories }, matched, detail.events, questions), stories, platform: pulls.platform, error };
}

/** US-1306 FR3: the AI share per merged PR, each story with the start of every intent delivering it. */
async function aiSharePrs(p, space) {
  const { intents } = space ? await loadIntentList(p.root, String(space), []) : { intents: [] };
  const present = intents.filter((i) => !i.missingOnDisk);
  const { stories } = await loadDelivered(
    p.root,
    space,
    present.map((i) => i.dirName)
  );
  const storyStarts = {};
  for (const i of present) {
    if (!Number.isFinite(i.createdMs)) continue;
    for (const id of stories?.[i.dirName] ?? []) (storyStarts[id] ??= []).push(i.createdMs);
  }
  return loadAiShare({
    root: p.root,
    projectsDir: CLAUDE_PROJECTS,
    storyStarts,
    loadOpencode: async () => ({ records: await readOpencodeActivityRecords(p.root), messages: await readOpencodeMessages(p.root) })
  });
}

const COST_GAP_MS = 3000;

/** The cost summary behind `project:cost`; see costRuns. */
async function computeCost(projectId, space) {
  const p = project(projectId);
  const cost = await loadCost(p.root);
  const { intents } = await loadIntentList(p.root, space, []); // cached list; only new folders are read
  const { ledger = null, ...rest } = cost;
  const rates = await costRates(p.root);
  // US-0209: every machine's cost (ledger, audit shard rows, snapshots); a fresh clone without a ledger still has one (FR1.4).
  // US-0058 FR1: opencode's own usage on this machine, which no ledger records.
  const messages = await readOpencodeMessages(p.root);
  const { summary, local, opencode = {} } = await loadCrossMachineCost(p.root, space, intents, ledger, rates?.rates ?? null, messages);
  if (!summary) return cost;
  // US-0209 FR3.1: this machine's snapshot, written only when it changed; never awaited, like the readings below.
  // ponytail: the snapshot stays ledger-only, so another clone does not see this machine's opencode usage yet.
  if (ledger && local) writeSnapshot(p.root, snapshotOf(ledger, local)).catch((err) => console.error('Kunde inte spara kostnadssnapshot:', err.message));
  if (ledger || Object.keys(opencode).length) {
    // A reading per running intent for the token detail view, from this machine's ledger and opencode only (US-0208 FR2,
    // NFR2; US-0209 assumption; US-0058 FR1).
    const workflows = { ...ledger?.workflows };
    for (const [k, node] of Object.entries(opencode)) workflows[k] = addTree(workflows[k], node);
    const own = summarizeLedger(
      { ...ledger, workflows },
      intents.map((i) => ({ ...i, uuid: i.uuid ?? `dir:${i.dirName}` }))
    );
    const now = Date.now();
    for (const i of intents) {
      const reading = i.status === 'in-flight' ? readingOf(own.perIntent[i.dirName], now) : null;
      if (reading) recordReading(p.root, i.dirName, reading).catch((err) => console.error(`Kunde inte spara tokenavläsning för ${i.dirName}:`, err.message));
    }
  }
  const kept = { ...rest };
  delete kept.reason; // no ledger but audit rows: the cost is available
  const shown = rates ? { sources: rates.sources, notes: rates.notes, asOf: rates.asOf } : null;
  return { ...kept, available: true, ...summary, rates: shown };
}

// US-0428: the cost refresh is coalesced; agents writing audits and ledgers asked for it about once a second.
const costRuns = coalesced(computeCost, COST_GAP_MS);

const handlers = {
  'project:pick': async (event) => {
    const { defaultProjectFolder } = await getSettings();
    const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
      title: t('app.pickFolder'),
      properties: ['openDirectory'],
      // The saved default folder is where the dialog opens (US-0405 FR4.1).
      ...(defaultProjectFolder ? { defaultPath: defaultProjectFolder } : {})
    });
    return res.canceled ? null : (res.filePaths[0] ?? null);
  },
  'project:open': async (event, dir) => {
    const root = await openRoot(dir);
    const detection = await detectProject(root);
    const projectId = randomUUID();
    // Harness detection starts now, in the background; harness:detect returns the same promise (US-0801 NFR3).
    const harnesses = detectHarnesses(root);
    projects.set(projectId, {
      id: projectId,
      root,
      framework: detection.framework,
      space: null,
      watcher: null,
      setupWatcher: null,
      sender: event.sender,
      harnesses,
      agentTabs: new Set()
    });
    // US-1401 BR1.9: the space watcher for AI-DLC, the setup watcher for no framework; US-1402 BR6.7: Spec Kit's files.
    if (detection.framework === 'aidlc') {
      await watchSpace(projectId, detection.activeSpace);
      refreshParkStatus(projectId); // US-0510 FR4.1: not awaited; opening never waits on AI-DLC
    } else if (detection.framework === 'speckit') watchSpeckit(projectId);
    else if (detection.framework === null) watchForSetup(projectId);
    // US-1506 FR3.5: new Spec Kit features are noticed whenever `.specify` exists, so a promotion to Spec Kit resolves.
    if (detection.framework !== 'speckit')
      foundFrameworks(root)
        .then((found) => found.speckit && watchSpeckit(projectId))
        .catch((err) => console.warn(`[free flight] Spec Kit folder not checked for ${root}:`, err.message));
    syncFeaturesWatch(projectId); // not awaited: opening a project never waits on the feature docs
    watchConfig(projectId);
    watchGitHead(projectId);
    watchPlanningRefs(projectId); // US-0610 FR3.1: not awaited
    watchThadeusFiles(projectId); // US-0609 FR3.1
    // US-0506 u4 PD31: the hooks status is computed after the first render and pushed as agent-hooks:changed.
    agentWiring();
    pulseHub.setActive(projectId, root); // US-0077 FR1, FR5: Pulse observes the open project, not only an agent's turn
    refreshOpencodeActivity(projectId).catch((err) => console.warn(`[opencode] activity refresh failed for ${root}:`, err.message));
    opencodeActivityTimers.set(
      projectId,
      setInterval(() => {
        refreshOpencodeActivity(projectId).catch((err) => console.warn(`[opencode] activity refresh failed for ${root}:`, err.message));
        backfills.get(projectId)?.refresh(); // US-1504 FR2.2, FR7.2: opencode's database has no file to watch; its sessions follow this tick
      }, 10_000)
    );
    installer.openProject(projectId, root).catch((err) => console.error(`[agent-hooks] status failed for ${root}:`, err.code ?? err.message));
    startBackfill(projectId, root); // US-1504 FR2.1: not awaited; the first pass runs on a deferred tick
    return { projectId, root, name: path.basename(root), detection };
  },
  'project:close': async (_event, projectId) => {
    const p = projects.get(projectId);
    if (!p) return;
    projects.delete(projectId);
    clearInterval(opencodeActivityTimers.get(projectId));
    opencodeActivityTimers.delete(projectId);
    pulseHub?.drop(projectId); // US-0418 NFR6: its observer stops with it
    killProjectSessions(projectId);
    agentStore?.clearImportedActivity(projectId); // US-0058: persisted opencode rows are scoped to the open project
    if (!p.sender.isDestroyed()) p.sender.send('questions:changed', allQuestions()); // its questions leave the popup
    costRuns.drop(projectId);
    await backfills.get(projectId)?.close(); // US-1504 NFR2: its watcher and any running pass stop with it
    backfills.delete(projectId);
    if (![...projects.values()].some((o) => o.root === p.root)) clearAuditCache(p.root); // US-0428: another window may hold the same root
    await closeWatcher(p);
  },
  // Waiting questions of the open projects (US-0505 FR1.4); with no project open the list is empty (NFR2).
  'questions:list': async () => allQuestions(),
  'questions:activeProject': async (_event, projectId) => {
    if (projectId !== null && typeof projectId !== 'string') throw new Error(t('errors.invalidProjectId'));
    activeProjectId = projectId && projects.has(projectId) ? projectId : null;
  },
  'project:spaces': async (_event, projectId) => listSpaces(project(projectId).root),
  'project:intents': async (_event, projectId, space, onlyDirs) => {
    const p = project(projectId);
    await watchSpace(projectId, space);
    return withParkStatus(await loadIntentList(p.root, space, Array.isArray(onlyDirs) ? onlyDirs.map(String) : undefined), p.parkStatus);
  },
  'project:intent': async (_event, projectId, space, dirName) => loadIntentDetail(project(projectId).root, space, dirName),
  // US-0510 FR4.2, FR4.3: park the active intent, or unpark one (switching to it first); the list reloads on project:changed.
  'intents:park': async (_event, projectId) => {
    const p = project(projectId);
    // US-0087 AC5: a fresh read, so a second click on an intent that is already parked writes no second event.
    if ((await freshIntents(p)).find((i) => i.active)?.parked) return { ok: false, error: t('intents.parkAlready') };
    const res = await park(p.root);
    if (res.ok) askWorkingAgentsToPark(projectId);
    await refreshParkStatus(projectId);
    return res;
  },
  'intents:unpark': async (_event, projectId, dirName, destinationHarness, reportedSourceHarness) => {
    const p = project(projectId);
    const intents = await freshIntents(p); // US-0087 AC3: never a cached list without the park status
    const known = intents.filter((i) => !i.missingOnDisk).map((i) => i.dirName);
    const activeIntent = intents.find((i) => i.active) ?? null;
    const destination = selectableHarness(destinationHarness);
    const configured = (await p.harnesses).some((h) => h.id === destinationHarness && h.installed);
    const projectSettings = await getProjectSettings(p.root);
    const resumeCommand = destination && configured ? harnessResumeCommand(destinationHarness, projectSettings.resumeCommands?.[destinationHarness]) : null;
    const sourceHarness = activeIntent?.latestHarnessSwitch?.destination ?? (selectableHarness(reportedSourceHarness) ? reportedSourceHarness : null);
    const sourceWorking = Boolean(
      (activeIntent?.status === 'in-flight' && !activeIntent.parked && hasAgentSession(projectId)) ||
      (activeIntent?.status === 'in-flight' && !activeIntent.parked && Date.now() - (activeIntent.activityAt ?? 0) < ELSEWHERE_MS)
    );
    const target = intents.find((i) => i.dirName === dirName);
    // US-0087 AC3, AC5: an unknown name still reaches unpark's own check, which throws (NFR4).
    if (target && target.parked !== true) return { ok: false, error: t('intents.unpark.notParked'), switched: false };
    if (agentBusy(projectId)) return { ok: false, error: t('intents.unpark.agentWorking'), switched: false };
    const res = await unpark(p.root, dirName, {
      activeDirName: activeIntent?.dirName ?? null,
      known,
      parked: target?.parked === true,
      resumeCommand,
      sourceWorking,
      sourceHarness,
      destinationHarness: destination && configured ? destinationHarness : null
    });
    await refreshParkStatus(projectId);
    return res;
  },
  // US-0513 FR1.3, FR4.3: names and one reason cross the bridge, never a command; every name is checked against the list.
  'intents:archive': async (_event, projectId, dirNames, reason) => {
    const valid = Array.isArray(dirNames) && dirNames.length > 0 && dirNames.every((d) => typeof d === 'string');
    if (!valid || !['string', 'undefined'].includes(typeof (reason ?? undefined)))
      throw new Error(t('errors.invalidValue', { what: 'intent', value: String(dirNames) }));
    return archiveRun(projectId, 'archive', dirNames, async (p, space, intents) => {
      const res = await archiveIntents(p.root, dirNames, reason, {
        space,
        intents,
        blocked: (dirName) => archiveBlock(projectId, p, space, dirName),
        onProgress: (progress) => {
          if (!p.sender.isDestroyed()) p.sender.send('intents:archiveProgress', { projectId, ...progress });
        }
      });
      return { ...res, done: res.archived };
    });
  },
  // US-0513 FR2.2
  'intents:unarchive': async (_event, projectId, dirName) => {
    if (typeof dirName !== 'string') throw new Error(t('errors.invalidValue', { what: 'intent', value: String(dirName) }));
    return archiveRun(projectId, 'unarchive', [dirName], async (p, space, intents) => ({
      ...(await unarchiveIntent(p.root, dirName, { space, intents })),
      done: [dirName]
    }));
  },
  // US-0508 FR1.3, FR1.5: an intent's display name, checked against the space's list; allowed while its work runs.
  'intents:rename': async (_event, projectId, dirName, name) => {
    const p = project(projectId);
    const { intents } = await loadIntentList(p.root, p.space, []);
    const res = await setIntentName(p.root, String(dirName), name, { intents });
    if (res.ok) sendListChanged(projectId, p);
    return res;
  },
  // US-0303 FR3.5: the project's velocity from the cached intent list, the feature docs, the release tags and the epic
  // files' git history (the folder of the first epic file; none without epic files). US-1304 FR6: with the delivery
  // metrics from the tags, EPIC-00's fix stories, the platform's releases and its merged pull requests.
  'project:velocity': async (_event, projectId, space) => {
    const p = project(projectId);
    const { intents } = await loadIntentList(p.root, space, []);
    const features = await loadFeatures(p.root, (await getProjectSettings(p.root)).featuresPath);
    const epicFile = features.available ? features.epics.find((e) => e.file)?.file : null;
    const featuresDir = epicFile ? path.posix.dirname(epicFile) : null;
    const platform = await platformOf(p);
    const [tags, history, releases, pulls] = await Promise.all([
      listReleaseTags(p.root),
      featuresDir ? storyMarkerHistory(p.root, featuresDir) : null,
      asValue(() => listReleases(platform, PLATFORM_DEPS)),
      asValue(() => listMergedPulls(platform, PLATFORM_DEPS))
    ]);
    const velocity = await loadVelocity(p.root, space, intents, features, { tags, history, featuresDir });
    // US-1304 FR3.4, FR5.3, NFR3: a failing platform read is a named missing source, never a broken view.
    const missing = [
      ['releases', releases],
      ['pulls', pulls]
    ]
      .filter(([, res]) => !res.ok)
      // GitLab and Bitbucket have no release list: the chip says prereleases come from GitHub, the "no pull requests" text would mislead.
      .map(([kind, res]) => ({
        kind,
        path: platform?.name ?? 'origin',
        error: kind === 'releases' && res.error.code === 'unknown-platform' ? null : res.error.message
      }));
    const fixes = (features.available && features.epics.find((e) => e.id === 'EPIC-00')?.parsed?.stories) || [];
    const delivery = deliveryMetrics({
      stories: velocity.stories ?? [],
      tags,
      fixes,
      releases: releases.ok ? releases.value : null,
      pulls: pulls.ok ? pulls.value : null,
      nowMs: Date.now()
    });
    return { ...velocity, delivery: { ...delivery, missing } };
  },
  'project:cost': (_event, projectId, space) => costRuns.call(projectId, space),
  // The stored readings of one intent (US-0208 FR2.1); readReadings checks the dir name before it becomes a path.
  // US-0215 FR6: with a space, `{source, readings, wallMs, gap}`; a finished intent without readings is rebuilt from its
  // transcripts (read only under ~/.claude/projects). A live or unknown intent keeps its recorded readings only.
  'tokens:readings': async (_event, projectId, dirName, space) => {
    const p = project(projectId);
    if (space == null) return readReadings(p.root, dirName); // the older caller: a bare array
    const intent = (await loadIntentList(p.root, space, [])).intents.find((i) => i.dirName === dirName); // a real intent folder, never a typed path
    // US-0513 FR6.1: an archived intent that was not complete may go on later, so it counts as live here, as before.
    if (!intent || intent.status === 'in-flight' || (isArchived(intent) && !isFinished(intent)))
      return { source: 'recorded', readings: await readReadings(p.root, dirName), wallMs: null, gap: null };
    try {
      const [cost, events] = await Promise.all([loadCost(p.root), loadAuditEvents(p.root, `${intentsDir(space)}/${dirName}`)]);
      return await loadTokenHistory({ root: p.root, dirName, uuid: intent.uuid, ledger: cost.ledger ?? null, events, projectsDir: CLAUDE_PROJECTS });
    } catch (err) {
      console.error(`Kunde inte bygga tokenhistorik för ${dirName}:`, err.message); // NFR1: the view keeps the ledger figures
      return { source: 'none', readings: [], wallMs: null, gap: null };
    }
  },
  // US-0216 FR3.1, NFR1, NFR3: the intent's large full reads, asked for when the token view's section opens. The intent
  // is found in the space's list, never a typed path; a live one is read again on every call (FR3.2).
  'tokens:largeReads': async (_event, projectId, dirName, space) => {
    const p = project(projectId);
    const intent = (await loadIntentList(p.root, space, [])).intents.find((i) => i.dirName === dirName);
    if (!intent) return { state: 'none', rows: [] };
    const live = intent.status === 'in-flight' || (isArchived(intent) && !isFinished(intent));
    try {
      const [cost, events] = await Promise.all([loadCost(p.root), loadAuditEvents(p.root, `${intentsDir(space)}/${dirName}`)]);
      return await loadLargeReads({ root: p.root, dirName, uuid: intent.uuid, ledger: cost.ledger ?? null, events, projectsDir: CLAUDE_PROJECTS, live });
    } catch (err) {
      console.error(`Kunde inte läsa stora läsningar för ${dirName}:`, err.message);
      return { state: 'none', rows: [] };
    }
  },
  // US-1301 FR4: an intent's rework, priced from its readings (a finished intent without stored readings is rebuilt from
  // its transcripts, as tokens:readings does [Q4]) against its cross-machine total. Read only (NFR1); null for no intent.
  // ponytail: the intent's audit is read twice (events and the cross-machine total); one read if it ever shows.
  'intent:rework': async (_event, projectId, dirName, space) => {
    const p = project(projectId);
    const intent = (await loadIntentList(p.root, space, [])).intents.find((i) => i.dirName === dirName); // a real intent folder, never a typed path
    if (!intent) return null;
    const [cost, events] = await Promise.all([loadCost(p.root), loadAuditEvents(p.root, `${intentsDir(space)}/${dirName}`)]);
    const ledger = cost.ledger ?? null;
    const total = (await loadCrossMachineCost(p.root, space, [intent], ledger, null, await readOpencodeMessages(p.root))).summary?.perIntent?.[dirName]?.total;
    const live = intent.status === 'in-flight' || (isArchived(intent) && !isFinished(intent));
    const loadHistory = live
      ? async () => ({ source: 'recorded', readings: await readReadings(p.root, dirName) })
      : () => loadTokenHistory({ root: p.root, dirName, uuid: intent.uuid, ledger, events, projectsDir: CLAUDE_PROJECTS });
    return loadRework({ intent, events, total: total && { usd: total.usd, tokens: total.totalTokens }, loadHistory });
  },
  // US-1302 FR1–FR7, NFR4: the project's savings hints and dismissed ids, asked for when the Savings section shows, never
  // during the overview load. Read only (NFR1).
  // ponytail: the audits are read again here, beside loadCrossMachineCost's own read, as intent:rework does.
  // US-1306 FR1/FR3: the AI share per merged PR. Off unless the project opted in, and then nothing is read (NFR2).
  // The renderer rolls the PRs up per story, epic, release and week; here each story gets the start of every intent delivering it.
  'project:aiShare': async (_event, projectId, space) => {
    const p = project(projectId);
    if ((await getProjectSettings(p.root)).aiShare !== true) return { off: true };
    return aiSharePrs(p, space);
  },
  // US-1307 FR1–FR4: one row per intent (machines, author, cost, rework, models, scope, hint count) with this clone's
  // e-mail and the per-person opt-in; the renderer groups them. Read only: the loaders of velocity, savings and AI share.
  // With AI share off the authors come from the git log alone, so no PR is measured and no cache is written.
  // ponytail: the savings hints are computed whole (transcripts included) only to count them; a count-only path if it shows.
  'project:teamInsights': async (event, projectId, space) => {
    const p = project(projectId);
    const settings = await getProjectSettings(p.root);
    const { intents } = await loadIntentList(p.root, space, []);
    const [cost, rates] = await Promise.all([loadCost(p.root), costRates(p.root)]);
    const { summary } = await loadCrossMachineCost(p.root, space, intents, cost.ledger ?? null, rates?.rates ?? null, await readOpencodeMessages(p.root));
    const [{ stories }, share, savings, me] = await Promise.all([
      loadDelivered(
        p.root,
        space,
        intents.filter((i) => !i.missingOnDisk).map((i) => i.dirName)
      ),
      settings.aiShare === true ? aiSharePrs(p, space) : mergedPrLog(p.root).then((log) => ({ prs: parseMergedPrs(log) })),
      handlers['project:savings'](event, projectId, space),
      userEmail(p.root)
    ]);
    const rows = intentRows({ intents, perIntent: summary?.perIntent ?? {}, stories: stories ?? {}, prs: share.prs ?? [], hints: savings.hints });
    return { rows, me, perPerson: settings.teamPerPerson === true };
  },
  'project:savings': async (_event, projectId, space) => {
    const p = project(projectId);
    const { intents } = await loadIntentList(p.root, space, []);
    const [cost, rates] = await Promise.all([loadCost(p.root), costRates(p.root)]);
    const ledger = cost.ledger ?? null;
    const { summary } = await loadCrossMachineCost(p.root, space, intents, ledger, rates?.rates ?? null, await readOpencodeMessages(p.root));
    const events = await Promise.all(
      intents.map((i) =>
        loadAuditEvents(p.root, `${intentsDir(space)}/${i.dirName}`).catch((err) => {
          console.warn(`Kunde inte läsa ${i.dirName}/audit för sparförslag:`, err.message);
          return [];
        })
      )
    );
    return loadSavings({
      root: p.root,
      intents,
      perIntent: summary?.perIntent ?? {},
      eventsByIntent: Object.fromEntries(intents.map((i, n) => [i.dirName, events[n]])),
      rates: rates?.rates ?? {},
      loadCalls: (i) => sessionCalls({ ledger, uuid: i.uuid, projectsDir: CLAUDE_PROJECTS })
    });
  },
  // US-1302 FR6, NFR1: dismisses or brings back one hint; the only write, to `.thadeus/savings-dismissed.json`.
  'project:savings-dismiss': async (_event, projectId, id, on) => Object.keys(await setDismissed(project(projectId).root, id, on === true)),
  // Cached per opened project (a reopen gets a new projectId); getConfiguredModels never rejects.
  'project:models': async (_event, projectId) => {
    const p = project(projectId);
    p.models ??= getConfiguredModels(p.root);
    return p.models;
  },
  // Cached per opened project like the models; detectHarnesses never rejects (US-0801 FR1.2, FR1.3).
  'harness:detect': async (_event, projectId) => project(projectId).harnesses,
  // Read-only AI-DLC configuration (US-0901). The id must be a table harness installed here (FR4.3, NFR2);
  // getAidlcConfig never rejects, so a CLI failure comes back as a value the view shows (NFR3).
  'config:get': async (_event, projectId, harness) => {
    const p = project(projectId);
    checkHarness(harness, await p.harnesses);
    const active = await activeIntent(p);
    const config = await getAidlcConfig(p.root, { harness, activeScope: active?.scope ?? null });
    return { ...config, activeDir: active?.dirName ?? null };
  },
  // The agents working now in the active intent, for the Configuration view's "Arbetar nu"; read-only.
  'agents:working': async (_event, projectId) => {
    const p = project(projectId);
    const active = await activeIntent(p);
    if (!active) return [];
    const agents = await loadWorkingAgents(p.root, p.space, active.dirName);
    return agents.map((a) => ({ ...a, intent: active.slug ?? active.dirName }));
  },
  // The agent progress of one intent for the token detail view (US-0507); read-only, the dir name is checked before use.
  // US-1410 BR10.1, NFR3.2: a Spec Kit project (any dir name ignored), or a call with no dir name, gets contract C9 from
  // the hook events and the active feature; it builds no path from the renderer's input and never throws for the parts.
  'agents:progress': async (_event, projectId, dirName) => {
    const p = project(projectId);
    if (p.framework !== 'speckit' && typeof dirName === 'string') return loadAgentProgress(p.root, p.space, dirName);
    return loadSpeckitProgress(p.root, agentStore?.list(projectId) ?? []);
  },
  // US-0214 FR2: the project's activity rows now (main chats and their agents), from the hook events; read-only.
  'agentActivity:list': async (_event, projectId) => {
    project(projectId); // an unknown project is refused
    return agentStore?.activity(projectId) ?? [];
  },
  // US-0418 FR9.2: the project's Pulse snapshot now (agents, file marks, 15 minutes of touches); read-only.
  // US-9903 AC6: with the project's folders, read here once when the view opens; the later pushes carry none.
  'pulse:list': async (_event, projectId) => {
    const { root } = project(projectId); // an unknown project is refused
    // US-0100 FR3.5: with the free sessions' files
    const [snapshot, folders] = await Promise.all([pulseHub?.listAll(projectId), projectFolders(root)]);
    return snapshot ? { ...snapshot, folders } : null;
  },
  // Changing AI-DLC settings (EPIC-09 US-0902). The renderer sends only {kind, key, value, where}; aidlcWrite
  // checks it against the fixed tables before anything runs, and refuses any other field (NFR4).
  'config:preview': async (_event, projectId, change) => previewConfigChange(project(projectId).root, change),
  'config:apply': async (_event, projectId, change) => {
    const p = project(projectId);
    const result = await applyConfigChange(p.root, change);
    if (result.ok) {
      p.models = null; // a changed default can change the configured models too
      sendConfigChanged(projectId, p);
    }
    return result;
  },
  // Tier 2: the diff is kept here, and apply writes exactly that change, only if the file is still as shown.
  'config:guardLockPreview': async (_event, projectId, choice) => {
    const p = project(projectId);
    const request = { space: p.space ?? 'default', layer: choice?.layer, mode: choice?.mode };
    const { before, file, diff } = await previewGuardLock(p.root, request);
    p.guardLock = { ...request, before };
    return { file, diff };
  },
  'config:guardLockApply': async (_event, projectId) => {
    const p = project(projectId);
    if (!p.guardLock) throw new Error(t('errors.previewFirst'));
    const { before, ...request } = p.guardLock;
    p.guardLock = null;
    const result = await applyGuardLock(p.root, request, before);
    sendConfigChanged(projectId, p);
    return result;
  },
  // The cost rule pack (US-0212). The renderer sends only {on, lines}; the diffs are kept here, and apply writes
  // exactly those, only if every file is still as shown (FR5.2).
  'costRules:status': async (_event, projectId) => costRulesStatus(project(projectId).root),
  'costRules:preview': async (_event, projectId, choice) => {
    const p = project(projectId);
    const { changes, errors, warnings } = await previewCostRules(p.root, { on: choice?.on === true, lines: choice?.lines });
    p.costRules = changes;
    return { changes: changes.map(({ space, file, diff }) => ({ space, file, diff })), errors, warnings };
  },
  'costRules:apply': async (_event, projectId) => {
    const p = project(projectId);
    if (!p.costRules) throw new Error(t('errors.previewFirst'));
    const changes = p.costRules;
    p.costRules = null;
    const result = await applyCostRules(p.root, changes);
    sendConfigChanged(projectId, p);
    return result;
  },
  // Plans (US-0903). The root is looked up here; the renderer names a harness id (checked) and a plan name
  // (checked in plans.js) only. An edit is applied exactly as previewed, and only if the file is still as shown.
  'plans:list': async (_event, projectId, harness) => {
    const p = project(projectId);
    checkHarness(harness, await p.harnesses);
    const intents = await spaceIntents(p);
    const active = intents.find((i) => i.active) ?? null;
    const plans = await listPlans(p.root, harness, active ? (active.plan ?? active.scope) : null, intents);
    return { plans, active: active && { dirName: active.dirName, slug: active.slug ?? null, plan: active.plan ?? null, scope: active.scope ?? null } };
  },
  'plans:stages': async (_event, projectId, harness, name) => {
    const p = project(projectId);
    checkHarness(harness, await p.harnesses);
    return planStages(p.root, harness, name);
  },
  'plans:graph': async (_event, projectId, harness) => {
    const p = project(projectId);
    checkHarness(harness, await p.harnesses);
    return planDesignGraph(p.root, harness);
  },
  'plans:save': async (_event, projectId, name) => {
    const p = project(projectId);
    const result = await savePlan(p.root, name);
    if (result.ok) sendConfigChanged(projectId, p);
    return result;
  },
  'plans:previewEdit': async (_event, projectId, name, edit) => {
    const p = project(projectId);
    const shown = { description: edit?.description, depth: edit?.depth, keywords: edit?.keywords }; // nothing else
    const { before, file, diff } = await previewPlanEdit(p.root, name, shown);
    p.planEdit = { name, edit: shown, before };
    return { file, diff };
  },
  'plans:applyEdit': async (_event, projectId) => {
    const p = project(projectId);
    if (!p.planEdit) throw new Error(t('errors.previewFirst'));
    const { name, edit, before } = p.planEdit;
    p.planEdit = null;
    const result = await applyPlanEdit(p.root, name, edit, before);
    sendConfigChanged(projectId, p);
    return result;
  },
  'plans:delete': async (_event, projectId, name) => {
    const p = project(projectId);
    const result = await deletePlan(p.root, name, await spaceIntents(p));
    sendConfigChanged(projectId, p);
    return result;
  },
  // Models and effort per agent (US-0904); the harness must be installed here and have a rule table.
  'models:options': async (_event, projectId, harness) => {
    const p = project(projectId);
    checkHarness(harness, await p.harnesses);
    p.modelOptions ??= {};
    p.modelOptions[harness] = modelOptions(p.root, harness); // fresh on every open of the section
    const [options, usage] = await Promise.all([p.modelOptions[harness], modelUsage(p.root)]);
    return { ...options, usage };
  },
  'models:preview': async (_event, projectId, change) => {
    const p = project(projectId);
    const options = await harnessModelOptions(p, change?.harness);
    const [shown, estimate] = await Promise.all([
      previewModelChange(p.root, change, options.models),
      modelEstimate(p.root, change).catch((err) => {
        console.warn('Kostnadsuppskattningen misslyckades:', err.message);
        return null;
      })
    ]);
    return { ...shown, estimate };
  },
  'models:apply': async (_event, projectId, change) => {
    const p = project(projectId);
    const options = await harnessModelOptions(p, change?.harness);
    const result = await applyModelChange(p.root, change, options.models);
    if (result.ok) {
      p.models = null;
      p.modelOptions = null;
      sendConfigChanged(projectId, p);
    }
    return result;
  },
  'models:check': async (_event, projectId, harness) => {
    const p = project(projectId);
    checkHarness(harness, await p.harnesses);
    return checkDrift(p.root, harness);
  },
  // US-0210 FR1.2, FR1.3: the saved AI-DLC profile names, the agents and the model table for the profile pickers.
  'modelProfile:saved': async (_event, projectId, harness) => {
    const p = project(projectId);
    checkHarness(harness, await p.harnesses);
    const options = await modelOptions(p.root, harness);
    return {
      editable: options.editable,
      ...(options.reason ? { reason: options.reason } : {}),
      names: savedProfileNames(options.savedProfiles),
      models: options.models,
      agents: (options.configured ?? []).map((c) => c.agent)
    };
  },
  // US-0210 FR2.2, FR3.1, FR4, FR5: the answer to a modelProfile:ask, with the agent tab's harness. `active` is saved
  // only when every command ran (FR4.3); a harness without a model table runs nothing and gives its reason (FR5.2).
  'modelProfile:answer': async (_event, projectId, kind, yes, harness) => {
    const p = project(projectId);
    if (kind !== 'critical' && kind !== 'back') throw new Error(t('errors.invalidValue', { what: 'modelProfile', value: String(kind) }));
    if (yes !== true) {
      p.profileTracker?.answered(kind, false);
      return { ok: true, results: [], skipped: true };
    }
    let options;
    try {
      options = await harnessModelOptions(p, harness);
    } catch (err) {
      p.profileTracker?.answered(kind, false);
      return { ok: false, results: [], error: err.message };
    }
    const target = kind === 'critical' ? 'critical' : 'economy';
    const { modelProfiles } = await getProjectSettings(p.root);
    const res = await runProfile(p.root, modelProfiles?.[target] ?? { models: {} }, harness, options.models);
    p.profileTracker?.answered(kind, res.ok);
    if (!res.ok) return res;
    await setProjectSettings(p.root, { modelProfiles: { active: target } });
    p.models = null;
    p.modelOptions = null;
    sendConfigChanged(projectId, p);
    sendFeaturesChanged(projectId, p); // the project settings reload, so the section shows the new active profile (FR4.1)
    return { ...res, active: target };
  },
  // The app updater (EPIC-04 US-0407). The renderer names no URL, file or version to download: main keeps the
  // offered release itself, and only its own repository's assets are fetched (NFR3).
  'update:check': async (_event, options) => updater.check({ force: options?.force === true }),
  'update:download': async () => updater.download(),
  // US-0034: the password for sudo, only when the notice asked for it; anything but a string is dropped.
  'update:install': async (_event, options) => updater.install(typeof options?.password === 'string' ? { password: options.password } : {}),
  'update:relaunch': async () => updater.relaunch(),
  'update:skip': async (_event, version) => updater.skip(version),
  'update:reveal': async () => {
    const file = updater.downloadedFile();
    if (!file) throw new Error(t('update.notDownloaded'));
    shell.showItemInFolder(file);
  },
  'project:file': async (_event, projectId, rel) => readText(project(projectId).root, rel),
  // Editing files (EPIC-10 US-1001): a relative path, content and the hash it was opened with; never a root.
  // US-1402 NFR3.2: the project's framework decides whether Spec Kit's files open read-only.
  'file:read': async (_event, projectId, rel) => {
    const p = project(projectId);
    return readForEdit(p.root, rel, { framework: p.framework });
  },
  // US-1402 FR6 (contract C5): the reader writes nothing, so it needs no framework check. US-1411 FR2.3: an archived
  // feature that became active loses its mark here, so it also stays in the list when another becomes active.
  'speckit:features': async (_event, projectId) => {
    const p = project(projectId);
    const result = await loadSpeckitFeatures(p.root);
    if (result.activeMarked && p.framework === 'speckit') {
      await removeMark(p.root, result.active).catch((err) => console.error(`Arkivmärket för ${result.active} kunde inte tas bort:`, err.message));
    }
    return result;
  },
  // US-1411 FR1.4, FR2.2: the feature's folder name only; main checks it.
  'speckit:archive': async (_event, projectId, dir) => writeMark(projectId, dir, addMark),
  'speckit:unarchive': async (_event, projectId, dir) => writeMark(projectId, dir, removeMark),
  // US-1404 FR7 (contract C6): read-only; offered only where the section is, in a Spec Kit project (BR7.9).
  'speckit:rules': async (_event, projectId) => {
    const p = project(projectId);
    if (p.framework !== 'speckit') throw new Error(t('errors.notSpeckitProject'));
    return loadSpeckitRules(p.root);
  },
  // US-0906 FR3.1, FR3.3, FR4.1: only the selected Spec Kit project can preview/apply its hook edits.
  'speckit:hooksPreview': async (_event, projectId, edit) => {
    const p = project(projectId);
    if (p.framework !== 'speckit') throw new Error(t('errors.notSpeckitProject'));
    const safeEdit = {
      action: edit?.action,
      extension: edit?.extension,
      command: edit?.command,
      when: edit?.when,
      target: edit?.target,
      mode: edit?.mode
    };
    const shown = await previewHookEdit(p.root, safeEdit);
    p.speckitHookEdit = { edit: safeEdit, before: shown.before };
    return { file: shown.file, diff: shown.diff };
  },
  'speckit:hooksApply': async (_event, projectId) => {
    const p = project(projectId);
    if (p.framework !== 'speckit') throw new Error(t('errors.notSpeckitProject'));
    if (!p.speckitHookEdit) throw new Error(t('errors.previewFirst'));
    const { edit, before } = p.speckitHookEdit;
    p.speckitHookEdit = null;
    return applyHookEdit(p.root, edit, before);
  },
  // US-0608 FR2.2, AC1.2.1: a feature doc is in the planning record before it is written; the watcher records it too, should this fail.
  'file:write': async (_event, projectId, rel, content, expect) => {
    const p = project(projectId);
    try {
      if (!planningOff(await getProjectSettings(p.root))) await recordContent(await planningCtx(projectId), rel, content, { expectHash: expect?.hash });
    } catch (err) {
      console.warn(`Sparningen av ${rel} kunde inte registreras i planeringen:`, err.message);
    }
    const res = await writeFileSafe(p.root, rel, content, { expectMtime: expect?.mtimeMs, expectHash: expect?.hash, framework: p.framework });
    if (res?.ok && res.hash) noteAppWrite(p.root, rel, expect?.hash ?? null, res.hash); // D2: not recorded again as seen
    return res;
  },
  'file:watch': async (_event, projectId, rels) => watchEditorFiles(projectId, Array.isArray(rels) ? rels.map(String) : []),
  'project:listTree': async (_event, projectId) => listTree(project(projectId).root),
  // The renderer's answer to app:confirmClose: true closes (or quits), false keeps the window.
  'app:closeConfirmed': async (event, ok) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (ok !== true || !win) {
      quitting = false;
      return;
    }
    closeAllowed.add(win);
    if (quitting) app.quit();
    else win.close();
  },
  'shell:reveal': async (_event, projectId, rel) => {
    shell.showItemInFolder(await resolveInRoot(project(projectId).root, rel));
  },
  'shell:openInEditor': async (_event, projectId, rel) => {
    // openPath launches the default handler; limit it to document types so it can never run a script or app.
    if (!OPEN_IN_EDITOR_EXT.has(path.extname(String(rel)).toLowerCase())) {
      throw new Error(t('errors.fileTypeBlocked', { rel: String(rel) }));
    }
    const err = await shell.openPath(await resolveInRoot(project(projectId).root, rel));
    if (err) throw new Error(err);
  },
  // Read-only git (US-0502). The ref and path are checked in git.js against the branch's own upstream.
  'git:status': async (_event, projectId) => getGitStatus(project(projectId).root),
  'git:fetch': async (_event, projectId) => fetchRemote(project(projectId).root),
  'git:remoteChanges': async (_event, projectId, ref, space) => getRemoteChanges(project(projectId).root, String(ref), { space: String(space ?? 'default') }),
  'git:showRemote': async (_event, projectId, ref, rel) => showRemoteFile(project(projectId).root, String(ref), String(rel)),
  'git:conflicts': async (_event, projectId) => listConflicts(project(projectId).root),
  // Team collaboration (US-1201). Platform failures come back as values, so the views keep working (AC-1); nothing here
  // fetches except team:refresh, and nothing merges or pushes (AC-2).
  'team:platform': async (_event, projectId) => platformOf(project(projectId)),
  'team:pulls': async (_event, projectId) => pullsOf(project(projectId)),
  'team:refresh': async (_event, projectId) => fetchRemote(project(projectId).root),
  'team:collisions': async (_event, projectId) => teamCollisions(project(projectId)),
  'team:machines': async (_event, projectId, space) => teamMachines(project(projectId), space),
  'team:comments': async (_event, projectId, space, dirName) => teamComments(project(projectId), String(space), String(dirName)),
  // AC-2: the intent's test-results.md and the "Efter merge med main" section for the editor; the person saves it there.
  'team:mergeNote': async (_event, projectId, space, dirName) => {
    const p = project(projectId);
    assertName(space, 'space');
    assertName(dirName, 'intent');
    const rel = `${intentsDir(space)}/${dirName}/construction/build-and-test/test-results.md`;
    await resolveInRoot(p.root, rel).catch(() => {
      throw new Error(t('team.errors.noTestResults', { rel: 'construction/build-and-test/test-results.md' }));
    });
    return { rel, section: t('team.collision.mergeTemplate') };
  },
  // AC-1: the renderer sends the credentials in and only ever learns whether they are set.
  'credentials:bitbucket': async (_event, request) => {
    const action = request?.action;
    if (action === 'save') await saveBitbucket({ username: request.username, appPassword: request.appPassword });
    else if (action === 'clear') await clearBitbucket();
    else if (action !== 'status') throw new Error(t('errors.invalidValue', { what: 'action', value: String(action) }));
    return { set: await hasBitbucket() };
  },
  // Setup (US-0503, US-0802): setup:run only runs after a setup:info preview for the same harness, and only
  // with plugins that preview read; runSetup checks every value.
  'setup:info': async (_event, projectId, options) => {
    const p = project(projectId);
    p.setupInfo = await getSetupInfo(p.root, { harness: options?.harness });
    return p.setupInfo;
  },
  'setup:run': async (_event, projectId, choices) => {
    const p = project(projectId);
    const result = await runSetup(p.root, choices, p.setupInfo);
    if (result.ok) p.harnesses = detectHarnesses(p.root); // the new harness shows as installed at once (FR4.1)
    return result;
  },
  // Spec Kit setup (US-1405 FR3, C3): speckit:setup only runs after a preview for the same harness, kept per
  // project; after success the setup watcher sees `.specify/` and detects the project again (BR3.8).
  'speckit:setupPreview': async (_event, projectId, harness) => {
    const p = project(projectId);
    p.speckitSetupInfo = await getSpeckitSetupInfo(p.root, { harness: harness ?? null });
    return p.speckitSetupInfo;
  },
  'speckit:setup': async (_event, projectId, harness) => {
    const p = project(projectId);
    const result = await runSpeckitSetup(p.root, { harness }, p.speckitSetupInfo);
    if (result.ok) p.harnesses = detectHarnesses(p.root);
    return result;
  },
  // US-1407 (C10): a project id and `to` cross the bridge, never a path (NFR3.6). The preview only reads.
  'project:switchPreview': async (_event, projectId, to) => {
    const p = project(projectId);
    return switchPreview(p.root, p.framework, to);
  },
  // NFR7.5: serialised per project, so an overlapping call waits and then meets BR8.1 with no second write.
  'project:switch': async (_event, projectId, to) => {
    const p = project(projectId);
    const run = (p.switching ?? Promise.resolve()).then(() => switchOnce(projectId, to));
    p.switching = run.catch(() => {});
    return run;
  },
  // US-1406 FR4 (C4, NFR3.3): the first-open choice. The renderer sends a project id, never a path; extra arguments are
  // ignored. A written choice switches the project before the call returns (NFR7.1).
  'project:frameworkScan': async (_event, projectId) => frameworkScan(project(projectId).root),
  'project:chooseFramework': async (_event, projectId, framework) => {
    const result = await chooseFramework(project(projectId).root, framework);
    if (result.file) await applyDetection(projectId);
    return result;
  },
  'settings:get': async () => {
    const settings = await getSettings();
    setToolPaths(settings.toolPaths); // every tool start from here on uses a chosen path (US-0405 FR2.4)
    return settings;
  },
  // A changed language applies at once: later dialogs and notifications, and the rebuilt menu (EPIC-07 FR4.4).
  'settings:set': async (event, partial) => {
    const next = await setSettings(partial);
    setToolPaths(next.toolPaths);
    const before = currentLanguage();
    if (setLanguageFromSettings(next) !== before) applyMenu(BrowserWindow.fromWebContents(event.sender));
    return next;
  },
  // The three tools with their path, source and version (US-0405 FR2.1); getTools never rejects.
  'tools:info': async () => getTools(),
  // US-0804 NFR1: only the tool's id crosses the bridge; main picks the command and refuses any other id.
  'signIn:check': async (_event, id) => checkSignIn(id),
  // US-0504 FR1, FR3: the program check from start-up, run again when `force` is set (the button).
  'aidlc:updateStatus': async (_event, force) => ({ ...(await startAidlcCheck({ force: force === true })), command: programCommand() }),
  // US-0504 FR2, FR5: a dry run per installed harness; one that fails comes back with its reason, never rejects the rest.
  'aidlc:projectPlans': async (_event, projectId) => {
    const p = project(projectId);
    const installed = (await Promise.resolve(p.harnesses).catch(() => [])).filter((d) => d.installed && setupHarness(d.id));
    return Promise.all(
      installed.map(async ({ id, label }) => {
        try {
          return { harness: id, label, command: projectCommand(id), ...(await projectPlan(p.root, id)) };
        } catch (err) {
          return { harness: id, label, command: projectCommand(id), error: checkError(err) };
        }
      })
    );
  },
  // The native file dialog for one tool; the renderer names only a table id (FR2.2, C1).
  'tools:pick': async (event, id) => {
    if (!TOOL_IDS.includes(id)) throw new Error(t('errors.unknownTool', { id: String(id) }));
    const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
      title: t('settings.tools.pickTitle'),
      properties: ['openFile']
    });
    return res.canceled ? null : (res.filePaths[0] ?? null);
  },
  // Checked before anything is stored: a failed check throws, so the earlier path stays (FR2.3).
  'tools:save': async (_event, id, file) => {
    const checked = await validateTool(id, file);
    const current = await getSettings();
    const next = await setSettings({ toolPaths: { ...current.toolPaths, [id]: file } });
    setToolPaths(next.toolPaths);
    return { id, path: file, ...checked };
  },
  'tools:reset': async (_event, id) => {
    if (!TOOL_IDS.includes(id)) throw new Error(t('errors.unknownTool', { id: String(id) }));
    const toolPaths = { ...(await getSettings()).toolPaths };
    delete toolPaths[id]; // gone: the tool is found automatically again (FR2.2)
    const next = await setSettings({ toolPaths });
    setToolPaths(next.toolPaths);
    return next.toolPaths ?? {};
  },
  // The folder "Öppna projekt…" starts in (US-0405 FR4.1); picking it saves it.
  'settings:pickDefaultFolder': async (event) => {
    const { defaultProjectFolder } = await getSettings();
    const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
      title: t('settings.defaultFolder.pickTitle'),
      properties: ['openDirectory'],
      ...(defaultProjectFolder ? { defaultPath: defaultProjectFolder } : {})
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const next = await setSettings({ defaultProjectFolder: res.filePaths[0] });
    return next.defaultProjectFolder ?? null;
  },
  'settings:clearDefaultFolder': async () => {
    const next = await setSettings({ defaultProjectFolder: null }); // invalid: sanitize leaves the key out
    return next.defaultProjectFolder ?? null;
  },
  // The Om section (US-0405 FR5.1): the app version and the AI-DLC row Verktyg already shows.
  'app:info': async () => {
    const aidlcRow = (await getTools()).find((row) => row.id === 'aidlc') ?? null;
    return { version: app.getVersion(), aidlc: aidlcRow };
  },
  // A fixed https address from the table above; anything else is refused before the browser opens (NFR1).
  'app:openExternal': async (_event, key) => {
    if (typeof key !== 'string' || !Object.hasOwn(EXTERNAL_URLS, key)) {
      throw new Error(t('errors.unknownExternal', { key: String(key) }));
    }
    await shell.openExternal(EXTERNAL_URLS[key]);
  },
  // US-1101 FR6.2: the licence list the build ships (scripts/third-party-licenses.mjs) in the OS text viewer.
  // A fixed path, no input; returns '' or openPath's own error text, which About shows.
  'app:openLicenses': async () =>
    shell.openPath(
      app.isPackaged ? path.join(process.resourcesPath, 'THIRD_PARTY_LICENSES.txt') : path.join(app.getAppPath(), 'build/THIRD_PARTY_LICENSES.txt')
    ),
  // The language in effect (auto already resolved); the renderer switches to it (FR4.4).
  'i18n:language': async () => currentLanguage(),
  // Feature docs (EPIC-06). The root is always looked up here; the renderer never names one.
  'features:load': async (_event, projectId) => {
    const p = project(projectId);
    const settings = await getProjectSettings(p.root);
    // US-0036 FR2.1: with the planning sync on, a story branch shows the target's planning; without it the checkout's.
    const load = planningOff(settings) ? loadFeatures(p.root, settings.featuresPath) : planningCtx(projectId).then(loadPlanningFeatures);
    const [features, tags] = await Promise.all([load, listReleaseTags(p.root)]);
    return { ...features, tags }; // the vX.Y.Z tags for the release picker and the Releases view (US-0603 FR2.1, FR3.2)
  },
  // A story's release marker (US-0603 FR2.2, FR2.3): named fields only; main finds the files from the overview.
  // US-0607 FR1.1, US-0606 FR2: each planning action is recorded first, then committed in place or in a worktree.
  'features:setRelease': async (_event, projectId, req) =>
    planningAction(
      projectId,
      { kind: 'setRelease', storyIds: [req?.storyId], version: req?.version ?? null },
      { epicHash: req?.epicHash, overviewHash: req?.overviewHash }
    ),
  // A release plan file in docs/releases/ (US-0605 FR1.3, FR4): a version and a read hash only, checked against the tags.
  'features:createRelease': async (_event, projectId, version) => planningAction(projectId, { kind: 'createRelease', storyIds: [], version }, null),
  'features:deleteRelease': async (_event, projectId, req) =>
    planningAction(projectId, { kind: 'deleteRelease', storyIds: [], version: req?.version }, { hash: req?.hash }),
  // US-0607 FR4.1, FR1.3: what waits to be pushed; `opened` (the release list just opened) applies lost actions again.
  'features:planningStatus': async (_event, projectId, opened) => {
    const p = project(projectId);
    const reapply = opened === true ? await reapplyLost(await planningCtx(projectId)) : null;
    if (reapply?.reapplied) sendFeaturesChanged(projectId, p);
    return planningStatus(projectId, reapply);
  },
  // US-0607 FR4.1: "Push now", whether or not the app is idle.
  'features:pushPlanning': async (_event, projectId) => {
    project(projectId);
    await planning.pushNow(projectId);
    await thadeusSyncer.pushNow(projectId); // US-0069 FR1: the app files go too, without waiting for idle or the interval
    return planningStatus(projectId);
  },
  // US-0608 FR5.3: "Use mine" or "Keep theirs" for a conflicting change; an id and a fixed word, checked in planningSync.
  'features:resolvePlanning': async (_event, projectId, id, choice) => {
    const p = project(projectId);
    await resolvePlanning(await planningCtx(projectId), String(id), String(choice));
    sendFeaturesChanged(projectId, p);
    const status = await sendPlanningChanged(projectId, null);
    planning.kick(projectId);
    return status;
  },
  // The lifecycle rule in the space's memory, for the saved delivery setting (US-0603 FR5.2, FR5.3).
  'features:ruleStatus': async (_event, projectId, space) => {
    const p = project(projectId);
    return readRuleStatus(p.root, String(space), (await getProjectSettings(p.root)).delivery ?? DELIVERY_DEFAULT);
  },
  'features:storyLinks': async (_event, projectId, space) => {
    const p = project(projectId);
    if (!space) return {};
    const { intents } = await loadIntentList(p.root, String(space), []); // cached list
    return loadStoryLinks(
      p.root,
      String(space),
      intents.filter((i) => !i.missingOnDisk).map((i) => i.dirName)
    );
  },
  // US-1303 FR1: the stories each intent delivered (archived ones included) and the hand links among them, for the roll-up.
  'features:delivered': async (_event, projectId, space) => {
    const p = project(projectId);
    if (!space) return { stories: {}, hand: {} };
    const { intents } = await loadIntentList(p.root, String(space), []); // cached list
    return loadDelivered(
      p.root,
      String(space),
      intents.filter((i) => !i.missingOnDisk).map((i) => i.dirName)
    );
  },
  // US-1303 FR5, NFR1: links an intent of the space to stories by hand ([] removes it); the only write, to
  // `.thadeus/story-links.json`. The views reload through features:changed.
  'features:setStoryLink': async (_event, projectId, space, dirName, storyIds) => {
    const p = project(projectId);
    const { intents } = await loadIntentList(p.root, String(space), []);
    if (!intents.some((i) => i.dirName === dirName)) throw new Error(t('intents.rename.unknown', { name: String(dirName) })); // a real intent folder, never a typed path
    const links = await setHandLink(p.root, dirName, storyIds);
    sendFeaturesChanged(projectId, p);
    return links;
  },
  'projectSettings:get': async (_event, projectId) => getProjectSettings(project(projectId).root),
  'projectSettings:set': async (_event, projectId, partial) => {
    const p = project(projectId);
    const next = await setProjectSettings(p.root, {
      featureDocs: partial?.featureDocs,
      featuresPath: partial?.featuresPath,
      harness: partial?.harness,
      harnessTabs: partial?.harnessTabs, // the agent tabs side by side (US-0803)
      delivery: partial?.delivery, // Releases or Continuous deployment (US-0603 FR1.1)
      modelProfiles: partial?.modelProfiles, // US-0210 FR1.5
      planningBranch: partial?.planningBranch, // the docs branch for a protected main (US-0607 FR3.3)
      ratesPath: partial?.ratesPath, // the project's rate table (US-0211 FR1.2)
      handoff: partial?.handoff, // the session handoff (US-0213 FR6.1), checked in settings.js
      agentCommands: partial?.agentCommands, // the agent command per harness (US-0806 FR1.3), checked in settings.js
      aiShare: partial?.aiShare // the AI share opt-in (US-1306 FR1), checked in settings.js
    });
    await syncFeaturesWatch(projectId);
    sendFeaturesChanged(projectId, p); // the open view reloads with the new setting
    return next;
  },
  // `harness` is only an id; pty.js refuses any id outside the fixed table (US-0801 NFR4).
  // The saved tool paths come along, so both tabs start the chosen binary (US-0405 FR2.4).
  // An agent tab with current hooks also gets its channel session (US-0506 u1 RD5); agentIpc decides.
  // US-0806 NFR1: an agent tab's command is the one saved for its harness, read here; the tab never sends one. Before it
  // starts, one `command -v` checks its first word; a missing one starts nothing and answers { notFound } (FR4.1, NFR3).
  'pty:spawn': async (event, { projectId, kind, harness, intentId = null, cols, rows }) => {
    const { toolPaths } = await getSettings();
    const p = project(projectId);
    const root = p.root;
    const { handoff: h, agentCommands } = await getProjectSettings(root); // US-0213 FR6.3: off unless turned on
    const autoCompactWindow = h?.autoCompactWindow ? h.threshold : undefined;
    const command = kind === 'agent' ? agentCommands?.[harness] : undefined;
    const word = command?.split(' ')[0];
    if (command && !(await agentCommandFound(word, root))) return { notFound: word };
    if (kind === 'agent' && !p.agentTabs.has(harness)) {
      p.agentTabs.add(harness); // BR7.15: a harness with an agent tab in this run is used
      installer?.refresh(projectId).catch((err) => console.error('[agent-hooks] status failed:', err.code ?? err.message));
    }
    return agentWiring().spawn({ projectId, root, kind, harness, intentId }, (extra) =>
      spawnSession({ projectId, root, kind, harness, command, cols, rows, toolPaths, sender: event.sender, autoCompactWindow, ...extra })
    );
  },
  // US-0506 u3 BR6.6, SD10: the person's input moves the tab's open reply on, in the same call, before it is written.
  'pty:write': async (_event, id, data) => {
    agent?.terminalInput(id, data);
    return writeSession(id, data);
  },
  'pty:resize': async (_event, id, cols, rows) => resizeSession(id, cols, rows),
  'pty:kill': async (_event, id) => killSession(id),
  // Fullscreen and the app menu (EPIC-04 US-0404). The new mode reaches the renderer as `window:fullscreen`.
  'window:toggleFullscreen': async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.setFullScreen(!win.isFullScreen());
  },
  'window:isFullscreen': async (event) => BrowserWindow.fromWebContents(event.sender)?.isFullScreen() === true,
  'menu:state': async (event, raw) => {
    const state = parseMenuState(raw);
    if (!state) return; // only three booleans are accepted (NFR1)
    setMenuState(state);
    applyMenu(BrowserWindow.fromWebContents(event.sender));
  },
  // A fixed https address; the renderer never names a URL (NFR1).
  'app:openDocsUrl': async () => shell.openExternal(AIDLC_DOCS_URL)
};

/**
 * US-0607 FR3.1, FR1.3: the first tick runs every open project (never run is due), which also applies lost actions.
 * US-0610 FR3.2: the background fetch rides on the same tick. Exported for the tests.
 */
export const planningTick = () => {
  const keys = [...projects.keys()];
  return Promise.all([planning.tick(keys), thadeusSyncer.tick(keys), fetcher.tick(keys)]); // US-0609 FR3.1
};

export function registerIpc() {
  planningTimer = setInterval(planningTick, PLANNING_TICK_MS);
  planningTimer.unref?.();
  const { handlers: agentHandlers, listeners } = agentWiring();
  for (const [channel, listener] of Object.entries(listeners)) ipcMain.on(channel, listener); // timing only (OD1)
  for (const [channel, handler] of Object.entries({
    ...handlers,
    ...agentHandlers,
    ...hooksHandlers(installer),
    ...handoffHandlers,
    ...journalHandlers,
    ...freeFlightHandlers
  })) {
    ipcMain.handle(channel, async (...args) => {
      try {
        return await handler(...args);
      } catch (err) {
        console.error(`[ipc] ${channel} misslyckades:`, err.message);
        throw err; // surfaces to the renderer as a rejected promise
      }
    });
  }
}

export async function shutdown() {
  clearInterval(planningTimer);
  // US-1501 FR4: the last batch of every journal. ponytail: will-quit does not wait for this promise, so a write still
  // under way when the process exits can be lost (at most one flush interval, 1 s); hold the quit when that matters.
  await Promise.all([...journals.values()].map((j) => (j.close(), j.flushAll())));
  await Promise.all([...backfills.values()].map((b) => b.close())); // US-1504: no rebuild runs on after quit
  backfills.clear();
  await agent?.shutdown(); // every channel session closes before the ptys are killed (US-0506 RD5)
  killAllSessions();
  await Promise.all([...projects.values()].map(closeWatcher));
  projects.clear();
}
