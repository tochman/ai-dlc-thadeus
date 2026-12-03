// US-1306 FR3–FR6: the AI share rules. Pure functions without Node imports, so the renderer rolls the cached PR results
// up to stories, epics, releases, weeks and tools with the feature docs it already holds (as storyCost.js does).
import { isoWeek } from './velocity.js';

/** FR6.3: harnesses whose writes are not read yet; they show as such, never as hand. */
export const NOT_READ_YET = ['codex', 'kiro'];
const DAY_MS = 24 * 3600 * 1000;

/**
 * FR4: one changed file's class from the agent writes to it in the span and its text in the merge commit. No write is
 * hand; the last write's whole text equal to the merged text, or its non-empty edit text still in it, is agent;
 * anything else (changed after, or the file gone) is mixed.
 */
export function classifyFile(writes, blob) {
  if (!writes.length) return 'hand';
  const last = writes.reduce((a, b) => (b.atMs >= a.atMs ? b : a));
  if (typeof blob !== 'string') return 'mixed';
  if (last.content === blob) return 'agent';
  return typeof last.newString === 'string' && last.newString !== '' && blob.includes(last.newString) ? 'agent' : 'mixed';
}

/**
 * FR3.1, AC1.2.5: the span a PR was worked in, from the earliest intent start (of the intents delivering its story)
 * before the merge, else 24 hours before it. Always an estimate: the branch's own commits are gone once merged.
 */
export function spanOf(mergedAt, starts = []) {
  const before = starts.filter((s) => Number.isFinite(s) && s < mergedAt);
  return before.length
    ? { fromMs: Math.min(...before), toMs: mergedAt, estimate: true, basis: 'intent' }
    : { fromMs: mergedAt - DAY_MS, toMs: mergedAt, estimate: true, basis: '24h' };
}

/**
 * FR4, FR5: one PR's lines as agent, hand and mixed, with the agent lines by `harness|model` of the last write. No
 * session overlapping the span, or no blobs (a failed git read), is "no evidence" and counts no lines at all.
 */
export function prShare(pr, sessions, blobs, span) {
  const inSpan = sessions.filter((s) => s.firstMs <= span.toMs && s.lastMs >= span.fromMs);
  const out = { sha: pr.sha, pr: pr.pr, story: pr.story, mergedAt: pr.mergedAt, subject: pr.subject, evidence: false, estimate: span.estimate };
  Object.assign(out, { basis: span.basis, agent: 0, hand: 0, mixed: 0, byTool: {} });
  if (!inSpan.length || !blobs) return out;
  out.evidence = true;
  const writes = inSpan.flatMap((s) => s.writes).filter((x) => x.atMs >= span.fromMs && x.atMs <= span.toMs);
  for (const f of pr.files) {
    const mine = writes.filter((x) => x.path === f.path);
    const cls = classifyFile(mine, blobs.get(`${pr.sha}:${f.path}`));
    out[cls] += f.lines;
    if (cls !== 'agent') continue;
    const last = mine.reduce((a, b) => (b.atMs >= a.atMs ? b : a));
    const key = `${last.harness}|${last.model}`;
    out.byTool[key] = (out.byTool[key] ?? 0) + f.lines;
  }
  return out;
}

const empty = () => ({ agent: 0, hand: 0, mixed: 0, prs: 0, noEvidence: 0, withAgent: 0, list: [] });

function add(acc, p) {
  acc.prs += 1;
  acc.list.push(p);
  if (!p.evidence) {
    acc.noEvidence += 1;
    return;
  }
  acc.agent += p.agent;
  acc.hand += p.hand;
  acc.mixed += p.mixed;
  if (p.agent + p.mixed > 0) acc.withAgent += 1;
}

/** FR5.2: shares only over the PRs with evidence; null when there is nothing to divide. */
function close(acc) {
  const lines = acc.agent + acc.hand + acc.mixed;
  const counted = acc.prs - acc.noEvidence;
  const list = [...acc.list].sort((a, b) => b.mergedAt - a.mergedAt);
  return { ...acc, list, share: lines > 0 ? acc.agent / lines : counted > 0 ? 0 : null, prShare: counted > 0 ? acc.withAgent / counted : null };
}

/**
 * FR5.2, FR6: the cached PR results summed per story, per epic and release over their stories, per ISO week, and in
 * total; `tools` are the agent lines by harness and model, most first, then the harnesses not read yet.
 * @param {{prs?: object[], epics?: object[], releases?: object[]}} input epics and releases as storyCost.rollUp takes them
 */
export function rollUp({ prs = [], epics = [], releases = [] }) {
  const stories = new Map();
  const weeks = new Map();
  const total = empty();
  const tools = new Map();
  for (const p of prs) {
    add(total, p);
    const week = isoWeek(p.mergedAt);
    if (!weeks.has(week)) weeks.set(week, empty());
    add(weeks.get(week), p);
    if (p.story) {
      if (!stories.has(p.story)) stories.set(p.story, empty());
      add(stories.get(p.story), p);
    }
    for (const [key, lines] of Object.entries(p.evidence ? (p.byTool ?? {}) : {})) tools.set(key, (tools.get(key) ?? 0) + lines);
  }
  const group = (ids) => {
    const found = ids.filter((id) => stories.has(id));
    if (!found.length) return null;
    const acc = empty();
    for (const id of found) for (const p of stories.get(id).list) add(acc, p);
    return close(acc);
  };
  const named = (list, key, idsOf) => Object.fromEntries(list.map((x) => [x[key], group(idsOf(x))]).filter(([, fig]) => fig));
  return {
    stories: Object.fromEntries([...stories].map(([id, acc]) => [id, close(acc)])),
    epics: named(epics, 'id', (e) => (e.parsed?.stories ?? []).map((s) => s.id)),
    releases: named(releases, 'version', (r) => r.stories.map(({ story }) => story.id)),
    weeks: [...weeks].sort(([a], [b]) => a.localeCompare(b)).map(([week, acc]) => ({ week, ...close(acc) })),
    tools: [
      ...[...tools]
        .sort((a, b) => b[1] - a[1])
        .map(([key, lines]) => {
          const [harness, ...model] = key.split('|');
          return { harness, model: model.join('|'), lines };
        }),
      ...NOT_READ_YET.map((harness) => ({ harness, notReadYet: true }))
    ],
    total: close(total)
  };
}
