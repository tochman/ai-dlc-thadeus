// US-0211 FR2.1–FR2.3: USD computed from the stored token counts with the current rate table (modelRates.js).
// The recorded USD is never changed; these figures sit beside it. Pure functions with no Node imports: the
// renderer imports ledger.js, which uses them. US-0090: a model without a rate is priced from an estimated rate.

const num = (v) => (Number.isFinite(v) ? v : 0);

/** US-0211 FR1.2: a rates path set in the app's project settings: relative, no `..`, ending in .json; '' clears it. */
export function isValidRatesPath(p) {
  if (p === '') return true;
  if (typeof p !== 'string' || p.trim() !== p || !p.toLowerCase().endsWith('.json')) return false;
  if (p.startsWith('/') || p.startsWith('\\') || /^[a-zA-Z]:/.test(p)) return false;
  return !p.split(/[\\/]/).some((seg) => seg === '..' || seg === '');
}

/**
 * US-0211 FR2.3: a model id as a rate key, the way AI-DLC's normalizeModel matches: provider prefix, `claude-`,
 * `[1m]`, `-vN[:M]` and `-YYYYMMDD` are dropped, then the key must exist exactly. The bare ledger key also matches.
 * No family fallback, so a price is never borrowed from another model.
 */
export function normalizeModel(modelId, rates) {
  const key = modelKey(modelId);
  return key && Object.hasOwn(rates ?? {}, key) ? key : null;
}

/** The rate-table key a model id would have, whether or not a table holds it; null for a malformed provider shape. */
export function modelKey(modelId) {
  if (!modelId || typeof modelId !== 'string') return null;
  let s = modelId.trim().toLowerCase();
  const converse = s.startsWith('converse/');
  if (converse) s = s.slice('converse/'.length);
  const provider = s.match(/^(?:[a-z0-9-]+\.)?anthropic\./);
  if (provider) s = s.slice(provider[0].length);
  else if (converse) return null;
  if (provider && !s.startsWith('claude-')) return null;
  return s
    .replace(/^claude-/, '')
    .replace(/\[[^\]]*\]$/, '')
    .replace(/-v\d+(?::\d+)?$/, '')
    .replace(/-\d{8}$/, '');
}

const FAMILIES = ['opus', 'sonnet', 'haiku'];

/**
 * US-0090 AC1, AC2: the rate to estimate a model without its own row from. A model naming opus, sonnet or haiku takes
 * the dearest row of that family; any other model (opencode's gpt-, gemini-, qwen-…) takes the sonnet family's. Null
 * when the table has no row of that family (AC4).
 * ponytail: family keyword match, a per-provider table if estimates are too far off.
 */
export function estimateRate(model, rates) {
  if (!model || typeof model !== 'string' || !rates) return null;
  const name = model.toLowerCase();
  const family = FAMILIES.find((f) => name.includes(f)) ?? 'sonnet';
  const rows = Object.entries(rates).filter(([key]) => key.includes(family));
  if (rows.length === 0) return null;
  return rows.map(([, r]) => r).sort((a, b) => num(b.output) - num(a.output) || num(b.input) - num(a.input))[0];
}

const usdAt = (r, t) =>
  (num(t.input) * r.input +
    num(t.output) * r.output +
    num(t.cacheCreate5m) * r.cacheWrite5m +
    num(t.cacheCreate1h) * r.cacheWrite1h +
    num(t.cacheRead) * r.cacheRead) /
  1e6;

/**
 * US-0211 FR2.1, FR2.2, US-0090 AC1–AC4: USD for one model's tokens (`input`, `output`, `cacheCreate5m`,
 * `cacheCreate1h`, `cacheRead`) and whether the rate was estimated. Audit rows carry all their cache writes as 5m
 * already (auditCost.js). Null when neither the model's own rate nor an estimate exists.
 * @returns {{usd: number, estimated: boolean}|null}
 */
export function priceTokensDetailed(model, tokens, rates) {
  const key = normalizeModel(model, rates);
  const rate = key ? rates[key] : estimateRate(model, rates);
  return rate ? { usd: usdAt(rate, tokens ?? {}), estimated: !key } : null;
}

/** US-0211 FR2.1, US-0090: the USD of priceTokensDetailed alone, estimate included; null without any rate. */
export function priceTokens(model, tokens, rates) {
  return priceTokensDetailed(model, tokens, rates)?.usd ?? null;
}

const hasTokens = (t) => ['input', 'output', 'cacheCreate5m', 'cacheCreate1h', 'cacheRead'].some((k) => num(t?.[k]) > 0);

/**
 * US-0211 AC1.5.1, US-0090 AC3: a `byModel` map's current-price total. `missing` counts the models with tokens but no
 * rate nor estimate; `estimated` lists the models priced from an estimate; `usd` is null when no model in it has a price.
 * @returns {{usd: number|null, missing: number, estimated: string[]}}
 */
export function repriceMap(byModel, rates) {
  let usd = null;
  let missing = 0;
  const estimated = [];
  for (const [model, node] of Object.entries(byModel ?? {})) {
    if (!hasTokens(node?.tokens)) continue;
    const price = priceTokensDetailed(model, node.tokens, rates);
    if (price === null) missing += 1;
    else {
      usd = (usd ?? 0) + price.usd;
      if (price.estimated) estimated.push(model);
    }
  }
  return { usd, missing, estimated };
}

/**
 * The current figure of one model row: its USD, the rate's source (`'estimate'` for an estimated rate, US-0090 AC3)
 * and the matched key; USD and source are null without any rate.
 */
export function repriceModel(model, node, rates) {
  const price = priceTokensDetailed(model, node?.tokens, rates);
  const key = normalizeModel(model, rates);
  const source = !price ? null : price.estimated ? 'estimate' : (rates[key].source ?? null);
  return { currentUsd: price?.usd ?? null, source, key: modelKey(model) };
}
