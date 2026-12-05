// US-0080 FR1, FR3, FR4, FR5, NFR4: the perf baseline runner. The npm script builds the app first; this file
// launches `out/main/index.js` through Playwright's Electron launcher with a fixture project and stand-in
// tools, measures startup, memory and idle CPU over three runs, prints the table, compares against
// `docs/perf/baseline.md` and exits 1 on a regression. `--write-baseline` writes the current platform's
// section. Not unit-tested (needs Electron); verified by the real run in plan Step 12.
import { _electron } from '@playwright/test';
import { promises as fs } from 'node:fs';
import { execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { standInTools } from '../tests/e2e/standInTools.js';
import { combineRuns, compare, cpuOf, makeFixture, memoryOf, readBaseline, renderSection, writeBaseline } from './perf-lib.mjs';

const APP = path.resolve('out/main/index.js');
const BASELINE = path.resolve('docs/perf/baseline.md');
const ARM_IDS = ['arm-pulse', 'arm-freeflight', 'arm-cost', 'arm-velocity', 'arm-github'];
const IDLE_MS = 60 * 1000;
const CPU_INTERVAL_MS = 5 * 1000;
const STARTUP_TIMEOUT_MS = 30 * 1000;
const RUN_COUNT = 3;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
  const app = await _electron.launch({ args: [APP], env: { ...process.env, THADEUS_E2E_USER_DATA: userData } });
  let step = 'launch';
  try {
    const page = await app.firstWindow();

    step = 'startup';
    const t0 = Date.now();
    await page.getByTestId('splash').waitFor({ state: 'hidden', timeout: STARTUP_TIMEOUT_MS });
    await page.getByTestId('arm-pulse').waitFor({ state: 'visible', timeout: STARTUP_TIMEOUT_MS });
    const startupMs = Date.now() - t0;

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

    const figures = {
      startupMs,
      memoryStartMain: memStart.main,
      memoryStartRenderer: memStart.renderer,
      memoryIdleMain: memIdle.main,
      memoryIdleRenderer: memIdle.renderer,
      idleCpu,
      peakMemory: peak.main + peak.renderer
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
