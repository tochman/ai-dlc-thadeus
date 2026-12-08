// Parses audit/*.md shards: `## Title` blocks of `**Key**: value` lines separated
// by `---`. Every block with a title or a field is kept, whatever its event type.

const FIELD = /^\*\*(.+?)\*\*:\s?(.*)$/;
const TITLE = /^##\s+(.+?)\s*$/;

export const NOISY_EVENTS = new Set(['GUARD_DISABLED', 'SENSOR_PASSED', 'SENSOR_FIRED', 'GUARD_STOOD_ASIDE']);

function parseBlock(block, source) {
  let title = null;
  const fields = {};
  let lastKey = null;
  for (const raw of block.split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m;
    if ((m = TITLE.exec(line))) {
      title = m[1];
      lastKey = null;
    } else if ((m = FIELD.exec(line))) {
      lastKey = m[1];
      fields[lastKey] = m[2];
    } else if (lastKey && line.trim() !== '') {
      fields[lastKey] += `\n${line}`; // continuation of a multi-line value
    }
  }
  if (!title && Object.keys(fields).length === 0) return null;
  const { Timestamp: timestamp = null, Event: event = null, ...rest } = fields;
  // US-0429 FR2.1: a copy, so the values are not slices of the shard text: cached events kept every whole shard alive
  // (32 MB in the main process on this repository's own history)
  return structuredClone({ timestamp, event, title, fields: rest, source });
}

const SEP = /^---\s*$/m;
const SEP_ALL = /^---\s*$/gm;

function parseBlocks(text, source, start) {
  return String(text ?? '')
    .split(SEP)
    .map((block) => parseBlock(block, source))
    .filter(Boolean)
    .map((e, i) => ({ ...e, index: start + i, key: `${source}#${start + i}` }));
}

/** Each kept block gets `index` (file order) and a stable `key` `<source>#<index>`; shards only grow at the end. */
export function parseAudit(text, source) {
  return parseBlocks(text, source, 0);
}

/**
 * US-0428: splits `text` at the start of its last `---` line: `head` holds only finished blocks, `tail` the rest that
 * may still grow. parseAuditFrom(head, s, 0) followed by parseAuditFrom(tail, s, n) equals parseAudit(text, s).
 */
export function splitFinished(text) {
  let cut = 0;
  for (const m of text.matchAll(SEP_ALL)) cut = m.index;
  return { head: text.slice(0, cut), tail: text.slice(cut) };
}

/** parseAudit for a piece of a shard whose first kept block has index `start`. */
export const parseAuditFrom = parseBlocks;

/** Parsed time per event; one without a valid timestamp inherits its predecessor's in the same file. */
function withTimes(events) {
  let prev = -Infinity;
  return events.map((e) => {
    const t = Date.parse(e.timestamp ?? '');
    if (!Number.isNaN(t)) prev = t;
    return { ...e, timeMs: prev };
  });
}

const bySource = (a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0);

/** Merges already parsed shards (parseAudit's output, one list per shard) into one timeline. */
export function mergeParsed(lists) {
  return lists
    .flatMap((events) => withTimes(events))
    .sort((a, b) => a.timeMs - b.timeMs || bySource(a, b) || a.index - b.index)
    .map((e, seq) => ({ ...e, seq }));
}

/** Merges shards ({source, text}) into one timeline, by parsed time, then source, then block index. */
export function mergeAudits(files) {
  return mergeParsed(files.map((f) => parseAudit(f.text, f.source)));
}

export function categoryOf(event, title = null) {
  const e = String(event ?? '').toUpperCase();
  if (!e && String(title ?? '').toLowerCase() === 'harness switched') return 'stage';
  if (e.includes('ERROR') || e.endsWith('_FAILED')) return 'error';
  if (e.startsWith('GATE_') || e.includes('APPROV')) return 'gate';
  if (e.startsWith('SUBAGENT_')) return 'subagent';
  if (e.startsWith('UNIT_')) return 'unit';
  if (e.startsWith('GUARD_') || e.startsWith('SENSOR_')) return 'guard';
  if (e.startsWith('HUMAN_') || e.startsWith('QUESTION_') || e.startsWith('DECISION_')) return 'human';
  if (e.startsWith('STAGE_') || e.startsWith('PHASE_') || e.startsWith('WORKFLOW_') || e === 'HARNESS_SWITCHED') return 'stage';
  return 'other';
}
