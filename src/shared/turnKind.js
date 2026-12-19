// US-1502 FR1–FR6: the kind of each journal turn (aidlc, speckit or free), its reference and the rule that decided it.
// Pure: reads no files, clocks or network (FR1.2). The caller gathers everything into `context`.

/** US-1502 FR1.1, US-1508 FR2.1: the rules, in the order they are tried. US-0098 FR1.3, ADR-002: no clone-wide shard rule. */
export const TURN_RULES = ['command', 'audit', 'carry', 'session', 'free'];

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
  return hit && hit.atMs <= lines.at(-1).atMs ? { kind: 'aidlc', ref: hit.intent ?? null, sub: subOf(hit.stage) } : null;
}

// US-0089 AC1, AC2: the stages that are not planning: setup, building and running. Any other known stage is planning.
const BUILD_STAGES = new Set([
  'workspace-scaffold',
  'workspace-detection',
  'state-init',
  'code-generation',
  'build-and-test',
  'ci-pipeline',
  'deployment-pipeline',
  'environment-provisioning',
  'deployment-execution',
  'observability-setup',
  'incident-response',
  'performance-validation',
  'feedback-optimization'
]);

/** US-0089 AC1, AC2: `'stories'` for user-stories, `'planning'` for another known non-build stage, else null. */
export function subOf(stage) {
  if (typeof stage !== 'string' || !stage) return null;
  if (stage === 'user-stories') return 'stories';
  return BUILD_STAGES.has(stage) ? null : 'planning';
}

// US-1502 FR5: a turn without a command after a non-free turn that ended asking keeps that turn's kind and reference.
function byCarry({ lines }, _ctx, prev) {
  if (!prev || prev.result.kind === 'free' || lines[0].command) return null;
  return prev.lines.some((l) => l.name === 'waiting' && ASKING.has(l.reason)) ? { kind: prev.result.kind, ref: prev.result.ref } : null;
}

// US-0098 FR1.4: the folders each framework writes its own record to; a turn writing one is that framework's work.
// ponytail: the default record folders only; a project that moved them is not followed.
const FRAMEWORK_DIRS = { aidlc: ['aidlc/'], speckit: ['specs/', '.specify/'] };
const pathsOf = (l) => [l.path, ...(Array.isArray(l.paths) ? l.paths : [])].filter((p) => typeof p === 'string');

// US-1508 FR2.1, US-0098 FR1.4: a framework run carries forward only, and only while it lasts: a turn the earlier rules
// leave undecided, right after a framework turn, keeps its kind when it wrote that framework's record. A turn without
// such work is free and ends the run; turns before the command are never reached.
function bySession({ lines }, _ctx, prev) {
  if (!prev || prev.result.kind === 'free' || lines[0].command) return null;
  const dirs = FRAMEWORK_DIRS[prev.result.kind] ?? [];
  const works = lines.some((l) => pathsOf(l).some((p) => dirs.some((d) => p.startsWith(d))));
  return works ? { kind: prev.result.kind, ref: prev.result.ref } : null;
}

const RULES = [
  ['command', byCommand],
  ['audit', byAudit],
  ['carry', byCarry],
  ['session', bySession]
];

/**
 * US-1502 FR1–FR6, US-1508 FR2: classify one session's journal lines, one entry per turn.
 * @param {object[]} lines journal lines of one session
 * US-0089 AC1, AC2: `sub` is subOf(the audit turn's stage) for a turn the audit rule decides, else null.
 * @param {{sessionId?: string, activeIntent?: string, activeFeature?: string, auditTurns?: {session: string, atMs: number, intent: string, stage?: string|null}[]}} context
 * @returns {{turn: number, kind: 'aidlc'|'speckit'|'free', ref: string|null, rule: string, sub: 'planning'|'stories'|null}[]}
 */
export function classifyTurns(lines, context = {}) {
  const audits = (context.auditTurns ?? []).filter((a) => a.session === context.sessionId && Number.isFinite(a.atMs)).sort((a, b) => a.atMs - b.atMs);
  const turns = groupTurns(lines ?? []);
  const out = [];
  let prev = null;
  for (const t of turns) {
    let result = { kind: 'free', ref: null, rule: 'free', sub: null }; // FR6
    for (const [rule, match] of RULES) {
      const hit = match(t, context, prev, audits);
      if (hit) {
        result = { ...hit, rule, sub: hit.sub ?? null }; // US-0089: only an audit hit knows its stage
        break;
      }
    }
    out.push({ turn: t.turn, ...result });
    prev = { lines: t.lines, result };
  }
  return out;
}
