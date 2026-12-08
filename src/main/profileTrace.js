// US-0428 FR1: a dev-only live tracing switch. `THADEUS_TRACE=1 npm run dev` records a Chromium trace from app ready
// until quit and saves it in `<project>/.traces/` (git-ignored). Off by default; when off, nothing here runs.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** US-0428 FR1.3: renderer, GPU and main, the devtools timeline so Perfetto shows frames, and V8 CPU samples so the trace carries JavaScript hot spots for the main and renderer processes. */
export const CATEGORIES = ['toplevel', 'gpu', 'cc', 'viz', 'blink', 'v8', 'disabled-by-default-devtools.timeline', 'disabled-by-default-v8.cpu_profiler'];

let active = null; // { tracing, log, dir } while a recording runs

const stamp = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
};

/**
 * US-0428 FR1.1, FR1.2: starts recording when `env.THADEUS_TRACE` is set; returns whether it did. `getTracing` is
 * read only then, so the app never touches contentTracing when the switch is off. A failed start is logged, never thrown.
 */
export function startTraceIfAsked(env, getTracing, log = console, dir = join(process.cwd(), '.traces')) {
  if (!env || !env.THADEUS_TRACE) return false;
  const tracing = getTracing();
  const run = { tracing, log, dir };
  active = run;
  (async () => {
    try {
      await tracing.startRecording({ included_categories: CATEGORIES });
      log.log(`Tracing on; the trace is saved in ${dir} on quit`);
    } catch (err) {
      if (active === run) active = null;
      log.error('Tracing could not start:', err);
    }
  })();
  return true;
}

/** US-0428 FR1.2: stops the recording and writes `<dir>/astrometrics-<timestamp>.json`; resolves its path, or null. */
export async function stopTrace() {
  const run = active;
  if (!run) return null;
  active = null;
  try {
    mkdirSync(run.dir, { recursive: true });
    const file = await run.tracing.stopRecording(join(run.dir, `astrometrics-${stamp()}.json`));
    run.log.log(`Trace saved: ${file}`);
    return file;
  } catch (err) {
    run.log.error('Tracing could not stop:', err);
    return null;
  }
}

/** US-0428 FR1.2, FR1.4: holds the first quit until the trace is written, then quits again. Only `app` is used, no window. */
export function quitAfterTrace(app) {
  app.on('before-quit', async (event) => {
    if (!active) return;
    event.preventDefault();
    await stopTrace();
    app.quit();
  });
}
