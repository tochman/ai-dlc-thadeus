// US-0099 FR4.1, FR4.2: screenshots of Free flight beside the intents view, on one fixture project (an AI-DLC project
// with intents and one free session), compared with the committed baselines in tests/visual/__screenshots__. A changed
// row, head, arm or tab bar fails the compare. Local only: `npm run test:visual` (playwright.visual.config.mjs).
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { standInTools } from '../e2e/standInTools.js';

const SIZE = { width: 1440, height: 900 };
const DAY = new Date(2026, 11, 8, 8, 0, 0).getTime(); // fixed times, so every run draws the same text
const MIN = 60_000;
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], { cwd, env: gitEnv, encoding: 'utf8' }).trim();

let tmp;
let app;

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  await fs.rm(tmp, { recursive: true, force: true });
});

/** The approach of tests/e2e/freeFlight.spec.js: a hook-recorded session, per turn a prompt, a read, a write and a stop. */
function hookLines(sessionId, { start, turns, branch, files }) {
  const lines = [];
  for (let n = 1; n <= turns; n++) {
    const at = start + (n - 1) * 3 * MIN;
    const base = { sessionId, harness: 'claude', turn: n };
    lines.push({ ...base, atMs: at, name: 'prompt', git: { head: 'h0', branch, dirty: false } });
    lines.push({ ...base, atMs: at + 20_000, name: 'toolStart', tool: 'Read', path: 'package.json' });
    lines.push({ ...base, atMs: at + 40_000, name: 'toolStart', tool: 'Edit', path: files[(n - 1) % files.length] });
    lines.push({ ...base, atMs: at + 2 * MIN, name: 'stop', git: { head: 'h0', branch, dirty: false } });
  }
  return lines;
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

/** The AI-DLC fixture project with one free session and its token log; the built app opened on it at a fixed size. */
async function open() {
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-visual-ff-')));
  const project = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/project'), project, { recursive: true });
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-q', '-m', 'start');
  const key = 'claude-visual1';
  const start = DAY + 60 * MIN;
  await fs.mkdir(path.join(project, '.thadeus/journal'), { recursive: true });
  await fs.mkdir(path.join(project, '.thadeus/tokens'), { recursive: true });
  const lines = hookLines('visual1', { start, turns: 3, branch: 'feat/US-0099', files: ['src/login.js', 'src/login.css'] });
  await fs.writeFile(path.join(project, `.thadeus/journal/${key}.jsonl`), lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  await fs.writeFile(path.join(project, `.thadeus/tokens/free-${key}.json`), JSON.stringify(readingsFor(start, [0.22, 0.51, 0.09])));
  await fs.writeFile(path.join(project, '.thadeus/sessions.json'), JSON.stringify({ [key]: 'Login form polish' }));
  await fs.writeFile(path.join(project, '.thadeus/project.json'), JSON.stringify({ version: 1, framework: 'aidlc' }));

  const userData = path.join(tmp, 'userData');
  await fs.mkdir(userData, { recursive: true });
  const settings = {
    openProjects: [project],
    activeProject: project,
    language: 'en',
    animations: 'reduced',
    updates: { lastCheckMs: Date.now() },
    toolPaths: standInTools(tmp)
  };
  await fs.writeFile(path.join(userData, 'settings.json'), JSON.stringify(settings));
  app = await electron.launch({ args: [path.resolve('out/main/index.js')], env: { ...process.env, THADEUS_E2E_USER_DATA: userData } });
  const page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height), SIZE);
  return page;
}

/** Free flight, its one session listed and chosen. */
async function showFreeFlight(page) {
  await page.getByTestId('arm-freeflight').click();
  const view = page.getByTestId('free-flight-view');
  await expect(view.getByTestId('intent-list-row')).toHaveCount(1);
  await expect(view.getByTestId('free-flight-detail')).toBeVisible();
  await page.waitForTimeout(1200); // the entrance settles
  return view;
}

/** The intents view with its first intent chosen. */
async function showIntents(page) {
  await page.getByTestId('project-view-switch-intents').click();
  await page.getByTestId('intent-list-row').first().click();
  await expect(page.getByTestId('intent-detail')).toBeVisible();
  // no row tooltip in the picture: the clicked row keeps focus, and a focused row shows its tooltip (US-0414 FR2.3)
  await page.mouse.move(0, 0);
  await page.evaluate(() => globalThis.document.activeElement?.blur());
  await expect(page.getByRole('tooltip')).toBeHidden();
  await page.waitForTimeout(1200);
}

test('US-0099 FR4.1: the Free flight list beside the intents list', async () => {
  const page = await open();
  const view = await showFreeFlight(page);
  await expect(view.locator('aside.intents-col')).toHaveScreenshot('free-flight-list.png');
  await showIntents(page);
  await expect(page.locator('aside.intents-col:visible')).toHaveScreenshot('intents-list.png');
});

test('US-0099 FR4.1: a free session detail beside an intent detail', async () => {
  const page = await open();
  const view = await showFreeFlight(page);
  await expect(view.getByTestId('free-flight-detail')).toHaveScreenshot('free-flight-detail.png');
  await showIntents(page);
  await expect(page.getByTestId('intent-detail')).toHaveScreenshot('intent-detail.png');
});
