// US-1506 FR3.1, FR3.3, FR3.4, NFR4: which free sessions were promoted, kept in `.thadeus/promotions.json` so the mark
// lasts across restarts and is committed with `.thadeus/`. Shape:
// `{ pending: { <key>: { framework, at, known } }, promoted: { <key>: { framework, name, at } } }`, where `known` lists the
// intent or feature folders that were already there when the request was placed.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { writeAtomic } from './fileWrite.js';
import { KEY } from './freeSessions.js';

export const PROMOTIONS_FILE = '.thadeus/promotions.json';
/** US-1506 FR3.1: how long after the request a new intent or feature still counts. */
export const WINDOW_MS = 2 * 60 * 60 * 1000;
const FRAMEWORKS = new Set(['aidlc', 'speckit']);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** US-1506 FR3.3: the record; a missing or broken file reads as empty (a broken one is logged). */
export async function readPromotions(root) {
  try {
    const v = JSON.parse(await fs.readFile(path.join(root, PROMOTIONS_FILE), 'utf8'));
    return { pending: isObject(v?.pending) ? v.pending : {}, promoted: isObject(v?.promoted) ? v.promoted : {} };
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[free flight] ${PROMOTIONS_FILE} unreadable, read as empty: ${err.message}`);
    return { pending: {}, promoted: {} };
  }
}

/** Writes the record; a failure is logged and returned as `{ok: false, error}`, never thrown. */
async function save(root, record) {
  try {
    await fs.mkdir(path.join(root, '.thadeus'), { recursive: true });
    await writeAtomic(path.join(root, PROMOTIONS_FILE), JSON.stringify(record, null, 2) + '\n');
    return { ok: true };
  } catch (err) {
    console.warn(`[free flight] ${PROMOTIONS_FILE} not saved: ${err.message}`);
    return { ok: false, error: err.code ?? err.message };
  }
}

/**
 * US-1506 FR3.1: marks session `key` as waiting for a new `framework` intent or feature from `at`; `known` are the
 * folder names already there. A bad key or framework throws; a write error is returned.
 * ponytail: read-modify-write without a lock, like writeTitle; two marks at the same instant keep one.
 */
export async function markPending(root, key, framework, at, known = []) {
  if (typeof key !== 'string' || !KEY.test(key) || key.includes('..')) throw new Error(`bad session key: ${key}`);
  if (!FRAMEWORKS.has(framework)) throw new Error(`unknown framework: ${framework}`);
  const record = await readPromotions(root);
  record.pending[key] = { framework, at, known: known.filter((n) => typeof n === 'string') };
  return save(root, record);
}

/**
 * US-1506 FR3.1, FR3.4: for each pending session, the first new folder (by name) among `intents` (AI-DLC) or `features`
 * (Spec Kit) that was not `known` becomes its promotion, if `now` is within 2 hours of the mark; past 2 hours the entry
 * is dropped unlinked. Returns `{changed, error?}`; nothing pending writes nothing.
 */
export async function resolvePromotions(root, { intents = [], features = [] } = {}, now) {
  const record = await readPromotions(root);
  const keys = Object.keys(record.pending);
  if (!keys.length) return { changed: false };
  let changed = false;
  for (const key of keys) {
    const p = record.pending[key];
    if (!isObject(p) || !(now - p.at <= WINDOW_MS)) {
      delete record.pending[key]; // FR3.4: too late (or unreadable), the session stays unchanged
      changed = true;
      continue;
    }
    const known = new Set(Array.isArray(p.known) ? p.known : []);
    const name = [...(p.framework === 'speckit' ? features : intents)].filter((n) => !known.has(n)).sort()[0];
    if (!name) continue;
    record.promoted[key] = { framework: p.framework, name, at: now };
    delete record.pending[key];
    changed = true;
  }
  if (!changed) return { changed };
  const res = await save(root, record);
  return res.ok ? { changed } : { changed, error: res.error };
}
