// US-1505 FR1, FR2.2, NFR3, NFR4: one free session's journal lines (US-1501) as spans of the same shape as buildSpans:
// `turn`, `tool`, `agent` and `wait-permission`. Only whitelisted journal fields reach a span; no prompt or tool text.
// Pure module: no fs, no Electron. One pass over the lines plus one over the tool calls, so a 5 MB journal stays fast.

const TURN_END = new Set(['stop', 'idle', 'error']);
/** US-1505 FR1.3: calls shorter than this merge with the call before them. */
export const MERGE_MS = 500;

/** US-1505 FR1.5: a journal object (or its JSON text) with a name and a time, else null. */
function parse(raw) {
  let l = raw;
  if (typeof l === 'string') {
    try {
      l = JSON.parse(l);
    } catch {
      return null;
    }
  }
  return l && typeof l === 'object' && !Array.isArray(l) && typeof l.name === 'string' && Number.isFinite(l.atMs) ? l : null;
}

/**
 * US-1505 FR1, FR2.2: `{spans, skipped}` for one session's lines. Spans are ordered by start, then line order; `skipped`
 * counts malformed lines and ends with no matching start (FR1.5). Turns pair by `turn`, tools by `toolId`, subagents by
 * `agentId` (FR1.1). Consecutive calls of one tool by one agent in one turn, each under MERGE_MS, become one span with
 * `count` and `totalMs` (FR1.3). A wait ends at the next line from the same agent or its tool's end (FR2.2). What has
 * not ended is `open`; it ends at `nowMs` while the last turn runs, else at the last line, and never after its own
 * turn's end (FR1.4).
 */
export function buildJournalSpans(lines, nowMs) {
  const src = Array.isArray(lines) ? lines : [];
  let skipped = 0;
  let seq = 0;
  let lastT = null;
  const out = [];
  const turns = new Map();
  const openTools = new Map();
  const agents = new Map();
  const waits = new Map(); // agent key (null for the main agent) -> open wait
  const waitOfTool = new Map();
  const children = new Set(); // opencode child sessions: their lines carry the child id as `ref`
  const calls = [];
  const add = (span, at = seq++) => {
    out.push({ span, seq: at });
    return span;
  };
  const agentOf = (l) => l.agentId ?? (children.has(l.ref) ? l.ref : null);
  const closeWait = (w, t) => {
    w.endMs = Math.max(w.startMs, t);
    w.open = false;
    if (waits.get(w.agentId) === w) waits.delete(w.agentId);
    if (w.toolId) waitOfTool.delete(w.toolId);
  };

  for (const raw of src) {
    const l = parse(raw);
    if (!l) {
      skipped++;
      continue;
    }
    const t = l.atMs;
    lastT = lastT === null ? t : Math.max(lastT, t);
    const who = agentOf(l);
    const turn = Number.isInteger(l.turn) ? l.turn : null;
    const sameAgentWait = waits.get(who);
    if (sameAgentWait) closeWait(sameAgentWait, t);
    if (turn !== null && !turns.has(turn)) turns.set(turn, add({ kind: 'turn', name: String(turn), turn, startMs: t, endMs: null, open: true }));

    if (l.name === 'toolStart') {
      if (!l.toolId || !l.tool) skipped++;
      else {
        const call = { tool: l.tool, toolId: l.toolId, agentId: who, turn, startMs: t, endMs: null, seq: seq++ };
        openTools.set(l.toolId, call);
        calls.push(call);
      }
    } else if (l.name === 'toolEnd') {
      const call = openTools.get(l.toolId);
      if (!call || t < call.startMs) skipped++;
      else {
        call.endMs = t;
        openTools.delete(l.toolId);
        const w = waitOfTool.get(l.toolId);
        if (w) closeWait(w, t);
      }
    } else if (l.name === 'agentStart') {
      if (!l.agentId) skipped++;
      else {
        const type = l.agentType ?? null;
        agents.set(l.agentId, add({ kind: 'agent', name: type ?? 'agent', agent: type, agentId: l.agentId, turn, startMs: t, endMs: null, open: true }));
        children.add(l.agentId);
      }
    } else if (l.name === 'agentEnd') {
      const a = agents.get(l.agentId);
      if (!a || !a.open) skipped++;
      else {
        a.endMs = t;
        a.open = false;
      }
    } else if (l.name === 'waiting' && l.reason === 'permission') {
      const tool = openTools.get(l.toolId)?.tool ?? null;
      const w = add({
        kind: 'wait-permission',
        name: tool ?? 'permission',
        tool,
        toolId: l.toolId ?? null,
        agentId: who,
        turn,
        startMs: t,
        endMs: null,
        open: true
      });
      waits.set(who, w);
      if (w.toolId) waitOfTool.set(w.toolId, w);
    } else if (TURN_END.has(l.name) && turn !== null) {
      const ts = turns.get(turn);
      if (ts.open) {
        ts.endMs = t;
        ts.open = false;
      }
    }
  }

  // US-1505 FR1.3: merge per agent; a merged span stays mergeable, a long or open call ends the run.
  const prevBy = new Map();
  for (const c of calls) {
    const dur = c.endMs === null ? null : c.endMs - c.startMs;
    const short = dur !== null && dur < MERGE_MS;
    const p = prevBy.get(c.agentId);
    if (short && p?.mergeable && p.span.tool === c.tool && p.span.turn === c.turn) {
      p.span.endMs = Math.max(p.span.endMs, c.endMs);
      p.span.count++;
      p.span.totalMs += dur;
      continue;
    }
    const span = add(
      {
        kind: 'tool',
        name: c.tool,
        tool: c.tool,
        toolId: c.toolId,
        agentId: c.agentId,
        turn: c.turn,
        startMs: c.startMs,
        endMs: c.endMs,
        open: dur === null,
        count: 1,
        totalMs: dur ?? 0
      },
      c.seq
    );
    prevBy.set(c.agentId, { span, mergeable: short });
  }

  // US-1505 FR1.4: running while the last turn has not ended.
  const lastTurn = [...turns.values()].at(-1);
  const openEnd = Number.isFinite(nowMs) && lastTurn?.open ? nowMs : lastT;
  for (const { span } of out) {
    if (!span.open) continue;
    const own = span.kind === 'turn' ? null : turns.get(span.turn);
    span.endMs = Math.max(span.startMs, own && !own.open ? Math.min(own.endMs, openEnd) : openEnd);
    if (span.kind === 'tool') span.totalMs = span.endMs - span.startMs;
  }
  out.sort((a, b) => a.span.startMs - b.span.startMs || a.seq - b.seq);
  return { spans: out.map((o) => o.span), skipped };
}
