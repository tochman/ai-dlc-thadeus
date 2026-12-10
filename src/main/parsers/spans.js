// US-0304 FR1: turn an intent's audit events into spans (intent, stage, unit, agent) with start/end times.
// US-0309 FR1-FR4: adds gate, question and park spans, stage attempts, a working/waiting/parked timeShare and stateAt over attempts.
// US-0310 FR1, FR5: adds phase spans and an eventKey (the opening event's key) on every span.
// Pure module: no fs, no Electron (US-0309 NFR3).

// US-0309 NFR2: an event's time, or the fallback when it has none (timeMs may be -Infinity or NaN).
function normTime(e, fallback) {
  if (Number.isFinite(e?.timeMs)) return e.timeMs;
  const p = e?.timestamp ? Date.parse(e.timestamp) : NaN;
  return Number.isFinite(p) ? p : fallback;
}

export function buildSpans(events) {
  const evs = Array.isArray(events) ? events : [];
  const norm = [];
  // Untimed blocks take the previous event's time; leading ones take the first real time.
  let last = evs.reduce((f, e) => (Number.isFinite(f) ? f : normTime(e, NaN)), NaN);
  if (!Number.isFinite(last)) last = 0;
  for (const e of evs) {
    last = normTime(e, last);
    norm.push({ e, t: last });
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
  const openGates = [];
  const openQuestions = [];
  const openParks = [];
  const gateOf = new Map(); // gate span -> the stage span it waits in (US-0309 FR1.1)
  let stage = null;

  const openSpan = (list, sp) => {
    spans.push(sp);
    list.push(sp);
    return sp;
  };
  const closeAt = (list, i, t) => {
    if (i < 0) return;
    list[i].endMs = t;
    list[i].open = false;
    list.splice(i, 1);
  };
  // US-0309 FR1.4: a stage started again after it closed (a redo or a backward jump) opens its next attempt.
  const attempts = new Map();
  const openStage = (name, t, eventKey) => {
    if (openStages.some((s) => s.name === name)) return;
    const attempt = (attempts.get(name) ?? 0) + 1;
    attempts.set(name, attempt);
    openSpan(openStages, { kind: 'stage', name, startMs: t, endMs: null, open: true, stage: name, attempt, gateWaitMs: 0, eventKey });
  };
  const closeStage = (name, t) => {
    closeAt(
      openStages,
      openStages.findLastIndex((s) => s.name === name),
      t
    );
    for (let i = openAgents.length - 1; i >= 0; i--) if (openAgents[i].stage === name) closeAt(openAgents, i, t);
  };

  // US-0310 FR1: a phase runs from the first to the last event that names it.
  const phases = new Map();

  for (const { e, t } of norm) {
    const f = e?.fields ?? {};
    const ev = String(e?.event ?? '').toUpperCase();
    const eventKey = e?.key;

    if (f.Phase) {
      const p = phases.get(f.Phase);
      if (p) p.endMs = t;
      else {
        const sp = { kind: 'phase', name: f.Phase, startMs: t, endMs: t, open: false, eventKey };
        spans.push(sp);
        phases.set(f.Phase, sp);
      }
    }

    if (ev === 'STAGE_STARTED' && f.Stage) {
      stage = f.Stage;
      openStage(f.Stage, t, eventKey);
    } else if (ev === 'STAGE_JUMPED' && f.Target) {
      if (f.Source) closeStage(f.Source, t);
      stage = f.Target;
      openStage(f.Target, t, eventKey);
    } else if (e?.category === 'stage' && f.Stage && ev !== 'STAGE_COMPLETED' && stage !== f.Stage) {
      // A log without STAGE_STARTED: the first event naming a stage opens it, but never a second attempt.
      stage = f.Stage;
      if (!attempts.has(f.Stage)) openStage(f.Stage, t, eventKey);
    }

    // US-0309 FR1.1: a gate waits from STAGE_AWAITING_APPROVAL to the stage's next approval, rejection or completion.
    if (ev === 'STAGE_AWAITING_APPROVAL' && f.Stage && !openGates.some((g) => g.stage === f.Stage)) {
      const g = openSpan(openGates, { kind: 'gate', name: f.Stage, stage: f.Stage, startMs: t, endMs: null, open: true, eventKey });
      const owner = spans.findLast((s) => s.kind === 'stage' && s.name === f.Stage);
      if (owner) gateOf.set(g, owner);
    } else if ((ev === 'GATE_APPROVED' || ev === 'GATE_REJECTED' || ev === 'STAGE_COMPLETED') && f.Stage) {
      closeAt(
        openGates,
        openGates.findIndex((g) => g.stage === f.Stage),
        t
      );
    }

    // US-0309 FR1.2: a question waits until its answer, paired by Question Id, else by the next answer in the stage.
    const qid = f['Question Id'];
    const qStage = f.Stage ?? stage;
    if ((ev === 'QUESTION_ASKED' || ev === 'QUESTION_SHOWN') && !(qid && openQuestions.some((q) => q.name === qid))) {
      openSpan(openQuestions, { kind: 'question', name: qid ?? 'question', stage: qStage, startMs: t, endMs: null, open: true, eventKey });
    } else if (ev === 'QUESTION_ANSWERED' || ev === 'QUESTION_REPLIED') {
      closeAt(
        openQuestions,
        openQuestions.findIndex((q) => (qid ? q.name === qid : q.stage === qStage)),
        t
      );
    }

    // US-0309 FR1.3: park from WORKFLOW_PARKED to the next WORKFLOW_UNPARKED.
    if (ev === 'WORKFLOW_PARKED' && openParks.length === 0) {
      openSpan(openParks, { kind: 'park', name: 'park', stage: f.Stage ?? stage, startMs: t, endMs: null, open: true, eventKey });
    } else if (ev === 'WORKFLOW_UNPARKED') {
      closeAt(openParks, 0, t);
    }

    if (ev === 'STAGE_COMPLETED' && f.Stage) closeStage(f.Stage, t);

    const unitField = f.Unit ?? f.unit;
    if (ev === 'UNIT_STARTED' && unitField) {
      openSpan(openUnits, { kind: 'unit', name: unitField, startMs: t, endMs: null, open: true, stage, eventKey });
    } else if (ev === 'UNIT_COMPLETED' && unitField) {
      closeAt(
        openUnits,
        openUnits.findLastIndex((u) => u.name === unitField),
        t
      );
    }

    const agent = f['Agent Type'];
    if (agent && agent !== 'unknown') {
      if (ev === 'SUBAGENT_DISPATCHED') {
        // A new dispatch of the same agent in the same stage replaces the older open one.
        for (let i = openAgents.length - 1; i >= 0; i--) if (openAgents[i].agent === agent && openAgents[i].stage === stage) closeAt(openAgents, i, t);
        openSpan(openAgents, { kind: 'agent', name: agent, agent, stage, startMs: t, endMs: null, open: true, eventKey });
      } else if (ev === 'SUBAGENT_COMPLETED') {
        closeAt(
          openAgents,
          openAgents.findIndex((a) => a.agent === agent),
          t
        );
      }
    }

    if (e?.category === 'stage' && f.Stage) stage = f.Stage;
  }

  // US-0309 FR1.5: a span still open ends at the last event and keeps open: true.
  for (const s of [...openStages, ...openUnits, ...openAgents, ...openGates, ...openQuestions, ...openParks]) s.endMs = lastT;
  for (const [g, owner] of gateOf) owner.gateWaitMs += g.endMs - g.startMs;
  return spans;
}

// Sorted, merged [start, end] intervals of the given kinds, clipped to [a, b].
function unionIn(spans, kinds, a, b) {
  const iv = spans
    .filter((s) => kinds.includes(s?.kind))
    .map((s) => [Math.max(a, s.startMs), Math.min(b, s.endMs)])
    .filter(([s, e]) => e > s)
    .sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [s, e] of iv) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}
const total = (iv) => iv.reduce((n, [s, e]) => n + e - s, 0);

// US-0309 FR3: split a span into working, waiting (gates and questions, overlaps counted once) and parked time.
// Park beats waiting; the rest is working. The one-argument call has no waits, so it is all working.
// US-1505 FR4.1: a free session's permission waits (`wait-permission`) count as waiting too.
// ponytail: O(w*p) overlap of the two unions, fine for the handful of waits in one stage.
export function timeShare(span, spans = []) {
  if (!span) return [];
  const a = span.startMs ?? 0;
  const b = span.endMs ?? 0;
  const len = Math.max(0, b - a);
  const waits = unionIn(spans, ['gate', 'question', 'wait-permission'], a, b);
  const parks = unionIn(spans, ['park'], a, b);
  let both = 0;
  for (const [ws, we] of waits) for (const [ps, pe] of parks) both += Math.max(0, Math.min(we, pe) - Math.max(ws, ps));
  const parked = total(parks);
  const waiting = total(waits) - both;
  return [
    { label: 'working', ms: len - waiting - parked },
    { label: 'waiting', ms: waiting },
    { label: 'parked', ms: parked }
  ];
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
    // US-0309 FR4: over all attempts, a span holding t (an open one runs on) wins, else one ended by t.
    const rank = { 'not-started': 0, done: 1, 'in-progress': 2 };
    for (const s of arr) {
      if (!s || s.kind !== 'stage') continue;
      let st = 'not-started';
      if (time >= s.startMs) st = s.open || time < s.endMs ? 'in-progress' : 'done';
      if (!(s.name in res) || rank[st] > rank[res[s.name]]) res[s.name] = st;
    }
  }
  return res;
}
