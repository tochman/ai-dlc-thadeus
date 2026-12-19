// US-0080 FR1, FR3, FR4, FR5, NFR4: the perf baseline runner. The npm script builds the app first; this file
// launches `out/main/index.js` through Playwright's Electron launcher with a fixture project and stand-in
// tools, measures startup, memory and idle CPU over three runs, prints the table, compares against
// `docs/perf/baseline.md` and exits 1 on a regression. `--write-baseline` writes the current platform's
// section. Not unit-tested (needs Electron); verified by the real run in plan Step 12.
// US-0427 FR3.1: after the idle window, an Astrometrics scenario with active agents adds its frame time and renderer CPU.
// US-0429 FR1.1-FR1.3: `--project <path>` measures a clone of a real project instead of the fixture; `--profile` writes
// main and renderer CPU profiles and heap snapshots to `.traces/` and prints their top costs; every view (Bridge,
// Features, Configuration and the arms) is timed from click to the next painted frame; `--soak <seconds>` stretches the
// idle window (the hour baseline is `--soak 3600`) and records memory growth over it.
/* global PointerEvent, WheelEvent, CanvasRenderingContext2D, requestAnimationFrame, cancelAnimationFrame, document, innerWidth, innerHeight, devicePixelRatio -- the page's own, inside page.evaluate */
import { _electron } from '@playwright/test';
import { promises as fs } from 'node:fs';
import { execFileSync, execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { standInTools } from '../tests/e2e/standInTools.js';
import {
  checkBudgets,
  combineRuns,
  compare,
  countResources,
  cpuOf,
  ipcStats,
  makeBridgeFixture,
  makeFixture,
  makeFreeFlightFixture,
  memoryOf,
  SCENARIOS,
  readBaseline,
  renderSection,
  screenAndGpuCpu,
  summariseCpuProfile,
  summariseHeap,
  viewSwitchStats,
  writeBaseline
} from './perf-lib.mjs';

const APP = path.resolve('out/main/index.js');
const BASELINE = path.resolve('docs/perf/baseline.md');
const TRACES = path.resolve('.traces');
const ARM_IDS = ['arm-pulse', 'arm-freeflight', 'arm-cost', 'arm-velocity', 'arm-github'];
// US-0429 FR1.2: Bridge (the intents list), Features and Configuration, then the arms
const VIEW_IDS = ['project-view-switch-intents', 'project-view-switch-features', 'project-view-switch-config', ...ARM_IDS];
const VIEW_ROUNDS = 5; // US-0429 FR1.2: each view is switched to this many times for its timing
const PROFILE_VIEW_MS = 10 * 1000; // US-0429 FR1.2: how long each view is profiled with --profile
const argOf = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
const PROJECT = argOf('--project');
const PROFILE = process.argv.includes('--profile');
// US-0429 FR4.1-FR4.3: `--check [--steady]` checks the run against `docs/perf/budgets.json` (section `--budgets <name>`,
// default `development`, the quick check's build) and exits 1 on a breach. It soaks 5 minutes for the growth figure, and
// measures the heavy Astrometrics scenario for the frame times; `--steady` (CI) leaves out the views and Astrometrics.
const BUDGETS = path.resolve('docs/perf/budgets.json');
const CHECK = process.argv.includes('--check');
const STEADY = process.argv.includes('--steady');
const BUDGET_SET = argOf('--budgets') || 'development';
const SOAK_S = Number(argOf('--soak')) || (CHECK ? 300 : 0);
const IDLE_MS = 60 * 1000;
const CPU_INTERVAL_MS = 5 * 1000;
const STARTUP_TIMEOUT_MS = 30 * 1000;
// US-0427: PERF_RUNS=1 for a quick look. US-0429: the check is one run. ponytail: one startup sample; the margin covers its spread
const RUN_COUNT = Number(process.env.PERF_RUNS) || (CHECK ? 1 : 3);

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
const FREE_SESSIONS = 200; // US-0430 FR5.1: the Free flight scenario's session count
const RELOADS = 5; // US-0430 FR5.1: list reloads after the first load
const BRIDGE_MS = 20 * 1000; // US-0429 Step 11b: how long Bridge idles in each state
const CHURN_MS = 15 * 1000; // US-0429 FR2.5: how long the watcher-churn scenario writes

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

/**
 * US-0429 FR1.2: one view switch, from the click to the next painted frame (a task after the next animation frame).
 * ponytail: data a view loads over IPC after its first paint is not in this figure; the memory sample after it is.
 */
const switchMs = (page, id) =>
  page.evaluate(
    (id) =>
      new Promise((resolve) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        const t = performance.now();
        el.click();
        requestAnimationFrame(() => setTimeout(() => resolve(performance.now() - t), 0));
      }),
    id
  );

/**
 * US-0429 FR1.1: CPU profiles and heap snapshots of both processes through the Chrome DevTools protocol: the main
 * process through its own `node:inspector` session, the renderer through Playwright's CDP session. Files go to
 * `.traces/<name>-<process>.cpuprofile|.heapsnapshot`; the top costs are printed.
 */
const mainCdp = (app, method, params, file) =>
  app.evaluate(
    async (_electron, { method, params, file }) => {
      const req = process.mainModule.require;
      const inspector = req('node:inspector');
      const s = (globalThis.__perfInspector ??= (() => {
        const x = new inspector.Session();
        x.connect();
        return x;
      })());
      const post = (m, p) => new Promise((res, rej) => s.post(m, p, (e, r) => (e ? rej(e) : res(r))));
      const chunks = [];
      const onChunk = (m) => chunks.push(m.params.chunk);
      s.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
      try {
        const out = await post(method, params);
        if (file) req('node:fs').writeFileSync(file, chunks.length ? chunks.join('') : JSON.stringify(out.profile));
      } finally {
        s.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
      }
    },
    { method, params, file }
  );

const rendererCdp = async (cdp, method, params, file) => {
  const chunks = [];
  const onChunk = (m) => chunks.push(m.chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
  try {
    const out = await cdp.send(method, params);
    if (file) await fs.writeFile(file, chunks.length ? chunks.join('') : JSON.stringify(out.profile));
  } finally {
    cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk);
  }
};

const printTop = async (file, kind) => {
  const data = JSON.parse(await fs.readFile(file, 'utf8'));
  const rows = kind === 'cpu' ? summariseCpuProfile(data, 8) : summariseHeap(data, 8);
  console.log(`  ${path.basename(file)}`);
  for (const r of rows) {
    console.log(
      kind === 'cpu'
        ? `    ${r.selfMs.toFixed(0)} ms ${r.percent.toFixed(1)}% ${r.name} ${r.url.split('/').pop()}:${r.line}`
        : `    ${r.mb.toFixed(1)} MB ${r.count}x ${r.name}`
    );
  }
};

/** US-0429 FR1.1, FR1.2: runs `fn` with both processes' CPU profiled when --profile is on; otherwise just runs it. */
const profiled = async (app, cdp, name, fn) => {
  if (!PROFILE) return fn();
  await fs.mkdir(TRACES, { recursive: true });
  for (const m of ['Profiler.enable', 'Profiler.start']) {
    await mainCdp(app, m, {});
    await cdp.send(m);
  }
  const out = await fn();
  const files = { main: path.join(TRACES, `${name}-main.cpuprofile`), renderer: path.join(TRACES, `${name}-renderer.cpuprofile`) };
  await mainCdp(app, 'Profiler.stop', {}, files.main);
  await rendererCdp(cdp, 'Profiler.stop', {}, files.renderer);
  console.log(`Profile ${name}:`);
  for (const f of Object.values(files)) await printTop(f, 'cpu');
  return out;
};

/** US-0429 FR1.1: heap snapshots of both processes when --profile is on. */
const snapshots = async (app, cdp, name) => {
  if (!PROFILE) return;
  const files = { main: path.join(TRACES, `${name}-main.heapsnapshot`), renderer: path.join(TRACES, `${name}-renderer.heapsnapshot`) };
  await mainCdp(app, 'HeapProfiler.takeHeapSnapshot', { reportProgress: false }, files.main);
  await rendererCdp(cdp, 'HeapProfiler.takeHeapSnapshot', { reportProgress: false }, files.renderer);
  console.log(`Heap ${name}:`);
  for (const f of Object.values(files)) await printTop(f, 'heap');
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

/**
 * US-0429 FR2.1, FR2.5 (Step 11b): Bridge left idle, first shown, then as the page sees a hidden or minimised window:
 * `document.hidden` true and a `visibilitychange` event. CPU of all processes, sampled each second for BRIDGE_MS in each
 * state. The window is never shown.
 * ponytail: `document.hidden` is emulated in the page; the perf window stays drawn and unthrottled (turning background
 * throttling back on does not make it report hidden), so this measures what the pause saves, not Chromium's own
 * throttling of a minimised window.
 */
const bridgeHidden = async (app, page) => {
  await page.getByTestId('project-view-switch-intents').click();
  await sleep(3000);
  const sample = async () => {
    const samples = [];
    for (const end = Date.now() + BRIDGE_MS; Date.now() < end; await sleep(1000)) samples.push(await app.evaluate(({ app: a }) => a.getAppMetrics()));
    return cpuOf(samples);
  };
  const bridgeShownCpu = await sample();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await sleep(2000);
  return { bridgeShownCpu, bridgeHiddenCpu: await sample() };
};

/**
 * US-0429 FR2.2, FR2.5: the project watcher under an agent writing many files. With Astrometrics open (its hub watches
 * the project), new folders and files are written in the project every 100 ms for CHURN_MS, and the main process's
 * CPU and memory are sampled each second. The written folder is removed afterwards.
 */
const watcherChurn = async (app, page, projectDir) => {
  await page.getByTestId('arm-pulse').click();
  await sleep(3000); // the hub starts watching
  const dir = path.join(projectDir, 'perf-churn');
  const mainRows = (rows) => rows.filter((r) => r.type === 'Browser');
  const samples = [];
  let n = 0;
  const end = Date.now() + CHURN_MS;
  const writing = (async () => {
    while (Date.now() < end) {
      const sub = path.join(dir, `d${Math.floor(n / 20)}`);
      await fs.mkdir(sub, { recursive: true });
      for (let i = 0; i < 10; i++, n++) await fs.writeFile(path.join(sub, `f${n % 20}.js`), `// ${n}\n`);
      await sleep(100);
    }
  })();
  while (Date.now() < end) {
    samples.push(await app.evaluate(({ app: a }) => a.getAppMetrics()));
    await sleep(1000);
  }
  await writing;
  const memory = memoryOf(toLibRows(samples.at(-1)));
  await fs.rm(dir, { recursive: true, force: true });
  return { churnFiles: n, churnMainCpu: cpuOf(samples.map(mainRows)), churnMainMemory: memory.main };
};

/**
 * US-0430 FR3.1, FR5.1: times every IPC handler in the main process from here on, as `{channel, ms}` records, and keeps
 * each channel's last arguments so a scenario can call a handler again itself.
 * ponytail: reads Electron's private `ipcMain._invokeHandlers` map; if a later Electron renames it, this throws and the
 * scenario fails loudly rather than reporting no IPC time.
 */
const timeIpc = (app) =>
  app.evaluate(({ ipcMain }) => {
    if (globalThis.__perfIpc) return;
    const handlers = ipcMain._invokeHandlers;
    if (!(handlers instanceof Map)) throw new Error('ipcMain._invokeHandlers is not a Map in this Electron');
    globalThis.__perfIpc = [];
    globalThis.__perfIpcArgs = {};
    globalThis.__perfIpcFn = {};
    for (const [channel, fn] of handlers) {
      globalThis.__perfIpcFn[channel] = fn;
      handlers.set(channel, async (event, ...args) => {
        globalThis.__perfIpcArgs[channel] = args;
        const t = performance.now();
        try {
          return await fn(event, ...args);
        } finally {
          globalThis.__perfIpc.push({ channel, ms: performance.now() - t });
        }
      });
    }
  });

/** US-0430: the IPC records since the last read, and clears them. */
const readIpc = (app) => app.evaluate(() => globalThis.__perfIpc.splice(0));

const medianOf = (records, channel) => ipcStats(records).find((s) => s.channel === channel)?.medianMs ?? 0;

const printIpc = (title, records) => {
  console.log(`${title} (slowest IPC handlers, median ms x calls):`);
  for (const s of ipcStats(records).slice(0, 8)) console.log(`    ${s.medianMs.toFixed(1)} ms x${s.count} ${s.channel}`);
};

/** US-0430 FR2.1, FR2.3: Bridge (the intents list) shown and left idle; CPU of each process over BRIDGE_MS. Never shown on screen. */
const bridgeShown = async (app, page, cdp, bridge) => {
  await page.getByTestId('project-view-switch-intents').click();
  if (bridge) await page.getByTestId('intent-list-row').filter({ hasText: bridge.slug }).first().click();
  await sleep(3000);
  const running = await page.evaluate(() => document.getAnimations().map((a) => a.animationName ?? a.constructor.name));
  console.log(`Animations on Bridge (${running.length}): ${[...new Set(running)].join(', ') || 'none'}`);
  const samples = [];
  await profiled(app, cdp, 'bridge-shown', async () => {
    for (const end = Date.now() + BRIDGE_MS; Date.now() < end; await sleep(1000)) samples.push(await app.evaluate(({ app: a }) => a.getAppMetrics()));
  });
  const split = screenAndGpuCpu(samples);
  return {
    bridgeShownCpu: cpuOf(samples),
    bridgeShownRendererCpu: split.screen,
    bridgeShownGpuCpu: split.gpu,
    bridgeShownMainCpu: cpuOf(samples.map((rows) => rows.filter((r) => r.type === 'Browser'))),
    bridgeAnimations: running.length
  };
};

/**
 * US-0430 FR3.1: Bridge (intents) and Cost switched to in turn, VIEW_ROUNDS times each: the click-to-painted time, and
 * the main-process time of each IPC handler the views call (the loads that land after the first paint).
 */
const viewSwitch = async (app, page, cdp) => {
  await timeIpc(app);
  const times = { intents: [], cost: [] };
  const ids = { intents: 'project-view-switch-intents', cost: 'arm-cost' };
  await page.getByTestId(ids.intents).click();
  await sleep(2000);
  await readIpc(app); // the first open is not a switch
  const records = { intents: [], cost: [] };
  // US-0430 FR3.2 (Step 17): with --profile, Blink's own style and layout time per switch, and the page's node count
  const blink = { intents: [], cost: [] };
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  if (cdp) await cdp.send('Performance.enable');
  await profiled(app, cdp, 'view-switch', async () => {
    for (let round = 0; round < VIEW_ROUNDS; round++) {
      for (const view of ['cost', 'intents']) {
        const before = cdp && (await metrics());
        times[view].push(await switchMs(page, ids[view]));
        if (cdp) {
          const after = await metrics();
          const d = (k) => after[k] - before[k];
          blink[view].push({
            styleMs: d('RecalcStyleDuration') * 1000,
            layoutMs: d('LayoutDuration') * 1000,
            styles: d('RecalcStyleCount'),
            layouts: d('LayoutCount'),
            nodes: after.Nodes
          });
        }
        await sleep(1500); // the view's loads land
        records[view].push(...(await readIpc(app)));
      }
    }
  });
  for (const [view, rows] of Object.entries(blink)) {
    const med = (k) => +viewSwitchStats(rows.map((r) => r[k])).median.toFixed(1);
    if (rows.length)
      console.log(
        `Blink on switch to ${view}: style ${med('styleMs')} ms x${med('styles')}, layout ${med('layoutMs')} ms x${med('layouts')}, ${med('nodes')} nodes`
      );
  }
  printIpc('Switch to Cost', records.cost);
  printIpc('Switch to Bridge', records.intents);
  return {
    switchCostMs: viewSwitchStats(times.cost).median,
    switchIntentsMs: viewSwitchStats(times.intents).median,
    ipcSavingsMs: medianOf(records.cost, 'project:savings'),
    ipcCostMs: medianOf(records.cost, 'project:cost'),
    ipcIntentsMs: medianOf(records.intents, 'project:intents'),
    ipcCostViewMs: records.cost.reduce((a, r) => a + r.ms, 0) / VIEW_ROUNDS, // the handlers' summed time per switch
    ipcIntentsViewMs: records.intents.reduce((a, r) => a + r.ms, 0) / VIEW_ROUNDS
  };
};

/** US-0430 FR4.1: the main process's fs.watch handles once every view has been opened and Astrometrics watches. */
const watcherHandles = async (app, page) => {
  for (const id of [...VIEW_IDS, 'arm-pulse']) {
    const loc = page.getByTestId(id);
    if ((await loc.count()) && (await loc.isEnabled())) {
      await loc.click();
      await sleep(1000);
    }
  }
  await sleep(5000); // the watchers settle
  const { fsEvents, statWatchers } = countResources(await app.evaluate(() => process.getActiveResourcesInfo()));
  return { watcherFsEvents: fsEvents, watcherStatWatchers: statWatchers };
};

/**
 * US-0430 FR5.1: Free flight on FREE_SESSIONS sessions: the first list load, RELOADS reloads of the list's handler (as an
 * agent's turn ends trigger them), a session's detail, the `gh` calls per reload and the main heap after.
 */
const freeFlight = async (app, page, cdp, ghRan) => {
  await timeIpc(app);
  const first = [];
  const ghCalls = async () => (await fs.readFile(ghRan, 'utf8').catch(() => '')).split('\n').filter((l) => l.startsWith('api')).length;
  // The view's first load ran at startup, before the timing; shown again it loads again, which is timed here.
  // US-0100 Step 18: U2 (US-0099 FR2.1) made each session an intent-list row of the Free flight view
  const rows = () => page.getByTestId('free-flight-view').getByTestId('intent-list-row');
  await rows()
    .nth(FREE_SESSIONS - 1)
    .waitFor({ state: 'attached', timeout: 120 * 1000 });
  await page.getByTestId('project-view-switch-config').click();
  await sleep(1000);
  await readIpc(app);
  await page.getByTestId('project-view-switch-freeflight').click();
  for (let i = 0; i < 600 && !(await readIpc(app).then((r) => (first.push(...r.filter((x) => x.channel === 'freeflight:list')), first.length))); i++)
    await sleep(100);
  const before = await ghCalls();
  const reloads = await profiled(app, cdp, 'free-flight-reload', () =>
    app.evaluate(async (_e, n) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const t = performance.now();
        await globalThis.__perfIpcFn['freeflight:list']({}, ...globalThis.__perfIpcArgs['freeflight:list']);
        out.push(performance.now() - t);
      }
      return out;
    }, RELOADS)
  );
  const ghPerReload = ((await ghCalls()) - before) / RELOADS;
  const t = Date.now();
  await rows().nth(1).click();
  await page
    .getByTestId('free-flight-turn')
    .nth(2)
    .waitFor({ state: 'visible', timeout: 30 * 1000 });
  const detailMs = Date.now() - t;
  const heap = await app.evaluate(() => process.memoryUsage().heapUsed / 1024 / 1024);
  await snapshots(app, cdp, 'free-flight');
  return {
    freeFlightShowMs: first.length ? first[0].ms : 0,
    freeFlightReloadMs: viewSwitchStats(reloads).median,
    freeFlightDetailMs: detailMs,
    freeFlightGhPerReload: ghPerReload,
    freeFlightMainHeapMb: heap
  };
};

const runOnce = async ({ userData, projectDir, ghRan, bridge, scenario = ONLY }) => {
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
      const hcdp = PROFILE ? await page.context().newCDPSession(page) : null; // US-0430 FR1.1: its profile with --profile
      const measured = await profiled(app, hcdp, 'astrometrics-heavy', () => measurePulse(app, page, { scenario: HEAVY, ms: HEAVY_MS, pointer: true }));
      return { figures: { startupMs, ...measured } };
    }
    if (ONLY === 'astrometrics-quiet') {
      step = 'astrometrics-quiet';
      return { figures: { startupMs, ...(await measurePulse(app, page, { scenario: QUIET, ms: HEAVY_MS })) } };
    }
    if (ONLY === 'watcher-churn') {
      step = 'watcher-churn';
      return { figures: { startupMs, ...(await watcherChurn(app, page, projectDir)) } };
    }
    if (ONLY === 'bridge-hidden') {
      step = 'bridge-hidden';
      return { figures: { startupMs, ...(await bridgeHidden(app, page)) } };
    }
    // US-0430 NFR1: the four scenarios of this story, each profiled with --profile
    if (['bridge-shown', 'view-switch', 'watcher-handles', 'free-flight'].includes(scenario)) {
      step = scenario;
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.setBackgroundThrottling(false)));
      const scdp = PROFILE ? await page.context().newCDPSession(page) : null;
      const run = {
        'bridge-shown': () => bridgeShown(app, page, scdp, bridge),
        'view-switch': () => viewSwitch(app, page, scdp),
        'watcher-handles': () => watcherHandles(app, page),
        'free-flight': () => freeFlight(app, page, scdp, ghRan)
      }[scenario];
      return { figures: { startupMs, ...(await run()) } };
    }

    step = 'memory:start';
    const memStart = (await sampleMetrics(app)).memory;
    // US-0429: a hidden window's frames are not throttled, so the view-switch frames are real ones
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.setBackgroundThrottling(false)));
    const cdp = PROFILE ? await page.context().newCDPSession(page) : null;

    step = 'views';
    const views = {};
    const switches = [];
    const switchesBy = {}; // US-0429 FR1.2: per view, to see which one is slow
    const shown = [];
    for (const id of VIEW_IDS) {
      const loc = page.getByTestId(id);
      if ((await loc.count()) && (await loc.isEnabled())) shown.push(id);
    }
    for (let round = 0; round < (STEADY ? 0 : VIEW_ROUNDS); round++) {
      for (const id of shown) {
        const ms = await switchMs(page, id);
        switches.push(ms);
        (switchesBy[id] ??= []).push(ms);
        await sleep(300);
        if (round === 0) views[id] = (await sampleMetrics(app)).memory;
      }
    }
    // US-0429 FR1.2: each view profiled on its own, with the app left on it
    for (const id of shown) {
      await profiled(app, cdp, `view-${id.split('-').pop()}`, async () => {
        await page.getByTestId(id).click();
        await sleep(PROFILE_VIEW_MS);
      });
    }
    if (PROFILE) await page.getByTestId(shown[0]).click();
    const sw = viewSwitchStats(switches);

    step = 'idle';
    if (PROFILE) {
      // US-0429 FR1.1: the endless CSS animations running while idle (each can repaint every frame)
      const running = await page.evaluate(() =>
        document.getAnimations().map((a) => `${a.animationName ?? a.constructor.name} on .${String(a.effect?.target?.className ?? '').split(' ')[0]}`)
      );
      console.log(`Animations at idle (${running.length}): ${[...new Set(running)].join(', ') || 'none'}`);
    }
    const cpuSamples = [];
    let peak = { main: memStart.main, renderer: memStart.renderer };
    const idleMs = SOAK_S ? SOAK_S * 1000 : IDLE_MS;
    const idleStart = Date.now();
    let warm = null; // memory at the start of the idle window, after the views
    let nextNote = idleStart + 5 * 60 * 1000;
    await profiled(app, cdp, 'idle', async () => {
      while (Date.now() < idleStart + idleMs) {
        const { raw, memory } = await sampleMetrics(app);
        warm ??= memory;
        cpuSamples.push(raw);
        if (memory.main + memory.renderer > peak.main + peak.renderer) peak = memory;
        if (SOAK_S && Date.now() >= nextNote) {
          console.log(`Soak ${Math.round((Date.now() - idleStart) / 60000)} min: main ${memory.main.toFixed(0)} MB, renderer ${memory.renderer.toFixed(0)} MB`);
          nextNote += 5 * 60 * 1000;
        }
        await sleep(CPU_INTERVAL_MS);
      }
    });
    const memIdle = (await sampleMetrics(app)).memory;
    const idleCpu = cpuOf(cpuSamples);
    // US-0429 FR1.1: idle CPU per process, to see where it goes
    const idleSplit = screenAndGpuCpu(cpuSamples);
    const idleMainCpu = cpuOf(cpuSamples.map((rows) => rows.filter((r) => r.type === 'Browser')));
    await snapshots(app, cdp, 'idle');

    step = 'pulse'; // US-0427 FR3.1: after idle, so the idle figures are measured as before
    // US-0429 FR3.1: the check measures the heavy session, where the frame-time budgets apply
    const pulse = STEADY
      ? {}
      : await profiled(app, cdp, CHECK ? 'astrometrics-heavy' : 'astrometrics-light', () =>
          measurePulse(app, page, CHECK ? { scenario: HEAVY, ms: HEAVY_MS, pointer: true } : {})
        );

    const figures = {
      startupMs,
      memoryStartMain: memStart.main,
      memoryStartRenderer: memStart.renderer,
      memoryIdleMain: memIdle.main,
      memoryIdleRenderer: memIdle.renderer,
      idleCpu,
      idleMainCpu,
      idleRendererCpu: idleSplit.screen,
      idleGpuCpu: idleSplit.gpu,
      peakMemory: peak.main + peak.renderer,
      // US-0429 FR3.1, FR4.3: memory at the end of the idle window and its growth over it
      memoryMb: memIdle.main + memIdle.renderer,
      ...(SOAK_S ? { soakSeconds: SOAK_S, memoryGrowthMb: memIdle.main + memIdle.renderer - (warm.main + warm.renderer) } : {}),
      viewSwitchMs: sw.median,
      viewSwitchP95Ms: sw.p95,
      ...pulse
    };
    for (const [id, m] of Object.entries(views)) {
      const view = id.split('-').pop();
      const cap = view[0].toUpperCase() + view.slice(1);
      figures[`memoryView${cap}Main`] = m.main;
      figures[`memoryView${cap}Renderer`] = m.renderer;
      if (switchesBy[id]) figures[`switch${cap}Ms`] = viewSwitchStats(switchesBy[id]).median;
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
    let projectDir = tmp;
    let bridge = null;
    if (PROJECT) {
      // US-0429 FR1.1: a clone, with its remote removed, so the app's own sync can never commit or push to the real
      // project or its origin. ponytail: committed history only; uncommitted files are not in the clone.
      projectDir = path.join(tmp, 'project');
      execFileSync('git', ['clone', '--quiet', path.resolve(PROJECT), projectDir]);
      execFileSync('git', ['-C', projectDir, 'remote', 'remove', 'origin']);
    } else if (ONLY === 'bridge-shown') {
      projectDir = path.join(tmp, 'bridge'); // US-0430 FR2.3: an in-flight intent with live tokens
      bridge = await makeBridgeFixture(projectDir, path.resolve('tests/fixtures/project'));
      execFileSync('git', ['init', '-q'], { cwd: projectDir });
    } else if (ONLY === 'free-flight') {
      projectDir = path.join(tmp, 'free-flight'); // US-0430 FR5.1: a no-framework project with FREE_SESSIONS sessions
      await makeFreeFlightFixture(projectDir, { sessions: FREE_SESSIONS });
    } else {
      await makeFixture(tmp); // ~120 intents, ~25 journals of ~4 MB, default seed
    }

    currentStep = 'stand-in tools';
    const tools = standInTools(tmp);
    const ghRan = `${tools.gh}.ran`; // US-0430 FR5.1: the gh stand-in notes each call here

    currentStep = 'settings';
    const userDataFor = async (name, dir) => {
      const folder = path.join(tmp, name);
      await fs.mkdir(folder, { recursive: true });
      tempFolders.push(folder);
      const settings = { openProjects: [dir], activeProject: dir, language: 'en', updates: { lastCheckMs: Date.now() }, toolPaths: tools };
      await fs.writeFile(path.join(folder, 'settings.json'), JSON.stringify(settings, null, 2));
      return folder;
    };
    const userData = await userDataFor('userData', projectDir);

    const meta = {
      date: new Date().toISOString(),
      commit: gitCommit(),
      platform,
      machine: { model: machineModel(), cpus: os.cpus().length, totalMemory: os.totalmem() / 1024 / 1024 }
    };

    currentStep = 'runs';
    const runs = [];
    for (let i = 0; i < RUN_COUNT; i++) runs.push((await runOnce({ userData, projectDir, ghRan, bridge })).figures);
    const result = { figures: combineRuns(runs) };
    if (CHECK && !STEADY && !ONLY && !PROJECT) {
      // US-0430 FR5.4: the check also runs the Free flight scenario, on its own no-framework fixture, for its budgets
      currentStep = 'free-flight';
      const ffDir = path.join(tmp, 'free-flight');
      await makeFreeFlightFixture(ffDir, { sessions: FREE_SESSIONS });
      const ff = await runOnce({ userData: await userDataFor('userData-free-flight', ffDir), projectDir: ffDir, ghRan, scenario: 'free-flight' });
      for (const [k, v] of Object.entries(ff.figures)) if (k.startsWith('freeFlight')) result.figures[k] = v;
    }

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
    // US-0429 FR4.1: a regression fails the run; the check (a development build) answers to its budgets instead
    process.exitCode = CHECK ? 0 : comparison.exitCode;

    if (CHECK) {
      // US-0429 FR4.1-FR4.3: the written budgets, per platform; a breach fails the run
      currentStep = 'check';
      const all = JSON.parse(await fs.readFile(BUDGETS, 'utf8'));
      const budgets = all[platform]?.[BUDGET_SET];
      if (!budgets) throw new Error(`no ${BUDGET_SET} budgets for ${platform} in ${BUDGETS}`);
      const res = checkBudgets(result.figures, budgets, { steady: STEADY });
      console.log(`Budget check (${BUDGET_SET}, ${platform}${STEADY ? ', steady' : ''}):`);
      for (const figure of res.checked) {
        const bad = res.failures.find((f) => f.figure === figure);
        const value = bad ? bad.value : res.values[figure];
        const line = `  ${bad ? 'OVER' : 'ok  '} ${figure}: ${value == null ? 'not measured' : Math.round(value * 100) / 100} (budget ${budgets[figure]})`;
        if (bad) console.error(line);
        else console.log(line);
      }
      process.exitCode = Math.max(process.exitCode, res.exitCode);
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
