// US-1502 FR1–FR6: the kind of each journal turn (aidlc, speckit or free), its reference and the rule that decided it.
// Pure: reads no files, clocks or network (FR1.2). The caller gathers everything into `context`.

/** US-1502 FR1.1: the rules, in the order they are tried. */
export const TURN_RULES = ['command', 'audit', 'shard', 'carry', 'free'];

const ASKING = new Set(['question', 'elicitation']);

/** Groups lines into turns in one pass, in the order the turns first appear; lines without a turn are skipped. */
function groupTurns(lines) {
  const byTurn = new Map();
  for (const line of lines) {
    if (line?.turn == null) continue;
    const t = byTurn.get(line.turn);
    if (t) t.push(line);
    else byTurn.set(line.turn, [line]);
  }
  return [...byTurn].map(([turn, ls]) => ({ turn, lines: ls }));
}

// US-1502 FR2: a leading /aidlc or /speckit- command decides the kind; speckit before aidlc does not matter, they never overlap.
function byCommand({ lines }, ctx) {
  const command = lines[0].command;
  if (typeof command !== 'string') return null;
  if (command.startsWith('/speckit-')) return { kind: 'speckit', ref: ctx.activeFeature ?? null };
  if (command.startsWith('/aidlc')) return { kind: 'aidlc', ref: ctx.activeIntent ?? null };
  return null;
}

// US-1502 FR3: an audit HUMAN_TURN/HOST_TURN of the same session, timed inside the turn's window.
// `audits` is this session's audit turns sorted by time (NFR2): a binary search finds the first at or after the window start.
function byAudit({ lines }, _ctx, _prev, audits) {
  const from = lines[0].atMs;
  let lo = 0;
  let hi = audits.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (audits[mid].atMs < from) lo = mid + 1;
    else hi = mid;
  }
  const hit = audits[lo];
  return hit && hit.atMs <= lines.at(-1).atMs ? { kind: 'aidlc', ref: hit.intent ?? null } : null;
}

// US-1502 FR4: this clone's audit shard grew between the turn's start and end edges.
function byShard({ lines }, ctx) {
  const start = lines[0].shard;
  const end = lines.at(-1).shard;
  return Number.isFinite(start) && Number.isFinite(end) && end > start ? { kind: 'aidlc', ref: ctx.shardIntent ?? null } : null;
}

// US-1502 FR5: a turn without a command after a non-free turn that ended asking keeps that turn's kind and reference.
function byCarry({ lines }, _ctx, prev) {
  if (!prev || prev.result.kind === 'free' || lines[0].command) return null;
  return prev.lines.some((l) => l.name === 'waiting' && ASKING.has(l.reason)) ? { kind: prev.result.kind, ref: prev.result.ref } : null;
}

const RULES = [
  ['command', byCommand],
  ['audit', byAudit],
  ['shard', byShard],
  ['carry', byCarry]
];

/**
 * US-1502 FR1–FR6: classify one session's journal lines, one entry per turn.
 * @param {object[]} lines journal lines of one session
 * @param {{sessionId?: string, activeIntent?: string, activeFeature?: string, auditTurns?: {session: string, atMs: number, intent: string}[], shardIntent?: string}} context
 * @returns {{turn: number, kind: 'aidlc'|'speckit'|'free', ref: string|null, rule: string}[]}
 */
export function classifyTurns(lines, context = {}) {
  const audits = (context.auditTurns ?? []).filter((a) => a.session === context.sessionId && Number.isFinite(a.atMs)).sort((a, b) => a.atMs - b.atMs);
  const out = [];
  let prev = null;
  for (const t of groupTurns(lines ?? [])) {
    let result = { kind: 'free', ref: null, rule: 'free' }; // FR6
    for (const [rule, match] of RULES) {
      const hit = match(t, context, prev, audits);
      if (hit) {
        result = { ...hit, rule };
        break;
      }
    }
    out.push({ turn: t.turn, ...result });
    prev = { lines: t.lines, result };
  }
  return out;
}
