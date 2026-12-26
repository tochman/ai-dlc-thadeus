// US-9902 (Astrometrics as in v0.4.5, re-added US-0100 pieces): screenshots of Astrometrics, compared with the committed
// baselines in tests/visual/__screenshots__. The person's real input: two projects open, the one shown opened second, so
// the first project's terminal sits in a hidden pane (in v0.4.9 that collapsed the stage to 160 px and, with agents at
// work, threw "The view could not be loaded"). Live and idle with no files, in their window, with the terminal open, full
// screen and a short window. Each checks:
// - the view loads (no error card); the stage, the lower elbow and the bottom bar end above the foot bar;
// - US-9903: the ring is never under 75 % of its size with the terminal closed. While it is larger than that the stage, the
//   elbow and the bar end above the open terminal too; at 75 % they go on in under it, and the tiles and controls stay clear;
// - one layout: the five tiles stacked in the left arm (never a row above the stage), scaled to fit but never under 60 %;
//   the column reaches the lower elbow (no empty arm) and READ / WRITE / DELETE stay on one line;
// - the frame's pieces meet (header row, the lower elbow's leg and the inner hairline: the shared frame, US-0100 change 3);
// - live: Busiest on one line inside its tile; idle: the quiet note clear of the arm and the upper elbow.
// Local only: `npm run test:visual` (playwright.visual.config.mjs).
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { standInTools } from '../e2e/standInTools.js';

const PERSON = { width: 1766, height: 1015 }; // the person's window behind their screenshot of 2026-12-19
const FULL = { width: 1680, height: 1050 }; // their laptop's full screen (2026-12-20)
const SHORT = { width: 1766, height: 700 }; // a short window: the arm scales, the layout stays
const STAGE_MIN = 160; // PulseView's floor: a stage this small is the v0.4.9 collapse
const RING_FLOOR = 0.75; // US-9903: the ring's least size, as a share of its size with the terminal closed
const HOOK = path.resolve('.thadeus/hooks/dialog.sh');
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], { cwd, env: gitEnv, encoding: 'utf8' }).trim();

// The agent tab's stand-in CLI: through the real hook script, a prompt, the main chat reads and edits, a subagent starts
// and reads files, and both stay at work (no tool end), so the ring shows live agents. Then it waits.
const hook = (kind, payload) => `printf '%s' '${JSON.stringify(payload)}' | sh '${HOOK}' ${kind}`;
const tool = (id, name, file, agent = {}) =>
  hook('pretool', { hook_event_name: 'PreToolUse', session_id: 'astro1', tool_name: name, tool_use_id: id, tool_input: { file_path: file }, ...agent });
const SUB = { agent_id: 'a545f00d', agent_type: 'aidlc-developer-agent' };
const START = ['#!/bin/sh', '[ "$1" = --version ] && echo 1.0.0 && exit', '[ $# -gt 0 ] && exit 1', 'sleep 2'];
const AGENT = [
  ...START,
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
const IDLE = [...START, 'exec cat', ''].join('\n'); // no agent at work, no file touched

let tmp;
let app;

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  await fs.rm(tmp, { recursive: true, force: true });
});

/** A fixture project with the hooks the app keeps current. */
async function fixture(name) {
  const project = path.join(tmp, name);
  await fs.cp(path.resolve('tests/fixtures/project'), project, { recursive: true });
  await fs.mkdir(path.join(project, '.claude'), { recursive: true });
  await fs.mkdir(path.join(project, '.thadeus/hooks'), { recursive: true });
  await fs.copyFile(path.resolve('.claude/settings.json'), path.join(project, '.claude/settings.json'));
  await fs.copyFile(HOOK, path.join(project, '.thadeus/hooks/dialog.sh'));
  await fs.writeFile(path.join(project, '.thadeus/project.json'), JSON.stringify({ version: 1, framework: 'aidlc' }));
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-q', '-m', 'start');
  return project;
}

/** The built app on two projects, the second shown at `size`, its agent tab running `agent`. */
async function open(size, agent) {
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-visual-astro-')));
  const first = await fixture('first');
  const project = await fixture('project');
  const tools = standInTools(tmp);
  await fs.writeFile(tools.claude, agent, { mode: 0o755 });
  const userData = path.join(tmp, 'userData');
  await fs.mkdir(userData, { recursive: true });
  const settings = {
    openProjects: [first, project],
    activeProject: project,
    language: 'en',
    animations: 'reduced',
    updates: { lastCheckMs: Date.now() },
    toolPaths: tools
  };
  await fs.writeFile(path.join(userData, 'settings.json'), JSON.stringify(settings));
  app = await electron.launch({ args: [path.resolve('out/main/index.js')], env: { ...process.env, THADEUS_E2E_USER_DATA: userData } });
  const page = await app.firstWindow();
  await resize(page, size);
  const pane = page.locator('.project-pane:not([hidden])');
  await page.getByTestId('arm-pulse').click();
  await expect(pane.getByTestId('pulse-canvas')).toBeVisible();
  const files = async () => Number(await pane.getByTestId('pulse-readout-files').textContent());
  if (agent === AGENT) await expect.poll(files, { timeout: 60_000 }).toBeGreaterThanOrEqual(5);
  await page.waitForTimeout(3000); // the last push settles
  // the agent tab's terminal opens with it; closed first, so the shots show the whole frame
  const toggle = pane.getByTestId('terminal-panel-toggle');
  if ((await toggle.getAttribute('aria-expanded')) === 'true') await toggle.click();
  await page.waitForTimeout(1500);
  await page.mouse.move(0, 0);
  return { page, pane };
}

async function resize(page, size) {
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height), size);
  await page.waitForTimeout(1500); // the entrance and the fit settle
}

/** The shown pane's stage, arm, tiles, frame pieces and foot bar, in page pixels. */
const measure = (page) =>
  page.evaluate(() => {
    const doc = globalThis.document.querySelector('.project-pane:not([hidden])');
    const rect = (el) => el?.getBoundingClientRect();
    const style = (el, pseudo) => globalThis.getComputedStyle(el, pseudo);
    const view = doc.querySelector('[data-testid="pulse-view"]');
    const armEl = view.querySelector('.lcars-df-arm');
    const arm = rect(armEl);
    const ids = ['pulse-readout-rate', 'pulse-readout-files', 'pulse-readout-busiest', 'pulse-hud-tools', 'pulse-hud-activity'];
    const tiles = ids.map((id) => {
      const el = doc.querySelector(`[data-testid="${id}"]`);
      return { id, inArm: armEl.contains(el), ...(el.closest('.lcars-dblk, .pulse-hud') ?? el).getBoundingClientRect().toJSON() };
    });
    const bar = rect(view.querySelector('.lcars-df-top'));
    const header = [...view.querySelectorAll('.lcars-df-top > *, .pulse-back, .lcars-tagbox')]
      .filter((el) => rect(el).width > 0)
      .map((el) => ({ name: el.className.split(' ')[0] || el.tagName, top: rect(el).top - bar.top, height: rect(el).height - bar.height }))
      .filter((h) => Math.abs(h.top) > 0.5 || Math.abs(h.height) > 0.5);
    const low = view.querySelector('.lcars-df-low');
    const busiest = doc.querySelector('[data-testid="pulse-readout-busiest"]');
    const line = parseFloat(style(busiest).lineHeight) || parseFloat(style(busiest).fontSize) * 1.3;
    return {
      error: Boolean(doc.querySelector('.lazy-view-error, [data-testid="lazy-view-error"]')) || /could not be loaded/i.test(doc.textContent),
      short: view.classList.contains('pulse-view--short'),
      stage: rect(doc.querySelector('[data-testid="pulse-canvas"]').parentElement).toJSON(),
      foot: rect(doc.querySelector('.terminal-footbar')).top,
      termTop: rect(doc.querySelector('.terminal-panel:not(.is-collapsed)'))?.top ?? Infinity,
      arm: arm.toJSON(),
      scale: Number(/scale\(([\d.]+)\)/.exec(armEl.style.transform)?.[1] ?? 1),
      controls: rect(view.querySelector('[data-testid="pulse-zoom-out"]'))?.bottom ?? 0,
      strip: rect(armEl.querySelector('.lcars-df-arm-close')).toJSON(),
      gap: parseFloat(style(globalThis.document.documentElement).getPropertyValue('--gap')),
      keyLines: (() => {
        const key = doc.querySelector('[data-testid="pulse-hud-activity"] .pulse-hud-key');
        return rect(key).height / (parseFloat(style(key).lineHeight) || parseFloat(style(key).fontSize) * 1.3);
      })(),
      tiles,
      low: rect(low).toJSON(),
      leg: parseFloat(style(low, '::after').bottom),
      bot: rect(view.querySelector('.lcars-df-bot')).toJSON(),
      hairIn: rect(view.querySelector('.lcars-df-hl-in')).toJSON(),
      corner: rect(view.querySelector('.lcars-df-corner, .lcars-df-hi'))?.toJSON() ?? null,
      header,
      quiet: rect(doc.querySelector('[data-testid="pulse-empty"], .pulse-quiet'))?.toJSON() ?? null,
      busiestLines: rect(busiest).height / line,
      busiestOut: Math.max(rect(busiest.closest('.lcars-dblk')).left - rect(busiest).left, rect(busiest).right - rect(busiest.closest('.lcars-dblk')).right)
    };
  });

/** The ring's radius at 100 % on a stage this size (scene.js fitRing). */
const ringOf = (stage) => Math.min(stage.width, stage.height) / 2 - 32;

/** `closed`: the stage with the terminal closed, given when it is open. Returns the stage. */
async function expectLayout(page, { idle = false, closed = null } = {}) {
  const check = expect.soft; // every finding is reported, and the screenshot still taken
  const m = await measure(page);
  check(m.error, 'the view loads').toBe(false);
  check(m.short, 'the tiles in the left arm, never a row above the stage').toBe(false);
  check(m.stage.height, 'the stage not collapsed').toBeGreaterThan(STAGE_MIN + 100);
  const floor = Math.min(m.foot, m.termTop); // the foot bar, or the open terminal's top
  // US-9903: at its floor the ring keeps its size and the frame goes on in under the terminal
  const least = closed ? RING_FLOOR * ringOf(closed) : 0;
  const atFloor = closed !== null && ringOf(m.stage) < least + 1;
  check(ringOf(m.stage), 'the ring at 75 % of its full size or more').toBeGreaterThanOrEqual(least);
  if (!atFloor) check(m.stage.bottom, 'the stage ends above the foot bar and the open terminal').toBeLessThanOrEqual(floor + 0.5);
  check(m.controls, 'the zoom buttons above the open terminal').toBeLessThanOrEqual(floor);
  if (m.scale > 0.6 + 0.001) check(m.tiles.at(-1).bottom, 'the tiles above the open terminal').toBeLessThanOrEqual(floor + 0.5);
  check(m.scale, 'the arm at 60 % or more').toBeGreaterThanOrEqual(0.6 - 0.001);
  check(m.keyLines, 'READ / WRITE / DELETE on one line').toBeLessThan(1.5);
  // the column meets the lower elbow as it meets the upper band: the last tile, its strip, one gap (unless at the 60 % floor)
  if (m.scale > 0.6 + 0.001 && m.low.top <= floor) check(m.low.top - m.strip.bottom, 'the strip one gap above the lower elbow').toBeCloseTo(m.gap, 0);
  check(m.strip.top - m.tiles.at(-1).bottom, 'no empty arm under the last tile').toBeLessThanOrEqual(m.gap * m.scale + 1);
  check(
    m.tiles.filter((t) => !t.inArm).map((t) => t.id),
    'the five tiles in the arm'
  ).toEqual([]);
  check(
    m.tiles.filter((t) => t.left < m.arm.left - 1 || t.right > m.arm.right + 1).map((t) => t.id),
    'tiles inside the arm, never wider'
  ).toEqual([]);
  check(
    m.tiles.filter((t, i) => i > 0 && t.top < m.tiles[i - 1].bottom - 0.5).map((t) => t.id),
    'tiles stacked'
  ).toEqual([]);
  check(m.arm.right, 'the arm left of the stage').toBeLessThanOrEqual(m.stage.left + 0.5);
  if (m.scale > 0.6 + 0.001) check(m.tiles.at(-1).bottom, 'the last tile above the lower elbow').toBeLessThanOrEqual(m.low.top + 0.5);
  if (!atFloor) check(m.low.bottom, 'the frame (lower elbow, bottom bar) above the foot bar and the open terminal').toBeLessThanOrEqual(floor + 0.5);
  // the shared frame (US-0100 change 3): the header pieces share the bar's top and height, the lower elbow's leg is as
  // tall as the bottom bar, and the inner hairline runs 12 px above the bottom bar to the frame's right end
  check(m.header, 'header pieces off the bar’s top or height').toEqual([]);
  check(m.leg, 'the lower elbow’s leg as tall as the bottom bar').toBeCloseTo(m.bot.height, 0);
  check(m.low.bottom - m.leg, 'the leg’s top level with the bottom bar’s').toBeCloseTo(m.bot.top, 0);
  check(m.bot.top - m.hairIn.bottom, 'the inner hairline 12 px above the bottom bar').toBeCloseTo(12, 0);
  check(m.hairIn.right, 'the inner hairline runs to the frame’s right end').toBeCloseTo(m.bot.right, 0);
  if (idle) {
    check(m.quiet, 'the quiet note shown').not.toBeNull();
    if (m.quiet) check(m.quiet.left, 'the quiet note clear of the upper elbow').toBeGreaterThanOrEqual(m.corner.right);
    if (m.quiet) check(m.quiet.bottom, 'the quiet note inside the stage').toBeLessThanOrEqual(m.stage.bottom);
    return m.stage;
  }
  check(m.busiestLines, 'Busiest on one line').toBeLessThan(1.5);
  check(m.busiestOut, 'Busiest inside its tile').toBeLessThanOrEqual(0.5);
  return m.stage;
}

/** Opens or closes the shown pane's terminal. */
async function terminal(page, pane, open) {
  const toggle = pane.getByTestId('terminal-panel-toggle');
  if ((await toggle.getAttribute('aria-expanded')) !== String(open)) await toggle.click();
  await page.waitForTimeout(1500);
}

/** US-9903: the view at the lowest zoom, 100 % (`null`), about 200 % and 400 %, shot down to the open terminal, whose text varies. */
async function zooms(page, pane, name, levels) {
  const canvas = pane.getByTestId('pulse-canvas');
  for (const level of levels) {
    await canvas.press('0');
    const presses = { low: 6, 200: 3, 400: 9 }[level] ?? 0;
    for (let i = 0; i < presses; i++) await canvas.press(level === 'low' ? '-' : '+');
    if (level === '400') {
      // the ring's left band drawn into view: at 400 % it lies outside the stage
      const box = await canvas.boundingBox();
      const y = box.y + box.height / 2;
      for (let i = 0; i < 2; i++) {
        await page.mouse.move(box.x + 100, y);
        await page.mouse.down();
        await page.mouse.move(box.x + 500, y, { steps: 4 });
        await page.mouse.up();
      }
      await page.mouse.move(0, 0);
    }
    await canvas.blur();
    await page.waitForTimeout(1000); // the sharp ring once the view is still
    const m = await measure(page);
    const top = m.stage.top - 80; // the header with it
    const clip = { x: m.arm.left, y: top, width: m.stage.right - m.arm.left, height: Math.min(m.foot, m.termTop) - top };
    await expect(page).toHaveScreenshot(`astrometrics-arm-${name}-${level ?? '100'}.png`, { clip });
  }
  await canvas.press('0');
  await canvas.blur();
}

/** Every state the person uses: their window, full screen, the window with the terminal open, a short window. */
async function everyState(page, pane, idle, name) {
  const closed = await expectLayout(page, { idle });
  await expect(pane.getByTestId('pulse-view')).toHaveScreenshot(`astrometrics-arm-${name}window.png`);
  if (!idle) await zooms(page, pane, 'closed', ['low', '200', '400']); // an empty ring has no zoom
  await terminal(page, pane, true);
  await expectLayout(page, { idle, closed });
  if (!idle) await zooms(page, pane, 'open', [null, '200']); // at the floor 100 % is the lowest
  // US-9903: a taller terminal, 160 px more: the ring keeps its size and its lower part goes in under it
  for (let i = 0; i < 4; i++) await pane.getByTestId('terminal-panel-resize').press('ArrowUp');
  await page.waitForTimeout(1500);
  await expectLayout(page, { idle, closed });
  if (!idle) await zooms(page, pane, 'tall', [null]);
  await terminal(page, pane, false);
  await resize(page, FULL);
  await expectLayout(page, { idle });
  await expect(pane.getByTestId('pulse-view')).toHaveScreenshot(`astrometrics-arm-${name}full.png`);
  await resize(page, SHORT); // the arm scales down (never under 60 %), never a row above the stage
  await expectLayout(page, { idle });
  await expect(pane.getByTestId('pulse-view')).toHaveScreenshot(`astrometrics-arm-${name}short.png`);
}

test('US-9902: live, the project opened second, in every state', async () => {
  const { page, pane } = await open(PERSON, AGENT);
  await everyState(page, pane, false, '');
});

test('US-9902: idle with no files, the project opened second, in every state', async () => {
  const { page, pane } = await open(PERSON, IDLE);
  await everyState(page, pane, true, 'idle-');
});
