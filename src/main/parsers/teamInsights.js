// US-1307 FR1–FR3: the team insights. Pure functions without Node imports, so the renderer groups the rows itself (as
// it rolls up the AI share). Nothing is stored: the rows are computed on read from the data the app already reads (FR4).
import { isFinished } from '../../shared/intentArchive.js';
import { rollUp } from './aiShare.js';

/**
 * FR1.1, FR1.2: one row per intent. `perIntent` is loadCrossMachineCost's (machines, rework, byModel, total), `stories`
 * loadDelivered's, `prs` the merged PRs with `author`, `hints` the savings hints. The author is that of the merged PR of
 * the intent's first story (A1); null is "not merged yet".
 */
export function intentRows({ intents = [], perIntent = {}, stories = {}, prs = [], hints = [] }) {
  return intents.map((i) => {
    const c = perIntent[i.dirName];
    const own = stories[i.dirName] ?? [];
    return {
      dirName: i.dirName,
      scope: i.scope ?? null,
      finished: isFinished(i),
      stories: own,
      machines: (c?.machines ?? []).map((m) => m.host),
      author: prs.find((p) => p.story === own[0])?.author ?? null,
      usd: c?.total?.usd ?? 0,
      estimated: c?.total?.estimated === true, // US-0090 AC3: part of the cost is estimated
      reworkUsd: c?.rework?.total?.usd ?? 0,
      models: (c?.byModel ?? []).map((m) => m.name),
      hints: hints.filter((h) => h.intent === i.dirName).length,
      prs: prs.filter((p) => own.includes(p.story))
    };
  });
}

/** FR1.3: a group's figures, the same as the team total's. */
function figures(key, label, rows) {
  const usd = rows.reduce((s, r) => s + r.usd, 0);
  const reworkUsd = rows.reduce((s, r) => s + r.reworkUsd, 0);
  const stories = new Set(rows.flatMap((r) => r.stories)).size;
  const prs = [...new Map(rows.flatMap((r) => r.prs).map((p) => [p.sha, p])).values()];
  return {
    key,
    label,
    intents: rows.length,
    usd,
    estimated: rows.some((r) => r.estimated),
    reworkUsd,
    reworkShare: usd > 0 ? reworkUsd / usd : null,
    stories,
    costPerStory: stories > 0 ? usd / stories : null,
    hints: rows.reduce((s, r) => s + r.hints, 0),
    aiShare: rollUp({ prs }).total.share
  };
}

const byKey = (a, b) => (a.key == null) - (b.key == null) || String(a.label ?? a.key).localeCompare(String(b.label ?? b.key));

/**
 * FR1, FR2.1, FR2.2: the rows grouped `by` team, machine, person or me (`me` is this clone's e-mail). An intent with no
 * machine or no author falls in the `null` group, listed last.
 * ponytail: an intent that ran on two machines counts its whole cost in both groups; split per host if it misleads.
 */
export function groupRows(rows, by, me = null) {
  if (by === 'team') return [figures('team', null, rows)];
  if (by === 'me') {
    const mine = rows.filter((r) => me && r.author?.email === me);
    return mine.length ? [figures(me, mine[0].author.name, mine)] : [];
  }
  const groups = new Map();
  const put = (key, label, row) => {
    if (!groups.has(key)) groups.set(key, { label, rows: [] });
    groups.get(key).rows.push(row);
  };
  for (const r of rows) {
    if (by === 'machine') (r.machines.length ? r.machines : [null]).forEach((h) => put(h, h, r));
    else put(r.author?.email ?? null, r.author?.name ?? null, r);
  }
  return [...groups].map(([key, g]) => figures(key, g.label, g.rows)).sort(byKey);
}

function counts(values) {
  const n = new Map();
  for (const v of values) n.set(v, (n.get(v) ?? 0) + 1);
  return [...n].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * FR3, A3: the models and scopes of the lowest third of finished intents by rework share and by cost per story, with
 * their counts. Below three finished intents there is not enough data. Only practices are returned, never a person.
 */
export function goodPatterns(rows) {
  const done = rows.filter((r) => r.finished && r.usd > 0);
  if (done.length < 3) return { enough: false };
  const third = Math.ceil(done.length / 3);
  const lowest = (score) => [...done].sort((a, b) => score(a) - score(b)).slice(0, third);
  const picked = new Set([...lowest((r) => r.reworkUsd / r.usd), ...lowest((r) => r.usd / Math.max(1, r.stories.length))]);
  return {
    enough: true,
    intents: picked.size,
    models: counts([...picked].flatMap((r) => r.models)),
    scopes: counts([...picked].map((r) => r.scope ?? '–'))
  };
}
