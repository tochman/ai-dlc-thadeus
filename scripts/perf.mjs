// US-0080 FR1, FR3, FR4, FR5, NFR4: the perf baseline runner. The npm script builds the app first; this file
// launches `out/main/index.js` through Playwright's Electron launcher with a fixture project and stand-in
// tools, measures startup, memory and idle CPU over three runs, prints the table, compares against
// `docs/perf/baseline.md` and exits 1 on a regression. `--write-baseline` writes the current platform's
// section. Not unit-tested (needs Electron); verified by the real run in plan Step 12.
// US-0427 FR3.1: after the idle window, an Astrometrics scenario with active agents adds its frame time and renderer CPU.
/* global PointerEvent, WheelEvent, CanvasRenderingContext2D, requestAnimationFrame, cancelAnimationFrame, document, innerWidth, innerHeight, devicePixelRatio -- the page's own, inside page.evaluate */
import { _electron } from '@playwright/test';
import { promises as fs } from 'node:fs';
import { execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { standInTools } from '../tests/e2e/standInTools.js';
import { combineRuns, compare, cpuOf, makeFixture, memoryOf, readBaseline, renderSection, screenAndGpuCpu, writeBaseline } from './perf-lib.mjs';

const APP = path.resolve('out/main/index.js');
const BASELINE = path.resolve('docs/perf/baseline.md');
const ARM_IDS = ['arm-pulse', 'arm-freeflight', 'arm-cost', 'arm-velocity', 'arm-github'];
const IDLE_MS = 60 * 1000;
const CPU_INTERVAL_MS = 5 * 1000;
const STARTUP_TIMEOUT_MS = 30 * 1000;
const RUN_COUNT = Number(process.env.PERF_RUNS) || 3; // US-0427: PERF_RUNS=1 for a quick look

const PULSE_MS = 10 * 1000; // US-0427 FR3.1: how long the Astrometrics scenario is measured
const HEAVY_MS = 15 * 1000; // US-0427 FR3.1: how long the heavy Astrometrics scenario is measured
// US-0427: `--only astrometrics-heavy` runs just the heavy scenario (no idle window, views or baseline); `--scale=<n>` sets
// the device scale factor (default 2), so a before/after pair is compared at the same scale
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const SCALE = Number(process.argv.find((a) => a.startsWith('--scale='))?.slice(8)) || 2;
// US-0427: Chromium switches so a hidden window's frames are not slowed as a background or occluded one
const UNTHROTTLED = ['--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'];
const LIGHT = { files: 150, agents: 8, active: 6, history: 4000, pushMs: 1000, perPush: 3 };
// US-0427 FR3.1: a long session near TOUCH_LIMIT (5,000) on 400 files, all 8 agents active, 5 new touches every 250 ms
const HEAVY = { files: 400, agents: 8, active: 8, history: 4800, pushMs: 250, perPush: 5 };
// US-0428 FR5: the heavy session gone quiet: all 8 agents still active, but no new snapshot after the first and no pointer
const QUIET = { ...HEAVY, pushMs: 24 * 3600 * 1000 };
const SCENARIOS = ['astrometrics-heavy', 'astrometrics-quiet'];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * US-0427 FR3.1: feed Astrometrics a busy session from the main process. `pulse:list` is answered with a synthetic
 * snapshot (LIGHT: 8 agents, 6 active, about 4,000 touches over 14 minutes on 150 files) and the same snapshot, with
 * `perPush` new touches, is pushed as `pulse:changed` every `pushMs` to the project that asked; at most 5,000 touches
 * are sent, as the hub's TOUCH_LIMIT.
 * ponytail: the real hub may still push its own (quiet) snapshot now and then; ours lands within a second after it.
 */
const feedPulse = (app, scenario) =>
  app.evaluate(({ ipcMain, BrowserWindow }, { files: FILES, agents: AGENTS, active, history: HISTORY, pushMs, perPush }) => {
    // US-0427: the window stays hidden (THADEUS_PERF_HIDDEN, 1500 x 950, unthrottled); never show or focus it here
    for (const w of BrowserWindow.getAllWindows()) w.webContents.setBackgroundThrottling(false);
    const t0 = Date.now();
    const rnd = (() => {
      let s = 42;
      return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    })();
    const agentId = (i) => (i === 0 ? 'main:perf' : `agent:perf:a${i}`);
    const pathOf = (i) => `src/area${i % 12}/file${i}.js`;
    const kinds = ['read', 'read', 'write', 'delete'];
    const history = Array.from({ length: HISTORY }, () => ({
      agent: Math.floor(rnd() * AGENTS),
      file: Math.floor(rnd() * FILES),
      at: t0 - rnd() * 14 * 60000
    }));
    history.forEach((h, i) => (h.kind = kinds[i % 4]));
    const make = (now) => {
      const raw = history.filter((h) => h.at > now - 15 * 60000);
      for (let s = 0; t0 + s * pushMs <= now; s++)
        for (let i = 0; i < perPush; i++)
          raw.push({ agent: (s + i) % AGENTS, file: (s * 7 + i * 31) % FILES, at: t0 + s * pushMs + (i * pushMs) / perPush, kind: kinds[(s + i) % 3] });
      raw.sort((a, b) => a.at - b.at);
      raw.splice(0, raw.length - 5000); // the hub's TOUCH_LIMIT
      const touches = raw.map((h) => ({ agent: agentId(h.agent), harness: 'claude', intentId: null, path: pathOf(h.file), kind: h.kind, at: h.at }));
      const files = new Map();
      for (const h of raw) {
        const f = files.get(h.file) ?? { path: pathOf(h.file), agents: new Set() };
        Object.assign(f, { kind: h.kind, lastAt: h.at, deleted: h.kind === 'delete' });
        f.agents.add(agentId(h.agent));
        files.set(h.file, f);
      }
      const agents = Array.from({ length: AGENTS }, (_, i) => ({
        id: agentId(i),
        label: i ? 'general-purpose' : null,
        name: i ? `general-purpose · a${i}` : null,
        group: 'perf',
        harness: 'claude',
        intentId: null,
        active: i < active,
        count: touches.filter((t) => t.agent === agentId(i)).length
      }));
      const marks = [...files.values()]
        .filter((f) => now - f.lastAt < 10 * 60000)
        .map((f) => ({ ...f, agents: [...f.agents], weight: 1 - (now - f.lastAt) / (10 * 60000) }));
      return { agents, files: marks, touches };
    };
    let projectId = null;
    ipcMain.removeHandler('pulse:list');
    ipcMain.handle('pulse:list', (_event, id) => {
      projectId = id;
      return make(Date.now());
    });
    globalThis.__perfPulseTimer = setInterval(() => {
      if (!projectId) return;
      for (const w of BrowserWindow.getAllWindows()) w.webContents.send('pulse:changed', { projectId, snapshot: make(Date.now()) });
    }, pushMs);
  }, scenario);

/**
 * US-0427 FR3.1: the person at the canvas during the heavy run, in 3-second cycles until `ms` is over: a hover sweep
 * across the canvas, a zoom step in and back out at the centre, and a tilt drag on the ring (right and up, then back).
 * Each step returns to where it began, so every cycle starts from the same view and the drag starts on the ring. The
 * events are dispatched in the page, one every 16 ms, as a mouse sends them.
 * ponytail: not Playwright's mouse: each of its moves waits on a frame, which slowed the page to about 11 frames a second.
 */
const interact = (page, ms) =>
  page.evaluate((ms) => {
    const canvas = document.querySelector('.pulse-canvas');
    const box = canvas.getBoundingClientRect();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const ri = (Math.min(box.width, box.height) / 2 - 4 - 28) / 1.15; // fitRing: MARGIN 4, LABEL_SPACE 28
    const ringX = cx + ri * 1.075; // the middle of the band, on the horizontal through the centre
    const steps = [];
    const line = (x0, y0, x1, y1, n, type = 'pointermove', buttons = 0) => {
      for (let i = 1; i <= n; i++) steps.push({ type, x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n, buttons });
    };
    line(box.x + 20, box.y + box.height * 0.3, box.x + box.width - 20, box.y + box.height * 0.7, 60);
    line(box.x + box.width - 20, box.y + box.height * 0.7, cx, cy, 10);
    steps.push({ type: 'wheel', x: cx, y: cy, deltaY: -100 });
    line(cx, cy, cx + 120, cy - 60, 15);
    line(cx + 120, cy - 60, cx, cy, 15);
    steps.push({ type: 'wheel', x: cx, y: cy, deltaY: 100 });
    line(cx, cy, ringX, cy, 5);
    steps.push({ type: 'pointerdown', x: ringX, y: cy, buttons: 1 });
    line(ringX, cy, ringX + 160, cy - 40, 40, 'pointermove', 1);
    line(ringX + 160, cy - 40, ringX, cy, 40, 'pointermove', 1);
    steps.push({ type: 'pointerup', x: ringX, y: cy, buttons: 0 });
    line(ringX, cy, box.x + 20, box.y + box.height * 0.3, 5);
    let i = 0;
    let errors = 0;
    return new Promise((resolve) => {
      const timer = setInterval(() => {
        const s = steps[i++ % steps.length];
        const at = { clientX: s.x, clientY: s.y, bubbles: true, cancelable: true };
        try {
          if (s.type === 'wheel') canvas.dispatchEvent(new WheelEvent('wheel', { ...at, deltaY: s.deltaY }));
          else canvas.dispatchEvent(new PointerEvent(s.type, { ...at, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: s.buttons }));
        } catch {
          errors++;
        }
      }, 16);
      setTimeout(() => {
        clearInterval(timer);
        resolve({ cycles: i / steps.length, errors });
      }, ms);
    });
  }, ms);

/**
 * US-0427 FR3.1: Astrometrics frame time with active agents. A frame's work is timed from the canvas's first `clearRect`
 * (drawFrame's first call) to the microtask after the frame's callback returns, so it holds the drawing and isSettled.
 */
const measurePulse = async (app, page, { scenario = LIGHT, ms = PULSE_MS, pointer = false } = {}) => {
  await feedPulse(app, scenario);
  await page.getByTestId('arm-pulse').click();
  await sleep(2000); // the view opens and the first pushes land
  const cpu = []; // raw app.getAppMetrics() samples; screen (Tab) and GPU CPU are taken apart below (US-0428 FR4.1)
  const sampling = (async () => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      cpu.push(await app.evaluate(({ app: a }) => a.getAppMetrics()));
      await sleep(1000);
    }
  })();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  const pointing = pointer ? sleep(200).then(() => interact(page, ms - 1000)) : Promise.resolve({ cycles: 0, errors: 0 });
  const { out: frames, ticks } = await page.evaluate(
    (ms) =>
      new Promise((resolve) => {
        const out = [];
        let ticks = 0; // the display's own frame rate in this window, for the 30 fps cap
        const count = () => (ticks++, (raf = requestAnimationFrame(count)));
        let raf = requestAnimationFrame(count);
        const proto = CanvasRenderingContext2D.prototype;
        const clear = proto.clearRect;
        let open = false;
        proto.clearRect = function (...args) {
          if (!open) {
            open = true;
            const t = performance.now();
            queueMicrotask(() => {
              out.push(performance.now() - t);
              open = false;
            });
          }
          return clear.apply(this, args);
        };
        setTimeout(() => {
          proto.clearRect = clear;
          cancelAnimationFrame(raf);
          resolve({ out, ticks });
        }, ms);
      }),
    ms
  );
  await sampling;
  const { cycles, errors } = await pointing;
  // US-0427: a picture of the view as measured, for a visual check (PERF_SHOT=<png path>)
  if (process.env.PERF_SHOT) {
    await page.screenshot({ path: process.env.PERF_SHOT });
    const boxes = await page.evaluate(() =>
      ['.pulse-stage', '.pulse-canvas', '.terminal-footbar', '.terminal-panel', '.project-mode'].map((s) => {
        const e = document.querySelector(s);
        const r = e?.getBoundingClientRect();
        return r ? `${s} ${Math.round(r.top)}-${Math.round(r.bottom)} (scrollTop ${e.scrollTop}, inline h ${e.style.height || '-'})` : `${s} none`;
      })
    );
    console.log(`Boxes: ${boxes.join('; ')}`);
  }
  const where = await page.evaluate(() => `${innerWidth}x${innerHeight} css px, devicePixelRatio ${devicePixelRatio}, page ${document.visibilityState}`);
  const shown = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => w.isVisible()));
  console.log(
    `Astrometrics measured at ${where}; window visible: ${shown.join(', ')}; pointer cycles: ${cycles.toFixed(1)}, pointer errors: ${errors}, page errors: ${pageErrors.length}${pageErrors.length ? ` (${pageErrors[0]})` : ''}`
  );
  if (shown.some(Boolean)) throw new Error('a perf window became visible');
  await app.evaluate(() => clearInterval(globalThis.__perfPulseTimer));
  const sorted = [...frames].sort((a, b) => a - b);
  const { screen, gpu } = screenAndGpuCpu(cpu);
  const pick = (q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : 0);
  return {
    pulseFrames: frames.length,
    pulseFps: frames.length / (ms / 1000),
    rafFps: ticks / (ms / 1000),
    pulseFrameMs: pick(0.5),
    pulseFrameP95Ms: pick(0.95),
    pulseFrameMaxMs: sorted.at(-1) ?? 0,
    pulseRendererCpu: screen,
    pulseGpuCpu: gpu, // US-0428 FR4.1: the GPU process, where canvas drawing lands
    // US-0427: renderer CPU time per drawn frame (percent of a core x 10 = ms per second), fair across frame rates
    pulseCpuMsPerFrame: frames.length ? (screen * 10) / (frames.length / (ms / 1000)) : 0
  };
};

const gitCommit = () => {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim() || 'unknown';
  } catch {
    return 'unknown';
  }
};

const machineModel = () => {
  try {
    return execSync('sysctl -n hw.model', { encoding: 'utf8' }).trim() || 'mac';
  } catch {
    return os.platform();
  }
};

const toLibRows = (raw) =>
  raw
    .map((r) => {
      if (r.type === 'Browser') return { type: 'main', memory: { workingSetSize: r.memory.workingSetSize } };
      if (r.type === 'Tab') return { type: 'renderer', memory: { workingSetSize: r.memory.workingSetSize } };
      return null;
    })
    .filter(Boolean);

const sampleMetrics = async (app) => {
  const raw = await app.evaluate(() => process.mainModule.require('electron').app.getAppMetrics());
  return { raw, memory: memoryOf(toLibRows(raw)) };
};

const runOnce = async ({ userData }) => {
  // US-0427: retina, as the person's Mac, so the Astrometrics figures count the pixels the app really draws; and hidden,
  // so a run never puts a window on the screen or takes focus
  const env = { ...process.env, THADEUS_E2E_USER_DATA: userData, THADEUS_PERF_HIDDEN: '1' };
  const app = await _electron.launch({ args: [`--force-device-scale-factor=${SCALE}`, ...UNTHROTTLED, APP], env });
  let step = 'launch';
  try {
    const page = await app.firstWindow();

    step = 'startup';
    const t0 = Date.now();
    await page.getByTestId('splash').waitFor({ state: 'hidden', timeout: STARTUP_TIMEOUT_MS });
    await page.getByTestId('arm-pulse').waitFor({ state: 'visible', timeout: STARTUP_TIMEOUT_MS });
    const startupMs = Date.now() - t0;

    if (ONLY === 'astrometrics-heavy') {
      step = 'astrometrics-heavy';
      return { figures: { startupMs, ...(await measurePulse(app, page, { scenario: HEAVY, ms: HEAVY_MS, pointer: true })) } };
    }
    if (ONLY === 'astrometrics-quiet') {
      step = 'astrometrics-quiet';
      return { figures: { startupMs, ...(await measurePulse(app, page, { scenario: QUIET, ms: HEAVY_MS })) } };
    }

    step = 'memory:start';
    const memStart = (await sampleMetrics(app)).memory;

    step = 'views';
    const views = {};
    for (const id of ARM_IDS) {
      const loc = page.getByTestId(id);
      if (await loc.isEnabled()) {
        await loc.click();
        await sleep(300);
        views[id] = (await sampleMetrics(app)).memory;
      }
    }

    step = 'idle';
    const cpuSamples = [];
    let peak = { main: memStart.main, renderer: memStart.renderer };
    const idleEnd = Date.now() + IDLE_MS;
    while (Date.now() < idleEnd) {
      const { raw, memory } = await sampleMetrics(app);
      cpuSamples.push(raw);
      if (memory.main + memory.renderer > peak.main + peak.renderer) peak = memory;
      await sleep(CPU_INTERVAL_MS);
    }
    const memIdle = (await sampleMetrics(app)).memory;
    const idleCpu = cpuOf(cpuSamples);

    step = 'pulse'; // US-0427 FR3.1: after idle, so the idle figures are measured as before
    const pulse = await measurePulse(app, page);

    const figures = {
      startupMs,
      memoryStartMain: memStart.main,
      memoryStartRenderer: memStart.renderer,
      memoryIdleMain: memIdle.main,
      memoryIdleRenderer: memIdle.renderer,
      idleCpu,
      peakMemory: peak.main + peak.renderer,
      ...pulse
    };
    for (const [id, m] of Object.entries(views)) {
      const arm = id.slice(4);
      const cap = arm[0].toUpperCase() + arm.slice(1);
      figures[`memoryView${cap}Main`] = m.main;
      figures[`memoryView${cap}Renderer`] = m.renderer;
    }
    return { figures };
  } catch (err) {
    err.step = step;
    throw err;
  } finally {
    await app.close().catch(() => {});
  }
};

const main = async () => {
  const writeBaselineFlag = process.argv.includes('--write-baseline');
  const platform = process.platform;
  let currentStep = 'setup';
  if (ONLY && !SCENARIOS.includes(ONLY)) {
    console.error(`Unknown --only ${ONLY}; the scenarios are ${SCENARIOS.join(', ')}.`);
    process.exitCode = 1;
    return;
  }
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-perf-'));
  const tempFolders = [tmp];
  try {
    currentStep = 'fixture';
    await makeFixture(tmp); // ~120 intents, ~25 journals of ~4 MB, default seed

    currentStep = 'stand-in tools';
    const tools = standInTools(tmp);

    currentStep = 'settings';
    const userData = path.join(tmp, 'userData');
    await fs.mkdir(userData, { recursive: true });
    tempFolders.push(userData);
    const settings = {
      openProjects: [tmp],
      activeProject: tmp,
      language: 'en',
      updates: { lastCheckMs: Date.now() },
      toolPaths: tools
    };
    await fs.writeFile(path.join(userData, 'settings.json'), JSON.stringify(settings, null, 2));

    const meta = {
      date: new Date().toISOString(),
      commit: gitCommit(),
      platform,
      machine: { model: machineModel(), cpus: os.cpus().length, totalMemory: os.totalmem() / 1024 / 1024 }
    };

    currentStep = 'runs';
    const runs = [];
    for (let i = 0; i < RUN_COUNT; i++) runs.push((await runOnce({ userData })).figures);
    const result = { figures: combineRuns(runs) };

    if (ONLY) {
      // US-0427: the heavy scenario alone; each run and the medians, no baseline comparison
      const keys = Object.keys(result.figures);
      const row = (name, f) => `| ${name} | ${keys.map((k) => Math.round(f[k] * 100) / 100).join(' | ')} |`;
      console.log(`${ONLY} at device scale ${SCALE}, commit ${meta.commit}, app ${APP}`);
      console.log(`| Run | ${keys.join(' | ')} |`);
      runs.forEach((r, i) => console.log(row(i + 1, r)));
      console.log(row('median', result.figures));
      return;
    }

    console.log(renderSection(result, meta));

    currentStep = 'compare';
    let baselineMd = '';
    try {
      baselineMd = await fs.readFile(BASELINE, 'utf8');
    } catch {
      // no baseline yet
    }
    const comparison = compare(result, readBaseline(baselineMd, platform));
    if (comparison.noBaseline) {
      console.log(`No baseline for ${platform}; nothing to compare.`);
    } else if (comparison.failures.length) {
      for (const f of comparison.failures) {
        console.error(`REGRESSION ${f.figure}: ${f.old} -> ${f.new} (+${f.percent}%)`);
      }
    } else {
      console.log('No regression vs baseline.');
    }

    if (writeBaselineFlag) {
      currentStep = 'write-baseline';
      const next = writeBaseline(baselineMd, platform, renderSection(result, meta));
      await fs.mkdir(path.dirname(BASELINE), { recursive: true });
      await fs.writeFile(BASELINE, next);
      console.log(`Wrote ${platform} section to ${BASELINE}.`);
    }

    process.exitCode = process.exitCode || 0;
  } catch (err) {
    console.error(`Failed at ${err.step ?? currentStep}: ${err.message}`);
    process.exitCode = 1;
  } finally {
    for (const folder of tempFolders) await fs.rm(folder, { recursive: true, force: true });
  }
};

main();
