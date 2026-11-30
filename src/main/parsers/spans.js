// US-0304 FR1: turn an intent's audit events into spans (intent, stage, unit, agent) with start/end times.
// Pure module: no fs, no Electron.

function normTime(e, fallback) {
  let t = e?.timeMs;
  if (typeof t !== 'number' || Number.isNaN(t)) {
    if (e?.timestamp) {
      const p = Date.parse(e.timestamp);
      if (!Number.isNaN(p)) t = p;
    }
  }
  if (typeof t !== 'number' || Number.isNaN(t)) t = fallback;
  return t;
}

export function buildSpans(events) {
  const evs = Array.isArray(events) ? events : [];
  const norm = [];
  let last = 0;
  let hasLast = false;
  for (const e of evs) {
    const t = normTime(e, hasLast ? last : 0);
    last = t;
    hasLast = true;
    norm.push({ e, t });
  }

  const spans = [];
  if (norm.length === 0) {
    spans.push({ kind: 'intent', name: 'intent', startMs: 0, endMs: 0, open: false });
    return spans;
  }
  const firstT = norm[0].t;
  const lastT = norm[norm.length - 1].t;
  spans.push({ kind: 'intent', name: 'intent', startMs: firstT, endMs: lastT, open: false });

  const openStages = [];
  const openUnits = [];
  const openAgents = [];
  let stage = null;

  for (const { e, t } of norm) {
    const f = e?.fields ?? {};
    const ev = String(e?.event ?? '').toUpperCase();

    if (ev === 'STAGE_STARTED' && f.Stage) {
      stage = f.Stage;
      const sp = { kind: 'stage', name: f.Stage, startMs: t, endMs: null, open: true, stage: f.Stage };
      spans.push(sp);
      openStages.push(sp);
    } else if (e?.category === 'stage' && f.Stage && ev !== 'STAGE_COMPLETED' && ev !== 'STAGE_STARTED') {
      if (stage !== f.Stage) {
        stage = f.Stage;
        const sp = { kind: 'stage', name: f.Stage, startMs: t, endMs: null, open: true, stage: f.Stage };
        spans.push(sp);
        openStages.push(sp);
      }
    }

    if (ev === 'STAGE_COMPLETED' && f.Stage) {
      // close stage spans
      for (let i = openStages.length - 1; i >= 0; i--) {
        if (openStages[i].name === f.Stage) {
          openStages[i].endMs = t;
          openStages[i].open = false;
          openStages.splice(i, 1);
          break;
        }
      }
      // close agent spans in that stage
      for (let i = openAgents.length - 1; i >= 0; i--) {
        if (openAgents[i].stage === f.Stage) {
          openAgents[i].endMs = t;
          openAgents[i].open = false;
          openAgents.splice(i, 1);
        }
      }
    }

    const unitField = f.Unit ?? f.unit;
    if (ev === 'UNIT_STARTED' && unitField) {
      const sp = { kind: 'unit', name: unitField, startMs: t, endMs: null, open: true, stage };
      spans.push(sp);
      openUnits.push(sp);
    }
    if (ev === 'UNIT_COMPLETED' && unitField) {
      for (let i = openUnits.length - 1; i >= 0; i--) {
        if (openUnits[i].name === unitField) {
          openUnits[i].endMs = t;
          openUnits[i].open = false;
          openUnits.splice(i, 1);
          break;
        }
      }
    }

    const agent = f['Agent Type'];
    if (agent && agent !== 'unknown') {
      if (ev === 'SUBAGENT_DISPATCHED') {
        // replace older open dispatches of same agent+stage
        for (let i = openAgents.length - 1; i >= 0; i--) {
          if (openAgents[i].agent === agent && openAgents[i].stage === stage) {
            openAgents[i].endMs = t;
            openAgents[i].open = false;
            openAgents.splice(i, 1);
          }
        }
        const sp = { kind: 'agent', name: agent, agent, stage, startMs: t, endMs: null, open: true };
        spans.push(sp);
        openAgents.push(sp);
      } else if (ev === 'SUBAGENT_COMPLETED') {
        for (let i = 0; i < openAgents.length; i++) {
          if (openAgents[i].agent === agent) {
            openAgents[i].endMs = t;
            openAgents[i].open = false;
            openAgents.splice(i, 1);
            break;
          }
        }
      }
    }

    if (e?.category === 'stage' && f.Stage) stage = f.Stage;
  }

  for (const s of [...openStages, ...openUnits, ...openAgents]) {
    s.endMs = lastT;
    // open stays true
  }
  return spans;
}

export function timeShare(span) {
  if (!span) return [];
  const len = Math.max(0, (span.endMs ?? 0) - (span.startMs ?? 0));
  return [{ label: 'elapsed', ms: len }];
}

export function stateAt(eventsOrSpans, t) {
  let time = t;
  const arr = Array.isArray(eventsOrSpans) ? eventsOrSpans : [];
  if (typeof time !== 'number') {
    if (typeof eventsOrSpans === 'number') {
      time = eventsOrSpans;
    } else {
      time = Date.now();
    }
  }
  const res = {};
  const isEvents = arr.length > 0 && arr[0] && Object.prototype.hasOwnProperty.call(arr[0], 'event');
  if (isEvents) {
    const started = new Set();
    const completed = new Set();
    for (const e of arr) {
      const et = typeof e?.timeMs === 'number' && !Number.isNaN(e.timeMs) ? e.timeMs : e?.timestamp ? Date.parse(e.timestamp) : 0;
      if (Number.isNaN(et) || et > time) continue;
      const f = e?.fields ?? {};
      const stage = f.Stage;
      if (!stage) continue;
      const ev = String(e?.event ?? '').toUpperCase();
      if (ev === 'STAGE_STARTED' || (e?.category === 'stage' && ev !== 'STAGE_COMPLETED')) {
        started.add(stage);
      }
      if (ev === 'STAGE_COMPLETED') completed.add(stage);
    }
    for (const s of started) res[s] = completed.has(s) ? 'done' : 'in-progress';
  } else {
    for (const s of arr) {
      if (!s || s.kind !== 'stage') continue;
      if (time < s.startMs) res[s.name] = 'not-started';
      else if (time >= s.endMs) res[s.name] = 'done';
      else res[s.name] = 'in-progress';
    }
  }
  return res;
}
