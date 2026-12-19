// US-1503 NFR3: a folder with neither framework is opened in the built app, Neither is picked at the first-open choice,
// and the Free flight view shows. The tools are stand-ins, so no real agent starts (as speckitLayout does).
// US-1509 FR2.2, NFR2: the design pass: retina screenshots of the overhauled view, hidden runs only, never on screen.
/* global document -- in the functions that run in the page */
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { standInTools } from './standInTools.js';

let tmp;
let app;

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  await fs.rm(tmp, { recursive: true, force: true });
});

test('US-1503: a plain folder, with Neither picked, opens on the Free flight view', async () => {
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-e2e-freeflight-')));
  const project = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/plain-folder'), project, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: project });
  const settings = { openProjects: [project], activeProject: project, language: 'en', updates: { lastCheckMs: Date.now() }, toolPaths: standInTools(tmp) };
  await fs.mkdir(path.join(tmp, 'userData'), { recursive: true });
  await fs.writeFile(path.join(tmp, 'userData/settings.json'), JSON.stringify(settings));
  app = await electron.launch({ args: [path.resolve('out/main/index.js')], env: { ...process.env, THADEUS_E2E_USER_DATA: path.join(tmp, 'userData') } });
  const page = await app.firstWindow();

  await page.getByTestId('framework-choice-option-none').click();
  await page.getByTestId('framework-choice-confirm').click();
  await expect(page.getByTestId('free-flight-view')).toBeVisible();
  await expect(page.getByTestId('free-flight-list-empty')).toHaveText('No session with free turns yet.');
  await expect(page.getByTestId('free-flight-detail-empty')).toHaveText('No session with free turns yet.');
});

// ---- US-1509 design pass ----------------------------------------------------------------------------------------

// The pictures go to the git-ignored test output; the approval copy is made from there.
const SHOTS = path.resolve('tests/.tmp/free-flight-design');
const UNTHROTTLED = ['--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'];
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], { cwd, env: gitEnv, encoding: 'utf8' }).trim();
const DAY = new Date(2026, 11, 8, 8, 0, 0).getTime();
const MIN = 60_000;
const FILES = [
  'src/renderer/FreeFlightView.jsx',
  'src/main/freeSessions.js',
  'src/renderer/theme.css',
  'tests/e2e/freeFlight.spec.js',
  'src/main/journalBackfill.js',
  'docs/FEATURES.md',
  'src/renderer/App.jsx',
  'src/shared/locales/en.json',
  'src/main/ipc.js',
  'tests/renderer/FreeFlightView.test.jsx',
  'src/renderer/Lcars.jsx',
  'README.md'
];

/** A hook-recorded session: per turn a prompt, a read and a write, and a stop with git state at both edges. */
function hookLines(harness, sessionId, { start, turns, branch, files, heads = ['h0', 'h0'] }) {
  const lines = [];
  for (let n = 1; n <= turns; n++) {
    const at = start + (n - 1) * 3 * MIN;
    const head = n === turns ? heads[1] : heads[0];
    const base = { sessionId, harness, turn: n };
    lines.push({ ...base, atMs: at, name: 'prompt', git: { head: heads[0], branch, dirty: false } });
    lines.push({ ...base, atMs: at + 20_000, name: 'toolStart', tool: 'Read', path: 'package.json' });
    lines.push({ ...base, atMs: at + 40_000, name: 'toolStart', tool: 'Edit', path: files[(n - 1) % files.length] });
    lines.push({ ...base, atMs: at + 2 * MIN, name: 'stop', git: { head, branch, dirty: false } });
  }
  return lines;
}

/** A session rebuilt from a transcript: prompts, tool calls, no paths and no git (US-1504). */
function rebuiltLines(sessionId, { start, prompts }) {
  return prompts.flatMap((prompt, i) => {
    const at = start + i * 4 * MIN;
    const base = { sessionId, harness: 'claude', turn: i + 1, rebuilt: true };
    return [
      { ...base, atMs: at, name: 'prompt', prompt },
      { ...base, atMs: at + MIN, name: 'toolStart', tool: 'Read', toolId: `t${i}` },
      { ...base, atMs: at + 3 * MIN, name: 'stop' }
    ];
  });
}

/** Cumulative token readings, one at each turn's end, as the free bucket keeps them. */
const readingsFor = (start, perTurn) =>
  perTurn.map((_, i) => ({
    at: start + i * 3 * MIN + 2 * MIN + 5000,
    input: 1000 * (i + 1),
    output: 500 * (i + 1),
    cacheWrite5m: 0,
    cacheWrite1h: 0,
    cacheRead: 20000 * (i + 1),
    usd: perTurn.slice(0, i + 1).reduce((a, b) => a + b, 0)
  }));

async function writeFixtureSessions(project) {
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-q', '-m', 'start');
  const h0 = git(project, 'rev-parse', 'HEAD');
  await fs.writeFile(path.join(project, 'login.js'), 'export const login = () => true;\n');
  git(project, 'add', '.');
  git(project, 'commit', '-q', '-m', 'feat(US-1509): rebuild the free flight list');
  await fs.writeFile(path.join(project, 'login.js'), 'export const login = () => false;\n');
  git(project, 'add', '.');
  git(project, 'commit', '-q', '-m', 'chore: tidy the list styles');
  const h2 = git(project, 'rev-parse', 'HEAD');

  const journal = path.join(project, '.thadeus/journal');
  const tokens = path.join(project, '.thadeus/tokens');
  await fs.mkdir(journal, { recursive: true });
  await fs.mkdir(tokens, { recursive: true });
  const write = (key, lines) => fs.writeFile(path.join(journal, `${key}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  const cost = (key, start, perTurn) => fs.writeFile(path.join(tokens, `free-${key}.json`), JSON.stringify(readingsFor(start, perTurn)));

  const branches = ['main', 'feat/US-1509', 'fix/US-0099', 'feat/US-0430'];
  for (let i = 0; i < 12; i++) {
    const start = DAY - (i + 1) * 47 * MIN;
    const turns = 1 + (i % 5);
    const harness = i % 3 === 2 ? 'opencode' : 'claude';
    const key = `${harness}-s${String(i).padStart(2, '0')}a7f3`;
    await write(key, hookLines(harness, key.split('-')[1], { start, turns, branch: branches[i % 4], files: FILES.slice(i % FILES.length).concat(FILES) }));
    if (i % 4 !== 3)
      await cost(
        key,
        start,
        Array.from({ length: turns }, (_, n) => 0.12 + 0.07 * ((i + n) % 4))
      );
  }
  // Two sessions that start in the same minute on the same branch (FR4.5).
  const pair = DAY + 2 * 60 * MIN + 10_000;
  await write('claude-pair1', hookLines('claude', 'pair1', { start: pair, turns: 3, branch: 'feat/US-1509', files: [FILES[0], FILES[2]] }));
  await write('claude-pair2', hookLines('claude', 'pair2', { start: pair + 30_000, turns: 2, branch: 'feat/US-1509', files: [FILES[1]] }));
  await cost('claude-pair1', pair, [0.31, 0.18, 0.44]);
  // One with commits, and a saved title (FR6.3).
  const committed = DAY + 60 * MIN;
  await write(
    'claude-commits',
    hookLines('claude', 'commits', { start: committed, turns: 4, branch: 'feat/US-1509', files: FILES.slice(0, 4), heads: [h0, h2] })
  );
  await cost('claude-commits', committed, [0.22, 0.51, 0.09, 0.37]);
  await fs.writeFile(path.join(project, '.thadeus/sessions.json'), JSON.stringify({ 'claude-commits': 'Free flight list polish' }));
  // One rebuilt from its transcript (FR4.4, FR6.6).
  const prompts = ['Why does the cost tile show two dollars when the ledger says one', 'Check the token log for that session', 'Thanks, that explains it'];
  await write('claude-rebuilt', rebuiltLines('rebuilt', { start: DAY + 30 * MIN, prompts }));
}

/** The built app on `project` (none: the start screen), hidden at 2x. */
async function launch(project, framework) {
  if (project) {
    await fs.mkdir(path.join(project, '.thadeus'), { recursive: true });
    await fs.writeFile(path.join(project, '.thadeus/project.json'), JSON.stringify({ version: 1, framework }));
  }
  const userData = path.join(tmp, `userData-${project ? path.basename(project) : 'welcome'}`);
  await fs.mkdir(userData, { recursive: true });
  const open = project ? { openProjects: [project], activeProject: project } : { openProjects: [] };
  const settings = { ...open, language: 'en', updates: { lastCheckMs: Date.now() }, toolPaths: standInTools(tmp) };
  await fs.writeFile(path.join(userData, 'settings.json'), JSON.stringify(settings));
  const env = { ...process.env, THADEUS_E2E_USER_DATA: userData, THADEUS_PERF_HIDDEN: '1' };
  app = await electron.launch({ args: ['--force-device-scale-factor=2', ...UNTHROTTLED, path.resolve('out/main/index.js')], env });
  return app.firstWindow();
}

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), scale: 'device' });

test('US-1509 FR2.2: the design pass screenshots, off screen', async () => {
  test.skip(process.env.THADEUS_PERF_HIDDEN !== '1', 'the design pass runs hidden only (NFR2): THADEUS_PERF_HIDDEN=1');
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-e2e-ffdesign-')));

  // The list with many sessions, the first one chosen.
  const project = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/plain-folder'), project, { recursive: true });
  await writeFixtureSessions(project);
  let page = await launch(project, 'none');
  const freeRows = page.getByTestId('free-flight-view').getByTestId('intent-list-row'); // US-0099 FR2.1: the intent row
  await expect(freeRows).toHaveCount(16);
  await page.waitForTimeout(1500); // the rows' entrance and the costs settle
  await shot(page, 'free-flight-list');
  const freeSearch = await box(page, '[data-testid="free-flight-search"]'); // checked against the intents list below

  // A session with commits: its turns, then its commits.
  await freeRows.filter({ hasText: 'Free flight list polish' }).click();
  await expect(page.getByTestId('free-flight-turn')).toHaveCount(4);
  await page.waitForTimeout(800);
  await shot(page, 'free-flight-detail');
  await page.getByTestId('free-flight-tab-commits').click();
  await expect(page.getByTestId('free-flight-commit')).toHaveCount(2);
  await page.waitForTimeout(600);
  await shot(page, 'free-flight-detail-commits');

  // The rebuilt session.
  await freeRows.filter({ hasText: 'Why does the cost tile' }).click();
  await expect(page.getByTestId('free-flight-not-recorded')).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, 'free-flight-rebuilt');
  await app.close();

  // The empty state.
  const empty = path.join(tmp, 'empty');
  await fs.cp(path.resolve('tests/fixtures/plain-folder'), empty, { recursive: true });
  git(empty, 'init', '-q');
  page = await launch(empty, 'none');
  await expect(page.getByTestId('free-flight-detail-empty')).toBeVisible();
  await page.waitForTimeout(800);
  await shot(page, 'free-flight-empty');
  await app.close();

  // The intents view, for comparison.
  const reference = path.join(tmp, 'reference');
  await fs.cp(path.resolve('tests/fixtures/project'), reference, { recursive: true });
  git(reference, 'init', '-q');
  page = await launch(reference, 'aidlc');
  await page.getByTestId('intent-list-row').first().click();
  await expect(page.getByTestId('intent-detail')).toBeVisible();
  await page.waitForTimeout(1200);
  await shot(page, 'intents-reference');
  // FR1.1: a long session list keeps the intents list's heading and filter spacing (the heading is never squeezed).
  expect((await box(page, '[data-testid="intent-list-search"]')).top).toBeCloseTo(freeSearch.top, 0);
});

/** The box of the first element matching `selector`, in CSS pixels. */
const box = (page, selector) =>
  page.evaluate((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  }, selector);
/** A 2x close-up of the region around a join. */
const crop = (page, name, { x, y, width, height }) =>
  page.screenshot({ path: path.join(SHOTS, `${name}.png`), scale: 'device', clip: { x: Math.max(0, x), y: Math.max(0, y), width, height } });

test('US-1509: the bottom bars continue the bottom-left elbow on the start screen and under the terminal, off screen', async () => {
  test.skip(process.env.THADEUS_PERF_HIDDEN !== '1', 'the design pass runs hidden only (NFR2): THADEUS_PERF_HIDDEN=1');
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-e2e-ffjoins-')));

  // The start screen (the splash, seen before any project shows): its foot bar is the elbow's bottom arm.
  let page = await launch(null);
  await expect(page.getByTestId('splash')).toBeVisible();
  await page.waitForTimeout(700); // the entrance settles; the splash stays at least 2.5 s
  const elbow = await box(page, '.splash-arm span:last-child');
  const foot = await box(page, '.splash-bottom');
  const cap = await box(page, '.splash-cap');
  const top = await box(page, '.splash-top > :last-child');
  await crop(page, 'frame-bottom-join-welcome', { x: elbow.left - 20, y: elbow.bottom - 140, width: 400, height: 170 });
  expect(foot.bottom).toBeCloseTo(elbow.bottom, 0); // flush with the bottom of the curve, not hanging below it
  expect(foot.left - elbow.right).toBeCloseTo(top.left - cap.right, 0); // the same join as the top elbow's bar
  expect(foot.bottom - foot.top).toBeCloseTo(top.bottom - top.top, 0); // the same thickness as the top arm
  await app.close();

  // A project view: the terminal's elbow, its top bar and its foot bar.
  const project = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/plain-folder'), project, { recursive: true });
  git(project, 'init', '-q');
  page = await launch(project, 'none');
  await expect(page.getByTestId('terminal-panel-elbow')).toBeVisible();
  await expect(page.getByTestId('splash')).toHaveCount(0, { timeout: 10_000 });
  const term = await box(page, '[data-testid="terminal-panel-elbow"]');
  const tab = await box(page, '.terminal-tabs > :first-child');
  const bar = await box(page, '.terminal-main > :first-child');
  const footbar = await box(page, '[data-testid="terminal-panel-footbar"]');
  await crop(page, 'frame-bottom-join', { x: term.left - 20, y: term.bottom - 140, width: 400, height: 160 });
  await crop(page, 'frame-terminal-join', { x: tab.left - 20, y: tab.top - 30, width: 400, height: 120 });
  expect(footbar.bottom).toBeCloseTo(term.bottom, 0);
  expect(footbar.left).toBeCloseTo(term.right, 0);
  expect(bar.top).toBeCloseTo(tab.top, 0);
  expect(bar.left).toBeCloseTo(tab.right, 0);
});
