// US-0100 FR4.1, FR3.1–FR3.4: screenshots of Astrometrics, compared with the committed baselines in
// tests/visual/__screenshots__. Loop-back 1 (the person: "the astrometrics need to look consistent all the time"): one
// layout, the tiles stacked in the left LCARS arm as in their screenshot, in every state: their window (PERSON), full
// screen, terminal open, 1440 x 900, 1280 x 720, live and idle. Only the ring's size follows the room. Each state checks:
// The fixture writes a burst of 270 files (210 in one folder, long paths) as the person's real day did, past the 200
// that merge marks by folder. Each state checks:
// - the five tiles stacked in the arm, left of the stage, scaled until they fit above the lower elbow; Tools shows tag and name;
// - the ring as drawn (`data-ring-drawn`) and the room it keeps for every tilt (`data-ring-box`) lie inside the stage,
//   clear of the arm, the frame's bottom bar and the foot bar: a cut-off ring fails;
// - the ring fills the stage: its box spans at least RING_SHARE of the stage's smaller side, and grows with it;
// - no two file names on the ring overlap (`data-labels`, their boxes);
// - Busiest is one line and the READ / WRITE / DELETE legend boxes are filled.
// The open terminal is drawn over the ring, which keeps its size (as in v0.4.5 and v0.4.8; tests/renderer/PulseView.test.jsx).
// Local only: `npm run test:visual` (playwright.visual.config.mjs), with U2's fixture approach.
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { standInTools } from '../e2e/standInTools.js';
import { quadsOverlap } from '../../src/renderer/pulse/scene.js';

// the person's window behind their screenshot of 2026-12-19 (a crop of the view, 1526 x 944, beside the app's navigation
// and below its title bar)
const PERSON = { width: 1766, height: 1015 };
const WINDOW = { width: 1440, height: 900 };
const SMALL = { width: 1280, height: 720 };
const NARROW = { width: 1180, height: 800 }; // step 28: the frame under 1000 px, where the shared frame hides its tag
const FULL = { width: 1920, height: 1080 }; // ponytail: a fixed full-screen size, so the baseline does not follow the display
const RING_SHARE = 0.9; // the ring's box (every tilt) spans at least this share of the stage's smaller side
const DRAWN_SHARE = 0.85; // the ring as drawn at its opening tilt; the perspective takes the rest
const HOOK = path.resolve('.thadeus/hooks/dialog.sh');
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 'T', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 'T', GIT_COMMITTER_EMAIL: 't@example.com' };
const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args], { cwd, env: gitEnv, encoding: 'utf8' }).trim();

// The agent tab's stand-in CLI: through the real hook script, a prompt, the main chat reads and edits, a subagent starts
// and reads three files and then a crowd of files in one folder (as in the person's screenshot, many `tests/.lea…`),
// and both stay at work (no tool end), so the ring shows live agents. Then it waits.
const hook = (kind, payload) => `printf '%s' '${JSON.stringify(payload)}' | sh '${HOOK}' ${kind}`;
const tool = (id, name, file, agent = {}) =>
  hook('pretool', { hook_event_name: 'PreToolUse', session_id: 'astro1', tool_name: name, tool_use_id: id, tool_input: { file_path: file }, ...agent });
const SUB = { agent_id: 'a545f00d', agent_type: 'aidlc-developer-agent' };
const CROWD = Array.from({ length: 10 }, (_, i) => `tests/.learnings/session-2026-12-19-run-${i + 1}.md`);
// then a build and test runs write many files with long paths, more than 200 in one folder (the person's real day; the
// file watcher sees them, no agent tells it), so the ring merges marks by folder as in their screenshot
const BURST = [
  'mkdir -p dist-tmp/stage-one/assets; for n in $(seq 1 210); do echo x > "dist-tmp/stage-one/assets/chunk-$n-4f9a2c1e.js"; done',
  'for d in a1b2c3 d4e5f6 0a9b8c; do mkdir -p "tests/.learnings-$d"; for n in $(seq 1 20); do echo x > "tests/.learnings-$d/session-2026-12-19-run-$n.md"; done; done'
];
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
  ...CROWD.flatMap((file, i) => ['sleep 0.3', tool(`c${i}`, 'Read', file, SUB)]),
  ...BURST,
  'exec cat',
  ''
].join('\n');
const IDLE = ['#!/bin/sh', '[ "$1" = --version ] && echo 1.0.0 && exit', '[ $# -gt 0 ] && exit 1', 'sleep 2', ...BURST, 'exec cat', ''].join('\n'); // no agent at work
const BURST_FILES = 210 + 3 * 20; // past GROUP_LIMIT (200), so the marks merge by folder as in the person's 304 files

let tmp;
let app;

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  await fs.rm(tmp, { recursive: true, force: true });
});

/** The fixture project with the hooks the app keeps current, the built app opened on it at `size`, agents at work. */
async function open(size, agent = AGENT) {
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
  await fs.writeFile(tools.claude, agent, { mode: 0o755 }); // the agent tab's CLI; its --version still answers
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
  await resize(page, size);
  await page.getByTestId('arm-pulse').click();
  await expect(page.getByTestId('pulse-canvas')).toBeVisible();
  // every touch in, the subagent busiest (idle: the quiet ring settles)
  const files = async () => Number(await page.getByTestId('pulse-readout-files').textContent());
  await expect.poll(files, { timeout: 60_000 }).toBeGreaterThanOrEqual(BURST_FILES);
  if (agent === AGENT) await expect.poll(files, { timeout: 60_000 }).toBeGreaterThanOrEqual(BURST_FILES + 15); // and every agent touch
  await page.waitForTimeout(3000); // the last push settles
  await page.mouse.move(0, 0);
  return page;
}

async function resize(page, size) {
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s.width, s.height), size);
  await page.waitForTimeout(1500); // the entrance and the fit settle
}

/** Opens or closes the terminal panel, so the layout is the one asked for. */
async function terminal(page, open) {
  const toggle = page.getByTestId('terminal-panel-toggle');
  if ((await toggle.getAttribute('aria-expanded')) !== String(open)) await toggle.click();
  await page.waitForTimeout(1500);
}

/** The ring, the stage and what may cover the stage, in page pixels. */
const measure = (page) =>
  page.evaluate(() => {
    const doc = globalThis.document;
    const rect = (el) => el?.getBoundingClientRect();
    const canvas = doc.querySelector('[data-testid="pulse-canvas"]');
    const stage = rect(canvas.parentElement);
    const c = rect(canvas);
    const box = (attr) => {
      const [x0, y0, x1, y1] = (canvas.dataset[attr] ?? '').split(',').map(Number);
      return { x0: c.left + x0, y0: c.top + y0, x1: c.left + x1, y1: c.top + y1 };
    };
    const style = (el) => globalThis.getComputedStyle(el);
    const short = doc.querySelector('[data-testid="pulse-view"]').classList.contains('pulse-view--short');
    const armEl = doc.querySelector('.pulse-view .lcars-df-arm');
    const arm = rect(armEl);
    const tiles = [...armEl.children].filter((el) => !el.classList.contains('lcars-df-arm-close')).map((el) => rect(el));
    // Tools: each row shows its tag and its name (no tags-only compact view)
    // Step 28: every name whole (not cut) and clear of its tag by a space, in every state
    const tools = [...doc.querySelectorAll('[data-testid="pulse-hud-tools"] li')].map((li) => {
      const tag = li.querySelector('i');
      const name = li.querySelector('.pulse-hud-name');
      // the tag's text width, from a range (its box may be wider, min-width), in screen px like the name's left edge
      const range = doc.createRange();
      range.selectNodeContents(tag ?? li);
      const gap = rect(name).left - range.getBoundingClientRect().right;
      const whole = name.scrollWidth <= name.clientWidth + 0.5;
      // and inside the block's padding, never on its edge
      const hud = li.closest('.pulse-hud');
      const inside = rect(name).right <= rect(hud).right - parseFloat(style(hud).paddingRight) * (rect(hud).width / hud.offsetWidth) + 0.5;
      return { text: name?.textContent, tag: Boolean(tag?.textContent), whole, inside, gap: Math.round(gap * 10) / 10 };
    });
    const busiest = doc.querySelector('[data-testid="pulse-readout-busiest"]');
    const line = parseFloat(style(busiest).lineHeight) || parseFloat(style(busiest).fontSize) * 1.3;
    const keys = [...doc.querySelectorAll('.pulse-key')].map((k) => style(k).backgroundColor);
    const covers = [
      rect(doc.querySelector('.pulse-view .lcars-df-bot'))?.top,
      rect(doc.querySelector('.terminal-footbar'))?.top,
      rect(doc.querySelector('.terminal-panel:not(.is-collapsed)'))?.top, // the open terminal is drawn over the view
      globalThis.innerHeight
    ].filter((y) => y > stage.top);
    // Change 2: the frame's pieces, to check they meet (the header row, the arm, its strip, the lower elbow)
    const bar = rect(doc.querySelector('.pulse-view .lcars-df-top'));
    const header = [...doc.querySelectorAll('.pulse-view .lcars-df-top > *, .pulse-view .pulse-back, .pulse-view .lcars-tagbox')]
      .filter((el) => rect(el).width > 0)
      .map((el) => ({ name: el.className.split(' ')[0] || el.tagName, top: rect(el).top - bar.top, height: rect(el).height - bar.height }));
    const inner = rect(doc.querySelector('.pulse-view .lcars-df-in'));
    const frame = {
      header: header.filter((h) => Math.abs(h.top) > 0.5 || Math.abs(h.height) > 0.5),
      gap: parseFloat(style(doc.documentElement).getPropertyValue('--gap')),
      bandBottom: inner.top + 280, // the upper elbow's band ends 280 px down (DF_BAND in Lcars.jsx)
      low: rect(doc.querySelector('.pulse-view .lcars-df-low')),
      strip: rect(armEl.querySelector('.lcars-df-arm-close')),
      bot: rect(doc.querySelector('.pulse-view .lcars-df-bot')),
      // the leg is what the cut-out (::after) leaves under it
      leg: parseFloat(globalThis.getComputedStyle(doc.querySelector('.pulse-view .lcars-df-low'), '::after').bottom),
      hairIn: rect(doc.querySelector('.pulse-view .lcars-df-hl-in')),
      hairDot: globalThis.getComputedStyle(doc.querySelector('.pulse-view .lcars-df-hl-in'), '::after').content,
      // painted over the lower elbow's black cut-out, which it runs through (the elbow comes later in the frame)
      hairOver: Number(globalThis.getComputedStyle(doc.querySelector('.pulse-view .lcars-df-hl-in')).zIndex) || 0
    };
    return {
      frame,
      drawn: box('ringDrawn'),
      room: box('ringBox'),
      stage: { left: stage.left, top: stage.top, right: stage.right, bottom: Math.min(stage.bottom, ...covers), width: stage.width },
      armRight: short ? -Infinity : arm.right,
      arm: {
        left: arm.left,
        right: arm.right,
        bottom: rect(armEl.lastElementChild).bottom,
        tiles,
        scale: Number(/scale\(([\d.]+)\)/.exec(armEl.style.transform)?.[1] ?? 1)
      },
      frameBottom: rect(doc.querySelector('.pulse-view .lcars-df-in')).bottom,
      tools,
      short,
      busiestLines: busiest.getBoundingClientRect().height / line,
      // change 2: a long Busiest shortens inside its tile, never runs out of it
      // Step 28: Busiest cut ("…") only when its whole text is wider than the tile's room
      busiestCut: (() => {
        const tile = busiest.closest('.lcars-dblk');
        const pad = parseFloat(style(tile).paddingLeft) + parseFloat(style(tile).paddingRight);
        return { cut: busiest.scrollWidth > busiest.clientWidth + 0.5, needed: busiest.scrollWidth, room: tile.clientWidth - pad };
      })(),
      tagShown: (rect(doc.querySelector('.pulse-view .lcars-tagbox'))?.width ?? 0) > 0,
      titleCut: (() => {
        const title = doc.querySelector('.pulse-view .lcars-df-top .lcars-title');
        return title.scrollWidth > title.clientWidth + 0.5;
      })(),
      busiestOut: [busiest.getBoundingClientRect(), rect(busiest.closest('.lcars-dblk'))].reduce((b, t) => Math.max(t.left - b.left, b.right - t.right)),
      keys,
      labels: JSON.parse(canvas.dataset.labels ?? '[]')
    };
  });

/**
 * The one layout (the tiles stacked in the left arm, beside the stage, inside the frame) and FR3.1–FR3.4 in it: the ring
 * inside the stage and filling it; live, also names apart, Busiest one line and the legend filled.
 */
async function expectLayout(page, { idle = false } = {}) {
  const check = expect.soft; // every finding of a layout is reported, and its screenshot still taken
  const m = await measure(page);
  check(m.short, 'no tiles-across-the-top layout').toBe(false);
  // Last minute, Files, Busiest, Tools, Last 15 minutes, stacked one under the other at the arm's left edge
  check(m.arm.tiles.length, 'the five tiles in the arm').toBe(5);
  check(
    m.arm.tiles.filter((b, i) => Math.abs(b.left - m.arm.left) > 1 || (i > 0 && b.top < m.arm.tiles[i - 1].bottom - 0.5)),
    'tiles stacked'
  ).toEqual([]);
  check(
    m.arm.tiles.filter((b) => b.right > m.arm.right + 1),
    'tiles as wide as the arm, never wider'
  ).toEqual([]);
  check(m.arm.right, 'the arm left of the stage').toBeLessThanOrEqual(m.stage.left + 0.5);
  // a short room: Tools in two columns and the arm scaled until it fits above the lower curve, but step 28 (the person's
  // choice): never under 60 %, so the text stays readable; only at that floor may the column cover part of the elbow
  check(m.arm.scale, 'the arm at 60 % or more').toBeGreaterThanOrEqual(0.6 - 0.001);
  const floored = m.arm.scale < 0.6 + 0.001;
  if (!floored) check(m.arm.bottom, 'the arm above the frame’s lower curve').toBeLessThanOrEqual(m.frameBottom - 136 + 0.5);
  if (!floored) check(m.arm.tiles.at(-1).bottom, 'the last tile above the lower elbow').toBeLessThanOrEqual(m.frame.low.top + 0.5);
  check(m.tools.length, 'Tools listed').toBeGreaterThan(0);
  check(
    m.tools.filter((t) => !t.tag || !t.text || !t.whole || t.gap < 3 * m.arm.scale || !t.inside),
    'Tools: every tag, a space, then its whole name'
  ).toEqual([]);
  // Change 2 (the person: "not all elements of the lcars frame are well aligned and the back button needs the same
  // height as the rest of the frame"): every piece of the header row (BACK included) has the bar's top and height, and
  // the arm runs flush from the upper elbow's band down to the lower elbow, its strip filling what the tiles leave.
  const f = m.frame;
  check(f.header, 'header pieces off the bar’s top or height').toEqual([]);
  check(m.tagShown, 'the live/idle box in the header at every width').toBe(true);
  check(m.titleCut, 'the title whole beside it').toBe(false);
  check(f.strip.height, 'one strip (the 10 px cap) under the last tile').toBeCloseTo(10 * m.arm.scale, 0);
  check(m.busiestCut.cut, `Busiest cut only when it does not fit (${m.busiestCut.needed} px in ${m.busiestCut.room} px)`).toBe(
    m.busiestCut.needed > m.busiestCut.room + 0.5
  );
  check(m.arm.tiles[0].top - f.bandBottom, 'first tile one gap under the upper band').toBeCloseTo(f.gap, 0);
  check(m.arm.left, 'the arm on the lower elbow’s left edge').toBeCloseTo(f.low.left, 0);
  check(m.arm.right, 'the arm as wide as the lower elbow’s column').toBeCloseTo(f.low.left + 150, 0);
  check(f.strip.top - m.arm.tiles.at(-1).bottom, 'the strip one gap under the last tile').toBeCloseTo(f.gap * m.arm.scale, 0);
  if (!floored) check(f.low.top - f.strip.bottom, 'the strip one gap above the lower elbow').toBeCloseTo(f.gap, 0);
  // change 3, the shared frame (every view): the lower elbow's leg is as tall as the bottom bar, and the inner hairline
  // runs on round the lower elbow at 12 px, as the upper one runs along the top bar, with no end dot
  check(f.leg, 'the lower elbow’s leg as tall as the bottom bar').toBeCloseTo(f.bot.height, 0);
  check(f.low.bottom - f.leg, 'the leg’s top level with the bottom bar’s').toBeCloseTo(f.bot.top, 0);
  check(f.bot.top - f.hairIn.bottom, 'the inner hairline 12 px above the bottom bar').toBeCloseTo(12, 0);
  check(f.hairIn.right, 'the inner hairline runs to the frame’s right end').toBeCloseTo(f.bot.right, 0);
  check(f.hairDot, 'no dot at the inner hairline’s end').toBe('none');
  check(f.hairOver, 'the inner hairline drawn over the lower elbow’s cut-out').toBeGreaterThan(0);
  if (idle) return 0;
  for (const [name, b] of Object.entries({ drawn: m.drawn, room: m.room })) {
    check(b.x0, `${name} left`).toBeGreaterThanOrEqual(Math.max(m.stage.left, m.armRight) - 0.5);
    check(b.y0, `${name} top`).toBeGreaterThanOrEqual(m.stage.top - 0.5);
    check(b.x1, `${name} right`).toBeLessThanOrEqual(m.stage.right + 0.5);
    check(b.y1, `${name} bottom (frame bar, foot bar)`).toBeLessThanOrEqual(m.stage.bottom + 0.5);
  }
  const side = Math.min(m.stage.right - Math.max(m.stage.left, m.armRight), m.stage.bottom - m.stage.top);
  const span = (b) => Math.max(b.x1 - b.x0, b.y1 - b.y0);
  // less 1 px: the boxes ride on the canvas rounded to whole pixels
  check(span(m.room), 'ring room vs the stage’s smaller side').toBeGreaterThanOrEqual(RING_SHARE * side - 1);
  check(span(m.drawn), 'drawn ring vs the stage’s smaller side').toBeGreaterThanOrEqual(DRAWN_SHARE * side - 1);
  check(m.labels.length, 'file names shown').toBeGreaterThan(3);
  const overlaps = m.labels.flatMap((a, i) =>
    m.labels
      .slice(i + 1)
      .filter((b) => quadsOverlap(a, b))
      .map(() => i)
  );
  check(overlaps, 'file names that overlap another').toEqual([]);
  check(m.busiestLines, 'Busiest on one line').toBeLessThan(1.5);
  check(m.busiestOut, 'Busiest inside its tile').toBeLessThanOrEqual(0.5);
  check(m.keys).toHaveLength(3);
  for (const bg of m.keys) check(bg, 'legend box filled').not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  return span(m.room);
}

test('US-0100 FR4.1, FR3.1–FR3.4: one layout, live, in the person’s window, full screen, terminal open, 1440 x 900 and 1280 x 720', async () => {
  const page = await open(PERSON);
  await terminal(page, false);
  const person = await expectLayout(page);
  await expect(page.getByTestId('pulse-view')).toHaveScreenshot('astrometrics-arm-window.png');
  await resize(page, FULL);
  // ponytail: macOS keeps a window within the screen, so on a laptop "full screen" is 1920 wide but no taller than the
  // person's window; the ring is bound by the height in both, so it keeps its size
  expect.soft(await expectLayout(page), 'the ring keeps the size the height gives it').toBeGreaterThanOrEqual(person - 1);
  await expect(page.getByTestId('pulse-view')).toHaveScreenshot('astrometrics-arm-full.png');
  // the open terminal is drawn over the view: the stage ends above it, so the ring shrinks and is never under it, and the
  // layout stays; checked, not shot (the terminal's text varies)
  await terminal(page, true);
  expect.soft(await expectLayout(page), 'the ring above the open terminal').toBeLessThan(person);
  await terminal(page, false);
  await resize(page, WINDOW);
  const window = await expectLayout(page);
  expect.soft(window, 'the ring shrinks with the stage').toBeLessThan(person);
  await expect(page.getByTestId('pulse-view')).toHaveScreenshot('astrometrics-arm-1440.png');
  await resize(page, SMALL);
  expect.soft(await expectLayout(page), 'the ring shrinks with the stage').toBeLessThan(window);
  await expect(page.getByTestId('pulse-view')).toHaveScreenshot('astrometrics-arm-small.png');
  await resize(page, NARROW); // checked, not shot
  await expectLayout(page);
});

test('US-0100 FR4.1, US-0095: the same layout idle, with no agent at work', async () => {
  const page = await open(PERSON, IDLE);
  await terminal(page, false);
  await expectLayout(page, { idle: true });
  await expect(page.getByTestId('pulse-view')).toHaveScreenshot('astrometrics-arm-idle.png');
});
