// US-0307 FR1: folds time-ordered audit events into gate, review and jump groups. Pure, one pass, no input mutation.

/** US-0307 FR3.3: the Timeline lenses, saved as the `timelineLens` setting; 'timeline' is the default. */
export const TIMELINE_LENSES = ['compact', 'timeline', 'full'];

const QUESTIONS = new Set(['QUESTION_ASKED', 'QUESTION_ANSWERED', 'QUESTION_REPLIED']);
const GATE_ENDS = { GATE_APPROVED: 'approved', GATE_REJECTED: 'rejected' };
const REVIEWS = new Set(['REVIEW_REQUESTED', 'REVIEW_COMPLETED']);

/** FR1.4: the number of entries in `Invalidated Downstream Artifacts`; 0 when missing or unreadable. */
function countInvalidated(raw) {
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.length : 0;
  } catch {
    return 0; // missing or not JSON: the summary still shows, with 0
  }
}

/**
 * US-0307 FR1.1–FR1.5: the groups among `events` (oldest first), each `{kind, stage, events, startMs, endMs, summary}`,
 * in the order of their first event. Events that fit no group are left out; the caller shows them on their own.
 * @param {Array<{key: string, event?: string, fields: object, timeMs: number}>} events
 */
export function groupEvents(events) {
  const groups = [];
  const gates = new Map(); // stage → open gate group
  const reviews = new Map(); // `stage|unit` → open review group
  let jump = null;

  const start = (kind, stage, e, summary) => {
    const g = { kind, stage, events: [e], startMs: e.timeMs, endMs: e.timeMs, summary };
    groups.push(g);
    return g;
  };
  const add = (g, e) => {
    g.events.push(e);
    g.endMs = e.timeMs;
  };
  const closeReviews = (stage) => {
    for (const k of reviews.keys()) if (k.startsWith(`${stage}|`)) reviews.delete(k);
  };

  for (const e of events) {
    const stage = e.fields?.Stage;
    if (jump && e.timeMs === jump.startMs && e.event !== 'STAGE_JUMPED') {
      add(jump, e); // FR1.4: set off by the jump, same timestamp
      continue;
    }
    jump = null;
    if (e.event === 'STAGE_JUMPED') {
      const f = e.fields ?? {};
      const summary = { direction: f.Direction, source: f.Source, target: f.Target, invalidated: countInvalidated(f['Invalidated Downstream Artifacts']) };
      jump = start('jump', f.Target, e, summary);
    } else if (e.event === 'STAGE_AWAITING_APPROVAL' && stage) {
      // ponytail: a second wait while one is open starts a new gate and the first stays open; merge them if that shows up.
      gates.set(stage, start('gate', stage, e, { stage, waitMs: 0, outcome: 'open' }));
      closeReviews(stage);
    } else if (GATE_ENDS[e.event] && stage) {
      closeReviews(stage); // FR1.3: a gate splits review runs
      const g = gates.get(stage);
      if (!g) continue;
      add(g, e);
      g.summary.outcome = GATE_ENDS[e.event];
      gates.delete(stage);
    } else if (QUESTIONS.has(e.event) && gates.has(stage)) {
      add(gates.get(stage), e); // A1
    } else if (REVIEWS.has(e.event) && stage) {
      const unit = e.fields.Unit;
      const k = `${stage}|${unit ?? ''}`;
      let g = reviews.get(k);
      if (g) add(g, e);
      else reviews.set(k, (g = start('review', stage, e, { stage, ...(unit ? { unit } : {}), verdicts: [] })));
      if (e.event === 'REVIEW_COMPLETED' && e.fields.Verdict) g.summary.verdicts.push(e.fields.Verdict);
    }
  }
  for (const g of groups) if (g.kind === 'gate') g.summary.waitMs = g.endMs - g.startMs;
  return groups;
}
