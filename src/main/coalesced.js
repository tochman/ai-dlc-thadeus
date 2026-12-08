// US-0428: the coalescing behind the `project:cost` refresh (ipc.js), kept on its own so it can be tested alone.

/**
 * US-0428: runs `run(projectId, space)` at most once at a time per project and space, plus at most one trailing run that
 * every caller arriving meanwhile shares, started no sooner than `gapMs` after the previous start. The first call after
 * a quiet period runs at once. ponytail: callers during a run get the trailing result, a few seconds later than before.
 */
export function coalesced(run, gapMs) {
  const slots = new Map();
  const keyOf = (projectId, space) => `${projectId}\u0000${space}`;
  return {
    call(projectId, space) {
      const key = keyOf(projectId, space);
      if (!slots.has(key)) slots.set(key, { lastStart: 0, running: null, next: null });
      const s = slots.get(key);
      if (s.next) return s.next;
      const start = () => {
        s.lastStart = Date.now();
        const job = run(projectId, space).finally(() => {
          if (s.running === job) s.running = null;
        });
        s.running = job;
        return job;
      };
      if (!s.running && Date.now() - s.lastStart >= gapMs) return start();
      s.next = (async () => {
        await s.running?.catch(() => {});
        const wait = s.lastStart + gapMs - Date.now();
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        s.next = null;
        return start();
      })();
      return s.next;
    },
    drop(projectId) {
      for (const key of slots.keys()) if (key.startsWith(`${projectId}\u0000`)) slots.delete(key);
    }
  };
}
