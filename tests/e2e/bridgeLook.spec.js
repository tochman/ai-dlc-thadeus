// US-0430 FR2.2, NFR3: Bridge's look before and after the glow moved to the compositor. Retina screenshots of the
// intent view with lit token segments, a running DAG node and the token detail's live rate line, hidden runs only,
// never on screen. Every endless animation is held at its midpoint (the glow's peak), so the two runs compare the same
// frame. The pictures go to tests/.tmp/bridge-look/<BRIDGE_LOOK_LABEL> (default `after`).
/* global document -- in the functions that run in the page */
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { promises as fs, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { standInTools } from './standInTools.js';

const DIR = '261112-epic29-small-k2-fixes';
const UUID = '01a1d000-0000-7000-8000-000000000003';
const SHOTS = path.resolve('tests/.tmp/bridge-look', process.env.BRIDGE_LOOK_LABEL || 'after');
const UNTHROTTLED = ['--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'];
const env = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], { cwd, env, encoding: 'utf8' });
const tokens = { input: 48000, output: 22000, cacheCreate5m: 2000, cacheCreate1h: 1000, cacheRead: 800000 };

let tmp;
let app;

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  if (tmp) await fs.rm(tmp, { recursive: true, force: true });
});

/** The fixture project with a nine-unit graph and live tokens (as intentLayout.spec.js builds it). */
async function setup() {
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-e2e-bridgelook-')));
  const project = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/project'), project, { recursive: true });
  await fs.mkdir(path.join(project, '.thadeus'));
  writeFileSync(path.join(project, '.thadeus/project.json'), JSON.stringify({ version: 1, framework: 'aidlc' }));
  const base = path.join(project, 'aidlc/spaces/default/intents', DIR);
  const graph = JSON.parse(readFileSync(path.join(base, 'runtime-graph.json'), 'utf8'));
  const names = Array.from({ length: 6 }, (_, i) => `u${i + 1}-unit`);
  graph.bolt_dag = {
    units: names.map((name, i) => ({ name, kind: 'service', depends_on: i < 3 ? [] : [names[i - 3]] })),
    batches: [names.slice(0, 3), names.slice(3)]
  };
  writeFileSync(path.join(base, 'runtime-graph.json'), JSON.stringify(graph));
  await fs.mkdir(path.join(project, 'aidlc/.aidlc-sessions'), { recursive: true });
  writeFileSync(
    path.join(project, 'aidlc/.aidlc-sessions/usage-ledger.json'),
    JSON.stringify({ schemaVersion: 3, totals: { tokens, usd: 9 }, workflows: { [`intent:${UUID}`]: { totals: { tokens, usd: 9 } } } })
  );
  // The token detail's rate line: a reading a minute for the last ten minutes.
  await fs.mkdir(path.join(project, '.thadeus/tokens'), { recursive: true });
  const now = Date.now();
  const readings = Array.from({ length: 10 }, (_, i) => ({
    at: now - (10 - i) * 60_000,
    input: 4000 * (i + 1),
    output: 2000 * (i + 1),
    cacheWrite5m: 0,
    cacheWrite1h: 0,
    cacheRead: 60000 * (i + 1) + (i % 3) * 20000,
    usd: 0.4 * (i + 1)
  }));
  writeFileSync(path.join(project, `.thadeus/tokens/${DIR}.json`), JSON.stringify(readings));
  git(project, 'init', '-q');
  git(project, 'add', '.');
  git(project, 'commit', '-q', '-m', 'start');
  const userData = path.join(tmp, 'userData');
  await fs.mkdir(userData, { recursive: true });
  const settings = { openProjects: [project], activeProject: project, language: 'en', updates: { lastCheckMs: Date.now() }, toolPaths: standInTools(tmp) };
  writeFileSync(path.join(userData, 'settings.json'), JSON.stringify(settings));
  return userData;
}

/**
 * Holds every running animation at its midpoint. A state the fixture cannot reach on its own (a running unit, every
 * meter segment lit, a live rate line) is set by class, so the CSS being compared is what draws it.
 */
const freeze = (page) =>
  page.evaluate(() => {
    for (const a of document.getAnimations()) {
      const d = a.effect?.getTiming().duration;
      a.pause();
      if (typeof d === 'number') a.currentTime = d / 2;
    }
  });

/** The page, or the box of `locator` with 20 px around it, so a glow outside the element shows. */
const shot = async (page, name, locator) => {
  const b = locator ? await locator.boundingBox() : null;
  const clip = b ? { x: Math.max(0, b.x - 20), y: Math.max(0, b.y - 20), width: b.width + 40, height: b.height + 40 } : undefined;
  return page.screenshot({ path: path.join(SHOTS, `${name}.png`), scale: 'device', clip });
};

test('US-0430 FR2.2: Bridge glow, before and after, off screen', async () => {
  test.skip(process.env.THADEUS_PERF_HIDDEN !== '1', 'runs hidden only (NFR3): THADEUS_PERF_HIDDEN=1');
  const userData = await setup();
  app = await electron.launch({
    args: ['--force-device-scale-factor=2', ...UNTHROTTLED, path.resolve('out/main/index.js')],
    env: { ...process.env, THADEUS_E2E_USER_DATA: userData, THADEUS_PERF_HIDDEN: '1' }
  });
  const page = await app.firstWindow();
  await page.getByTestId('project-view-switch-intents').click();
  await page.locator(`[data-testid="intent-list-row"]`).filter({ hasText: 'epic29' }).first().click();
  await page.getByRole('tab', { name: 'Units' }).click();
  await expect(page.getByTestId('dag-node-u1-unit')).toBeVisible();
  await expect(page.locator('.token-view')).toBeVisible();
  await page.waitForTimeout(1500); // the entrance settles
  await page.evaluate(() => {
    document.querySelector('[data-testid="dag-node-u1-unit"]').classList.replace('unit-pending', 'unit-running');
    const node = document.querySelector('[data-testid="dag-node-u1-unit"]');
    node.classList.add('unit-running');
    // US-0430 FR2.1: React gives a running unit its glow rect; a class forced here does not, so add it as React would
    if (!node.querySelector('.dag-glow')) {
      const glow = node.querySelector('rect').cloneNode();
      glow.setAttribute('class', 'dag-glow');
      node.querySelector('rect').before(glow);
    }
    document.querySelectorAll('.token-seg').forEach((s, i) => i % 10 > 3 && s.classList.add('is-lit'));
  });
  await page.waitForTimeout(300);
  await freeze(page);
  await shot(page, 'bridge');
  await shot(page, 'bridge-tokens', page.locator('.token-view'));
  await shot(page, 'bridge-dag', page.getByTestId('dag-node-u1-unit'));

  await page.locator('.token-view').evaluate((el) => el.click()); // the frame's corner overlaps it at this width
  const line = page.locator('.token-detail-rate-line');
  await expect(line.first()).toBeAttached();
  await page.waitForTimeout(1000);
  await page.evaluate(() =>
    document.querySelectorAll('.token-detail-rate-line').forEach((l) => {
      l.classList.add('is-live');
      if (l.previousElementSibling?.classList.contains('token-detail-rate-glow')) return;
      const glow = l.cloneNode(); // the live line's glow copy, as React renders it (US-0430 FR2.1)
      glow.setAttribute('class', 'token-detail-rate-glow');
      l.before(glow);
    })
  );
  await page.waitForTimeout(300);
  await freeze(page);
  await shot(page, 'token-detail');
});
