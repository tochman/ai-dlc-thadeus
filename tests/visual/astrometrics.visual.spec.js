// US-0100 FR4.1, FR3.1: screenshots of Astrometrics in full screen and in the window, with live stand-in agents, compared
// with the committed baselines in tests/visual/__screenshots__. Besides the picture, each test checks the ring's drawn
// box (the canvas's `data-ring-box`, the ring and its scale at the widest tilt) against the stage, the frame bar and the
// terminal: a ring cut off by any of them, or shrunk below RING_SHARE of the stage's smaller side, fails.
// Local only: `npm run test:visual` (playwright.visual.config.mjs), with U2's fixture approach.
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { standInTools } from '../e2e/standInTools.js';

const WINDOW = { width: 1440, height: 900 };
const FULL = { width: 1920, height: 1080 }; // ponytail: a fixed full-screen size, so the baseline does not follow the display
const RING_SHARE = 0.8; // the ring's box spans at least this share of the stage's smaller side
const HOOK = path.resolve('.thadeus/hooks/dialog.sh');
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], { cwd, env: gitEnv, encoding: 'utf8' }).trim();

// The agent tab's stand-in CLI: through the real hook script, a prompt, the main chat reads and edits, a subagent starts
// and reads three files, and both stay at work (no tool end), so the ring shows live agents. Then it waits.
const hook = (kind, payload) => `printf '%s' '${JSON.stringify(payload)}' | sh '${HOOK}' ${kind}`;
const tool = (id, name, file, agent = {}) =>
  hook('pretool', { hook_event_name: 'PreToolUse', session_id: 'astro1', tool_name: name, tool_use_id: id, tool_input: { file_path: file }, ...agent });
const SUB = { agent_id: 'a545f00d', agent_type: 'aidlc-developer-agent' };
const AGENT = [
  '#!/bin/sh',
  '[ "$1" = --version ] && echo 1.0.0 && exit',
  '[ $# -gt 0 ] && exit 1',
  'sleep 2',
  hook('prompt', { hook_event_name: 'UserPromptSubmit', session_id: 'astro1', prompt: 'polish the ring' }),
  'sleep 1.1',
  tool('t1', 'Read', 'README.md'),
  'sleep 1.1',
  tool('t2', 'Edit', 'src/ring.js'),
  'sleep 1.1',
  hook('agentstart', { hook_event_name: 'SubagentStart', session_id: 'astro1', ...SUB }),
  'sleep 1.1',
  tool('t3', 'Read', 'docs/🚀 launch.md', SUB),
  'sleep 1.1',
  tool('t4', 'Read', 'src/**scene**.js', SUB),
  'sleep 1.1',
  tool('t5', 'Read', 'tests/ring.test.js', SUB),
  'exec cat',
  ''
].join('\n');

let tmp;
let app;

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  await fs.rm(tmp, { recursive: true, force: true });
});

/** The fixture project with the hooks the app keeps current, the built app opened on it at `size`, agents at work. */
async function open(size) {
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-visual-astro-')));
  const project = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/project'), project, { recursive: true });
  await fs.mkdir(path.join(project, '.claude'), { recursive: true });
  await fs.mkdir(path.join(project, '.thadeus/hooks'), { recursive: true });
  await fs.copyFile(path.resolve('.claude/settings.json'), path.join(project, '.claude/settings.json'));
  await fs.copyFile(HOOK, path.join(project, '.thadeus/hooks/dialog.sh'));
  await fs.writeFile(path.join(project, '.thadeus/project.json'), JSON.stringify({ version: 1, framework: 'aidlc' }));
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-q', '-m', 'start');

  const tools = standInTools(tmp);
  await fs.writeFile(tools.claude, AGENT, { mode: 0o755 }); // the agent tab's CLI; its --version still answers
  const userData = path.join(tmp, 'userData');
  await fs.mkdir(userData, { recursive: true });
  const settings = {
    openProjects: [project],
    activeProject: project,
    language: 'en',
    animations: 'reduced',
    updates: { lastCheckMs: Date.now() },
    toolPaths: tools
  };
  await fs.writeFile(path.join(userData, 'settings.json'), JSON.stringify(settings));
  app = await electron.launch({ args: [path.resolve('out/main/index.js')], env: { ...process.env, THADEUS_E2E_USER_DATA: userData } });
  const page = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height), size);
  await page.getByTestId('arm-pulse').click();
  await expect(page.getByTestId('pulse-canvas')).toBeVisible();
  // all five touches in, the subagent busiest
  await expect(page.getByTestId('pulse-readout-files')).toHaveText('5', { timeout: 30_000 });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1500); // the entrance and the fit settle
  return page;
}

/** FR3.1: the ring's drawn box inside the stage, above the frame bar and the terminal, and not shrunk. */
async function expectRingFits(page) {
  const m = await page.evaluate(() => {
    const rect = (el) => el?.getBoundingClientRect();
    const canvas = globalThis.document.querySelector('[data-testid="pulse-canvas"]');
    const stage = rect(canvas.parentElement);
    const c = rect(canvas);
    const [x0, y0, x1, y1] = canvas.dataset.ringBox.split(',').map(Number);
    const terminal = rect(globalThis.document.querySelector('.terminal-panel:not(.is-collapsed)'));
    return { box: { x0: c.left + x0, y0: c.top + y0, x1: c.left + x1, y1: c.top + y1 }, stage, terminalTop: terminal?.top ?? Infinity };
  });
  const { box, stage } = m;
  expect(box.x0).toBeGreaterThanOrEqual(stage.left - 0.5);
  expect(box.y0).toBeGreaterThanOrEqual(stage.top - 0.5);
  expect(box.x1).toBeLessThanOrEqual(stage.right + 0.5);
  expect(box.y1).toBeLessThanOrEqual(Math.min(stage.bottom, m.terminalTop) + 0.5);
  expect(Math.min(box.x1 - box.x0, box.y1 - box.y0)).toBeGreaterThanOrEqual(RING_SHARE * Math.min(stage.width, stage.height));
}

test('US-0100 FR4.1: Astrometrics in full screen, live agents', async () => {
  const page = await open(FULL);
  await expectRingFits(page);
  await expect(page.getByTestId('pulse-view')).toHaveScreenshot('astrometrics-full.png');
});

test('US-0100 FR4.1: Astrometrics in the window, live agents', async () => {
  const page = await open(WINDOW);
  await expectRingFits(page);
  await expect(page.getByTestId('pulse-view')).toHaveScreenshot('astrometrics-window.png');
});
