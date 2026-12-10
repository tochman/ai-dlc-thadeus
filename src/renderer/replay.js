// US-0308 FR1.2, FR1.3, FR2-FR5: pure helpers for the Bridge replay. No React.

const MARKER_KINDS = ['stage', 'gate', 'question', 'park'];
const holds = (s, t) => s.startMs <= t && (t < s.endMs || s.open);

/** US-0308 FR1.2: the spans started by `t`, each ended at `t` at the latest; one still running at `t` is open. */
export function clipSpans(spans, t) {
  return (Array.isArray(spans) ? spans : []).filter((s) => s && s.startMs <= t).map((s) => (s.open || s.endMs > t ? { ...s, endMs: t, open: true } : s));
}

/** US-0308 FR4: stage starts, gates, questions and parks, in time order. US-1505 FR4.3: and each commit at its time. */
export function markersOf(spans, commits = []) {
  const fromCommits = (Array.isArray(commits) ? commits : [])
    .filter((c) => Number.isFinite(c?.time))
    .map((c) => ({ t: c.time, kind: 'commit', name: c.subject }));
  return (Array.isArray(spans) ? spans : [])
    .filter((s) => s && MARKER_KINDS.includes(s.kind))
    .map((s) => ({ t: s.startMs, kind: s.kind, name: s.name }))
    .concat(fromCommits)
    .sort((a, b) => a.t - b.t);
}

/** US-0308 FR4: the next marker after `t` (dir > 0) or the previous one before it, else null. */
export function stepMarker(markers, t, dir) {
  if (dir > 0) return markers.find((m) => m.t > t) ?? null;
  return markers.findLast((m) => m.t < t) ?? null;
}

/** US-0308 FR2, FR3: move the playhead by `dtMs` at `speed`; landing in an idle gap jumps to its end. */
export function advance(t, dtMs, speed, gaps, end) {
  let next = t + dtMs * speed;
  let skippedMs = 0;
  for (const g of gaps) {
    if (next > g.start && next < g.end) {
      skippedMs += g.end - g.start;
      next = g.end;
    }
  }
  return { t: Math.min(next, end), skippedMs };
}

const parseOptions = (raw) => {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

/** US-0308 FR5: the question waiting at `t`, with its text, options and the reply the log holds (null when none). */
export function questionAt(events, spans, t) {
  const q = (Array.isArray(spans) ? spans : []).findLast((s) => s?.kind === 'question' && holds(s, t));
  if (!q) return null;
  const evs = Array.isArray(events) ? events : [];
  const idOf = (e) => e?.fields?.['Question Id'];
  const ev = (e) => String(e?.event ?? '').toUpperCase();
  const asked = evs.find((e) => e?.key === q.eventKey) ?? evs.find((e) => ev(e).startsWith('QUESTION_') && idOf(e) === q.name);
  const replied = evs.find((e) => ['QUESTION_REPLIED', 'QUESTION_ANSWERED'].includes(ev(e)) && idOf(e) === q.name);
  const a = asked?.fields ?? {};
  const r = replied?.fields ?? {};
  return {
    id: q.name,
    text: a.Question ?? r.Question ?? null,
    options: parseOptions(a.Options ?? r.Options),
    reply: r.Reply ?? null
  };
}

/** US-0308 FR1.3: the stage in progress at `t` (the latest started), or null. */
export function currentStage(spans, t) {
  const s = (Array.isArray(spans) ? spans : []).filter((x) => x?.kind === 'stage' && holds(x, t)).sort((a, b) => a.startMs - b.startMs);
  return s.length ? s[s.length - 1].name : null;
}
